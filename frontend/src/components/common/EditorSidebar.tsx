import React from 'react';
import { Image as ImageIcon, X, Plus, ChevronDown } from 'lucide-react';
import { fetchPublicTerms } from '../../pages/resources/services/resourceService';

// Kept for backward compat — actual slug exclusion is now derived from the `categories` prop
const CORE_CATEGORY_SLUGS = new Set(['jobs-hiring', 'trending-topics', 'career-advice', 'strategy-growth']);

export type PostType = 'article' | 'ranking' | 'interview';

export interface SidebarData {
    title: string;
    slug: string;
    excerpt: string;
    categories: string[];
    tagSlugs: string[];
    thumbnailUrl: string;
    status: 'draft' | 'published' | 'archived' | 'Draft' | 'Published';
    enableComments: boolean;
}

interface EditorSidebarProps {
    data: SidebarData;
    thumbnailPreview: string;
    uploading: boolean;
    saving: boolean;
    savingAction?: 'publish' | 'draft' | null;
    isEditing?: boolean;
    postType?: PostType;
    categories: { label: string; slug: string }[];
    onChange: (field: keyof SidebarData, value: any) => void;
    onPublish: (status: 'published' | 'Published') => void;
    onSaveDraft: (status: 'draft' | 'Draft') => void;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    customTopSection?: React.ReactNode;
}

