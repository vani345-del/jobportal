import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { MoreVertical, FileText, FilePlus } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import type { DashboardCareerDoc } from '../types';
import { resumeBuilderApi, type Resume } from '../../resume-builder/api/resumeBuilderApi';
import { useTemplateRenderer } from '../../resume-builder/hooks/useTemplateRenderer';
import type { ResumeContent } from '../../resume-builder/types';
import { getApiUrl } from '../../../../config/api';
import { useToast } from '../../../../context/ToastContext';
import type { RootState } from '../../../../store';

dayjs.extend(relativeTime);

function formatDate(dateStr?: string): string | null {
    if (!dateStr) return null;
    const d = dayjs(dateStr);
    if (!d.isValid()) return null;
    return `Updated ${d.format('DD MMM YY')}`;
}

function getPreviewLines(previewText?: string): string[] {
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
}

function toSingleLine(text?: string | null): string {
    return (text || '').replace(/\s+/g, ' ').trim();
}

function renderCoverLetterPreviewHtml(templateHtml: string, generatedContent: Record<string, string>): string {
    let rendered = templateHtml;

    Object.entries(generatedContent || {}).forEach(([key, value]) => {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        rendered = rendered.replace(regex, value || '');
    });

    // Clear unresolved placeholders to avoid leaking braces in preview.
    rendered = rendered.replace(/\{\{\w+\}\}/g, '');

    const previewStyles = `
        <style>
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                height: 100% !important;
                background: #fff !important;
                overflow: hidden !important;
            }
            body {
                padding: 26px !important;
                font-size: 14px !important;
                line-height: 1.55 !important;
                color: #111827 !important;
                box-sizing: border-box !important;
            }
            * {
                box-sizing: border-box !important;
                max-width: 100% !important;
            }
        </style>
    `;

    if (rendered.includes('</head>')) {
        rendered = rendered.replace('</head>', `${previewStyles}</head>`);
    } else {
        rendered = `${previewStyles}${rendered}`;
    }

    return rendered;
}

function mapResumeToContent(resume: Resume | null, fallbackName: string): ResumeContent | null {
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
}

/* ── Placeholder card for new users ─────────────────────────── */
export function CareerDocPlaceholderCard({
    type,
}: {
    type: 'resume' | 'cover-letter';
}) {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const isResume = type === 'resume';
    const label = isResume ? 'Resume' : 'Cover Letter';
    const route = isResume ? '/resume-builder' : '/cover-letters';
    const actionLabel = isResume ? 'Create Resume' : 'Generate Cover Letter';

    return (
        <div className="bg-white rounded-xl border border-dashed border-gray-300 shadow-sm overflow-hidden flex flex-col">
            <div className="p-3 border-b border-gray-100">
                <div className="relative mx-auto w-full max-w-62.5 aspect-3/4 bg-gray-50 border border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center gap-3">
                    <div className="w-16 h-20 bg-white border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                        <FilePlus size={24} className="text-gray-300" />
                    </div>
                    <p className="text-[12px] text-gray-400 font-medium text-center">
                        No {label} yet
                    </p>
                </div>
            </div>

            {/* Info */}
            <div className="p-4 flex items-center justify-between">
                <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-gray-400 uppercase tracking-wide truncate">
                        {label}
                    </h4>
                    <p className="text-[11px] text-gray-300 mt-0.5">
                        Not created yet
                    </p>
                </div>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        if (agentManaged?.isManagedByAgent) {
                            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                            return;
                        }
                        navigate(route);
                    }}
                    className="shrink-0 ml-3 bg-panda-green text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg hover:bg-[#047857] transition-colors"
                >
                    {actionLabel}
                </button>
            </div>
        </div>
    );
}

