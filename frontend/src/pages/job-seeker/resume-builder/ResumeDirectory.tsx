import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { ChevronLeft, Download, Search, ChevronDown, Edit2, Trash2, FileText } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useTemplateRenderer } from './hooks/useTemplateRenderer';
import {
    fetchUserResumes,
    deleteResume,
    selectResumes,
    selectResumesStatus,
} from '../../../store/slices/resume-builder/resumesSlice';
import { resumeBuilderApi, type Resume } from './api/resumeBuilderApi';
import type { ResumeContent } from './types';
import type { AppDispatch, RootState } from '../../../store';
import { useToast } from '../../../context/ToastContext';
import { formatUtcToLocal } from '../../../lib/dateTime';

const formatDate = (s?: string) => {
    if (!s) return '';
    return formatUtcToLocal(s, { format: 'MMM D, YYYY', fallback: '' });
};

const resolveResumeDisplayName = (resume: Resume): string => {
    const raw = resume.file_name || resume.headline || 'Untitled Resume';
    // Strip known file extensions so uploaded resumes show "My_Resume" not "My_Resume.pdf"
    return raw.replace(/\.(pdf|docx|doc|txt)$/i, '');
};

const mapResumeToContent = (resume: Resume | null, fallbackName: string): ResumeContent | null => {
    if (!resume) return null;

    const user = (resume.user || {}) as any;
    const r = resume as any;
    const safeHeadline = resume.headline || fallbackName || '';

    const parseSkillsCategoryOrder = (value: unknown): string[] | undefined => {
        if (!value) return undefined;
        const extractCats = (arr: any[]): string[] =>
            arr.map((item) => {
                if (typeof item === 'string') return item.trim();
                if (item && typeof item === 'object' && 'cat' in item) return String((item as any).cat).trim();
                return '';
            }).filter(Boolean);
        if (Array.isArray(value)) {
            const cleaned = extractCats(value);
            return cleaned.length > 0 ? cleaned : undefined;
        }
        if (typeof value === 'string') {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed)) {
                    const cleaned = extractCats(parsed);
                    return cleaned.length > 0 ? cleaned : undefined;
                }
            } catch {
                return undefined;
            }
        }
        return undefined;
    };

    return {
        personal_info: {
            first_name: r.first_name || user.first_name || '',
            last_name: r.last_name || user.last_name || '',
            headline: safeHeadline,
            phone: r.mobile_no || user.contact_number || '',
            email: r.email || user.email || '',
            linkedin: r.linkedin_url || user.linkedin_url || '',
            github: r.github_url || user.github_url || '',
            website: r.website_url || user.website_url || '',
            address: r.city || [user.city, user.state, user.country].filter(Boolean).join(', ') || '',
        },
        summary: resume.about || '',
        experiences: (resume.experiences || []).map((exp: any) => ({
            id: exp.id,
            company: exp.company_name || exp.company || '',
            role: exp.job_role?.name || exp.role || exp.job_title || '',
            start_date: exp.start_date || '',
            end_date: exp.end_date || '',
            is_current: Boolean(exp.is_current),
            description: exp.description || '',
        })),
        educations: (resume.educations || []).map((edu: any) => ({
            id: edu.id,
            institution: edu.institution_name || edu.institution || '',
            degree: edu.degree || '',
            field_of_study: edu.field_of_study || '',
            start_date: edu.start_date || '',
            end_date: edu.end_date || '',
            gpa: edu.gpa || '',
            location: edu.location || '',
            description: edu.description || '',
        })),
        skills: (resume.profile_skills || []).map((s: any) => ({
            name: s.skill?.name || s.skill_name || s.name || '',
            category: s.resume_category || s.category || 'Skills',
            rating: s.proficiency || s.rating || undefined,
        })),
        skills_category_order: parseSkillsCategoryOrder((resume as any).skills_category_order),
        projects: (resume.projects || []).map((proj: any) => ({
            id: proj.id,
            name: proj.title || proj.name || '',
            description: proj.description || '',
            url: proj.project_url || proj.url || '',
            start_date: proj.start_date || '',
            end_date: proj.end_date || '',
        })),
        certifications: (resume.certifications || []).map((cert: any) => ({
            id: cert.id,
            name: cert.name || '',
            issuer: cert.issuer || '',
            issue_date: cert.issue_date || '',
            expiry_date: cert.expiry_date || '',
            credential_id: cert.credential_id || '',
            credential_url: cert.credential_url || '',
        })),
        publications: (resume.publications || []).map((pub: any) => ({
            id: pub.id,
            title: pub.title || '',
            publisher: pub.publisher || pub.journal || '',
            publication_date: pub.publication_date || pub.issue_date || '',
            url: pub.url || '',
            description: pub.description || pub.abstract || '',
        })),
    };
};