const EditorSidebar: React.FC<EditorSidebarProps> = ({
    data,
    thumbnailPreview,
    uploading,
    saving,
    savingAction,
    isEditing,
    postType,
    categories,
    onChange,
    onPublish,
    onSaveDraft,
    onFileChange,
    customTopSection
}) => {
    const [newTag, setNewTag] = React.useState('');
    const [newCategory, setNewCategory] = React.useState('');
    const [extraDbCategories, setExtraDbCategories] = React.useState<{ id: number; name: string; slug: string }[]>([]);
    const [customDropdownOpen, setCustomDropdownOpen] = React.useState(false);
    const customDropdownRef = React.useRef<HTMLDivElement>(null);

    // Derive core slugs from the passed categories prop (type-specific)
    const coreSlugSet = React.useMemo(() => new Set(categories.map(c => c.slug)), [categories]);

    // Fetch extra (non-core) categories for this post type from DB
    React.useEffect(() => {
        fetchPublicTerms(postType).then((terms) => {
            const extras = terms.filter(t => t.taxonomyCode === 'category' && !coreSlugSet.has(t.slug));
            setExtraDbCategories(extras);
        }).catch(() => {});
    }, [postType, coreSlugSet]);

    // Close custom dropdown on outside click
    React.useEffect(() => {
        function handler(e: MouseEvent) {
            if (customDropdownRef.current && !customDropdownRef.current.contains(e.target as Node)) {
                setCustomDropdownOpen(false);
            }
        }
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const toggleCategory = (slug: string) => {
        const selected = data.categories ?? [];
        const next = selected.includes(slug)
            ? selected.filter((c) => c !== slug)
            : [...selected, slug];
        onChange('categories', next);
    };

    const addCustomCategory = () => {
        const slug = newCategory.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        if (!slug) return;
        const selected = data.categories ?? [];
        if (!selected.includes(slug)) onChange('categories', [...selected, slug]);
        // Also add to local extraDbCategories list so it shows immediately
        if (!extraDbCategories.some(c => c.slug === slug) && !coreSlugSet.has(slug)) {
            const label = newCategory.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            setExtraDbCategories(prev => [...prev, { id: Date.now(), name: label, slug }]);
        }
        setNewCategory('');
    };

    const addTag = () => {
        const slug = newTag.trim().toLowerCase().replace(/\s+/g, '-');
        if (!slug || data.tagSlugs.includes(slug)) {
            setNewTag('');
            return;
        }
        onChange('tagSlugs', [...data.tagSlugs, slug]);
        setNewTag('');
    };

    const removeTag = (t: string) => {
        onChange('tagSlugs', data.tagSlugs.filter((x) => x !== t));
    };

    const displayStatus = (data.status || 'Draft').toUpperCase();

    return (
        <div className="flex flex-col gap-5 lg:sticky lg:top-24">

            {/* Featured Image - Moved to top as per Figma Creation view */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <label className="text-sm font-bold text-gray-800 mb-3 block tracking-tight">Featured Image</label>
                <label className={`block ${uploading ? 'cursor-wait' : 'cursor-pointer'}`}>
                    {thumbnailPreview ? (
                        <div className="relative group">
                            <img
                                src={thumbnailPreview}
                                alt="thumbnail"
                                className="w-full h-40 object-cover rounded-xl border border-gray-100"
                            />
                            {uploading && (
                                <div className="absolute inset-0 bg-white/70 rounded-xl flex flex-col items-center justify-center gap-1.5">
                                    <div className="w-6 h-6 border-2 border-panda-green/30 border-t-panda-green rounded-full animate-spin" />
                                    <span className="text-[10px] font-medium text-panda-green">Uploading…</span>
                                </div>
                            )}
                            {!uploading && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onChange('thumbnailUrl', '');
                                    }}
                                    className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-sm border border-gray-200 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
                                >
                                    <X size={14} className="text-gray-500" />
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="border-2 border-dashed border-gray-100 rounded-2xl h-40 flex flex-col items-center justify-center text-gray-400 hover:border-panda-green/30 hover:bg-gray-50 transition-all">
                            <ImageIcon size={28} className="mb-2 text-gray-300" />
                            <p className="text-xs font-bold text-gray-500">Click to upload image</p>
                            <p className="text-[10px] text-gray-300 mt-1">Recommended size: 1200x630</p>
                        </div>
                    )}
                    <input type="file" accept="image/*" disabled={uploading} onChange={onFileChange} className="hidden" />
                </label>

                {customTopSection && <div className="mt-5 pt-5 border-t border-gray-50">{customTopSection}</div>}
            </div>

            {/* Publishing Details */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <h3 className="font-bold text-gray-900 text-lg mb-6">Publishing Details</h3>

                {/* Status */}
                <div className="flex items-center justify-between mb-6">
                    <span className="text-gray-500 font-medium text-base">Status</span>
                    <span className="bg-[#FEF9C3] text-[#A16207] text-[10px] font-bold px-3 py-1 rounded-md uppercase tracking-wider">
                        {displayStatus === 'DRAFT' ? 'DRAFTED' : displayStatus}
                    </span>
                </div>

                {/* Post URL */}
                <div className="mb-6">
                    <label className="text-sm font-bold text-gray-800 mb-2 block tracking-tight">Post URL</label>
                    <div className="flex rounded-xl overflow-hidden border border-gray-100 shadow-xs">
                        <div className="bg-gray-50 px-3 py-2.5 text-sm text-gray-500 font-medium border-r border-gray-100">
                            /blog/
                        </div>
                        <input
                            value={data.slug || ''}
                            onChange={(e) => onChange('slug', e.target.value)}
                            placeholder="url-slug-here"
                            className="flex-1 px-4 py-2.5 text-sm text-gray-600 focus:outline-none focus:bg-gray-50/30 font-medium transition-colors"
                        />
                    </div>
                </div>
            </div>

            {/* Taxonomy */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <h3 className="font-bold text-gray-900 text-lg mb-6">Taxonomy</h3>

                {/* Core Categories */}
                <div className="mb-6">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2.5 block">Core Categories</label>
                    <div className="flex flex-wrap gap-2 mb-4">
                        {categories.map((c) => {
                            const selected = (data.categories ?? []).includes(c.slug);
                            return (
                                <button
                                    key={c.slug}
                                    type="button"
                                    onClick={() => toggleCategory(c.slug)}
                                    className={`text-xs px-3 py-1.5 rounded-lg font-bold border transition-all ${
                                        selected
                                            ? 'bg-gray-900 text-white border-gray-900'
                                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
                                    }`}
                                >
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Custom / Extra Categories */}
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2.5 block">Custom Categories</label>

                    {/* Dropdown to pick from existing custom DB categories */}
                    <div className="relative mb-2" ref={customDropdownRef}>
                        <button
                            type="button"
                            onClick={() => setCustomDropdownOpen(prev => !prev)}
                            className="w-full flex items-center justify-between gap-2 border border-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-500 font-medium hover:border-gray-300 transition"
                        >
                            <span>
                                {extraDbCategories.filter(c => (data.categories ?? []).includes(c.slug)).length > 0
                                    ? `${extraDbCategories.filter(c => (data.categories ?? []).includes(c.slug)).length} selected`
                                    : 'Select custom category…'}
                            </span>
                            <ChevronDown size={14} className={`text-gray-400 shrink-0 transition-transform ${customDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {customDropdownOpen && (
                            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto">
                                {extraDbCategories.length === 0 ? (
                                    <p className="px-4 py-3 text-xs text-gray-400">No custom categories yet. Create one below.</p>
                                ) : (
                                    extraDbCategories.map((cat) => {
                                        const isSelected = (data.categories ?? []).includes(cat.slug);
                                        return (
                                            <button
                                                key={cat.slug}
                                                type="button"
                                                onClick={() => { toggleCategory(cat.slug); setCustomDropdownOpen(false); }}
                                                className={`w-full text-left px-4 py-2.5 text-xs font-semibold transition hover:bg-gray-50 flex items-center justify-between gap-2 ${isSelected ? 'text-panda-green bg-emerald-50/50' : 'text-gray-700'}`}
                                            >
                                                {cat.name}
                                                {isSelected && <span className="text-[10px] bg-panda-green text-white px-1.5 py-0.5 rounded-full font-bold">✓</span>}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>

                    {/* Input to create a brand-new custom category */}
                    <div className="flex items-center gap-2 border border-gray-100 rounded-xl px-4 py-2.5 group focus-within:ring-1 focus-within:ring-panda-green/20">
                        <input
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomCategory(); } }}
                            placeholder="Create new category…"
                            className="flex-1 text-sm bg-transparent focus:outline-none text-gray-700 placeholder-gray-300 font-medium"
                        />
                        <button type="button" onClick={addCustomCategory} className="text-gray-400 hover:text-panda-green transition">
                            <Plus size={18} />
                        </button>
                    </div>

                    {/* Selected custom categories shown as removable chips */}
                    {(data.categories ?? []).filter(s => !coreSlugSet.has(s)).length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2.5">
                            {(data.categories ?? []).filter(s => !coreSlugSet.has(s)).map((slug) => {
                                const dbCat = extraDbCategories.find(c => c.slug === slug);
                                const label = dbCat?.name ?? slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                                return (
                                    <span key={slug} className="flex items-center gap-1.5 bg-emerald-50 text-panda-green border border-emerald-200 text-xs px-3 py-1.5 rounded-lg font-bold">
                                        {label}
                                        <button type="button" onClick={() => toggleCategory(slug)} className="hover:text-red-500 transition ml-0.5"><X size={12} /></button>
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Tags */}
                <div>
                    <label className="text-sm font-bold text-gray-800 mb-2 block tracking-tight">Tags</label>
                    <div className="flex items-center gap-2 border border-gray-100 rounded-xl px-4 py-2.5 mb-4 group focus-within:ring-1 focus-within:ring-panda-green/20">
                        <input
                            value={newTag}
                            onChange={(e) => setNewTag(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addTag();
                                }
                            }}
                            placeholder="Add the Tags"
                            className="flex-1 text-sm bg-transparent focus:outline-none text-gray-700 placeholder-gray-300 font-medium"
                        />
                        <button type="button" onClick={addTag} className="text-gray-400 hover:text-panda-green transition">
                            <Plus size={18} />
                        </button>
                    </div>
                    {data.tagSlugs.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {data.tagSlugs.map((tag) => {
                                const display = tag.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                                return (
                                    <span
                                        key={tag}
                                        className="flex items-center gap-1.5 bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE] text-xs px-3 py-1.5 rounded-lg font-bold shadow-sm"
                                    >
                                        {display}
                                        <button type="button" onClick={() => removeTag(tag)} className="hover:text-red-500 transition ml-1">
                                            <X size={13} />
                                        </button>
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* SEO Settings */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <h3 className="font-bold text-gray-900 text-lg mb-4">SEO Settings</h3>

                {/* Google SERP Preview */}
                <div className="mb-5 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3.5">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2.5">Search Preview</p>
                    {/* breadcrumb / domain row */}
                    <p className="text-[11px] text-[#202124] leading-tight mb-1 truncate font-sans">
                        <span className="text-[#006621]">careerpanda.com</span>
                        {data.slug ? (
                            <span className="text-[#006621]"> › {data.slug}</span>
                        ) : null}
                    </p>
                    {/* title */}
                    <p className="text-[#1a0dab] text-sm font-medium leading-snug line-clamp-2 hover:underline cursor-pointer mb-1">
                        {data.title?.trim() || <span className="text-gray-300 italic">Post title will appear here</span>}
                    </p>
                    {/* description */}
                    <p className="text-[11px] text-[#545454] leading-relaxed line-clamp-3">
                        {data.excerpt?.trim() || <span className="text-gray-300 italic">Meta description will appear here...</span>}
                    </p>
                </div>

                {/* Meta Title */}
                <div className="mb-4">
                    <label className="text-sm font-bold text-gray-800 mb-2 block tracking-tight">
                        Meta Title
                        <span className="ml-2 text-[10px] font-normal text-gray-400">({(data.title || '').length}/60)</span>
                    </label>
                    <input
                        value={data.title || ''}
                        onChange={(e) => onChange('title', e.target.value)}
                        className="w-full border border-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-700 font-medium focus:outline-none focus:ring-1 focus:ring-panda-green/20"
                        placeholder="Enter meta title..."
                        maxLength={60}
                    />
                    <div className="mt-1 h-1 rounded-full bg-gray-100 overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all ${(data.title || '').length > 55 ? 'bg-red-400' : (data.title || '').length > 40 ? 'bg-amber-400' : 'bg-panda-green'}`}
                            style={{ width: `${Math.min(100, ((data.title || '').length / 60) * 100)}%` }}
                        />
                    </div>
                </div>

                {/* Meta Description */}
                <div>
                    <label className="text-sm font-bold text-gray-800 mb-2 block tracking-tight">
                        Meta Description
                        <span className="ml-2 text-[10px] font-normal text-gray-400">({(data.excerpt || '').length}/160)</span>
                    </label>
                    <textarea
                        value={data.excerpt || ''}
                        onChange={(e) => onChange('excerpt', e.target.value)}
                        rows={4}
                        className="w-full border border-gray-100 rounded-xl px-4 py-2.5 text-xs text-gray-500 font-medium leading-relaxed resize-none focus:outline-none focus:ring-1 focus:ring-panda-green/20"
                        placeholder="Enter meta description (recommended: 120–160 chars)..."
                        maxLength={160}
                    />
                    <div className="mt-1 h-1 rounded-full bg-gray-100 overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all ${(data.excerpt || '').length > 150 ? 'bg-red-400' : (data.excerpt || '').length > 120 ? 'bg-amber-400' : 'bg-panda-green'}`}
                            style={{ width: `${Math.min(100, ((data.excerpt || '').length / 160) * 100)}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Engagement - New Section from Figma Creation view */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <h3 className="font-bold text-gray-900 text-lg mb-6">Engagement</h3>
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-bold text-gray-800 tracking-tight">Enable Comments</p>
                        <p className="text-[10px] text-gray-400 font-medium mt-0.5">Allow readers to comment</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => onChange('enableComments', !data.enableComments)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${data.enableComments ? 'bg-[#059669]' : 'bg-gray-200'}`}
                    >
                        <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${data.enableComments ? 'translate-x-5' : 'translate-x-0'}`}
                        />
                    </button>
                </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3">
                <button
                    onClick={() => onPublish(data.status === 'Published' ? 'Published' : 'published')}
                    disabled={saving || uploading}
                    className="w-full bg-gray-900 text-white py-3.5 rounded-xl font-black text-sm hover:bg-black transition-all shadow-sm disabled:opacity-60 flex items-center justify-center gap-2"
                >
                    {savingAction === 'publish' ? (
                        <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{(data.status === 'published' || data.status === 'Published') ? 'Updating…' : isEditing ? 'Updating…' : 'Publishing…'}</>
                    ) : (
                        (data.status === 'published' || data.status === 'Published') ? 'UPDATE CONTENT' : isEditing ? 'UPDATE & PUBLISH' : 'PUBLISH NOW'
                    )}
                </button>
                <button
                    onClick={() => onSaveDraft(data.status === 'Draft' ? 'Draft' : 'draft')}
                    disabled={saving || uploading}
                    className="w-full bg-white border border-gray-200 text-gray-700 py-3 rounded-xl font-bold text-sm hover:bg-gray-50 transition-all shadow-xs disabled:opacity-40 flex items-center justify-center gap-2"
                >
                    {savingAction === 'draft' ? (
                        <><span className="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />Saving…</>
                    ) : (
                        (data.status === 'draft' || data.status === 'Draft') ? (isEditing ? 'UPDATE DRAFT' : 'SAVE AS DRAFT') : 'SWITCH TO DRAFT'
                    )}
                </button>
            </div>
        </div>
    );
};

export default EditorSidebar;
