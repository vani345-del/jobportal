import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../store';
import { useToast } from '../../../context/ToastContext';
import { FileText, TrendingUp, MoreVertical } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { atsApi, type AtsSummaryItem } from '../../../services/atsApi';
import { resumeBuilderApi, type Resume } from '../resume-builder/api/resumeBuilderApi';
import { useTemplateRenderer } from '../resume-builder/hooks/useTemplateRenderer';
import type { ResumeContent } from '../resume-builder/types';
import { formatUtcToLocal } from '../../../lib/dateTime';

const formatDate = (iso?: string) => {
    if (!iso) return '';
    return formatUtcToLocal(iso, { format: 'MMM D, YYYY', fallback: '' });
};

const getScoreColor = (score: number) => {
    if (score >= 80) return '#059669'; // Emerald
    if (score >= 60) return '#D97706'; // Amber
    return '#DC2626'; // Red
};

const clampScore = (score: number) => Math.min(100, Math.max(0, Math.round(score)));

const getPreviewLines = (previewText?: string): string[] => {
    const compact = (previewText || '').replace(/\s+/g, ' ').trim();
    if (!compact) return [];

    const words = compact.split(' ');
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length <= 42) {
            current = candidate;
            continue;
        }

        if (current) lines.push(current);
        current = word;
        if (lines.length >= 6) break;
    }

    if (lines.length < 6 && current) {
        lines.push(current);
    }

    return lines.slice(0, 6);
};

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

