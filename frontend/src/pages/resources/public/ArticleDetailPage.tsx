import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { Clock, Heart, MessageCircle, Share2, FileText, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import DOMPurify from 'dompurify';
import { fetchCurrentPlan } from '../../../store/slices/billingSlice';
import {
  addComment,
  editComment,
  deleteComment,
  fetchArticleBySlug,
  fetchPublicArticles,
  followAuthor,
  toggleLike,
  type ArticleAccessState,
  type Post,
} from '../services/resourceService';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import {
  ArticleAccessCard,
  ArticleBreadcrumbs,
  AuthorBioCard,
  FreshArticlesSidebar,
  QuickRecapCard,
  TopCreatorsSidebar,
  UpNextCard,
} from './ArticleComponents';
import { useToast } from '../../../context/ToastContext';
import type { RootState } from '../../../store';
import { formatUtcToLocal } from '../../../lib/dateTime';

interface Comment {
  id: string;
  content: string;
  authorName?: string;
  authorAvatar?: string;
  authorId?: string;
  createdAt: string;
  replies?: Comment[];
}

interface ArticleDetail {
  id: string;
  slug: string;
  title: string;
  contentHtml?: string | null;
  excerpt?: string | null;
  thumbnailUrl?: string | null;
  subscriptionPlan?: 'free' | 'basic' | 'pro' | null;
  authorName?: string;
  authorAvatar?: string;
  authorBio?: string;
  authorId?: string;
  readTimeMinutes?: number;
  publishedAt?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  categoryTerms?: { name: string; slug: string }[];
  tagTerms?: { name: string; slug: string }[];
  followersCount?: number;
  enableComments?: boolean;
  liked?: boolean;
  following?: boolean;
  comments?: Comment[];
  pdfUrl?: string | null;
  pdfLabel?: string | null;
}

function stripEditorUI(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');

  doc.querySelectorAll('[data-media-header], [data-delete-btn]').forEach((el) => el.remove());
  doc.querySelectorAll('[data-testid="CnxPlayer"], [id*="video-player"], [class*="cnx-player-module__"]').forEach((el) => el.remove());

  doc.querySelectorAll('div[data-testid^="paragraph"]').forEach((element) => {
    const paragraph = doc.createElement('p');
    paragraph.innerHTML = element.innerHTML;
    element.replaceWith(paragraph);
  });

  doc.querySelectorAll('*').forEach((element) => {
    const attributes = Array.from(element.attributes);
    attributes.forEach((attribute) => {
      const attrName = attribute.name.toLowerCase();
      const keepAttr = attrName === 'href' || attrName === 'src' || attrName === 'alt' || attrName === 'title';
      if (!keepAttr) {
        element.removeAttribute(attribute.name);
      }
    });
  });

  doc.querySelectorAll('div').forEach((element) => {
    if (!element.textContent?.trim() && element.children.length === 0) {
      element.remove();
    }
  });

  doc.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));

  return DOMPurify.sanitize(doc.body.innerHTML, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'b', 'i', 'u', 's', 'a',
      'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'blockquote', 'pre', 'code', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'span',
    ],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title'],
  });
}

