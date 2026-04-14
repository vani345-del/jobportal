import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { updatePost, fetchAuthorPostById, fetchAuthorPosts } from '../../services/authorService';
import { uploadPostImage } from '../../services/cloudinaryService';
import type { Post } from '../../services/resourceService';
import { Home, ChevronRight, Loader } from 'lucide-react';
import EditorSidebar, { type SidebarData, type SubscriptionPlan } from '../../../../components/common/EditorSidebar';
import ArticleRichEditor from '../../../../components/common/ArticleRichEditor';
import ArticleReviewSubmissionModal from '../../../../components/common/ArticleReviewSubmissionModal';
import { useToast } from '../../../../context/ToastContext';

/** Strip custom editor UI artifacts (old contentEditable toolbar chrome) before loading into TinyMCE */
function stripEditorUI(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.querySelectorAll('[data-media-header], [data-delete-btn]').forEach((el) => el.remove());
  doc.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  return doc.body.innerHTML;
}


const CATEGORIES: { label: string; slug: string }[] = [
  { label: 'Jobs', slug: 'jobs-hiring' },
  { label: 'Trending Topics', slug: 'trending-topics' },
  { label: 'Career Guidance', slug: 'career-advice' },
  { label: 'Strategy', slug: 'strategy-growth' },
];

const POST_TYPE_LABEL: Record<string, string> = {
  article: 'Edit Article',
  ranking: 'Edit Ranking',
  interview: 'Edit Interview Question',
};