/* ── Main career doc card ───────────────────────────────────── */
export default function CareerDocCard(props: DashboardCareerDoc) {
    const { id, name, type, updatedAt, isDefault, atsScore, isUploaded, previewText } = props;
    const navigate = useNavigate();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { getToken } = useAuth();
    const isResume = type === 'resume';
    const typeLabel = isResume ? 'Resume' : 'Cover Letter';
    const formattedDate = formatDate(updatedAt);
    const previewLines = getPreviewLines(previewText);
    const [resumeDetail, setResumeDetail] = useState<Resume | null>(null);
    const [templateHtml, setTemplateHtml] = useState<string | null>(null);
    const [templateType, setTemplateType] = useState<string>('resume');
    const [coverLetterPreviewHtml, setCoverLetterPreviewHtml] = useState<string>('');
    const [isLoadingTemplate, setIsLoadingTemplate] = useState<boolean>(() => isResume && !isUploaded);
    const [isLoadingCoverLetter, setIsLoadingCoverLetter] = useState<boolean>(() => !isResume);
    const previewContainerRef = useRef<HTMLDivElement | null>(null);
    const [previewScale, setPreviewScale] = useState(0.22);

    useEffect(() => {
        let mounted = true;

        const loadResume = async () => {
            if (!isResume || isUploaded) {
                if (mounted) {
                    setResumeDetail(null);
                    setIsLoadingTemplate(false);
                }
                return;
            }

            if (mounted) {
                setIsLoadingTemplate(true);
            }

            try {
                const token = await getToken();
                if (!token) {
                    if (mounted) setIsLoadingTemplate(false);
                    return;
                }

                const response = await resumeBuilderApi.fetchResume(id, token);
                const payload = response.data?.data;
                if (mounted && payload) {
                    setResumeDetail(payload);
                }
            } catch {
                if (mounted) {
                    setResumeDetail(null);
                    setIsLoadingTemplate(false);
                }
            }
        };

        void loadResume();

        return () => {
            mounted = false;
        };
    }, [id, isResume, isUploaded, getToken]);

    useEffect(() => {
        let mounted = true;

        const loadTemplate = async () => {
            if (!isResume || isUploaded) {
                if (mounted) {
                    setTemplateHtml(null);
                    setIsLoadingTemplate(false);
                }
                return;
            }

            // Wait until resume details are loaded before deciding preview readiness.
            if (!resumeDetail) {
                if (mounted) {
                    setIsLoadingTemplate(true);
                }
                return;
            }

            if (!resumeDetail.template_id) {
                if (mounted) {
                    setTemplateHtml(null);
                    setIsLoadingTemplate(false);
                }
                return;
            }

            if (mounted) {
                setIsLoadingTemplate(true);
            }

            try {
                const token = await getToken();
                if (!token) {
                    if (mounted) setIsLoadingTemplate(false);
                    return;
                }

                const response = await resumeBuilderApi.fetchTemplateById(resumeDetail.template_id, token);
                const tmpl = response.data?.data;
                if (mounted && tmpl?.html_code) {
                    setTemplateHtml(tmpl.html_code);
                    setTemplateType(tmpl.template_type || 'resume');
                }
            } catch {
                if (mounted) setTemplateHtml(null);
            } finally {
                if (mounted) setIsLoadingTemplate(false);
            }
        };

        void loadTemplate();

        return () => {
            mounted = false;
        };
    }, [isResume, isUploaded, resumeDetail?.template_id, getToken]);

    useEffect(() => {
        let mounted = true;

        const loadCoverLetterPreview = async () => {
            if (isResume) {
                if (mounted) {
                    setCoverLetterPreviewHtml('');
                    setIsLoadingCoverLetter(false);
                }
                return;
            }

            try {
                const token = await getToken();
                if (!token) {
                    if (mounted) setIsLoadingCoverLetter(false);
                    return;
                }

                const response = await axios.get(getApiUrl(`/api/cover-letters/${id}`), {
                    headers: { Authorization: `Bearer ${token}` },
                });

                const payload = response.data?.data;
                const htmlCode: string = payload?.template?.html_code || '';
                const content: Record<string, string> = payload?.generated_content || {};

                if (!mounted) return;

                if (htmlCode && Object.keys(content).length > 0) {
                    setCoverLetterPreviewHtml(renderCoverLetterPreviewHtml(htmlCode, content));
                } else {
                    setCoverLetterPreviewHtml('');
                }
            } catch {
                if (mounted) setCoverLetterPreviewHtml('');
            } finally {
                if (mounted) setIsLoadingCoverLetter(false);
            }
        };

        void loadCoverLetterPreview();

        return () => {
            mounted = false;
        };
    }, [getToken, id, isResume]);

    useEffect(() => {
        const el = previewContainerRef.current;
        if (!el) return;

        const baseWidth = 793;
        const baseHeight = 1122;

        const resize = () => {
            const w = el.clientWidth - 12;
            const h = el.clientHeight - 12;
            const s = Math.min(w / baseWidth, h / baseHeight);
            if (Number.isFinite(s) && s > 0) {
                setPreviewScale(s);
            }
        };

        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        return () => observer.disconnect();
    }, [isResume, coverLetterPreviewHtml]);

    const resumeContent = useMemo(() => mapResumeToContent(resumeDetail, name), [resumeDetail, name]);
    const { renderedHtml } = useTemplateRenderer(templateHtml, resumeContent, undefined, templateType);
    
    // Uploaded ATS docs route to ATS report, builder resumes to builder editor
    // Cover letters route to cover letter editor
    let route = `/cover-letters/editor/${id}`;
    if (isResume) {
        route = isUploaded ? `/ats-check/report/${id}` : `/resume-builder/editor/${id}`;
    }

    if (isResume) {
        return (
            <div
                data-testid="career-doc-card"
                role="button"
                tabIndex={0}
                onClick={(e) => {
                    if (agentManaged?.isManagedByAgent) {
                        e.stopPropagation();
                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                        return;
                    }
                    navigate(route);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (agentManaged?.isManagedByAgent) {
                            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                            return;
                        }
                        navigate(route);
                    }
                }}
                className="bg-white rounded-xl border border-gray-200 p-3 hover:shadow-md transition-all cursor-pointer overflow-hidden"
            >
                <div className="flex items-center gap-3 mb-2">
                    <h4 className="text-[15px] font-bold text-gray-900 truncate flex-1">
                        {name}
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#e0fbf1] text-[#10b981]">
                        {isUploaded ? 'UPLOADED' : (templateType || 'resume').toUpperCase()}
                    </span>
                </div>

                <p className="text-[12px] leading-relaxed text-gray-500">
                    {formattedDate || 'Updated recently'}
                </p>

                <div ref={previewContainerRef} className="relative mt-3 mx-auto w-full max-w-62.5 aspect-3/4 bg-white rounded-lg border border-gray-200 overflow-hidden">
                    {isLoadingTemplate ? (
                        <div className="absolute inset-0 flex flex-col gap-2 p-3 animate-pulse">
                            {Array.from({ length: 8 }).map((_, i) => (
                                <div
                                    key={`skel-${id}-${i}`}
                                    className="h-2 bg-gray-200 rounded-sm"
                                    style={{ width: `${[90, 75, 85, 60, 80, 70, 88, 65][i] ?? 80}%` }}
                                />
                            ))}
                        </div>
                    ) : renderedHtml ? (
                        <iframe
                            srcDoc={renderedHtml}
                            title={`${name} Preview`}
                            sandbox="allow-scripts"
                            scrolling="no"
                            className="absolute top-0 left-0 border-none bg-white pointer-events-none"
                            style={{
                                width: '793px',
                                height: '1122px',
                                transform: `scale(${previewScale})`,
                                transformOrigin: 'top left',
                                overflow: 'hidden',
                            }}
                        />
                    ) : (
                        <div className="absolute inset-0 p-3 flex flex-col gap-1.5">
                            {(previewLines.length > 0 ? previewLines : ['Resume preview unavailable']).map((line, i) => (
                                <p key={`${id}-fallback-${i}`} className="text-xs text-gray-500 truncate">{toSingleLine(line)}</p>
                            ))}
                        </div>
                    )}

                    {isDefault && (
                        <span className="absolute top-2 right-2 bg-panda-green text-white text-[10px] font-bold px-2 py-0.5 rounded-md z-10">
                            Default
                        </span>
                    )}
                </div>

                {atsScore != null && (
                    <div className="mt-3">
                        <span className="bg-[#ECFDF5] text-panda-green text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#D1FAE5]">
                            Resume Score: {atsScore}%
                        </span>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div
            data-testid="career-doc-card"
            role="button"
            tabIndex={0}
            onClick={(e) => {
                if (agentManaged?.isManagedByAgent) {
                    e.stopPropagation();
                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                    return;
                }
                navigate(route);
            }}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (agentManaged?.isManagedByAgent) {
                        showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                        return;
                    }
                    navigate(route);
                }
            }}
            className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all cursor-pointer group overflow-hidden flex flex-col"
        >
            <div className="p-3 border-b border-gray-100">
                <div ref={previewContainerRef} className="relative mx-auto w-full max-w-62.5 aspect-3/4 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
                    {isLoadingCoverLetter ? (
                        <div className="absolute inset-0 flex flex-col gap-2 p-3 animate-pulse">
                            <div className="h-2.5 bg-gray-300 rounded-sm w-1/2 mb-2" />
                            {Array.from({ length: 7 }).map((_, i) => (
                                <div
                                    key={`cl-skel-${id}-${i}`}
                                    className="h-1.5 bg-gray-200 rounded-sm"
                                    style={{ width: `${[88, 75, 92, 65, 80, 70, 85][i] ?? 80}%` }}
                                />
                            ))}
                        </div>
                    ) : coverLetterPreviewHtml ? (
                        <div
                            className="absolute top-0 left-0"
                            style={{
                                width: '793px',
                                height: '1122px',
                                transform: `scale(${previewScale})`,
                                transformOrigin: 'top left',
                            }}
                        >
                            <iframe
                                srcDoc={coverLetterPreviewHtml}
                                title={`${name} Cover Letter Preview`}
                                sandbox="allow-scripts"
                                scrolling="no"
                                className="w-full h-full border-none bg-white pointer-events-none"
                            />
                        </div>
                    ) : (
                        <div className="absolute inset-0 p-3.5 flex flex-col gap-2">
                            <div className="flex flex-col gap-1 border-b border-gray-100 pb-2 mb-1">
                                <p className="text-[8px] font-bold tracking-wide text-gray-700 uppercase truncate">
                                    {name}
                                </p>
                                <div className="h-1.5 bg-gray-300 rounded-sm w-1/2" />
                            </div>

                            {previewLines.length > 0 ? (
                                <div className="flex flex-col gap-1">
                                    {previewLines.map((line, i) => (
                                        <p
                                            key={`${id}-line-${i}`}
                                            className="text-[8px] leading-[1.2] text-gray-500 truncate"
                                        >
                                            {line}
                                        </p>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col gap-1.5">
                                    {[96, 88, 75, 92, 68, 84].map((w, i) => (
                                        <div
                                            key={i}
                                            className="h-1.5 bg-gray-200 rounded-sm"
                                            style={{ width: `${w}%` }}
                                        />
                                    ))}
                                </div>
                            )}

                            <div className="absolute top-3 left-3 opacity-20">
                                <FileText size={14} className="text-gray-600" />
                            </div>
                        </div>
                    )}
                </div>

                {/* Default badge */}
                {isDefault && (
                    <span className="absolute top-3 right-3 bg-panda-green text-white text-[10px] font-bold px-2.5 py-1 rounded-md">
                        Default
                    </span>
                )}
            </div>

            {/* Info */}
            <div className="p-4">
                <div className="flex items-start justify-between mb-1">
                    <h4 className="font-bold text-sm text-gray-900 truncate flex-1 uppercase tracking-wide group-hover:text-panda-green transition-colors">
                        {name}
                    </h4>
                    <button
                        onClick={(e) => e.stopPropagation()}
                        className="text-gray-400 hover:text-gray-600 shrink-0 ml-2"
                    >
                        <MoreVertical size={15} />
                    </button>
                </div>
                {formattedDate && (
                    <p className="text-[11px] text-gray-400 mb-2">{formattedDate}</p>
                )}
                {atsScore != null ? (
                    <span className="bg-[#ECFDF5] text-panda-green text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#D1FAE5]">
                        Resume Score: {atsScore}%
                    </span>
                ) : (
                    <span className="bg-[#ECFDF5] text-panda-green text-[10px] font-bold px-2.5 py-1 rounded-full border border-[#D1FAE5]">
                        {typeLabel}
                    </span>
                )}
            </div>
        </div>
    );
}
