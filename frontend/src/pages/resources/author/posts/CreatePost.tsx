import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { createPost, type CreatePostPayload } from '../../services/authorService';
import { uploadPostImage } from '../../services/cloudinaryService';
import {
  Home, ChevronRight, Image as ImageIcon,
  Bold, Italic, Underline, Link2, AlignLeft, AlignCenter,
  AlignRight, List, ListOrdered, Minus, Quote,
} from 'lucide-react';
import EditorSidebar, { type SidebarData } from '../../../../components/common/EditorSidebar';
import { useToast } from '../../../../context/ToastContext';

// ── Toolbar button ────────────────────────────────────────────────────────────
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

// ── Component ─────────────────────────────────────────────────────────────────
export default function CreatePost() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const editorRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [enableComments, setEnableComments] = useState(true);
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [insertingImage, setInsertingImage] = useState(false);
  const [error, setError] = useState('');

  const inlineImageRef = useRef<HTMLInputElement>(null);

  // Auto-generate slug from title when slug is empty
  useEffect(() => {
    if (!slug && title) {
      setSlug(
        title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 200),
      );
    }
  }, [title]);

  // ── Editor helpers ───────────────────────────────────────────────────────
  const exec = useCallback((cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
  }, []);

  const insertHeading = useCallback((level: number) => {
    document.execCommand('formatBlock', false, `<h${level}>`);
  }, []);

  // ── Inline image insert ──────────────────────────────────────────────────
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

  // ── Save ────────────────────────────────────────────────────────────────
  const handleSave = async (status: 'draft' | 'published') => {
    if (!title.trim()) { setError('Title is required'); return; }
    const token = await getToken();
    if (!token) return;
    setSaving(true); setSavingAction(status === 'published' ? 'publish' : 'draft'); setError('');
    try {
      const contentHtml = editorRef.current?.innerHTML ?? '';
      const payload: CreatePostPayload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        postType: 'article',
        status,
        enableComments,
        excerpt: excerpt.trim() || undefined,
        contentHtml,
        thumbnailUrl: thumbnailPreview || undefined,
        categorySlugs: categories,
        tagSlugs: tags,
      };
      await createPost(payload, token);
      if (status === 'published') {
        showToast('Post published successfully!', 'success');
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
    enableComments,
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
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-[1400px] mx-auto px-6 lg:px-8 py-6">

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-5">
          <Link to="/author/resources/dashboard" className="hover:text-gray-600 transition">
            <Home size={13} />
          </Link>
          <ChevronRight size={12} />
          <Link to="/author/resources/articles" className="hover:text-gray-600 transition">Article</Link>
          <ChevronRight size={12} />
          <span className="text-[#059669] font-semibold">create new one</span>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
        )}

        {/* Hero heading */}
        <div className="mb-6">
          <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 leading-tight">
            Every Article Begins With a<br />Single Idea ...
          </h1>
          <p className="text-gray-500 text-sm mt-2">Share your thoughts, start writing, and let your ideas reach the world.</p>
        </div>

        {/* Two-column layout */}
        <div className="flex gap-6 flex-col lg:flex-row items-stretch">

          {/* ── LEFT — Editor ─────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="bg-white rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">

              {/* Toolbar */}
              <div className="flex items-center flex-wrap gap-0.5 px-3 py-2.5 border-b border-gray-100 bg-gray-50/70">
                <ToolBtn title="Heading 1" onClick={() => insertHeading(1)}>H<sub>1</sub></ToolBtn>
                <ToolBtn title="Heading 2" onClick={() => insertHeading(2)}>H<sub>2</sub></ToolBtn>
                <ToolBtn title="Heading 3" onClick={() => insertHeading(3)}>H<sub>3</sub></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Bold" onClick={() => exec('bold')}      ><Bold size={13} /></ToolBtn>
                <ToolBtn title="Italic" onClick={() => exec('italic')}    ><Italic size={13} /></ToolBtn>
                <ToolBtn title="Underline" onClick={() => exec('underline')} ><Underline size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Unordered list" onClick={() => exec('insertUnorderedList')}><List size={13} /></ToolBtn>
                <ToolBtn title="Ordered list" onClick={() => exec('insertOrderedList')}  ><ListOrdered size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Align left" onClick={() => exec('justifyLeft')}  ><AlignLeft size={13} /></ToolBtn>
                <ToolBtn title="Align center" onClick={() => exec('justifyCenter')}><AlignCenter size={13} /></ToolBtn>
                <ToolBtn title="Align right" onClick={() => exec('justifyRight')} ><AlignRight size={13} /></ToolBtn>
                <div className="w-px h-5 bg-gray-200 mx-1" />
                <ToolBtn title="Blockquote" onClick={() => exec('formatBlock', '<blockquote>')}><Quote size={13} /></ToolBtn>
                <ToolBtn title="Horizontal rule" onClick={() => exec('insertHorizontalRule')}     ><Minus size={13} /></ToolBtn>
                <ToolBtn title="Insert link" onClick={() => {
                  const sel = window.getSelection();
                  const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
                  const url = window.prompt('Enter URL:');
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

              {/* Title input */}
              <div className="px-6 pt-6 pb-3 border-b border-gray-50">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter Your Title…."
                  className="w-full text-2xl font-bold text-gray-800 placeholder-gray-300 bg-transparent focus:outline-none"
                />
              </div>

              {/* ContentEditable body */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Share your thoughts, start writing, and let your ideas reach the world......"
                className="
                  flex-1 px-6 py-5 text-sm text-gray-700 leading-relaxed
                  focus:outline-none
                  [&:empty]:before:content-[attr(data-placeholder)]
                  [&:empty]:before:text-gray-300
                  [&:empty]:before:pointer-events-none
                  [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mt-4 [&_h1]:mb-2
                  [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-3 [&_h2]:mb-2
                  [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1
                  [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-500 [&_blockquote]:my-3
                  [&_a]:text-blue-600 [&_a]:underline
                  [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2
                  [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2
                  [&_li]:mb-1
                "
                style={{ wordBreak: 'break-word' }}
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