const ResumeTemplatePreview: React.FC<{
    resume: Resume;
    getToken: () => Promise<string | null>;
}> = ({ resume, getToken }) => {
    const [resumeDetail, setResumeDetail] = useState<Resume | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [templateType, setTemplateType] = useState<string>('resume');
    const previewContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        let mounted = true;

        const loadResumeAndTemplate = async () => {
            try {
                const token = await getToken();
                if (!token) return;

                const resumeResponse = await resumeBuilderApi.fetchResume(resume.id, token);
                const fullResume = resumeResponse.data?.data;
                if (!mounted || !fullResume) return;

                setResumeDetail(fullResume);

                const templateId = fullResume.template_id;
                if (!templateId) {
                    setTemplateHtml(null);
                    return;
                }

                const templateResponse = await resumeBuilderApi.fetchTemplateById(templateId, token);
                const tmpl = templateResponse.data?.data;
                if (mounted && tmpl?.html_code) {
                    setTemplateHtml(tmpl.html_code);
                    setTemplateType(tmpl.template_type || 'resume');
                }
            } catch {
                if (mounted) {
                    setResumeDetail(null);
                    setTemplateHtml(null);
                }
            }
        };

        void loadResumeAndTemplate();

        return () => {
            mounted = false;
        };
    }, [resume.id, getToken]);

    const content = useMemo(
        () => mapResumeToContent(resumeDetail, resume.file_name || 'Untitled Resume'),
        [resumeDetail, resume.file_name],
    );

    const { renderedHtml } = useTemplateRenderer(templateHtml, content, undefined, templateType);

    // 8px padding on each side = 16px total horizontal padding inside the card preview
    const PREVIEW_PADDING = 8;

    return (
        <div ref={previewContainerRef} className="absolute inset-0 overflow-hidden bg-white" style={{ padding: `${PREVIEW_PADDING}px` }}>
            {renderedHtml ? (
                <iframe
                    srcDoc={renderedHtml}
                    title={`Resume ${resume.id} Preview`}
                    sandbox="allow-scripts"
                    scrolling="no"
                    className="absolute border-none bg-white pointer-events-none"
                    style={{
                        width: '793px',
                        height: '1122px',
                        transformOrigin: 'top left',
                        top: `${PREVIEW_PADDING}px`,
                        left: `${PREVIEW_PADDING}px`,
                        overflow: 'hidden',
                    }}
                    onLoad={(e) => {
                        const iframe = e.target as HTMLIFrameElement;
                        const container = previewContainerRef.current;
                        if (container) {
                            // Scale to fit within the padded area
                            const availableWidth = container.clientWidth - PREVIEW_PADDING * 2;
                            const scale = availableWidth / 793;
                            iframe.style.transform = `scale(${scale})`;
                        }
                    }}
                />
            ) : (
                /* Skeleton placeholder while loading */
                <div className="absolute inset-0 flex flex-col gap-2 bg-white" style={{ padding: `${PREVIEW_PADDING}px` }}>
                    <div className="h-3 bg-gray-200 rounded w-1/2 mx-auto animate-pulse" />
                    <div className="h-2 bg-gray-100 rounded w-1/3 mx-auto animate-pulse" />
                    <div className="mt-2 space-y-1.5">
                        {[90, 75, 85, 70, 80, 65, 78, 60].map((w, i) => (
                            <div key={i} className="h-1.5 bg-gray-100 rounded animate-pulse" style={{ width: `${w}%` }} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

function DeleteModal({ resumeName, onConfirm, onCancel, isDeleting }: {
    resumeName: string;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting: boolean;
}) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-red-100 rounded-full">
                        <Trash2 className="w-5 h-5 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Delete Resume</h3>
                </div>
                <p className="text-gray-600 mb-6">
                    Are you sure you want to delete{' '}
                    <span className="font-semibold">&ldquo;{resumeName}&rdquo;</span>? This action cannot be undone.
                </p>
                <div className="flex gap-3 justify-end">
                    <button
                        onClick={onCancel}
                        disabled={isDeleting}
                        className="px-5 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isDeleting}
                        className="px-5 py-2 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                    >
                        {isDeleting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Deleting...
                            </>
                        ) : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}

const SORTS = ['Most Recent', 'Highest Score', 'Oldest'];

export const ResumeDirectory: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    const resumes = useSelector(selectResumes);
    const resumesStatus = useSelector(selectResumesStatus);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { showToast } = useToast();

    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('Most Recent');
    const [sortOpen, setSortOpen] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState<Resume | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchUserResumes(token));
        };
        void load();
    }, [dispatch, getToken]);

    const handleDelete = async () => {
        if (!deleteConfirm) return;
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            setDeleteConfirm(null);
            return;
        }
        setIsDeleting(true);
        try {
            const token = await getToken();
            if (token) await dispatch(deleteResume({ id: deleteConfirm.id, token })).unwrap();
        } catch (e) {
            console.error(e);
        } finally {
            setIsDeleting(false);
            setDeleteConfirm(null);
        }
    };

    const filtered = [...resumes]
        .filter(r => !r.is_manual)
        .filter(r => {
            const q = search.toLowerCase();
            const name = resolveResumeDisplayName(r).toLowerCase();
            const headline = (r.headline || '').toLowerCase();
            return !q || name.includes(q) || headline.includes(q);
        })
        .sort((a, b) => {
            if (sortBy === 'Highest Score') return (b.completeness_percent || 0) - (a.completeness_percent || 0);
            if (sortBy === 'Oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            return new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();
        });

    const loading = resumesStatus === 'loading';

    return (
        <div className="min-h-screen font-sans" style={{ backgroundColor: '#F3F1E4' }}>
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">

                {/* ── Back nav ── */}
                <button
                    onClick={() => navigate('/resume-builder')}
                    className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
                >
                    <ChevronLeft size={18} /> Back to Dashboard
                </button>

                {/* ── Page header ── */}
                <div>
                    <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-1">Resume Directory</h1>
                    <p className="text-sm text-gray-500">View and manage all your job-tailored resumes</p>
                </div>

                {/* ── Downloads tracker ── */}
                <div
                    className="rounded-2xl border-2 bg-white p-4 flex items-center gap-4"
                    style={{ borderColor: '#10B981' }}
                >
                    <div
                        className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: '#F3F1E4' }}
                    >
                        <Download size={20} className="text-emerald-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-900">Keep Track of Downloads</p>
                        <p className="text-sm font-semibold" style={{ color: '#10B981' }}>
                            📍 2 downloads left! Grab them before they&apos;re gone.
                        </p>
                    </div>
                </div>

                {/* ── Search + sort ── */}
                <div className="flex items-center gap-3">
                    <div className="relative flex-1 max-w-lg">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="search"
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-sm"
                        />
                    </div>
                    <div className="relative">
                        <button
                            onClick={() => setSortOpen(s => !s)}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                        >
                            {sortBy} <ChevronDown size={14} />
                        </button>
                        {sortOpen && (
                            <div className="absolute right-0 top-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg z-20 min-w-[160px] py-1">
                                {SORTS.map(s => (
                                    <button
                                        key={s}
                                        onClick={() => { setSortBy(s); setSortOpen(false); }}
                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${sortBy === s ? 'font-bold text-emerald-600' : 'text-gray-700'}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Loading skeletons ── */}
                {loading && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {Array(5).fill(null).map((_, i) => (
                            <div key={i} className="bg-white rounded-xl overflow-hidden animate-pulse border border-gray-100">
                                <div className="px-3 pt-2.5 pb-1.5 border-b border-gray-100">
                                    <div className="h-3 bg-gray-200 rounded w-3/4 mb-1" />
                                    <div className="h-2 bg-gray-100 rounded w-1/2" />
                                </div>
                                <div className="h-[220px] bg-gray-100" />
                                <div className="p-3 space-y-2">
                                    <div className="h-6 bg-gray-200 rounded" />
                                    <div className="h-8 bg-gray-200 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* ── Empty state ── */}
                {!loading && filtered.length === 0 && (
                    <div className="bg-white rounded-2xl p-16 text-center">
                        <FileText size={40} className="mx-auto text-gray-300 mb-3" />
                        <p className="text-gray-500 font-semibold">
                            {search ? 'No resumes match your search.' : 'No resumes yet.'}
                        </p>
                        {!search && (
                            <button
                                onClick={() => {
                                    if (agentManaged?.isManagedByAgent) {
                                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                        return;
                                    }
                                    navigate('/resume-builder/templates');
                                }}
                                className={`mt-4 px-5 py-2 rounded-xl text-sm font-bold text-white ${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-50 shadow-none' : ''}`}
                                style={agentManaged?.isManagedByAgent ? {} : { backgroundColor: '#059669' }}
                            >
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Create Your First Resume'}
                            </button>
                        )}
                    </div>
                )}

                {/* ── Cards grid ── */}
                {!loading && filtered.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {filtered.map(resume => {
                            const name = resolveResumeDisplayName(resume);
                            const atsScore = (resume as any).ats_score;
                            const score = atsScore != null ? atsScore : (resume.completeness_percent || 0);
                            const resumeStatus = (resume as any).status || 'draft';
                            return (
                                <div
                                    key={resume.id}
                                    className="bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex flex-col"
                                >
                                    {/* Name + date header */}
                                    <div className="px-3 pt-2.5 pb-1.5 border-b border-gray-100">
                                        <p className="text-xs font-bold text-gray-900 truncate">{name}</p>
                                        <p className="text-[10px] text-gray-400 mt-0.5">Updated {formatDate(resume.updated_at)}</p>
                                    </div>

                                    {/* ── Fixed-height template preview ── */}
                                    <div
                                        className="relative bg-white cursor-pointer overflow-hidden"
                                        style={{ height: '220px' }}
                                        onClick={() => {
                                            if (agentManaged?.isManagedByAgent) {
                                                showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                return;
                                            }
                                            navigate(`/resume-builder/editor/${resume.id}`);
                                        }}
                                    >
                                        <ResumeTemplatePreview resume={resume} getToken={getToken} />
                                    </div>

                                    {/* Score + status row */}
                                    <div className="px-3 py-1.5 border-t border-gray-100 flex items-center justify-between gap-1">
                                        <span className="inline-flex items-center text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                                            Score: {score}%
                                        </span>
                                        {resumeStatus === 'completed' ? (
                                            <span className="inline-flex items-center text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                                                ● Done
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                                                ● Draft
                                            </span>
                                        )}
                                    </div>

                                    {/* Edit + Delete row */}
                                    <div className="px-3 pt-2 pb-1.5 border-t border-gray-100 flex items-center gap-1.5">
                                        <button
                                            onClick={() => {
                                                if (agentManaged?.isManagedByAgent) {
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                navigate(`/resume-builder/editor/${resume.id}`);
                                            }}
                                            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg border border-gray-300 text-[11px] font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                                        >
                                            <Edit2 size={11} /> Edit
                                        </button>
                                        <button
                                            onClick={() => {
                                                if (agentManaged?.isManagedByAgent) {
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                setDeleteConfirm(resume);
                                            }}
                                            className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                                            title="Delete resume"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>

                                    {/* Download button */}
                                    <div className="px-3 pb-3">
                                        <button
                                            onClick={() => navigate(`/resume-builder/success/${resume.id}`)}
                                            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-bold text-white transition-colors shadow-sm"
                                            style={{ backgroundColor: '#1a1a1a' }}
                                            onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#374151')}
                                            onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#1a1a1a')}
                                        >
                                            Download <Download size={12} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

            </main>

            {/* Delete confirmation modal */}
            {deleteConfirm && (
                <DeleteModal
                    resumeName={resolveResumeDisplayName(deleteConfirm)}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteConfirm(null)}
                    isDeleting={isDeleting}
                />
            )}
        </div>
    );
};

export default ResumeDirectory;