const mapResumeToContent = (resume: Resume | null, fallbackName: string): ResumeContent | null => {
    if (!resume) return null;

    const user = (resume.user || {}) as any;
    const r = resume as any;
    const safeHeadline = resume.headline || fallbackName || '';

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

const getScoreBgColor = (score: number) => {
    if (score >= 80) return '#D1FAE5'; // Light Emerald
    if (score >= 60) return '#FEF3C7'; // Light Amber
    return '#FEE2E2'; // Light Red
};

const ScoreRing: React.FC<{ score?: number | null; size?: number }> = ({ score, size = 132 }) => {
    const strokeWidth = 7;
    const padding = 14;
    const innerSize = size - padding;
    const radius = (innerSize - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const hasScore = Number.isFinite(score);
    const normalizedScore = hasScore ? clampScore(Number(score)) : 0;
    const offset = circumference - (normalizedScore / 100) * circumference;
    const color = hasScore ? getScoreColor(normalizedScore) : '#9CA3AF';

    return (
        <div className="relative flex items-center justify-center shrink-0 bg-white rounded-full p-2 shadow-sm ring-4 ring-[#DBEAFE] border border-[#BFDBFE]" style={{ width: size, height: size }}>
            <svg width={innerSize} height={innerSize} viewBox={`0 0 ${innerSize} ${innerSize}`} className="-rotate-90 absolute inset-0 m-auto">
                <circle cx={innerSize / 2} cy={innerSize / 2} r={radius} stroke="#F3F4F6" strokeWidth={strokeWidth} fill="none" />
                <circle cx={innerSize / 2} cy={innerSize / 2} r={radius} stroke={color} strokeWidth={strokeWidth}
                    strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} fill="none" />
            </svg>
            <div className="flex flex-col items-center z-10 text-center">
                {hasScore ? (
                    <span className="text-3xl font-extrabold text-gray-900 leading-none">
                        {normalizedScore}
                        <span className="text-xs text-gray-400 font-bold">/100</span>
                    </span>
                ) : (
                    <span className="text-2xl font-extrabold text-gray-400 leading-none">--</span>
                )}
                <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider mt-1">
                    {hasScore ? 'Score' : 'No Score Yet'}
                </span>
            </div>
        </div>
    );
};

// Perfectly scales a real HTML document to fit inside the small card width using an iframe
const AtsActualResumePreview: React.FC<{ resume?: Resume; templateHtml?: string | null; templateType?: string }> = ({ resume, templateHtml, templateType }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0);
    const [containerReady, setContainerReady] = useState(false);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const resize = () => {
            const w = el.clientWidth;
            const h = el.clientHeight;
            if (w > 0 && h > 0) {
                const nextScale = Math.min(w / 794, h / 1122);
                if (nextScale > 0) {
                    setScale(nextScale);
                    setContainerReady(true);
                }
            }
        };
        // Use requestAnimationFrame to ensure layout is computed
        requestAnimationFrame(resize);
        const ro = new ResizeObserver(resize);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Build content safely (null when no resume data)
    const content = mapResumeToContent(resume || null, resume?.headline || resume?.file_name || '');

    // Always call the hook (rules of hooks) — returns '' when templateHtml is null
    const templateSource = templateHtml || resume?.template?.html_code || null;
    const { renderedHtml: rawRenderedHtml } = useTemplateRenderer(templateSource, content, 'Arial', templateType);
    const previewText = resume?.preview_text || resume?.parsed_text || resume?.about || '';
    const previewLines = getPreviewLines(previewText);

    if (!resume) {
        return (
            <div className="w-full bg-[#F2F1E8] flex items-center justify-center border-b border-[#E5E5E5] text-xs font-bold text-gray-400 uppercase tracking-widest text-center px-4" style={{ aspectRatio: '793/1122' }}>
                No Resume Data
            </div>
        );
    }

    // Show text preview fallback only when there's no template AND no rendered HTML
    if (!templateSource && !rawRenderedHtml && previewLines.length > 0) {
        return (
            <div className="w-full bg-white border-b border-[#E5E5E5] p-3 text-[7px] leading-3 text-gray-600 overflow-hidden font-sans tracking-tight relative" style={{ aspectRatio: '793/1122' }}>
                <div className="flex flex-col gap-1">
                    {previewLines.map((line, i) => (
                        <p key={`${resume.id}-preview-${i}`} className="truncate">
                            {line}
                        </p>
                    ))}
                </div>
                <div className="absolute bottom-0 left-0 w-full h-16 bg-linear-to-t from-white to-transparent pointer-events-none"></div>
            </div>
        );
    }

    // If we have no rendered HTML at all, show a placeholder
    if (!rawRenderedHtml) {
        return (
            <div className="w-full bg-[#F8FAFC] flex items-center justify-center border-b border-[#E5E5E5] text-xs font-bold text-gray-400 uppercase tracking-widest text-center px-4" style={{ aspectRatio: '793/1122' }}>
                <div className="flex flex-col items-center gap-2">
                    <FileText size={20} className="text-gray-300" />
                    <span>Loading Preview...</span>
                </div>
            </div>
        );
    }

    // Add minimal CSS to normalize the scaling element inside the iframe body
    let finalHtml = rawRenderedHtml;
    const fontOverrideStyles = `
        <style>
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                box-sizing: border-box !important;
                background: white !important;
                width: 794px !important;
                height: 1122px !important;
                overflow: hidden !important;
            }
        </style>
    `;
    if (finalHtml.includes('</head>')) {
        finalHtml = finalHtml.replace('</head>', `${fontOverrideStyles}</head>`);
    } else {
        finalHtml = fontOverrideStyles + finalHtml;
    }

    return (
        <div
            ref={containerRef}
            className="w-full relative overflow-hidden bg-white border-b border-[#E5E5E5]"
            style={{ aspectRatio: '793/1122' }}
        >
            {containerReady && (
                <iframe
                    srcDoc={finalHtml}
                    title="Resume Preview"
                    sandbox="allow-scripts allow-same-origin"
                    className="absolute border-none pointer-events-none bg-white"
                    style={{
                        width: '794px',
                        height: '1122px',
                        transformOrigin: 'top left',
                        transform: `scale(${scale})`,
                        top: 0,
                        left: 0,
                        overflow: 'hidden',
                        display: 'block',
                    }}
                    scrolling="no"
                    tabIndex={-1}
                />
            )}
            {/* Fade at bottom to show it's clipped */}
            <div className="absolute bottom-0 left-0 w-full h-16 bg-linear-to-t from-white to-transparent pointer-events-none mix-blend-multiply"></div>
        </div>
    );
};