function splitPreviewContent(html?: string | null): { leadHtml: string | null; remainingHtml: string | null } {
  if (!html) {
    return { leadHtml: null, remainingHtml: null };
  }

  if (typeof DOMParser === 'undefined') {
    return { leadHtml: html, remainingHtml: null };
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<body>${html}</body>`, 'text/html');
  const body = parsed.body;
  const leadElement = Array.from(body.children).find((element) => {
    return element.tagName.toLowerCase() === 'p' && element.textContent?.trim();
  }) ?? Array.from(body.children).find((element) => element.textContent?.trim());

  if (!leadElement) {
    return { leadHtml: html, remainingHtml: null };
  }

  const leadHtml = leadElement.outerHTML;
  leadElement.remove();

  return {
    leadHtml,
    remainingHtml: body.innerHTML.trim() || null,
  };
}

export default function ArticleDetailPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { slug } = useParams<{ slug: string }>();
  const { getToken, isSignedIn } = useAuth();
  const { user } = useUser();
  const userFirstName = user?.firstName ?? '';
  const location = useLocation();
  const currentUserId = useSelector((state: RootState) => state.user.profile?.id);
  const { showToast } = useToast();
  const currentPlanName = useSelector((state: RootState) => state.billing.currentPlan?.name?.toLowerCase() ?? null);
  const isTopTenArticle = slug === 'top-10-ficingof-this-aref';

  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [access, setAccess] = useState<ArticleAccessState | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [freshArticles, setFreshArticles] = useState<Post[]>([]);
  const [upNextArticle, setUpNextArticle] = useState<Post | null>(null);
  const [creatorFollowLoadingId, setCreatorFollowLoadingId] = useState<string | null>(null);
  const [topCreators, setTopCreators] = useState<any[]>([]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isFullAccess = access?.mode === 'full';
  const isPreviewAccess = access?.mode === 'preview';
  const isLockedAccess = access?.mode === 'locked';

  useEffect(() => {
    if (!isSignedIn) return;

    let cancelled = false;

    const syncPlan = async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      await dispatch(fetchCurrentPlan(token) as any);
    };

    void syncPlan();

    const handleWindowFocus = () => {
      void syncPlan();
    };

    window.addEventListener('focus', handleWindowFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [dispatch, getToken, isSignedIn]);

  useEffect(() => {
    if (!slug) return;

    let cancelled = false;

    (async () => {
      setLoading(true);

      try {
        const token = isSignedIn ? await getToken() : null;
        const [detail, sidebarRes, upNextRes] = await Promise.all([
          fetchArticleBySlug(slug, token ?? undefined),
          fetchPublicArticles({ page: 1, limit: 5 }),
          fetchPublicArticles({ page: 1, limit: 1, tag: 'jobs' }),
        ]);

        if (cancelled) return;

        const post = detail.post;
        const terms = (post.postTerms ?? []) as any[];
        const categoryTerms = Array.from(
          new Map(
            terms
              .filter((termLink) => {
                const code = termLink?.term?.taxonomy?.code ?? termLink?.term?.taxonomyCode;
                return !code || code === 'category';
              })
              .map((termLink) => [termLink.term?.slug ?? termLink.term?.id, { name: termLink.term?.name ?? '', slug: termLink.term?.slug ?? '' }]),
          ).values(),
        );
        const tagTerms = Array.from(
          new Map(
            terms
              .filter((termLink) => {
                const code = termLink?.term?.taxonomy?.code ?? termLink?.term?.taxonomyCode;
                return code === 'tag';
              })
              .map((termLink) => [termLink.term?.slug ?? termLink.term?.id, { name: termLink.term?.name ?? '', slug: termLink.term?.slug ?? '' }]),
          ).values(),
        );

        setAccess(detail.access);
        setArticle({
          id: String(post.id),
          slug: post.slug,
          title: post.title,
          contentHtml: post.contentHtml,
          excerpt: post.excerpt,
          thumbnailUrl: post.thumbnailUrl,
          subscriptionPlan: post.subscriptionPlan ?? 'free',
          authorName: post.author ? `${post.author.first_name} ${post.author.last_name}`.trim() : undefined,
          authorAvatar: post.author?.avatar ?? undefined,
          authorBio: post.author?.current_position ?? undefined,
          authorId: post.authorId != null ? String(post.authorId) : undefined,
          readTimeMinutes: post.readTimeMinutes ?? undefined,
          publishedAt: post.publishedAt ?? undefined,
          viewCount: post.viewCount ?? undefined,
          likeCount: Number(post.likeCount ?? 0),
          commentCount: Number(post.commentCount ?? 0),
          categoryTerms,
          tagTerms,
          followersCount: detail.followersCount ?? 0,
          enableComments: post.enableComments,
          liked: detail.liked ?? false,
          following: detail.following ?? false,
          comments: (detail.comments ?? []).map((comment: any) => ({
            id: String(comment.id),
            content: comment.content,
            authorName: comment.user ? `${comment.user.first_name} ${comment.user.last_name}`.trim() : 'User',
            authorAvatar: comment.user?.avatar ?? undefined,
            authorId: comment.user ? String(comment.user.id) : undefined,
            createdAt: comment.createdOn,
          })),
        });

        setFreshArticles(sidebarRes.data || []);
        setUpNextArticle(upNextRes.data?.[0] || sidebarRes.data?.[1] || null);

        const allPosts = [...(sidebarRes.data || []), ...(upNextRes.data || [])];
        const authorMap = new Map<number, any>();

        for (const recentPost of allPosts) {
          const author = (recentPost as any).author;
          if (author && author.id && !authorMap.has(author.id)) {
            authorMap.set(author.id, {
              id: String(author.id),
              first_name: author.first_name || author.firstName || '',
              last_name: author.last_name || author.lastName || '',
              current_position: author.current_position || author.title || '',
              avatar: author.avatar || null,
              followersCount: Number(author.followersCount ?? author.followers_count ?? 0),
              following: false,
            });
          }
        }

        setTopCreators(
          Array.from(authorMap.values())
            .sort((a, b) => (b.followersCount ?? 0) - (a.followersCount ?? 0))
            .slice(0, 5),
        );
      } catch {
        if (!cancelled) {
          setArticle(null);
          setAccess(null);
        }
      }

      if (!cancelled) {
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, isSignedIn, getToken, currentPlanName]);

  const handleLike = async () => {
    if (!article || !isSignedIn || !isFullAccess) return;

    const wasLiked = article.liked;
    setArticle((current) => current ? {
      ...current,
      liked: !current.liked,
      likeCount: Number(current.likeCount ?? 0) + (current.liked ? -1 : 1),
    } : current);

    try {
      const token = await getToken();
      if (!token) throw new Error('no token');
      await toggleLike(Number(article.id), token, 'article');
    } catch {
      setArticle((current) => current ? {
        ...current,
        liked: wasLiked,
        likeCount: Number(current.likeCount ?? 0) + (wasLiked ? 1 : -1),
      } : current);
    }
  };

  const handleComment = async () => {
    if (!article || !commentText.trim() || !isSignedIn || !isFullAccess) return;

    const token = await getToken();
    if (!token) return;

    setSubmitting(true);
    try {
      const newComment = await addComment(Number(article.id), commentText, token, 'article');
      setArticle((current) => current ? {
        ...current,
        comments: [...(current.comments ?? []), {
          id: String((newComment as any).id),
          content: (newComment as any).content,
          authorName: (newComment as any).user ? `${(newComment as any).user.first_name} ${(newComment as any).user.last_name}`.trim() : 'You',
          authorId: String(currentUserId ?? ''),
          createdAt: (newComment as any).createdOn ?? new Date().toISOString(),
        }],
        commentCount: Number(current.commentCount ?? 0) + 1,
      } : current);
      setCommentText('');
    } catch {
    }
    setSubmitting(false);
  };

  const handleEditComment = async (commentId: string) => {
    if (!editCommentText.trim()) return;
    const token = await getToken();
    if (!token) return;
    setSubmitting(true);
    try {
      await editComment(Number(article.id), Number(commentId), editCommentText, token, 'article');
      setArticle((current: any) => {
        if (!current) return current;
        return {
          ...current,
          comments: current.comments?.map((c: any) => {
            if (c.id === commentId) return { ...c, content: editCommentText };
            if (c.replies) {
              return { ...c, replies: c.replies.map((r: any) => r.id === commentId ? { ...r, content: editCommentText } : r) };
            }
            return c;
          }),
        };
      });
      setEditingCommentId(null);
    } catch {}
    setSubmitting(false);
  };

  const handleDeleteComment = async (commentId: string) => {
    const token = await getToken();
    if (!token) return;
    try {
      await deleteComment(Number(article.id), Number(commentId), token, 'article');
      setArticle((current: any) => {
        if (!current) return current;
        return {
          ...current,
          comments: current.comments?.filter((c: any) => c.id !== commentId).map((c: any) => {
             if (c.replies) {
               return { ...c, replies: c.replies.filter((r: any) => r.id !== commentId) };
             }
             return c;
          }),
          commentCount: Number(current.commentCount ?? 0) - 1,
        };
      });
    } catch {}
  };

  const handleReply = async (parentId: string) => {
    if (!article || !replyText.trim() || !isSignedIn || !isFullAccess) return;

    const token = await getToken();
    if (!token) return;

    setSubmitting(true);
    try {
      const newReply = await addComment(Number(article.id), replyText, token, 'article', Number(parentId));
      setArticle((current) => {
        if (!current) return current;

        const updatedComments = (current.comments ?? []).map((comment) => {
          if (comment.id !== parentId) return comment;

          return {
            ...comment,
            replies: [...(comment.replies ?? []), {
              id: String((newReply as any).id),
              content: (newReply as any).content,
              authorName: (newReply as any).user ? `${(newReply as any).user.first_name} ${(newReply as any).user.last_name}`.trim() : 'You',
              authorId: String(currentUserId ?? ''),
              createdAt: (newReply as any).createdOn ?? new Date().toISOString(),
            }],
          };
        });

        return {
          ...current,
          comments: updatedComments,
          commentCount: Number(current.commentCount ?? 0) + 1,
        };
      });
      setReplyText('');
      setReplyingTo(null);
    } catch {
    }
    setSubmitting(false);
  };

  const handleFollow = async () => {
    if (!article?.authorId || !isSignedIn) return;

    const token = await getToken();
    if (!token) return;

    await followAuthor(Number(article.authorId), token);
    setArticle((current) => {
      if (!current) return current;

      const wasFollowing = current.following ?? false;
      return {
        ...current,
        following: !wasFollowing,
        followersCount: (current.followersCount ?? 0) + (wasFollowing ? -1 : 1),
      };
    });
  };

  const handleCreatorFollow = async (creatorId: string) => {
    if (currentUserId && String(currentUserId) === creatorId) {
      showToast('You cannot follow yourself', 'error');
      return;
    }

    if (!isSignedIn) {
      showToast('Please sign in to follow creators', 'error');
      return;
    }

    const token = await getToken();
    if (!token) return;

    setCreatorFollowLoadingId(creatorId);
    try {
      const result = await followAuthor(Number(creatorId), token);
      setTopCreators((previous) => previous.map((creator) => {
        if (creator.id !== creatorId) return creator;
        return { ...creator, following: result.following, followersCount: result.followersCount };
      }));
      showToast(result.following ? 'Followed successfully' : 'Unfollowed successfully', 'success');
    } catch {
      showToast('Failed to update follow status', 'error');
    } finally {
      setCreatorFollowLoadingId(null);
    }
  };

  const handleUpgrade = () => {
    navigate(isSignedIn ? '/pricing' : '/login');
  };

  const latestArticles = freshArticles
    .filter((recentPost) => recentPost.slug !== article?.slug && String(recentPost.id) !== article?.id)
    .slice(0, 3);
  const previewContent = isPreviewAccess ? splitPreviewContent(article?.contentHtml) : { leadHtml: null, remainingHtml: null };
  const hasPreviewRemainder = Boolean(previewContent.remainingHtml?.replace(/<[^>]+>/g, ' ').trim());
  const quickRecapItems = [
    'Quality over Quantity: Sending 100 random applications is less effective than 10 tailored ones.',
    'The Burnout Factor: Blindly applying leads to frustration and exhaustion.',
    'Tailored Approach: Recruiters easily spot generic resumes and move on.',
    'Strategic Focus: Understand the role and company before hitting "Apply".',
  ];
  const showSupplementarySections = isFullAccess || isPreviewAccess;
  const articleBodyClass = 'article-rich-content prose prose-base sm:prose-lg max-w-none text-[#2f2d28] leading-[1.85] prose-headings:mt-10 prose-headings:font-extrabold prose-headings:leading-[1.12] prose-headings:text-[#22211f] prose-p:mb-6 prose-a:text-panda-green prose-strong:text-[#1e1e1e] prose-ul:my-7 prose-ul:pl-6 prose-li:my-2 prose-li:leading-8 [&_video]:rounded-2xl [&_video]:shadow-sm [&_video]:my-4 [&_video]:w-full [&_video]:max-w-full [&_video]:block';
  const contentLayoutClass = 'grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,780px)_320px] lg:gap-12 xl:grid-cols-[minmax(0,800px)_340px] xl:gap-14';
  const primaryColumnClass = 'min-w-0';
  const showInlineTopCreators = showSupplementarySections && isTopTenArticle;
  const showSidebarTopCreators = showSupplementarySections && !isTopTenArticle;
  const sidebarClass = 'space-y-8 lg:sticky lg:top-24';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-panda-green border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center text-gray-500">
        <p className="text-lg font-semibold mb-2">Article not found</p>
        <Link to="/resources/articles" className="text-panda-green hover:underline text-sm">← Back to articles</Link>
      </div>
    );
  }

  if (isLockedAccess) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="max-w-295 mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <ArticleBreadcrumbs articleTitle={article.title} />
          <div className="mx-auto max-w-4xl">
            <h1 className="mb-8 text-center text-[clamp(1.95rem,5vw,3.35rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-gray-900 lg:text-left">
              {article.title}
            </h1>
          </div>
          <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-8">
            <ArticleAccessCard variant="pro" userName={userFirstName} authorName={article.authorName} onUpgrade={handleUpgrade} />
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <ArticleBreadcrumbs articleTitle={article.title} />
        <div className="mb-10 sm:mb-12">
          <div className="max-w-5xl">
            <h1 className="max-w-4xl text-[clamp(2rem,4.8vw,3.55rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-gray-900">
              {article.title}
            </h1>
            {article.excerpt && (
              <p className="mt-4 max-w-3xl text-base italic leading-8 text-[#666257] sm:text-lg">
                {article.excerpt}
              </p>
            )}
          </div>
          {(article.categoryTerms?.length || article.tagTerms?.length) && (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {(article.categoryTerms ?? []).map((term) => (
                <span key={`cat-${term.slug}`} className="rounded-full bg-[#ECFDF5] px-3 py-1 text-[11px] font-semibold text-panda-green">
                  {term.name || 'Category'}
                </span>
              ))}
              {(article.tagTerms ?? []).map((term) => (
                <span key={`tag-${term.slug}`} className="rounded-full border border-black/10 px-2.5 py-1 text-[10px] font-semibold text-black">
                  #{term.name || 'Tag'}
                </span>
              ))}
            </div>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <img
                src={article.authorAvatar || `https://ui-avatars.com/api/?name=${article.authorName}&background=random`}
                alt=""
                className="h-11 w-11 rounded-full object-cover"
              />
              <div>
                <span className="block text-base font-bold text-gray-900">{article.authorName ?? 'CareerPanda'}</span>
                <span className="text-xs font-medium text-[#6c6658]">Career Panda author</span>
              </div>
            </div>
            <button
              onClick={handleFollow}
              className="rounded-xl bg-gray-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-gray-800"
            >
              {article.following ? 'Following' : 'Follow +'}
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#666257]">
              <Clock size={13} className="text-panda-green" /> {article.readTimeMinutes || 5} mins Read
            </span>
            <span className="text-xs font-semibold text-[#666257]">
              {formatUtcToLocal(article.publishedAt, { format: 'MMM D, YYYY, hh:mm A', fallback: 'Feb 13, 2025, 09:00 AM' })}
            </span>
          </div>
        </div>

        <div className={contentLayoutClass}>
          <div className={primaryColumnClass}>
            {article.thumbnailUrl && (
              <div className="mb-8 overflow-hidden rounded-2xl">
                <img
                  src={article.thumbnailUrl}
                  alt={article.title}
                  className="max-h-100 w-full object-cover"
                />
              </div>
            )}
            {isFullAccess && <QuickRecapCard items={quickRecapItems} />}
            {isFullAccess && article.pdfUrl && (
              <div className="mb-8 rounded-2xl border border-emerald-100 bg-linear-to-r from-emerald-50 to-green-50 p-5 flex items-center gap-4 shadow-sm">
                <div className="w-11 h-11 rounded-xl bg-white border border-emerald-100 flex items-center justify-center shrink-0 shadow-sm">
                  <FileText size={20} className="text-emerald-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wide mb-0.5">PDF Resource</p>
                  <p className="text-sm font-bold text-gray-800 truncate">{article.pdfLabel || 'Download PDF'}</p>
                </div>
                <a
                  href={article.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition shrink-0 shadow-sm"
                >
                  <FileText size={13} /> Download
                </a>
              </div>
            )}
            <section>
              {isPreviewAccess ? (
                <>
                  <div className={articleBodyClass}>
                    <div dangerouslySetInnerHTML={{ __html: stripEditorUI(previewContent.leadHtml ?? article.contentHtml ?? '') }} />
                  </div>
                  <div className="relative mt-1 overflow-hidden">
                    <div className="pointer-events-none max-h-36 overflow-hidden opacity-50 blur-sm">
                      {hasPreviewRemainder ? (
                        <div className={articleBodyClass}>
                          <div dangerouslySetInnerHTML={{ __html: stripEditorUI(previewContent.remainingHtml ?? '') }} />
                        </div>
                      ) : (
                        <div className="space-y-3 pt-2">
                          <div className="h-4 rounded-full bg-[#b5b09a]" />
                          <div className="h-4 w-11/12 rounded-full bg-[#b5b09a]" />
                          <div className="h-4 w-4/5 rounded-full bg-[#b5b09a]" />
                          <div className="h-4 w-2/3 rounded-full bg-[#b5b09a]" />
                        </div>
                      )}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-[#F3F1E4] to-transparent" />
                  </div>
                </>
              ) : (
                <div className={articleBodyClass}>
                  <div dangerouslySetInnerHTML={{ __html: stripEditorUI(article.contentHtml ?? '') }} />
                </div>
              )}
            </section>
          </div>
          <aside className={sidebarClass}>
            <FreshArticlesSidebar posts={latestArticles} />
            {showSidebarTopCreators && (
              <TopCreatorsSidebar
                creators={topCreators.slice(0, 4)}
                onFollow={handleCreatorFollow}
                currentUserId={currentUserId}
                followLoadingId={creatorFollowLoadingId}
              />
            )}
            {isFullAccess && (
              <div className="group relative overflow-hidden rounded-3xl bg-linear-to-br from-panda-green to-emerald-400 p-8 text-white shadow-xl shadow-emerald-100">
                <div className="absolute right-0 top-0 -mr-8 -mt-8 h-32 w-32 rounded-full bg-white/10 blur-2xl transition-transform duration-700 group-hover:scale-150" />
                <h4 className="relative z-10 mb-4 text-2xl font-extrabold">Elevate Your Career Path</h4>
                <p className="relative z-10 mb-8 text-sm leading-relaxed text-white/90">
                  Get exclusive career strategies, resume reviews, and interview templates delivered to your inbox.
                </p>
                <button onClick={handleUpgrade} className="relative z-10 w-full rounded-2xl bg-white py-3 font-extrabold text-panda-green shadow-lg transition hover:bg-gray-50">
                  Join Premium
                </button>
              </div>
            )}
          </aside>
        </div>

        {isFullAccess && (
          <div className="mt-14 mx-auto w-full max-w-4xl">
            <AuthorBioCard
              author={{
                id: article.authorId || '',
                first_name: article.authorName?.split(' ')[0] || 'Career',
                last_name: article.authorName?.split(' ')[1] || 'Panda',
                avatar: article.authorAvatar,
                current_position: article.authorBio,
                following: article.following,
              }}
              onFollow={handleFollow}
            />
          </div>
        )}
        {isFullAccess && upNextArticle && (
          <div className="mx-auto w-full max-w-4xl">
            <UpNextCard post={upNextArticle} />
          </div>
        )}
        {isFullAccess && showInlineTopCreators && (
          <div className="mt-12">
            <TopCreatorsSidebar
              creators={topCreators}
              onFollow={handleCreatorFollow}
              currentUserId={currentUserId}
              followLoadingId={creatorFollowLoadingId}
            />
          </div>
        )}

        {isFullAccess && (
          <div className="mt-20 border-t border-gray-100 pt-10">
            <div className="mx-auto w-full max-w-4xl">
              <div className="mb-12 flex items-center justify-between">
                <div className="flex items-center gap-8">
                  <button onClick={handleLike} className="group flex items-center gap-2">
                    <div className={`rounded-full p-3 transition ${article.liked ? 'bg-red-50 text-red-500' : 'bg-gray-50 text-gray-400 group-hover:bg-red-50'}`}>
                      <Heart size={24} className={article.liked ? 'fill-red-500' : ''} />
                    </div>
                    <span className="text-lg font-bold text-gray-700">{article.likeCount ?? 0}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <div className="rounded-full bg-gray-50 p-3 text-gray-400">
                      <MessageCircle size={24} />
                    </div>
                    <span className="text-lg font-bold text-gray-700">{article.commentCount ?? 0}</span>
                  </div>
                </div>
                <button onClick={() => navigator.share?.({ title: article.title, url: window.location.href })} className="flex items-center gap-2 font-bold text-gray-500 transition hover:text-gray-900">
                  <Share2 size={20} /> Share
                </button>
              </div>

              {article.enableComments !== false && (
                <div className="space-y-10">
                  <h3 className="text-2xl font-extrabold text-gray-900">Comments</h3>
                  {isSignedIn ? (
                    <div className="flex gap-4">
                      <div className="flex-1">
                        <textarea
                          value={commentText}
                          onChange={(event) => setCommentText(event.target.value)}
                          placeholder="Share your thoughts..."
                          rows={4}
                          className="w-full rounded-3xl border-2 border-gray-100 bg-gray-50/50 px-6 py-4 text-gray-800 transition focus:outline-none focus:border-panda-green"
                        />
                        <button
                          onClick={handleComment}
                          disabled={submitting || !commentText.trim()}
                          className="mt-4 rounded-2xl bg-panda-green px-8 py-3 font-bold text-white shadow-lg shadow-emerald-100 transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {submitting ? 'Posting...' : 'Post Comment'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
                      <p className="font-medium whitespace-pre-wrap text-gray-500">
                        <Link to="/login" className="font-bold text-panda-green hover:underline">Sign in</Link> to join the conversation and leave a comment.
                      </p>
                    </div>
                  )}

                  <div className="space-y-6">
                    {article.comments?.map((comment) => (
                      <div key={comment.id} className="space-y-3">
                        <div className="flex gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                          <img
                            src={comment.authorAvatar || `https://ui-avatars.com/api/?name=${comment.authorName}&background=random`}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-full object-cover"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between mb-1">
                              <div>
                                <span className="font-bold text-gray-900">{comment.authorName ?? 'User'}</span>
                              </div>
                              {currentUserId && comment.authorId === String(currentUserId) && (
                                <div className="relative" ref={activeMenuId === comment.id ? menuRef : null}>
                                  <button 
                                    onClick={() => setActiveMenuId(activeMenuId === comment.id ? null : comment.id)}
                                    className="text-gray-700 hover:text-gray-900 transition p-0.5 rounded shrink-0"
                                  >
                                    <MoreHorizontal size={18} strokeWidth={3} />
                                  </button>
                                  {activeMenuId === comment.id && (
                                    <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                                      <button 
                                        onClick={() => { setEditingCommentId(comment.id); setEditCommentText(comment.content); setActiveMenuId(null); }}
                                        className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                      >
                                        <Pencil size={12} /> Edit
                                      </button>
                                      <button 
                                        onClick={() => { handleDeleteComment(comment.id); setActiveMenuId(null); }}
                                        className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                                      >
                                        <Trash2 size={12} /> Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            {editingCommentId === comment.id ? (
                              <div className="mt-2 flex flex-col gap-2">
                                <textarea
                                  value={editCommentText}
                                  onChange={(e) => setEditCommentText(e.target.value)}
                                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                                  rows={2}
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleEditComment(comment.id)}
                                    disabled={submitting || !editCommentText.trim()}
                                    className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                                  >
                                    {submitting ? 'Saving...' : 'Save'}
                                  </button>
                                  <button
                                    onClick={() => setEditingCommentId(null)}
                                    className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-[15px] leading-relaxed text-gray-600">{comment.content}</p>
                            )}
                            {isSignedIn && (
                              <button
                                onClick={() => {
                                  setReplyingTo(replyingTo === comment.id ? null : comment.id);
                                  setReplyText('');
                                }}
                                className="mt-2 text-xs font-semibold text-panda-green hover:underline"
                              >
                                {replyingTo === comment.id ? 'Cancel' : 'Reply'}
                              </button>
                            )}
                            {replyingTo === comment.id && (
                              <div className="mt-3">
                                <textarea
                                  value={replyText}
                                  onChange={(event) => setReplyText(event.target.value)}
                                  placeholder="Write a reply..."
                                  rows={2}
                                  className="w-full rounded-xl border border-gray-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                                <button
                                  onClick={() => handleReply(comment.id)}
                                  disabled={submitting || !replyText.trim()}
                                  className="mt-2 rounded-xl bg-panda-green px-5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {submitting ? 'Posting...' : 'Post Reply'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="ml-16 space-y-3">
                            {comment.replies.map((reply) => (
                              <div key={reply.id} className="flex gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-4">
                                <img
                                  src={reply.authorAvatar || `https://ui-avatars.com/api/?name=${reply.authorName}&background=random`}
                                  alt=""
                                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between mb-1">
                                    <div>
                                      <span className="mb-0.5 text-sm font-bold text-gray-900">{reply.authorName ?? 'User'}</span>
                                    </div>
                                    {currentUserId && reply.authorId === String(currentUserId) && (
                                      <div className="relative" ref={activeMenuId === reply.id ? menuRef : null}>
                                        <button 
                                          onClick={() => setActiveMenuId(activeMenuId === reply.id ? null : reply.id)}
                                          className="text-gray-700 hover:text-gray-900 transition p-0.5 rounded shrink-0"
                                        >
                                          <MoreHorizontal size={16} strokeWidth={3} />
                                        </button>
                                        {activeMenuId === reply.id && (
                                          <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                                            <button 
                                              onClick={() => { setEditingCommentId(reply.id); setEditCommentText(reply.content); setActiveMenuId(null); }}
                                              className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                            >
                                              <Pencil size={12} /> Edit
                                            </button>
                                            <button 
                                              onClick={() => { handleDeleteComment(reply.id); setActiveMenuId(null); }}
                                              className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                                            >
                                              <Trash2 size={12} /> Delete
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  {editingCommentId === reply.id ? (
                                    <div className="mt-2 flex flex-col gap-2">
                                      <textarea
                                        value={editCommentText}
                                        onChange={(e) => setEditCommentText(e.target.value)}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                                        rows={2}
                                      />
                                      <div className="flex gap-2">
                                        <button
                                          onClick={() => handleEditComment(reply.id)}
                                          disabled={submitting || !editCommentText.trim()}
                                          className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                                        >
                                          {submitting ? 'Saving...' : 'Save'}
                                        </button>
                                        <button
                                          onClick={() => setEditingCommentId(null)}
                                          className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-sm leading-relaxed text-gray-600">{reply.content}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {isPreviewAccess && (
          <>
            <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-0">
              <ArticleAccessCard
                variant="basic"
                userName={userFirstName}
                authorName={article.authorName}
                onUpgrade={handleUpgrade}
              />
            </div>

            <div className="mt-14">
              <div className="mx-auto w-full max-w-4xl">
                <AuthorBioCard
                  author={{
                    id: article.authorId || '',
                    first_name: article.authorName?.split(' ')[0] || 'Career',
                    last_name: article.authorName?.split(' ')[1] || 'Panda',
                    avatar: article.authorAvatar,
                    current_position: article.authorBio,
                    following: article.following,
                  }}
                  onFollow={handleFollow}
                />
              </div>
              {upNextArticle && (
                <div className="mx-auto w-full max-w-4xl">
                  <UpNextCard post={upNextArticle} />
                </div>
              )}
            </div>
          </>
        )}

        {latestArticles.length > 0 && (
          <div className="mt-20 border-t border-[#e8e1cf] pt-10">
            <div className="mx-auto w-full max-w-295">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-gray-900">Latest Articles</h3>
                <Link to="/resources/articles" className="text-xs font-bold text-panda-green hover:underline">View all</Link>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {latestArticles.map((recentPost) => (
                  <Link key={recentPost.id} to={`/resources/articles/${recentPost.slug}`} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow-md">
                    <div className="h-28 overflow-hidden bg-gray-50">
                      {recentPost.thumbnailUrl ? (
                        <img src={recentPost.thumbnailUrl} alt={recentPost.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-gray-300">
                          <MessageCircle size={20} />
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 text-xs font-bold text-gray-800">{recentPost.title}</p>
                      <p className="mt-1 text-[10px] text-gray-400">{recentPost.author ? `${recentPost.author.first_name} ${recentPost.author.last_name}`.trim() : 'CareerPanda'}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
