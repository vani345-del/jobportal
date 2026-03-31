import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import {
  createRanking, updateRanking, upsertRankingItems,
  fetchAuthorRankingById,
  type CreateRankingPayload, type RankingItemPayload,
} from '../../services/authorService';
import { uploadPostVideo, uploadPostFile } from '../../services/cloudinaryService';
import {
  GripVertical, ArrowUp, ArrowDown, X, Search,
  Plus, Building2, Loader, FileText,
} from 'lucide-react';
import EditorSidebar, { type SidebarData } from '../../../../components/common/EditorSidebar';
import { useToast } from '../../../../context/ToastContext';

// Ranking-specific core categories
const CATEGORIES: { label: string; slug: string }[] = [
  { label: 'Technology', slug: 'technology' },
  { label: 'Immigration', slug: 'immigration' },
  { label: 'Consultation', slug: 'consultation' },
  { label: 'Workspace Culture', slug: 'workspace-culture' },
];

// -- Types ---------------------------------------------------------------------

interface CompanyResult {
  id: number;
  company_name: string;
  logo_url: string;
  industry: string;
  company_type: string;
  company_size: number;
}

interface DraftItem {
  id: string;
  position: number;
  companyId?: number;
  companyName: string;
  companyLogoUrl: string;
  industry: string;
  companySize?: number;
  note: string;
  badge: string;
}

// -- Helpers --------------------------------------------------------------------

// -- Component ------------------------------------------------------------------