const UploadedResumePreview: React.FC<{ fileName?: string; resumeName?: string }> = ({ fileName, resumeName }) => {
    const displayName = String(fileName || resumeName || 'Uploaded resume').trim();
    return (
        <div
            className="w-full bg-[#F8FAFC] flex flex-col items-center justify-center gap-2 border-b border-[#E5E5E5] text-center px-4"
            style={{ aspectRatio: '793/1122' }}
        >
            <div className="h-11 w-11 rounded-full bg-white shadow-sm border border-gray-200 flex items-center justify-center">
                <FileText size={20} className="text-[#2563EB]" />
            </div>
            <p className="text-[11px] font-bold text-gray-700 uppercase tracking-widest">Uploaded Resume</p>
            <p className="text-[10px] text-gray-500 font-semibold truncate max-w-full">{displayName}</p>
        </div>
    );
};

export const AtsLandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const [items, setItems] = useState<AtsSummaryItem[]>([]);
    const [resumesMap, setResumesMap] = useState<Record<number, Resume>>({});
    const [templatesMap, setTemplatesMap] = useState<Record<number, string>>({});
    const [templateTypesMap, setTemplateTypesMap] = useState<Record<number, string>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'recent' | 'highest' | 'lowest'>('recent');
    // Increment to re-trigger the load useEffect (used by Retry button)
    const [retryCount, setRetryCount] = useState(0);
    const [visibleCount, setVisibleCount] = useState(8); // 2 rows × 4 columns
    const handleRetry = () => {
        setError(null);
        setRetryCount(c => c + 1);
    };

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                setError(null);
                const token = await getToken();
                if (!token) return;

                // Step 1: Fetch ATS summaries — this is all we need for the initial page render.
                // Resume list fetch is secondary and should not block the page.
                let atsData: AtsSummaryItem[] = [];
                try {
                    const atsRes = await atsApi.fetchSummaries(token);
                    atsData = atsRes.data.data || [];
                } catch (atsErr: any) {
                    const isTimeout = atsErr.code === 'ECONNABORTED' || atsErr.message?.includes('timeout');
                    throw new Error(isTimeout
                        ? 'The server is taking longer than usual. Please try again in a moment.'
                        : atsErr.response?.data?.message || 'Failed to load resume scores');
                }

                setItems(atsData);
                setLoading(false);

                // Step 2: Fetch resume list in background (non-blocking)
                const resumesRes = await resumeBuilderApi.fetchUserResumes(token).catch(() => ({ data: { data: [] } }));
                const fetchedResumes = resumesRes?.data?.data || [];
                const initialMap: Record<number, Resume> = {};
                const templateIds = new Set<number>();
                fetchedResumes.forEach((r: any) => {
                    initialMap[r.id] = r;
                    // Collect template IDs from list view too (in case detail fetch fails)
                    if (r.template_id && !r.is_manual) {
                        templateIds.add(Number(r.template_id));
                    }
                });
                setResumesMap(initialMap);

                // Step 3: Only fetch full details for resumes that have ATS reports (not all resumes)
                const atsResumeIds = new Set(atsData.map(item => item.resume_id));
                const resumesToFetch = fetchedResumes.filter((r: any) => atsResumeIds.has(r.id));

                if (resumesToFetch.length > 0) {
                    // Batch in groups of 5 to avoid overwhelming the server
                    const BATCH_SIZE = 5;
                    const rMap: Record<number, Resume> = { ...initialMap };

                    for (let i = 0; i < resumesToFetch.length; i += BATCH_SIZE) {
                        const batch = resumesToFetch.slice(i, i + BATCH_SIZE);
                        const batchResults = await Promise.all(
                            batch.map((r: any) => resumeBuilderApi.fetchResume(r.id, token).catch(() => null))
                        );
                        batchResults.forEach(res => {
                            if (res?.data?.data) {
                                const r = res.data.data as Resume;
                                rMap[r.id] = r;
                                if (r.template_id && !r.is_manual) {
                                    templateIds.add(Number(r.template_id));
                                }
                            }
                        });
                    }

                    setResumesMap(rMap);

                    if (templateIds.size > 0) {
                        const uniqueIds = Array.from(templateIds);
                        const templateResponses = await Promise.all(
                            uniqueIds.map((id) => resumeBuilderApi.fetchTemplateById(id, token).catch(() => null))
                        );
                        const tMap: Record<number, string> = {};
                        const ttMap: Record<number, string> = {};
                        templateResponses.forEach((resp, index) => {
                            const tmpl = resp?.data?.data;
                            const templateId = uniqueIds[index];
                            if (tmpl?.html_code && templateId) {
                                tMap[templateId] = tmpl.html_code;
                                ttMap[templateId] = tmpl.template_type || 'resume';
                            }
                        });
                        setTemplatesMap(tMap);
                        setTemplateTypesMap(ttMap);
                    }
                }
            } catch (err: any) {
                const errorMessage = err.message || 'Failed to load resume scores';
                setError(errorMessage);
            } finally {
                setLoading(false);
            }
        };
        void load();
    }, [getToken, retryCount]);

    const handleCheckScore = () => {
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        navigate('/ats-check/analyze');
    };
    const handleViewReport = (resumeId: number) => navigate(`/ats-check/report/${resumeId}`);
    const latestItem = useMemo(() => {
        if (!items.length) return null;
        return [...items].sort(
            (a, b) => new Date(b.analyzed_on).getTime() - new Date(a.analyzed_on).getTime(),
        )[0];
    }, [items]);

    // Show placeholder 96% score if no ATS analysis done yet, otherwise show actual latest score
    const heroScore = latestItem ? clampScore(latestItem.score) : 96;
    const latestFileName = latestItem?.file_name || latestItem?.resume_name || '';

    const filteredItems = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        const matchesQuery = (item: AtsSummaryItem) => {
            if (!query) return true;
            const resume = resumesMap[item.resume_id];
            const experienceTokens = (resume?.experiences || []).flatMap((exp: any) => [
                exp?.company_name,
                exp?.company,
                exp?.role,
                exp?.job_title,
                exp?.title,
            ]).filter(Boolean);
            const searchableParts = [
                item.resume_name,
                item.file_name,
                resume?.headline,
                resume?.file_name,
                ...experienceTokens,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return searchableParts.includes(query);
        };

        return [...items]
            .filter(matchesQuery)
            .sort((a, b) => {
                if (sortBy === 'highest') return b.score - a.score;
                if (sortBy === 'lowest') return a.score - b.score;
                return new Date(b.analyzed_on).getTime() - new Date(a.analyzed_on).getTime();
            });
    }, [items, resumesMap, searchQuery, sortBy]);

    // Reset visible count when filters change
    useEffect(() => {
        setVisibleCount(8);
    }, [searchQuery, sortBy]);

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-jakarta">
            <DashboardNavbar />
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
                {/* ── HERO SECTION ─────────────────────────────────────────────────────── */}
                <section
                    className="border border-[#CDE0FF] rounded-4xl p-5 md:p-8 relative shadow-sm overflow-hidden"
                    style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #DAEAFF 100%)' }}
                >
                    {/* Decorative Lines (Top Left) */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772103828/Group_4_tuicfu.png"
                        alt=""
                        className="absolute top-0 left-0 w-24 md:w-32 opacity-70 pointer-events-none"
                    />
                    <div className="relative z-10 grid grid-cols-1 items-center gap-6">
                        <div className="text-center md:text-left">
                            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight mb-2">
                                <span className="text-[#2563EB]">ATS-Friendly</span> Resume Evaluator
                            </h1>
                            <p className="text-sm text-gray-700 font-medium max-w-2xl mb-5 leading-relaxed mx-auto md:mx-0">
                                Ensure your resume gets noticed! Our ATS-Friendly Resume Evaluator scans your resume
                                against industry-standard Applicant Tracking Systems.
                            </p>
                            <button
                                onClick={handleCheckScore}
                                className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all shadow-md sm:w-auto w-full text-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-200 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-[#2563EB] hover:bg-blue-700 text-white hover:shadow-lg'}`}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z" /><path d="m14 7 3 3" /><path d="M5 6v4" /><path d="M19 14v4" /><path d="M10 2v2" /><path d="M7 8H3" /><path d="M21 16h-4" /><path d="M11 3H9" /></svg>
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Check ATS Score'}
                            </button>
                        </div>
                    </div>

                    <div className="relative z-20 mt-4 bg-[#F4EFE6] rounded-2xl p-4 md:p-5 lg:p-6 flex flex-col md:flex-row items-center justify-between gap-4 border border-[#E8E3D8] shadow-sm">
                        <div className="flex items-center gap-4 md:gap-5 self-stretch md:self-auto">
                            <ScoreRing score={heroScore} />
                            <div className="flex-1">
                                <h3 className="text-xl md:text-2xl font-extrabold text-gray-900 leading-tight mb-2">
                                    {latestItem ? (
                                        <>Check Out How Your Current<br />Resume Ranked!</>
                                    ) : (
                                        <>Ready to See How Your<br />Resume Performs?</>
                                    )}
                                </h3>
                                {latestItem ? (
                                    <div className="inline-flex items-center gap-2 bg-white px-4 py-2.5 rounded-xl border border-gray-200 shadow-sm max-w-full">
                                        <FileText className="text-red-500 shrink-0" size={16} />
                                        <span className="text-sm font-bold text-gray-700 truncate">
                                            {latestFileName}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="inline-flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-gray-200 shadow-sm">
                                        <FileText className="text-gray-400" size={14} />
                                        <span className="text-xs text-gray-500">No ATS analysis yet - get started!</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 w-full md:w-auto mt-2 md:mt-0 items-center md:items-end">
                            {latestItem ? (
                                <>
                                    <button
                                        onClick={() => handleViewReport(latestItem.resume_id)}
                                        className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-panda-green hover:bg-[#047857] text-white px-5 py-2 rounded-lg font-bold transition-all shadow-sm hover:shadow-md text-sm"
                                    >
                                        <TrendingUp size={15} />
                                        View Analysis
                                    </button>
                                    <button
                                        onClick={handleCheckScore}
                                        className={`w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg font-bold transition-colors shadow-sm text-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-100 text-gray-500 border border-gray-200 cursor-not-allowed opacity-50' : 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-300'}`}
                                    >
                                        {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Refresh score'}
                                    </button>
                                    {latestItem.analyzed_on && (
                                        <p className="text-xs font-medium text-gray-500 mt-1 uppercase tracking-wide">
                                            Last analyzed on {formatDate(latestItem.analyzed_on)}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handleCheckScore}
                                        className={`w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg font-bold transition-all shadow-sm text-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-200 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-panda-green hover:bg-[#047857] text-white hover:shadow-md'}`}
                                    >
                                        <TrendingUp size={15} />
                                        {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Get Your First Score'}
                                    </button>
                                    <p className="text-xs font-medium text-gray-500 mt-1 uppercase tracking-wide text-center">
                                        Upload or select a resume to begin
                                    </p>
                                </>
                            )}
                        </div>
                    </div>
                </section>

                {/* ── MY RESUME SCORES ─────────────────────────────────────────── */}
                <section>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4">
                        <div>
                            <h2 className="text-2xl font-extrabold text-gray-900 mb-1">My Resume Scores</h2>
                            <p className="text-sm text-gray-600 font-medium">Search by resume, company, or job role and review your latest ATS checks.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                            <div className="relative flex-1 sm:flex-none">
                                <svg className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search company or job role"
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl font-medium text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-panda-green focus:border-transparent sm:min-w-65 shadow-sm"
                                />
                            </div>
                            <div className="relative">
                                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'recent' | 'highest' | 'lowest')} className="w-full appearance-none pl-4 pr-10 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-panda-green shadow-sm cursor-pointer">
                                    <option value="recent">Most Recent</option>
                                    <option value="highest">Highest Score</option>
                                    <option value="lowest">Lowest Score</option>
                                </select>
                                <svg className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {loading && (
                        <div className="py-12 flex justify-center">
                            <div className="flex flex-col items-center gap-3">
                                <div className="w-8 h-8 border-4 border-panda-green border-t-transparent rounded-full animate-spin"></div>
                                <p className="text-sm text-gray-600">Loading your resume scores...</p>
                            </div>
                        </div>
                    )}
                    {error && !loading && (
                        <div className="py-6 text-sm text-red-600 font-bold bg-red-50 rounded-xl text-center border border-red-100">
                            <p className="mb-3">{error}</p>
                            <button
                                onClick={handleRetry}
                                className="inline-flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-700 transition-colors"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Retry
                            </button>
                        </div>
                    )}

                    {!loading && !error && items.length === 0 && (
                        <div className="py-12 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col items-center">
                            <FileText size={48} className="text-gray-300 mb-4" />
                            <p className="text-gray-500 font-bold text-lg mb-2">No ATS scans yet.</p>
                            <p className="text-gray-400 text-sm mb-4 text-center max-w-md">
                                Upload a resume or select from your saved resumes to get your first ATS compatibility score.
                            </p>
                            <button onClick={handleCheckScore} className={`font-bold py-2.5 px-6 rounded-xl transition-colors shadow-md ${agentManaged?.isManagedByAgent ? 'bg-gray-200 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-panda-green hover:bg-[#047857] text-white'}`}>
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Check ATS Score'}
                            </button>
                        </div>
                    )}

                    {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
                        <div className="py-12 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col items-center text-center px-4">
                            <FileText size={40} className="text-gray-300 mb-3" />
                            <p className="text-gray-700 font-bold text-lg mb-1">No matching resumes found.</p>
                            <p className="text-sm text-gray-500">Try searching by resume title, company name, or job role.</p>
                        </div>
                    )}

                    {!loading && !error && filteredItems.length > 0 && (
                        <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                            {filteredItems.slice(0, visibleCount).map((item) => {
                                const resume = resumesMap[item.resume_id];
                                const isUploadedResume = Boolean(resume?.is_manual);
                                const titleText = item.file_name || item.resume_name;
                                const templateHtml = resume?.template?.html_code || (resume?.template_id ? templatesMap[resume.template_id] : null);
                                const templateType = resume?.template_id ? templateTypesMap[resume.template_id] : undefined;

                                return (
                                    <div key={item.resume_id} className="bg-white rounded-2xl border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer relative" onClick={() => handleViewReport(item.resume_id)}>

                                {/* Resume preview / uploaded placeholder */}
                                        {isUploadedResume ? (
                                            <UploadedResumePreview fileName={item.file_name} resumeName={item.resume_name} />
                                        ) : (
                                            <AtsActualResumePreview resume={resume} templateHtml={templateHtml} templateType={templateType} />
                                        )}

                                        {/* Hover Overlay */}
                                        <div className="absolute inset-0 bg-panda-green/10 backdrop-blur-[1.5px] opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center pointer-events-none z-10">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleViewReport(item.resume_id);
                                                }}
                                                className="bg-panda-green hover:bg-[#047857] text-white font-bold px-6 py-2.5 rounded-xl shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-all pointer-events-auto"
                                            >
                                                View Report
                                            </button>
                                        </div>

                                        {/* Footer */}
                                        <div className="p-3 bg-white z-20 relative">
                                            <div className="flex justify-between items-start mb-3">
                                                <div className="pr-2">
                                                    <h3 className="font-extrabold text-gray-900 text-sm mb-0.5 truncate" title={titleText}>{titleText}</h3>
                                                    <p className="text-[10px] text-gray-500 font-medium tracking-wide">Updated {formatDate(item.analyzed_on)}</p>
                                                </div>
                                                <button className="text-gray-400 hover:text-gray-900 transition-colors pointer-events-auto">
                                                    <MoreVertical size={16} />
                                                </button>
                                            </div>
                                            <div>
                                                <span
                                                    className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm border border-transparent"
                                                    style={{ backgroundColor: getScoreBgColor(item.score), color: getScoreColor(item.score), borderColor: getScoreBgColor(item.score) === '#D1FAE5' ? '#A7F3D0' : getScoreBgColor(item.score) === '#FEF3C7' ? '#FDE68A' : '#FECACA' }}
                                                >
                                                    Resume Score: {item.score}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {visibleCount < filteredItems.length && (
                            <div className="flex justify-center mt-6">
                                <button
                                    onClick={() => setVisibleCount(prev => prev + 8)}
                                    className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-6 py-2.5 rounded-xl font-bold transition-colors shadow-sm text-sm"
                                >
                                    Load More ({filteredItems.length - visibleCount} remaining)
                                </button>
                            </div>
                        )}
                        </>
                    )}
                </section>

                {/* ── ATS HELP CARD ─────────────────────────────────────────── */}
                <section className="bg-[#F6FBF7] rounded-2xl border border-[#D1FAE5] shadow-sm relative overflow-hidden flex min-h-47 w-full items-center">
                    <div className="absolute inset-0 z-0">
                        <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773643673/Gemini_Generated_Image_1dzp3k1dzp3k1dzp_1_oeviks.png" alt="ATS assistant background" className="w-full h-full object-cover opacity-90 object-bottom" />
                    </div>
                    <div className="relative z-10 flex flex-row items-center w-full h-full px-4 md:px-8">
                        <div className="w-[62%] flex flex-col justify-center text-left py-4 md:py-6">
                            <h3 className="text-base md:text-lg lg:text-xl font-serif font-bold text-gray-900 mb-3 leading-tight">
                                Psst... Panda Has a Smart<br />Suggestion Just for You 👀
                            </h3>
                            <button
                                onClick={() => navigate('/pricing')}
                                className="bg-[#00A36C] hover:bg-[#008f5d] text-white px-4 py-2 rounded-lg text-xs md:text-sm font-bold shadow-lg transition-colors flex items-center gap-2 w-max"
                            >
                                Upgrade Now
                            </button>
                        </div>
                        <div className="w-[38%] h-full flex items-end justify-center pt-2">
                            <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355300/Adobe_Express_-_file_13_1_1_tjjjxr.png" alt="Panda assistant" className="h-30 md:h-36 object-contain drop-shadow-xl" />
                        </div>
                    </div>
                </section>

                {/* ── HOW IT WORKS ────────────────────────────────────────────── */}
                <section className="bg-white rounded-2xl p-3 md:p-4 shadow-sm border border-gray-200 max-w-7xl mx-auto my-2 relative overflow-hidden">
                    <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 text-center mb-4 flex items-center justify-center gap-2">
                        Panda's Guide: How It Works <span className="text-xl">🐼</span>
                    </h2>

                    <div className="relative flex flex-col md:flex-row items-center justify-between gap-12 md:gap-4 px-2 md:px-8">
                        {/* Dashed connector line */}
                        <div className="hidden md:block absolute top-9 left-[15%] right-[15%] border-t-[3px] border-dashed border-[#A7F3D0] z-0" />

                        {[
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/upload-file_1_dnli4s.png',
                                title: '1. Upload Your Resume',
                                desc: 'Send us your resume (PDF or DOCX), and let our system do the magic safely! ✨',
                            },
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png',
                                title: '2. AI-Powered Review',
                                desc: 'Our AI scans your resume for keywords, formatting, and content to give you an ATS score.',
                            },
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356791/Adobe_Express_-_file_19_1_duznzg.png',
                                title: '3. Check Your Results',
                                desc: 'See your resume score and quick tips to improve it instantly! ✅',
                            },
                        ].map((step, i) => (
                            <div key={i} className="relative z-10 flex flex-col items-center text-center flex-1 w-full max-w-60">
                                <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 bg-[#D1FAE5] shadow-sm border-4 border-white ring-1 ring-gray-100">
                                    <div className="w-12 h-12 rounded-full flex items-center justify-center bg-panda-green shadow-inner">
                                        <img src={step.img} alt={step.title} className="w-6 h-6 object-contain" />
                                    </div>
                                </div>
                                <h3 className="text-sm font-extrabold text-gray-900 mb-0.5">{step.title}</h3>
                                <p className="text-xs text-gray-600 font-medium leading-relaxed max-w-45">{step.desc}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-center mt-6">
                        <button
                            onClick={handleCheckScore}
                            className="inline-flex items-center gap-2 bg-panda-green hover:bg-[#047857] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 text-sm"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                            Check your Score!
                        </button>
                    </div>
                </section >
            </main >
        </div >
    );
};

export default AtsLandingPage;
