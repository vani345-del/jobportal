import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { fetchArticleBySlug, toggleLike, addComment, followAuthor, fetchPublicArticles } from '../services/resourceService';
import type { Post } from '../services/resourceService';
import { Heart, MessageCircle, Share2, Clock } from 'lucide-react';
// Eye, Lock, ArrowLeft, UserPlus, FileText removed - unused
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import {
  ArticleBreadcrumbs,
  FreshArticlesSidebar,
  TopCreatorsSidebar,
  AuthorBioCard,
  UpNextCard,
  QuickRecapCard
} from './ArticleComponents';

interface Comment {
  id: string;
  content: string;
  authorName?: string;
  authorAvatar?: string;
  createdAt: string;
  replies?: Comment[];
}

interface ArticleDetail {
  id: string;
  slug: string;
  title: string;
  contentHtml?: string;
  excerpt?: string;
  thumbnailUrl?: string;
  authorName?: string;
  authorAvatar?: string;
  authorBio?: string;
  authorId?: string;
  readTimeMinutes?: number;
  publishedAt?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  tags?: { name: string; slug: string }[];
  followersCount?: number;
  enableComments?: boolean;
  liked?: boolean;
  following?: boolean;
  comments?: Comment[];
}

export default function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { getToken, isSignedIn } = useAuth();
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [freshArticles, setFreshArticles] = useState<Post[]>([]);
  const [upNextArticle, setUpNextArticle] = useState<Post | null>(null);

  // For Top Creators Sidebar — extract from recent articles
  const [topCreators, setTopCreators] = useState<any[]>([]);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      setLoading(true);
      try {
        const token = isSignedIn ? await getToken() : null;
        const [res, sidebarRes, upNextRes] = await Promise.all([
          fetchArticleBySlug(slug, token ?? undefined),
          fetchPublicArticles({ page: 1, limit: 5 }),
          fetchPublicArticles({ page: 1, limit: 1, tag: 'jobs' })
        ]);

        const p = (res as any).post ?? res;
        setArticle({
          id: String(p.id),
          slug: p.slug,
          title: p.title,
          contentHtml: p.contentHtml,
          excerpt: p.excerpt,
          thumbnailUrl: p.thumbnailUrl,
          authorName: p.author ? `${p.author.first_name} ${p.author.last_name}`.trim() : undefined,
          authorAvatar: p.author?.avatar ?? undefined,
          authorBio: p.author?.current_position ?? undefined,
          authorId: String(p.authorId),
          readTimeMinutes: p.readTimeMinutes,
          publishedAt: p.publishedAt,
          viewCount: p.viewCount,
          likeCount: Number((res as any).likeCount ?? p.likeCount ?? 0),
          commentCount: p.commentCount,
          tags: p.postTerms?.map((pt: any) => ({ name: pt.term?.name ?? pt.term?.slug ?? '', slug: pt.term?.slug ?? '' })) ?? [],
          followersCount: (res as any).followersCount ?? 0,
          enableComments: p.enableComments,
          liked: (res as any).liked ?? false,
          following: (res as any).following ?? false,
          comments: ((res as any).comments ?? []).map((c: any) => ({
            id: String(c.id),
            content: c.content,
            authorName: c.user ? `${c.user.first_name} ${c.user.last_name}`.trim() : 'User',
            authorAvatar: c.user?.avatar ?? undefined,
            createdAt: c.createdOn,
          })),
        });

        setFreshArticles(sidebarRes.data || []);
        setUpNextArticle(upNextRes.data?.[0] || sidebarRes.data?.[1] || null);

        // Extract unique authors for Top Creators sidebar
        const allPosts = [...(sidebarRes.data || []), ...(upNextRes.data || [])];
        const authorMap = new Map<number, any>();
        for (const post of allPosts) {
          const a = (post as any).author;
          if (a && a.id && !authorMap.has(a.id)) {
            authorMap.set(a.id, {
              id: String(a.id),
              first_name: a.first_name || a.firstName || '',
              last_name: a.last_name || a.lastName || '',
              current_position: a.current_position || a.title || '',
              avatar: a.avatar || null,
              followersCount: 0,
            });
          }
        }
        setTopCreators(Array.from(authorMap.values()).slice(0, 5));

      } catch {/* no-op */ }
      setLoading(false);
    })();
  }, [slug, isSignedIn, getToken]);

  // ── SEO: update page title + meta description when article loads ──────
  useEffect(() => {
    if (!article) return;
    const prev = document.title;
    document.title = article.title ? `${article.title} | CareerPanda` : 'CareerPanda';
    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    const prevContent = metaDesc.content;
    metaDesc.content = article.excerpt?.slice(0, 160) ?? '';
    return () => {
      document.title = prev;
      if (metaDesc) metaDesc.content = prevContent;
    };
  }, [article]);

  const handleLike = async () => {
    if (!article || !isSignedIn) return;
    // Optimistic update — flip immediately so user sees instant feedback
    const wasLiked = article.liked;
    setArticle((a) => a ? { ...a, liked: !a.liked, likeCount: Number(a.likeCount ?? 0) + (a.liked ? -1 : 1) } : a);
    try {
      const token = await getToken();
      if (!token) throw new Error('no token');
      await toggleLike(Number(article.id), token, 'article');
    } catch {
      // Revert on failure
      setArticle((a) => a ? { ...a, liked: wasLiked, likeCount: Number(a.likeCount ?? 0) + (wasLiked ? 1 : -1) } : a);
    }
  };

  const handleComment = async () => {
    if (!article || !commentText.trim() || !isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    setSubmitting(true);
    try {
      const newComment = await addComment(Number(article.id), commentText, token, 'article');
      setArticle((a) => a ? {
        ...a,
        comments: [...(a.comments ?? []), {
          id: String((newComment as any).id),
          content: (newComment as any).content,
          authorName: (newComment as any).user ? `${(newComment as any).user.first_name} ${(newComment as any).user.last_name}`.trim() : 'You',
          createdAt: (newComment as any).createdOn ?? new Date().toISOString(),
        }],
        commentCount: (a.commentCount ?? 0) + 1,
      } : a);
      setCommentText('');
    } catch {/* no-op */ }
    setSubmitting(false);
  };

  const handleReply = async (parentId: string) => {
    if (!article || !replyText.trim() || !isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    setSubmitting(true);
    try {
      const newReply = await addComment(Number(article.id), replyText, token, 'article', Number(parentId));
      setArticle((a) => {
        if (!a) return a;
        const updatedComments = (a.comments ?? []).map((c) => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: [...(c.replies ?? []), {
                id: String((newReply as any).id),
                content: (newReply as any).content,
                authorName: (newReply as any).user ? `${(newReply as any).user.first_name} ${(newReply as any).user.last_name}`.trim() : 'You',
                createdAt: (newReply as any).createdOn ?? new Date().toISOString(),
              }],
            };
          }
          return c;
        });
        return { ...a, comments: updatedComments, commentCount: (a.commentCount ?? 0) + 1 };
      });
      setReplyText('');
      setReplyingTo(null);
    } catch {/* no-op */ }
    setSubmitting(false);
  };

  const handleFollow = async () => {
    if (!article?.authorId || !isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    await followAuthor(Number(article.authorId), token);
    setArticle((a) => {
      if (!a) return a;
      const wasFollowing = a.following ?? false;
      return { ...a, following: !wasFollowing, followersCount: (a.followersCount ?? 0) + (wasFollowing ? -1 : 1) };
    });
  };

  if (loading) return (
    <div className="min-h-screen bg-[#FDFCF6] flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-2 border-[#059669] border-t-transparent rounded-full" />
    </div>
  );

  if (!article) return (
    <div className="min-h-screen bg-[#FDFCF6] flex flex-col items-center justify-center text-gray-500">
      <p className="text-lg font-semibold mb-2">Article not found</p>
      <Link to="/resources/articles" className="text-[#059669] hover:underline text-sm">← Back to articles</Link>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FDFCF6]">
      <DashboardNavbar />

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Breadcrumbs */}
        <ArticleBreadcrumbs articleTitle={article.title} />

        {/* Header Section */}
        <div className="mb-10">
          <h1 className="text-4xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-6 max-w-5xl">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="text-gray-500 text-lg mb-8 max-w-3xl italic">
              {article.excerpt}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div className="flex items-center gap-3">
              <img
                src={article.authorAvatar || `https://ui-avatars.com/api/?name=${article.authorName}&background=random`}
                alt=""
                className="w-10 h-10 rounded-full object-cover"
              />
              <span className="font-bold text-gray-900 text-base">{article.authorName ?? 'CareerPanda'}</span>
            </div>

            <button
              onClick={handleFollow}
              className="px-5 py-1.5 bg-gray-900 text-white text-xs font-bold rounded-lg hover:bg-gray-800 transition"
            >
              {article.following ? 'Following' : 'Follow +'}
            </button>

            <div className="h-4 w-px bg-gray-300 mx-2" />

            <div className="flex items-center gap-6 text-gray-500 font-medium">
              <span className="flex items-center gap-2">
                <Clock size={16} className="text-[#059669]" /> {article.readTimeMinutes || 5} mins Read
              </span>
              <span>•</span>
              <span>{article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Feb 13, 2025'}</span>
            </div>
          </div>
        </div>

        {/* Hero Image */}
        {article.thumbnailUrl && (
          <div className="mb-16 rounded-[2.5rem] overflow-hidden shadow-2xl h-[400px] lg:h-[600px]">
            <img src={article.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-12 lg:gap-20">

          {/* Main Content */}
          <div className="min-w-0">
            {/* Quick Recap if available (mocked for demo if not in html) */}
            <QuickRecapCard items={[
              "Quality over Quantity: Sending 100 random applications is less effective than 10 tailored ones.",
              "The Burnout Factor: Blindly applying leads to frustration and exhaustion.",
              "Tailored Approach: Recruiters easily spot generic resumes and move on.",
              "Strategic Focus: Understand the role and company before hitting 'Apply'."
            ]} />

            <div className="prose prose-lg max-w-none text-gray-800 leading-relaxed space-y-8 prose-headings:font-extrabold prose-headings:text-gray-900 prose-p:mb-6">
              <div dangerouslySetInnerHTML={{ __html: article.contentHtml ?? '' }} />
            </div>

            {/* Author Bio at bottom */}
            <AuthorBioCard
              author={{
                id: article.authorId || '',
                first_name: article.authorName?.split(' ')[0] || 'Career',
                last_name: article.authorName?.split(' ')[1] || 'Panda',
                avatar: article.authorAvatar,
                current_position: article.authorBio,
                following: article.following
              }}
              onFollow={handleFollow}
            />

            {/* Up Next Section */}
            {upNextArticle && <UpNextCard post={upNextArticle} />}

            {/* Action Row & Comments */}
            <div className="mt-20 pt-10 border-t border-gray-100">
              <div className="flex items-center justify-between mb-12">
                <div className="flex items-center gap-8">
                  <button onClick={handleLike} className="flex items-center gap-2 group">
                    <div className={`p-3 rounded-full transition ${article.liked ? 'bg-red-50 text-red-500' : 'bg-gray-50 text-gray-400 group-hover:bg-red-50'}`}>
                      <Heart size={24} className={article.liked ? 'fill-red-500' : ''} />
                    </div>
                    <span className="font-bold text-lg text-gray-700">{article.likeCount ?? 0}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <div className="p-3 rounded-full bg-gray-50 text-gray-400">
                      <MessageCircle size={24} />
                    </div>
                    <span className="font-bold text-lg text-gray-700">{article.commentCount ?? 0}</span>
                  </div>
                </div>
                <button onClick={() => navigator.share?.({ title: article.title, url: window.location.href })} className="flex items-center gap-2 text-gray-500 font-bold hover:text-gray-900 transition">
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
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder="Share your thoughts..."
                          rows={4}
                          className="w-full border-2 border-gray-100 rounded-3xl px-6 py-4 text-gray-800 focus:outline-none focus:border-[#059669] transition bg-gray-50/50"
                        />
                        <button
                          onClick={handleComment}
                          disabled={submitting || !commentText.trim()}
                          className="mt-4 bg-[#059669] text-white px-8 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50 shadow-lg shadow-emerald-100 transition"
                        >
                          {submitting ? 'Posting...' : 'Post Comment'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gray-50 rounded-3xl p-8 border border-dashed border-gray-300 text-center">
                      <p className="text-gray-500 font-medium whitespace-pre-wrap">
                        <Link to="/login" className="text-[#059669] font-bold hover:underline">Sign in</Link> to join the conversation and leave a comment.
                      </p>
                    </div>
                  )}

                  <div className="space-y-6">
                    {article.comments?.map((c) => (
                      <div key={c.id} className="space-y-3">
                        <div className="flex gap-4 p-6 bg-white rounded-3xl border border-gray-100 shadow-sm">
                          <img
                            src={c.authorAvatar || `https://ui-avatars.com/api/?name=${c.authorName}&background=random`}
                            alt=""
                            className="w-12 h-12 rounded-full flex-shrink-0 object-cover"
                          />
                          <div className="flex-1">
                            <p className="font-bold text-gray-900 mb-1">{c.authorName ?? 'User'}</p>
                            <p className="text-gray-600 text-[15px] leading-relaxed">{c.content}</p>
                            {isSignedIn && (
                              <button
                                onClick={() => { setReplyingTo(replyingTo === c.id ? null : c.id); setReplyText(''); }}
                                className="mt-2 text-xs font-semibold text-[#059669] hover:underline"
                              >
                                {replyingTo === c.id ? 'Cancel' : 'Reply'}
                              </button>
                            )}
                            {replyingTo === c.id && (
                              <div className="mt-3">
                                <textarea
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  placeholder="Write a reply..."
                                  rows={2}
                                  className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                                <button
                                  onClick={() => handleReply(c.id)}
                                  disabled={submitting || !replyText.trim()}
                                  className="mt-2 bg-[#059669] text-white px-5 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 transition"
                                >
                                  {submitting ? 'Posting...' : 'Post Reply'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        {/* Replies */}
                        {c.replies && c.replies.length > 0 && (
                          <div className="ml-16 space-y-3">
                            {c.replies.map((r) => (
                              <div key={r.id} className="flex gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                <img
                                  src={r.authorAvatar || `https://ui-avatars.com/api/?name=${r.authorName}&background=random`}
                                  alt=""
                                  className="w-8 h-8 rounded-full flex-shrink-0 object-cover"
                                />
                                <div>
                                  <p className="font-bold text-gray-900 text-sm mb-0.5">{r.authorName ?? 'User'}</p>
                                  <p className="text-gray-600 text-sm leading-relaxed">{r.content}</p>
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

          {/* Sidebar Area */}
          <aside className="space-y-10">
            <FreshArticlesSidebar posts={freshArticles} />
            <TopCreatorsSidebar creators={topCreators} />

            {/* Promo / CTA */}
            <div className="bg-gradient-to-br from-[#059669] to-emerald-400 rounded-3xl p-8 text-white shadow-xl shadow-emerald-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />
              <h4 className="text-2xl font-extrabold mb-4 relative z-10">Elevate Your Career Path</h4>
              <p className="text-white/90 text-sm leading-relaxed mb-8 relative z-10">
                Get exclusive career strategies, resume reviews, and interview templates delivered to your inbox.
              </p>
              <button className="w-full bg-white text-[#059669] font-extrabold py-3 rounded-2xl hover:bg-gray-50 transition shadow-lg relative z-10">
                Join Premium
              </button>
            </div>
          </aside>

        </div>
      </div>
      <Footer />
    </div>
  );
}