export default function RankingBuilder() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const { postId } = useParams<{ postId?: string }>();
  const editId = postId ? Number(postId) : null;
  const { showToast } = useToast();

  const [form, setForm] = useState<CreateRankingPayload & { authorId?: number }>({
    title: '',
    listYear: new Date().getFullYear(),
    status: 'draft',
    enableComments: true,
    subscriptionPlan: 'free',
    excerpt: '',
    thumbnailUrl: '',
    slug: '',
    authorId: undefined,
    categorySlugs: ['rankings'],
  });

  const [tags, setTags] = useState<string[]>([]);

  const [items, setItems] = useState<DraftItem[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [companyResults, setCompanyResults] = useState<CompanyResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [error, setError] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(!!editId);
  const [_insertingVideo, setInsertingVideo] = useState(false);
  const [_insertingFile, _setInsertingFile] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfLabel, setPdfLabel] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [_attachmentModalOpen, setAttachmentModalOpen] = useState(false);
  const [loadedRankingContent, setLoadedRankingContent] = useState<string>('');

  const contentEditorRef = useRef<HTMLDivElement>(null);
  const _inlineVideoRef = useRef<HTMLInputElement>(null);
  const _inlineFileRef = useRef<HTMLInputElement>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const setF = (k: keyof CreateRankingPayload, v: any) =>
    setForm((f) => ({ ...f, [k]: v }));

  // Auto-generate slug from title (only when slug is still empty � i.e. new ranking)
  useEffect(() => {
    if (!form.slug && form.title) {
      setF('slug',
        form.title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 160),
      );
    }
  }, [form.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // -- Load existing data in edit mode ------------------------------------------
  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const { post, items: existingItems } = await fetchAuthorRankingById(editId, token);
        setForm({
          title: post.title ?? '',
          slug: post.slug ?? '',
          excerpt: post.excerpt ?? '',
          thumbnailUrl: post.thumbnailUrl ?? '',
          status: (post.status?.toLowerCase() as any) ?? 'draft',
          enableComments: post.enableComments ?? true,
          subscriptionPlan: (post as any).subscriptionPlan ?? 'free',
          listYear: post.listPosts?.[0]?.listYear ?? new Date().getFullYear(),
          scope: post.listPosts?.[0]?.scope ?? '',
        });
        if (post.thumbnailUrl) setThumbnailPreview(post.thumbnailUrl);
        if ((post as any).pdfUrl) { setPdfUrl((post as any).pdfUrl); setPdfFileName((post as any).pdfUrl.split('/').pop() || 'PDF'); }
        if ((post as any).pdfLabel) setPdfLabel((post as any).pdfLabel);

        // Store contentHtml to be applied after the editor mounts (via useLayoutEffect)
        if (post.contentHtml) {
          setLoadedRankingContent(post.contentHtml);
        }

        // Separate terms into categories and tags using taxonomy.code; fall back to hardcoded list
        const coreSlugsSet = new Set(CATEGORIES.map(c => c.slug));
        const loadedCategories: string[] = [];
        const loadedTags: string[] = [];
        for (const pt of (post.postTerms ?? [])) {
          const slug = (pt.term as any)?.slug;
          if (!slug) continue;
          const txCode = (pt.term as any)?.taxonomy?.code;
          if (txCode === 'category' || (!txCode && coreSlugsSet.has(slug))) {
            loadedCategories.push(slug);
          } else {
            loadedTags.push(slug);
          }
        }
        setF('categorySlugs', loadedCategories);
        setTags(loadedTags);
        setItems(
          existingItems.map((item: any) => ({
            id: crypto.randomUUID(),
            position: item.position,
            companyId: item.companyId ? Number(item.companyId) : undefined,
            companyName: item.label ?? '',
            companyLogoUrl: item.snapshot?.logoUrl ?? '',
            industry: '',
            note: item.subtitle ?? '',
            badge: item.snapshot?.badge ?? '',
          })),
        );
      } catch (e: any) {
        setError(e.response?.data?.message ?? 'Failed to load ranking');
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [editId, getToken]);

  // -- Populate contentEditable editor once edit data has loaded ----------------
  useLayoutEffect(() => {
    if (!loadingEdit && loadedRankingContent && contentEditorRef.current) {
      contentEditorRef.current.innerHTML = loadedRankingContent;
    }
  }, [loadingEdit, loadedRankingContent]);

  // -- Close dropdown on outside click ------------------------------------------
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        // Also check if click is inside the portal dropdown
        const portalDropdown = document.getElementById('ranking-company-dropdown');
        if (portalDropdown && portalDropdown.contains(e.target as Node)) return;
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Calculate dropdown position from the search input
  const updateDropdownPosition = useCallback(() => {
    if (searchInputRef.current) {
      const rect = searchInputRef.current.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 6,
        left: rect.left,
        width: rect.width,
      });
    }
  }, []);

  // -- Debounced company search --------------------------------------------------
  const doSearch = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) { setCompanyResults([]); setShowDropdown(false); return; }
    setSearching(true);
    try {
      const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
      const url = `${baseUrl}/api/companies/search/simple?keyword=${encodeURIComponent(q.trim())}&limit=8`;
      const res = await axios.get(url);
      const results = Array.isArray(res.data?.data) ? res.data.data : [];
      setCompanyResults(results);
      if (results.length > 0) {
        updateDropdownPosition();
        setShowDropdown(true);
      } else {
        setShowDropdown(false);
      }
    } catch (err) {
      console.error('[RankingBuilder] Company search failed:', err);
      setCompanyResults([]);
      setShowDropdown(false);
    }
    setSearching(false);
  }, [updateDropdownPosition]);

  const handleSearchChange = (val: string) => {
    setCompanySearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim() || val.trim().length < 2) { setShowDropdown(false); setCompanyResults([]); return; }
    debounceRef.current = setTimeout(() => doSearch(val), 250);
  };

  const sidebarData: SidebarData = {
    title: form.title || '',
    slug: form.slug || '',
    excerpt: form.excerpt || '',
    categories: form.categorySlugs || [],
    tagSlugs: tags,
    thumbnailUrl: form.thumbnailUrl || '',
    status: form.status as any,
    enableComments: !!form.enableComments,
    subscriptionPlan: form.subscriptionPlan ?? 'free',
  };

  const handleSidebarChange = (field: keyof SidebarData, value: any) => {
    if (field === 'categories') {
      setF('categorySlugs', value);
      return;
    }
    if (field === 'tagSlugs') {
      setTags(value);
      return;
    }
    if (field === 'subscriptionPlan') {
      setF('subscriptionPlan', value);
      return;
    }
    setForm((prev) => ({ ...prev, [field]: value }));
  };
  const addCompanyFromResult = (c: CompanyResult) => {
    if (items.some((i) => i.companyId === c.id)) {
      setShowDropdown(false);
      setCompanySearch('');
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        position: prev.length + 1,
        companyId: c.id,
        companyName: c.company_name,
        companyLogoUrl: c.logo_url ?? '',
        industry: c.industry ?? '',
        companySize: c.company_size,
        note: c.industry ?? '',
        badge: '',
      },
    ]);
    setCompanySearch('');
    setShowDropdown(false);
    setCompanyResults([]);
  };

  const removeItem = (id: string) =>
    setItems((prev) =>
      prev.filter((i) => i.id !== id).map((item, idx) => ({ ...item, position: idx + 1 })),
    );

  const moveItem = (id: string, dir: 'up' | 'down') => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      if (idx === -1) return prev;
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return next.map((item, i) => ({ ...item, position: i + 1 }));
    });
  };

  const updateItem = (id: string, field: keyof DraftItem, value: string) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, [field]: value } : i)));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localPreview = URL.createObjectURL(file);
    setThumbnailPreview(localPreview);
    setUploading(true);
    setError('');
    try {
      const { uploadPostImage } = await import('../../services/cloudinaryService');
      const secureUrl = await uploadPostImage(file, form.title || 'ranking');
      setF('thumbnailUrl', secureUrl);
      setThumbnailPreview(secureUrl);
    } catch (err: any) {
      setError(err.message ?? 'Image upload failed');
      setThumbnailPreview('');
      setF('thumbnailUrl', '');
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
    }
  };

  const _handleInlineVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInsertingVideo(true);
    showToast('Uploading video…', 'info');
    try {
      const url = await uploadPostVideo(file, form.title);
      contentEditorRef.current?.focus();
      document.execCommand('insertHTML', false,
        `<video controls src="${url}" style="max-width:100%;width:100%;border-radius:8px;margin:12px 0;display:block;">Your browser does not support the video tag.</video>`);
      showToast('Video inserted successfully!', 'success');
    } catch {
      setError('Video upload failed');
      showToast('Video upload failed', 'error');
    }
    setInsertingVideo(false);
    e.target.value = '';
  };

  const _handleInlineFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Uploading file…', 'info');
    try {
      const { downloadUrl, filename } = await uploadPostFile(file, form.title);
      const escapedName = filename.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      contentEditorRef.current?.focus();
      document.execCommand('insertHTML', false,
        `<div data-type="attachment" contenteditable="false" style="display:flex;align-items:center;gap:12px;padding:14px 18px;background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:10px;margin:14px 0;"><svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='#059669' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/><line x1='16' y1='13' x2='8' y2='13'/><line x1='16' y1='17' x2='8' y2='17'/><polyline points='10 9 9 9 8 9'/></svg><span style="font-size:13px;font-weight:600;color:#374151;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapedName}</span><a href="${downloadUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:5px;padding:7px 15px;background:#059669;color:white;border-radius:7px;font-size:12px;font-weight:700;text-decoration:none;flex-shrink:0;">&#8595; Download</a></div>`);
      showToast('File attached successfully!', 'success');
    } catch {
      setError('File upload failed');
      showToast('File upload failed', 'error');
    }
    e.target.value = '';
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    showToast('Uploading PDF…', 'info');
    try {
      const { downloadUrl, filename } = await uploadPostFile(file, form.title || 'guide');
      setPdfUrl(downloadUrl);
      setPdfFileName(filename);
      showToast('PDF uploaded successfully!', 'success');
    } catch {
      showToast('PDF upload failed', 'error');
    }
    setUploadingPdf(false);
    e.target.value = '';
  };

  const handlePublish = async (status: 'draft' | 'published') => {
    if (!form.title.trim()) { setError('Title is required'); return; }
    const token = await getToken();
    if (!token) return;
    setSaving(true);
    setSavingAction(status === 'published' ? 'publish' : 'draft');
    setError('');
    try {
      const contentHtml = loadedRankingContent;
      const post = editId
        ? await updateRanking(editId, { ...form, status, contentHtml: contentHtml || undefined, categorySlugs: form.categorySlugs || [], tagSlugs: tags, pdfUrl: pdfUrl || undefined, pdfLabel: pdfLabel.trim() || undefined }, token)
        : await createRanking({ ...form, status, contentHtml: contentHtml || undefined, categorySlugs: form.categorySlugs || [], tagSlugs: tags, pdfUrl: pdfUrl || undefined, pdfLabel: pdfLabel.trim() || undefined }, token);
      if (items.length > 0) {
        const payload: RankingItemPayload[] = items.map((item) => ({
          postId: post.id,
          position: item.position,
          companyId: item.companyId,
          label: item.companyName || undefined,
          subtitle: item.note || undefined,
          snapshot: (item.companyLogoUrl || item.badge)
            ? { logoUrl: item.companyLogoUrl, badge: item.badge }
            : undefined,
        }));
        await upsertRankingItems(post.id, payload, token);
      }
      if (status === 'published') {
        showToast('Ranking published successfully!', 'success');
        navigate('/author/resources/posts');
      } else {
        showToast('Ranking saved as draft.', 'success');
        navigate('/author/resources/posts');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message ?? 'Failed to save ranking';
      setError(msg);
      showToast(msg, 'error');
    }
    setSaving(false);
    setSavingAction(null);
  };

  if (loadingEdit) {
    return (
      <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
        <Loader className="animate-spin text-[#059669]" size={36} />
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <span className="hover:text-gray-800 cursor-pointer" onClick={() => navigate(-1)}>
            Ranking Builder
          </span>
          <span>/</span>
          <span className="text-gray-800 font-medium">{editId ? 'edit ranking' : 'create new one'}</span>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">
            {error}
          </div>
        )}

        {/* Content Section */}
        <div className="flex gap-6 flex-col lg:flex-row items-stretch">
          {/* -- Main builder -------------------------------------------- */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex-1 flex flex-col">
              <h2 className="font-bold text-gray-900 text-xl mb-1">Build Your Rankings</h2>
              <p className="text-gray-500 text-sm mb-6">
                Easily create and manage rankings to highlight top performers and content
              </p>

              {/* Ranking Title & Year Section */}
              <div className="bg-[#F8F8F8] rounded-xl p-5 mb-6">
                {/* Ranking Title */}
                <div className="mb-5">
                  <label className="text-sm font-semibold text-gray-700 mb-2 block">
                    Ranking Title
                  </label>
                  <input
                    value={form.title}
                    onChange={(e) => setF('title', e.target.value)}
                    placeholder="e.g., top tech companies for new grads"
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green"
                  />
                </div>

                {/* Year */}
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-2 block">Year</label>
                  <select
                    value={form.listYear ?? ''}
                    onChange={(e) => setF('listYear', Number(e.target.value))}
                    className="border border-gray-200 rounded-xl px-4 py-2.5 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-panda-green/20"
                  >
                    {[2023, 2024, 2025, 2026].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* -- Job Database Connector ------------------------------- */}
              <div className="bg-[#F8F8F8] border border-gray-100 rounded-xl p-5 mb-6">
                <h3 className="font-semibold text-gray-800 mb-1 text-sm">
                  Job Database Connector
                </h3>
                <p className="text-xs text-gray-400 mb-3">
                  Search and pin companies to your ranking
                </p>

                <div className="flex gap-3 items-start">
                  <div className="relative flex-1" ref={searchRef}>
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none z-10" />
                    {searching && (
                      <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-panda-green animate-spin z-10" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                    )}
                    <input
                      ref={searchInputRef}
                      value={companySearch}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      onFocus={() => { if (companyResults.length > 0) { updateDropdownPosition(); setShowDropdown(true); } }}
                      placeholder="Search companies to add"
                      className="pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl w-full text-sm focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green"
                    />

                    {showDropdown && companyResults.length > 0 && dropdownPos && createPortal(
                      <div
                        id="ranking-company-dropdown"
                        className="bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 max-h-72 overflow-y-auto"
                        style={{ position: 'fixed', top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 99999 }}
                      >
                        {companyResults.map((c) => {
                          const alreadyAdded = items.some((i) => i.companyId === c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => addCompanyFromResult(c)}
                              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition group ${alreadyAdded ? 'opacity-50 cursor-not-allowed' : 'hover:bg-[#F3F1E4] cursor-pointer'}`}
                            >
                              <div className="w-9 h-9 rounded-lg bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
                                {c.logo_url ? <img src={c.logo_url} alt={c.company_name} className="w-full h-full object-contain" /> : <Building2 size={16} className="text-gray-300" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-800 truncate">{c.company_name}</p>
                              </div>
                              {!alreadyAdded && <Plus size={15} className="text-gray-300 group-hover:text-panda-green transition shrink-0" />}
                            </button>
                          );
                        })}
                      </div>,
                      document.body
                    )}
                  </div>
                </div>
              </div>

              {/* -- Ranking List ----------------------------------------- */}
              <div className="flex-1 overflow-y-auto min-h-0">
                <h3 className="font-semibold text-gray-800 mb-3 text-sm flex items-center gap-2">
                  Ranking List
                  <span className="bg-panda-green/10 text-panda-green text-xs font-bold px-2 py-0.5 rounded-full min-w-7 text-center">
                    {String(items.length).padStart(2, '0')}
                  </span>
                </h3>

                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-3 p-3 border border-gray-50 rounded-xl bg-[#F8F8F8] hover:bg-white hover:border-gray-200 hover:shadow-sm transition group">
                      <div className="w-6 h-6 rounded-full bg-gray-200 group-hover:bg-panda-green/10 flex items-center justify-center shrink-0 transition">
                        <span className="text-[10px] font-bold text-gray-500 group-hover:text-panda-green">{idx + 1}</span>
                      </div>
                      <GripVertical size={15} className="text-gray-300 shrink-0 cursor-grab" />
                      <div className="w-9 h-9 rounded-lg bg-white border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                        {item.companyLogoUrl ? <img src={item.companyLogoUrl} alt={item.companyName} className="w-full h-full object-contain" /> : <span className="text-[11px] font-bold text-gray-400">{item.companyName.slice(0, 1).toUpperCase()}</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <input value={item.companyName} onChange={(e) => updateItem(item.id, 'companyName', e.target.value)} className="font-semibold text-sm text-gray-800 bg-transparent border-none outline-none w-full" />
                        <input value={item.note} onChange={(e) => updateItem(item.id, 'note', e.target.value)} className="text-xs text-gray-400 bg-transparent border-none outline-none w-full mt-0.5" />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => moveItem(item.id, 'down')} className="p-1.5 hover:bg-gray-200 rounded-lg transition" title="Move down">
                          <ArrowDown size={13} className="text-gray-400" />
                        </button>
                        <button onClick={() => moveItem(item.id, 'up')} className="p-1.5 hover:bg-gray-200 rounded-lg transition" title="Move up">
                          <ArrowUp size={13} className="text-gray-400" />
                        </button>
                        <button onClick={() => removeItem(item.id)} className="p-1.5 hover:bg-red-50 rounded-lg transition" title="Remove">
                          <X size={13} className="text-gray-400 hover:text-red-500 transition" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <div className="border-2 border-dashed border-gray-200 rounded-xl py-12 flex flex-col items-center justify-center text-center">
                      <Building2 size={28} className="text-gray-300 mb-2" />
                      <p className="text-gray-500 text-sm font-medium">No companies added yet</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* -- Post Settings sidebar ----------------------------------- */}
          <div className="lg:w-[320px] shrink-0 w-full">
            <EditorSidebar
              data={sidebarData}
              thumbnailPreview={thumbnailPreview}
              uploading={uploading}
              saving={saving}
              savingAction={savingAction}
              isEditing={!!editId}
              postType="ranking"
              categories={CATEGORIES}
              onChange={handleSidebarChange}
              onPublish={() => handlePublish('published')}
              onSaveDraft={() => handlePublish('draft')}
              onFileChange={handleFileChange}
              customTopSection={
                <div className="mb-6 pb-6 border-b border-gray-100">
                  <label className="text-sm font-bold text-gray-800 mb-2 block tracking-tight">Ranking Year</label>
                  <input
                    type="number"
                    value={form.listYear}
                    onChange={(e) => setForm({ ...form, listYear: Number(e.target.value) })}
                    className="w-full border border-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-panda-green/20"
                  />
                </div>
              }
            />
          </div>
        </div>
      </div>
      {false && (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setAttachmentModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <FileText size={18} className="text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">PDF Attachment</h3>
                  <p className="text-xs text-gray-400">Attach a downloadable PDF for readers</p>
                </div>
              </div>
              <button type="button" onClick={() => setAttachmentModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition">
                <X size={18} />
              </button>
            </div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Download Button Label</label>
            <textarea
              value={pdfLabel}
              onChange={(e) => setPdfLabel(e.target.value)}
              placeholder="e.g. Download full report, View PDF guide, Get the checklist…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none mb-4 transition"
            />
            {pdfUrl ? (
              <div className="flex items-center gap-3 bg-emerald-50 rounded-xl px-4 py-3 border border-emerald-100 mb-4">
                <FileText size={18} className="text-emerald-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-emerald-600 font-bold mb-0.5">Uploaded Successfully ✓</p>
                  <span className="text-sm font-semibold text-gray-800 truncate block">{pdfFileName || 'PDF attached'}</span>
                </div>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-600 font-bold hover:underline shrink-0">Preview</a>
                <button type="button" onClick={() => { setPdfUrl(''); setPdfFileName(''); }} className="text-gray-400 hover:text-red-500 ml-2 transition shrink-0"><X size={14} /></button>
              </div>
            ) : (
              <label className={`flex flex-col items-center justify-center gap-2 h-24 border-2 border-dashed rounded-xl cursor-pointer transition mb-4 ${uploadingPdf ? 'border-gray-200 bg-gray-50 cursor-wait' : 'border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/30'}`}>
                {uploadingPdf ? (
                  <><div className="w-6 h-6 border-2 border-emerald-400/30 border-t-emerald-500 rounded-full animate-spin" /><span className="text-xs text-gray-400 font-medium">Uploading…</span></>
                ) : (
                  <><FileText size={22} className="text-gray-300" /><span className="text-xs text-gray-400 font-medium">Click to upload PDF</span></>
                )}
                <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} disabled={uploadingPdf} />
              </label>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={() => setAttachmentModalOpen(false)} className="px-5 py-2 rounded-xl text-sm font-bold bg-gray-900 text-white hover:bg-gray-800 transition">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}