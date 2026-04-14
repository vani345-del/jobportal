import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { createPost, type CreatePostPayload } from '../../services/authorService';
import { uploadPostImage } from '../../services/cloudinaryService';
import { Home, ChevronRight } from 'lucide-react';
import EditorSidebar, { type SidebarData, type SubscriptionPlan } from '../../../../components/common/EditorSidebar';
import ArticleRichEditor from '../../../../components/common/ArticleRichEditor';
import ArticleReviewSubmissionModal from '../../../../components/common/ArticleReviewSubmissionModal';
import { useToast } from '../../../../context/ToastContext';

const CATEGORIES: { label: string; slug: string }[] = [
  { label: 'Jobs', slug: 'jobs-hiring' },
  { label: 'Trending Topics', slug: 'trending-topics' },
  { label: 'Career Guidance', slug: 'career-advice' },
  { label: 'Strategy', slug: 'strategy-growth' },
];



// ── Component ─────────────────────────────────────────────────────────────────
export default function CreatePost() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [enableComments, setEnableComments] = useState(true);
  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlan>('free');
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [error, setError] = useState('');

  // TinyMCE editor content
  const [contentHtml, setContentHtml] = useState('');

  // Auto-generate slug from title when slug is empty
  useEffect(() => {
    if (!slug && title) {
      setSlug(
        title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 200),
      );
    }
  }, [title]); // eslint-disable-line react-hooks/exhaustive-deps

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
      setThumbnailPreview(secureUrl);
    } catch (err: any) {
      setError(err.message ?? 'Image upload failed');
      setThumbnailPreview('');
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
    }
  };

  // ── Save / Publish ───────────────────────────────────────────────────────
  const handleSave = async (status: 'draft' | 'published') => {
    if (!title.trim()) { setError('Title is required'); return; }
    const token = await getToken();
    if (!token) return;
    setSaving(true); setSavingAction(status === 'published' ? 'publish' : 'draft'); setError('');
    try {
      const payload: CreatePostPayload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        postType: 'article',
        status,
        enableComments,
        subscriptionPlan,
        excerpt: excerpt.trim() || undefined,
        contentHtml,
        thumbnailUrl: thumbnailPreview || undefined,
        categorySlugs: categories,
        tagSlugs: tags,
      };
      await createPost(payload, token);
      if (status === 'published') {
        showToast('Article submitted for admin review.', 'success');
      } else {
        showToast('Draft saved successfully!', 'success');
      }
      navigate('/author/resources/posts');
    } catch (e: any) {
      const msg = e.response?.data?.message ?? 'Failed to save post';
      setError(msg);
      showToast(msg, 'error');
    }
    setSaving(false); setSavingAction(null);
  };

  const sidebarData: SidebarData = {
    title,
    slug,
    excerpt: excerpt,
    categories,
    tagSlugs: tags,
    thumbnailUrl: thumbnailPreview,
    status: 'draft',
    reviewStatus: 'none',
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
      case 'thumbnailUrl': setThumbnailPreview(value); break;
      case 'enableComments': setEnableComments(value); break;
      case 'subscriptionPlan': setSubscriptionPlan(value); break;
    }
  };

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
            <Link to="/author/resources/articles" className="hover:text-gray-600 transition">Article</Link>
            <ChevronRight size={12} />
            <span className="text-[#059669] font-semibold">create new one</span>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
        )}

        {/* Hero heading */}
        <div className="mb-6">
          <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 leading-tight">
            Every Article Begins With a Single Idea ...
          </h1>
          <p className="text-gray-500 text-sm mt-2">Share your thoughts, start writing, and let your ideas reach the world.</p>
        </div>

        {/* Two-column layout */}
        <div className="flex gap-6 flex-col lg:flex-row lg:items-stretch">

          {/* ── LEFT — TinyMCE Editor ──────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Article title */}
            <div className="bg-white rounded-xl shadow-sm px-6 py-4 mb-4 border border-gray-100">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter Your Article Title…"
                className="w-full text-2xl font-bold text-gray-800 placeholder-gray-300 bg-transparent focus:outline-none"
              />
            </div>

            {/* TinyMCE rich editor — grows to fill remaining height */}
            <div className="flex-1 min-h-0">
              <ArticleRichEditor
                initialValue=""
                onChange={setContentHtml}
                articleTitle={title}
              />
            </div>
          </div>

          {/* ── RIGHT — Post Settings ──────────────────────────── */}
          <div className="lg:w-[320px] shrink-0 w-full">
            <EditorSidebar
              data={sidebarData}
              thumbnailPreview={thumbnailPreview}
              uploading={uploading}
              saving={saving}
              savingAction={savingAction}
              postType="article"
              categories={CATEGORIES}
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

    </div>
  );
}