export default function EditPost() {
  const { getToken } = useAuth();
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [post, setPost] = useState<Post | null>(null);
  const [title, setTitle] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [enableComments, setEnableComments] = useState(true);
  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlan>('free');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [error, setError] = useState('');

  const normalizedReviewStatus = String(post?.reviewStatus || 'none').toLowerCase();
  const isReviewLocked = normalizedReviewStatus === 'in_review' || normalizedReviewStatus === 'rejected';

  // TinyMCE editor — initial HTML (set once when post loads)
  const [initialHtml, setInitialHtml] = useState('');
  // Current editor content (updated on every change)
  const [contentHtml, setContentHtml] = useState('');

  // ── Load existing post ───────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || !postId || cancelled) return;
      try {
        let found: Post | undefined;
        try {
          found = await fetchAuthorPostById(Number(postId), token);
        } catch {
          const res = await fetchAuthorPosts({ page: 1, limit: 200 }, token);
          found = res.data.find((p) => p.id === Number(postId));
        }
        if (!found) throw new Error('Post not found');
        if (cancelled) return;

        setPost(found);
        setTitle(found.title ?? '');
        setExcerpt(found.excerpt ?? '');
        setSlug(found.slug ?? '');
        setThumbnailUrl(found.thumbnailUrl ?? '');
        setThumbnailPreview(found.thumbnailUrl ?? '');
        setEnableComments(found.enableComments ?? true);
        setSubscriptionPlan((found.subscriptionPlan ?? 'free') as SubscriptionPlan);
        // Pre-populate categories vs tags using taxonomyCode from the API relation
        // Falls back to checking against the core CATEGORIES list if taxonomy not loaded
        const coreSlugs = new Set(CATEGORIES.map((c) => c.slug));
        const termCategories: string[] = [];
        const termTags: string[] = [];
        for (const pt of (found.postTerms ?? [])) {
          const slug = (pt.term as any)?.slug;
          if (!slug) continue;
          const txCode = (pt.term as any)?.taxonomy?.code
            ?? (pt.term as any)?.taxonomyCode
            ?? (pt.term as any)?.taxonomy?.taxonomyCode;
          if (txCode === 'category' || (!txCode && coreSlugs.has(slug))) {
            termCategories.push(slug);
          } else {
            termTags.push(slug);
          }
        }
        setCategories(termCategories);
        setTags(termTags);

      } catch (e: any) {
        if (!cancelled) setError(e.response?.data?.message ?? e.message ?? 'Failed to load post');
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [getToken, postId]);

  // ── Set editor initial content once post loads ───────────────────────────
  useEffect(() => {
    if (!loading && post) {
      const clean = stripEditorUI(post.contentHtml ?? '');
      setInitialHtml(clean);
      setContentHtml(clean);
    }
  }, [loading, post]);

  // ── Sidebar data ────────────────────────────────────────────────────────
  const sidebarData: SidebarData = {
    title,
    slug,
    excerpt,
    categories,
    tagSlugs: tags,
    thumbnailUrl,
    status: (post?.status || 'draft') as any,
    reviewStatus: (post?.reviewStatus || 'none') as any,
    enableComments,
    subscriptionPlan,
  };

  const handleSidebarChange = (field: keyof SidebarData, value: any) => {
    switch (field) {
      case 'title': setTitle(value); break;
      case 'slug': setSlug(value); break;
      case 'excerpt': setExcerpt(value); break;
      case 'categories': setCategories(value); break;
      case 'tagSlugs': setTags(value); break;
      case 'thumbnailUrl': {
        setThumbnailUrl(value);
        setThumbnailPreview(value);
        break;
      }
      case 'enableComments': setEnableComments(value); break;
      case 'subscriptionPlan': setSubscriptionPlan(value); break;
    }
  };

  // ── Cloudinary upload ────────────────────────────────────────────────────
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localPreview = URL.createObjectURL(file);
    setThumbnailPreview(localPreview);
    setUploading(true);
    setError('');

    try {
      const secureUrl = await uploadPostImage(file, title);
      setThumbnailUrl(secureUrl);
      setThumbnailPreview(secureUrl);
    } catch (err: any) {
      setError(err.message ?? 'Image upload failed');
      setThumbnailPreview('');
      setThumbnailUrl('');
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
    }
  };

  // ── Save / Publish ───────────────────────────────────────────────────────
  const handleSave = async (status: 'draft' | 'published') => {
    if (isReviewLocked) {
      const message = 'This article is read-only while review is pending or rejected.';
      setError(message);
      showToast(message, 'error');
      return;
    }

    if (!title.trim()) { setError('Title is required'); return; }
    const token = await getToken();
    if (!token || !postId) return;
    setSaving(true); setSavingAction(status === 'published' ? 'publish' : 'draft'); setError('');
    try {
      await updatePost(Number(postId), {
        title: title.trim(),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim() || undefined,
        status,
        enableComments,
        subscriptionPlan,
        contentHtml,
        thumbnailUrl: thumbnailUrl || undefined,
        categorySlugs: categories,
        tagSlugs: tags,
      }, token);
      if (status === 'published') {
        showToast('Article submitted for admin review.', 'success');
      } else {
        showToast('Draft saved successfully!', 'success');
      }
      navigate('/author/resources/posts');
    } catch (e: any) {
      const msg = e.response?.data?.message ?? e.message ?? 'Failed to save';
      setError(msg);
      showToast(msg, 'error');
    }
    setSaving(false); setSavingAction(null);
  };

  // ── Loading / not found ──────────────────────────────────────────────────
  if (!loading && !post) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="max-w-xl mx-auto text-center py-32">
          <p className="text-gray-500 text-lg mb-3">{error || 'Post not found'}</p>
          <button onClick={() => navigate('/author/resources/posts')}
            className="text-[#059669] underline text-sm">Back to Content Library</button>
        </div>
      </div>
    );
  }

  const postTypeLabel = POST_TYPE_LABEL[post?.postType ?? 'article'] ?? 'Edit Post';
  const statusBadgeConfig = (() => {
    if (normalizedReviewStatus === 'in_review') {
      return { label: 'In Review', className: 'bg-amber-100 text-amber-700' };
    }

    if (normalizedReviewStatus === 'rejected') {
      return { label: 'Rejected', className: 'bg-rose-100 text-rose-700' };
    }

    if (normalizedReviewStatus === 'approved') {
      return { label: 'Approved', className: 'bg-emerald-100 text-emerald-700' };
    }

    return post?.status?.toLowerCase() === 'published'
      ? { label: 'Published', className: 'bg-green-100 text-green-700' }
      : { label: 'Draft', className: 'bg-yellow-100 text-yellow-700' };
  })();

  // ── Loading state ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
        <Loader className="animate-spin text-[#059669]" size={36} />
      </div>
    );
  }

  // ── Not found ────────────────────────────────────────────────────────────
  if (!post) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="max-w-xl mx-auto text-center py-32">
          <p className="text-gray-500 text-lg mb-3">{error || 'Post not found'}</p>
          <button onClick={() => navigate('/author/resources/posts')}
            className="text-[#059669] underline text-sm">Back to Content Library</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-[1400px] mx-auto px-6 lg:px-8 py-6">

        {/* Breadcrumb */}
        <div className="flex items-center mb-5">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Link to="/author/resources/dashboard" className="hover:text-gray-600 transition">
              <Home size={13} />
            </Link>
            <ChevronRight size={12} />
            <Link to="/author/resources/posts" className="hover:text-gray-600 transition">Content Library</Link>
            <ChevronRight size={12} />
            <span className="text-[#059669] font-medium">Edit Post</span>
          </div>
        </div>

        {/* Hero */}
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{postTypeLabel}</h1>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeConfig.className}`}>
              {statusBadgeConfig.label}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {isReviewLocked
              ? 'This article is currently read-only until moderation status changes.'
              : 'Update your content and submit for publishing when ready.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-xl text-sm border border-red-200">{error}</div>
        )}

        <div className="flex flex-col lg:flex-row gap-6 lg:items-stretch">

          {/* ── LEFT — Editor ──────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col gap-4">

            {/* Title card */}
            <div className="bg-white rounded-2xl shadow-sm px-6 py-4">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Post title…"
                disabled={isReviewLocked}
                className="w-full text-2xl font-bold text-gray-900 placeholder-gray-300 focus:outline-none bg-transparent"
              />
            </div>

            {/* TinyMCE editor — grows to fill remaining height */}
            <div className="flex-1 min-h-0">
              <ArticleRichEditor
                key={post?.id}
                initialValue={initialHtml}
                onChange={setContentHtml}
                articleTitle={title}
                disabled={isReviewLocked}
              />
            </div>
          </div>

          <div className="lg:w-[320px] shrink-0 w-full">
            <EditorSidebar
              data={sidebarData}
              thumbnailPreview={thumbnailPreview}
              uploading={uploading}
              saving={saving}
              savingAction={savingAction}
              isEditing={true}
              postType="article"
              categories={CATEGORIES}
              reviewLocked={isReviewLocked}
              onChange={handleSidebarChange}
              onPublish={() => setShowReviewModal(true)}
              onSaveDraft={() => handleSave('draft')}
              onFileChange={handleFileChange}
            />
          </div>

        </div>
      </div>

      <ArticleReviewSubmissionModal
        open={showReviewModal}
        loading={savingAction === 'publish' && saving}
        onClose={() => {
          if (!saving) setShowReviewModal(false);
        }}
        onConfirm={() => {
          setShowReviewModal(false);
          void handleSave('published');
        }}
      />

      {/* end */}
    </div>
  );
}
