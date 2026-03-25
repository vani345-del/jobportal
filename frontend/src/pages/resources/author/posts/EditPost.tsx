import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { updatePost, fetchAuthorPostById, fetchAuthorPosts } from '../../services/authorService';
import { uploadPostImage } from '../../services/cloudinaryService';
import type { Post } from '../../services/resourceService';
import {
  Home, ChevronRight, Image as ImageIcon,
  Bold, Italic, Underline, Link2, AlignLeft, AlignCenter,
  AlignRight, List, ListOrdered, Minus, Quote, Loader,
} from 'lucide-react';
import EditorSidebar, { type SidebarData } from "../../../../components/common/EditorSidebar";
import { useToast } from '../../../../context/ToastContext';

// ── Toolbar button ─────────────────────────────────────────────────────────────
function ToolBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition text-xs font-bold"
    >
      {children}
    </button>
  );
}

// Core categories only — additional custom categories can be added via the sidebar input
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
  const editorRef = useRef<HTMLDivElement>(null);

  const [post, setPost] = useState<Post | null>(null);
  const [title, setTitle] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [enableComments, setEnableComments] = useState(true);
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [insertingImage, setInsertingImage] = useState(false);
  const [error, setError] = useState('');

  const inlineImageRef = useRef<HTMLInputElement>(null);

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

        // Pre-populate categories vs tags using taxonomyCode from the API relation
        // Falls back to checking against the core CATEGORIES list if taxonomy not loaded
        const coreSlugs = new Set(CATEGORIES.map((c) => c.slug));
        const termCategories: string[] = [];
        const termTags: string[] = [];
        for (const pt of (found.postTerms ?? [])) {
          const slug = (pt.term as any)?.slug;
          if (!slug) continue;
          const txCode = (pt.term as any)?.taxonomy?.code;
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

  // ── Populate editor once post is loaded and loading is false ─────────────
  // useLayoutEffect ensures the DOM mutation runs synchronously after paint
  useLayoutEffect(() => {
    if (!loading && post && editorRef.current) {
      editorRef.current.innerHTML = post.contentHtml ?? '';
    }
  }, [loading, post]);

  // ── Editor helpers ───────────────────────────────────────────────────────
  const exec = useCallback((cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
  }, []);

  const insertHeading = useCallback((level: number) => {
    document.execCommand('formatBlock', false, `<h${level}>`);
  }, []);

  // ── Inline image insert ────────────────────────────────────────────────
  const handleInlineImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInsertingImage(true);
    try {
      const url = await uploadPostImage(file, title);
      editorRef.current?.focus();
      document.execCommand('insertHTML', false,
        `<img src="${url}" style="max-width:100%;border-radius:8px;margin:12px 0;display:block;" />`);
    } catch {
      setError('Inline image upload failed');
    }
    setInsertingImage(false);
    e.target.value = '';
  };
  // ── Cloudinary upload ────────────────────────────────────────────────────
  const sidebarData: SidebarData = {
    title,
    slug,
    excerpt,
    categories,
    tagSlugs: tags,
    thumbnailUrl,
    status: (post?.status || 'draft') as any,
    enableComments,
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
    if (!title.trim()) { setError('Title is required'); return; }
    const token = await getToken();
    if (!token || !postId) return;
    setSaving(true); setSavingAction(status === 'published' ? 'publish' : 'draft'); setError('');
    try {
      const contentHtml = editorRef.current?.innerHTML ?? '';
      await updatePost(Number(postId), {
        title: title.trim(),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim() || undefined,
        status,
        enableComments,
        contentHtml,
        thumbnailUrl: thumbnailUrl || undefined,
        categorySlugs: categories,
        tagSlugs: tags,
      }, token);
      if (status === 'published') {
        showToast('Post published successfully!', 'success');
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
  const isPublished = post?.status?.toLowerCase() === 'published';

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      {/* Full-page overlay while loading — editor stays in DOM so ref is always valid */}
      {loading && (
        <div className="fixed inset-0 z-50 bg-[#F3F1E4]/95 flex items-center justify-center">
          <Loader className="animate-spin text-[#059669]" size={36} />
        </div>
      )}

      <div className="max-w-[1400px] mx-auto px-6 lg:px-8 py-6">

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-5">
          <Link to="/author/resources/dashboard" className="hover:text-gray-600 transition">
            <Home size={13} />
          </Link>
          <ChevronRight size={12} />
          <Link to="/author/resources/posts" className="hover:text-gray-600 transition">Content Library</Link>
          <ChevronRight size={12} />
          <span className="text-[#059669] font-medium">Edit Post</span>
        </div>

        {/* Hero */}
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{postTypeLabel}</h1>
            {post && (
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isPublished ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                }`}>
                {isPublished ? 'Published' : 'Draft'}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Update your content and republish when ready</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-xl text-sm border border-red-200">{error}</div>
        )}

        <div className="flex flex-col lg:flex-row gap-6 items-stretch">

          {/* ── LEFT — Editor ──────────────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden flex-1 flex flex-col">

              {/* Title */}
              <div className="px-6 pt-6 pb-4 border-b border-gray-100">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Post title…"
                  className="w-full text-2xl font-bold text-gray-900 placeholder-gray-300 focus:outline-none bg-transparent"
                />
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-0.5 px-4 py-2 border-b border-gray-100 bg-gray-50">
                <ToolBtn title="Heading 1" onClick={() => insertHeading(1)}>H<sub>1</sub></ToolBtn>
                <ToolBtn title="Heading 2" onClick={() => insertHeading(2)}>H<sub>2</sub></ToolBtn>
                <ToolBtn title="Heading 3" onClick={() => insertHeading(3)}>H<sub>3</sub></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Bold" onClick={() => exec('bold')}      ><Bold size={13} /></ToolBtn>
                <ToolBtn title="Italic" onClick={() => exec('italic')}    ><Italic size={13} /></ToolBtn>
                <ToolBtn title="Underline" onClick={() => exec('underline')} ><Underline size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Bullet list" onClick={() => exec('insertUnorderedList')}><List size={13} /></ToolBtn>
                <ToolBtn title="Ordered list" onClick={() => exec('insertOrderedList')}  ><ListOrdered size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Align left" onClick={() => exec('justifyLeft')}  ><AlignLeft size={13} /></ToolBtn>
                <ToolBtn title="Align center" onClick={() => exec('justifyCenter')}><AlignCenter size={13} /></ToolBtn>
                <ToolBtn title="Align right" onClick={() => exec('justifyRight')} ><AlignRight size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Blockquote" onClick={() => exec('formatBlock', '<blockquote>')}><Quote size={13} /></ToolBtn>
                <ToolBtn title="Divider" onClick={() => exec('insertHorizontalRule')}    ><Minus size={13} /></ToolBtn>
                <ToolBtn title="Link" onClick={() => {
                  const sel = window.getSelection();
                  const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
                  const url = prompt('URL:');
                  if (url && range) {
                    editorRef.current?.focus();
                    sel?.removeAllRanges();
                    sel?.addRange(range);
                    document.execCommand('createLink', false, url);
                  }
                }}><Link2 size={13} /></ToolBtn>
                <ToolBtn title="Insert image" onClick={() => inlineImageRef.current?.click()}>
                  {insertingImage
                    ? <svg className="animate-spin" width={13} height={13} viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>
                    : <ImageIcon size={13} />}
                </ToolBtn>
                <input ref={inlineImageRef} type="file" accept="image/*" className="hidden" onChange={handleInlineImage} />
              </div>

              {/* Editor body */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Start writing your content…"
                className="flex-1 px-6 py-5 text-gray-800 text-[15px] leading-7 focus:outline-none [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-5 [&_h1]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#059669]/40 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_a]:text-[#059669] [&_a]:underline empty:before:content-[attr(data-placeholder)] empty:before:text-gray-300"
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
              onChange={handleSidebarChange}
              onPublish={() => handleSave('published')}
              onSaveDraft={() => handleSave('draft')}
              onFileChange={handleFileChange}
            />
          </div>

        </div>
      </div>
    </div>
  );
}
