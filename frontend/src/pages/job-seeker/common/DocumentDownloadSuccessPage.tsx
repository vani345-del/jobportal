import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import {
    fetchResumeById,
    selectCurrentResume,
    selectResumesStatus,
} from '../../../store/slices/resume-builder/resumesSlice';
import {
    fetchCoverLetterById,
    selectCurrentCoverLetter,
    selectCoverLettersStatus,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import { selectSelectedFont, selectSectionOrder, selectHiddenSections, setSectionOrder } from '../../../store/slices/resume-builder/editorSlice';
import { resetJobOptimizer, selectTemplateSections } from '../../../store/slices/resume-builder/jobOptimizerSlice';
import { resumeBuilderApi } from '../resume-builder/api/resumeBuilderApi';
import { coverLettersApi } from '../cover-letters/api/coverLettersApi';
import { extractSectionOrderFromTemplate } from '../resume-builder/utils/templateParser';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
} from '../../../store/slices/resume-builder/templatesSlice';
import type { AppDispatch, RootState } from '../../../store';
import toast from 'react-hot-toast';

type DocumentKind = 'resume' | 'cover-letter';

interface DocumentDownloadSuccessPageProps {
    kind: DocumentKind;
}

const fallbackNameByKind: Record<DocumentKind, string> = {
    resume: 'Resume',
    'cover-letter': 'Cover_Letter',
};

function sanitizeFileName(value: string): string {
    return value
        // Strip file extensions first to prevent double-extension (e.g. "Krishna.pdf.pdf")
        .replace(/(\.(pdf|docx|doc|txt))+$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .trim();
}

function parseContentDispositionFilename(contentDisposition?: string): string | null {
    if (!contentDisposition) return null;

    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1]);
        } catch {
            return utf8Match[1];
        }
    }

    const plainMatch = contentDisposition.match(/filename="?([^\"]+)"?/i);
    return plainMatch?.[1] || null;
}

function normalizeDownloadSegment(value: string, fallback: string): string {
    const normalized = sanitizeFileName(value || '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    return normalized || fallback;
}

function buildResumeFallbackName(resume: any): string {
    const rawName = (resume?.file_name || '').trim();
    if (rawName) {
        return sanitizeFileName(rawName);
    }

    const fullName = normalizeDownloadSegment(
        `${resume?.first_name || ''} ${resume?.last_name || ''}`.trim() ||
        `${resume?.user?.first_name || ''} ${resume?.user?.last_name || ''}`.trim(),
        'User'
    );
    const role = normalizeDownloadSegment(resume?.headline || '', 'Resume');

    // File name format: "FirstName_LastName_Role" — no company name
    const parts = [fullName, role];
    return parts.join('_');
}

function buildCoverLetterFallbackName(coverLetter: any): string {
    const fullName = normalizeDownloadSegment(
        coverLetter?.generated_content?.full_name ||
        `${coverLetter?.generated_content?.first_name || ''} ${coverLetter?.generated_content?.last_name || ''}`,
        'User'
    );
    const role = normalizeDownloadSegment(
        coverLetter?.job_title || coverLetter?.title || coverLetter?.generated_content?.job_title || '',
        'Role'
    );
    return [fullName, 'CoverLetter', role].join('_');
}

export default function DocumentDownloadSuccessPage({ kind }: DocumentDownloadSuccessPageProps) {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const resume = useSelector(selectCurrentResume);
    const resumeStatus = useSelector(selectResumesStatus);
    const coverLetter = useSelector(selectCurrentCoverLetter);
    const coverLetterStatus = useSelector(selectCoverLettersStatus);
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const templates = useSelector(selectResumeTemplates);
    const optimizerTemplateSections = useSelector((state: RootState) => selectTemplateSections(state as any));

    const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
    const [isDownloadingDOCX, setIsDownloadingDOCX] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [lastFailedAction, setLastFailedAction] = useState<'pdf' | 'docx' | null>(null);

    const status = kind === 'resume' ? resumeStatus : coverLetterStatus;

    useEffect(() => {
        const docId = Number(id);
        if (!docId || Number.isNaN(docId)) {
            navigate(kind === 'resume' ? '/resume-builder' : '/cover-letters/list');
            return;
        }

        const load = async () => {
            const token = await getToken();
            if (!token) {
                navigate('/login');
                return;
            }

            if (kind === 'resume') {
                if (!resume || Number(resume.id) !== docId) {
                    await dispatch(fetchResumeById({ id: docId, token }));
                }
                return;
            }

            if (!coverLetter || Number(coverLetter.id) !== docId) {
                await dispatch(fetchCoverLetterById({ id: docId, token }));
            }
        };

        void load();
    }, [kind, id, navigate, getToken, dispatch, resume, coverLetter]);

    // Load templates if needed for section order derivation
    useEffect(() => {
        if (kind !== 'resume') return;
        const loadTemplates = async () => {
            if (templates.length === 0) {
                const token = await getToken();
                if (token) dispatch(fetchResumeTemplates(token));
            }
        };
        loadTemplates();
    }, [kind, dispatch, templates.length, getToken]);

    // Initialize section order from resume data (same logic as JobOptimizerSuccess)
    // This ensures the PDF download renders sections in the correct order
    useEffect(() => {
        if (kind !== 'resume') return;

        // Priority 1: optimizer-run section order from Redux state
        if (optimizerTemplateSections && optimizerTemplateSections.length > 0) {
            dispatch(setSectionOrder(optimizerTemplateSections));
            return;
        }

        // Priority 2: persisted section_order on the loaded resume row
        const persisted = (resume as any)?.section_order;
        if (persisted) {
            let parsed: string[] | null = null;
            if (Array.isArray(persisted)) {
                parsed = persisted as string[];
            } else if (typeof persisted === 'string') {
                try {
                    const maybe = JSON.parse(persisted);
                    if (Array.isArray(maybe)) parsed = maybe;
                } catch {
                    parsed = null;
                }
            }
            if (parsed && parsed.length > 0) {
                dispatch(setSectionOrder(parsed));
                return;
            }
        }

        // Priority 3: derive from the template HTML
        if (!resume?.template_id || templates.length === 0) return;
        const template = templates.find((t: any) => t.id === resume.template_id);
        if (!template) return;
        const htmlCode = (template as any)?.html_code || (template as any)?.htmlCode || '';
        if (!htmlCode) return;
        const order = extractSectionOrderFromTemplate(htmlCode);
        if (order.length > 0) {
            dispatch(setSectionOrder(order));
        }
    }, [kind, optimizerTemplateSections, resume, templates, dispatch]);

    const docTitle = useMemo(() => {
        if (kind === 'resume') {
            return resume?.file_name || resume?.headline || fallbackNameByKind.resume;
        }
        return coverLetter?.job_title || fallbackNameByKind['cover-letter'];
    }, [kind, resume, coverLetter]);

    const subtitle = useMemo(() => {
        if (kind === 'resume') {
            return 'Ready to apply for';
        }
        return 'Ready to apply for';
    }, [kind]);

    const editRoute = kind === 'resume' ? `/resume-builder/editor/${id}` : `/cover-letters/editor/${id}`;
    const listRoute = kind === 'resume' ? '/resume-builder' : '/cover-letters/list';

    const handleCreateAnother = () => {
        if (kind === 'resume') {
            dispatch(resetJobOptimizer());
            navigate('/resume-builder');
            return;
        }
        navigate('/cover-letters/templates');
    };

    const handleDownload = async (format: 'pdf' | 'docx') => {
        if (!id) return;
        if (kind === 'resume' && format === 'docx') {
            toast('Documents are coming soon, meanwhile download the PDF only', {
                icon: '⏳',
                style: {
                    borderRadius: '10px',
                    background: '#333',
                    color: '#fff',
                },
            });
            return;
        }

        if (format === 'pdf') setIsDownloadingPDF(true);
        if (format === 'docx') setIsDownloadingDOCX(true);
        setDownloadError(null);

        try {
            const token = await getToken();
            if (!token) {
                navigate('/login');
                return;
            }

            const docId = Number(id);
            if (!docId || Number.isNaN(docId)) return;

            let blob: Blob;
            let headerFilename: string | null = null;

            if (kind === 'resume') {
                const response = format === 'pdf'
                    ? await resumeBuilderApi.downloadPDF(docId, token, selectedFont, sectionOrder, hiddenSections)
                    : await resumeBuilderApi.downloadDOCX(docId, token, selectedFont, sectionOrder, hiddenSections);
                const cd = (response.headers as Record<string, string | undefined>)['content-disposition']
                    || (response.headers as Record<string, string | undefined>)['Content-Disposition'];
                headerFilename = parseContentDispositionFilename(cd);
                blob = new Blob([response.data], {
                    type: format === 'pdf'
                        ? 'application/pdf'
                        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                });
            } else {
                const response = format === 'pdf'
                    ? await coverLettersApi.downloadPDF(docId, token)
                    : await coverLettersApi.downloadDOCX(docId, token);
                const cd = (response.headers as Record<string, string | undefined>)['content-disposition']
                    || (response.headers as Record<string, string | undefined>)['Content-Disposition'];
                headerFilename = parseContentDispositionFilename(cd);
                blob = new Blob([response.data], {
                    type: format === 'pdf'
                        ? 'application/pdf'
                        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                });
            }

            const ext = format === 'pdf' ? 'pdf' : 'docx';
            const fileBase = kind === 'resume'
                ? buildResumeFallbackName(resume)
                : buildCoverLetterFallbackName(coverLetter);
            const downloadName = headerFilename || `${sanitizeFileName(fileBase) || fallbackNameByKind[kind]}.${ext}`;

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = downloadName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error: any) {
            const statusCode = error?.response?.status || error?.status;

            // Download endpoints return arraybuffer, so error.response.data may be a Blob.
            // We need to decode it to extract the JSON message.
            let errorMessage = error?.message || `Failed to download ${format.toUpperCase()}`;
            try {
                const rawData = error?.response?.data;
                if (rawData instanceof Blob) {
                    const text = await rawData.text();
                    const parsed = JSON.parse(text);
                    errorMessage = parsed?.message || parsed?.error || errorMessage;
                } else if (rawData && typeof rawData === 'object' && rawData.message) {
                    errorMessage = rawData.message;
                } else if (typeof rawData === 'string' && rawData.length > 0) {
                    try {
                        const parsed = JSON.parse(rawData);
                        errorMessage = parsed?.message || parsed?.error || errorMessage;
                    } catch {
                        errorMessage = rawData;
                    }
                }
            } catch {
                // keep default errorMessage
            }

            // Detect download limit exceeded (400/402/429 with specific message)
            const isLimitExceeded =
                (statusCode === 400 || statusCode === 402 || statusCode === 429) && (
                    errorMessage.toLowerCase().includes('download') ||
                    errorMessage.toLowerCase().includes('upgrade') ||
                    errorMessage.toLowerCase().includes('limit') ||
                    errorMessage.toLowerCase().includes('reach')
                );

            if (isLimitExceeded) {
                setShowUpgradeModal(true);
                setDownloadError(null);
                setLastFailedAction(null);
            } else {
                setDownloadError(errorMessage);
                setLastFailedAction(format);
                setShowErrorModal(true);
            }
        } finally {
            if (format === 'pdf') setIsDownloadingPDF(false);
            if (format === 'docx') setIsDownloadingDOCX(false);
        }
    };

    const handleRetryDownload = () => {
        if (!lastFailedAction) return;
        setShowErrorModal(false);
        setDownloadError(null);
        void handleDownload(lastFailedAction);
    };

    if (status === 'loading' || (kind === 'resume' && (!resume || Number(resume.id) !== Number(id))) || (kind === 'cover-letter' && (!coverLetter || Number(coverLetter.id) !== Number(id)))) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#FDFEFF]">
                <div className="text-center">
                    <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600" />
                    <p className="text-sm text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <DashboardNavbar />
            
            <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8">
                {/* Back to Dashboard Link */}
                <div className="max-w-3xl mx-auto mb-8">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        <span className="text-sm font-medium">Back to Dashboard</span>
                    </button>
                </div>

                {/* Main Content Container */}
                <div className="max-w-3xl mx-auto">
                    {/* Success Icon */}
                    <div className="flex justify-center mb-6">
                        <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg">
                            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                    </div>

                    {/* Heading */}
                    <h1 className="text-center text-3xl sm:text-4xl font-bold text-gray-900 mb-3">
                        {kind === 'resume' ? (
                            <>
                                <span className="text-emerald-500">Nailed it!</span> Your resume is optimized and ready to go ⚡
                            </>
                        ) : (
                            <>
                                <span className="text-emerald-500">You're all set!</span> Your cover letter is ready to go 🌟
                            </>
                        )}
                    </h1>

                    {/* Subtitle */}
                    <p className="text-center text-base text-gray-600 mb-10">
                        You're all set to apply with confidence for{' '}
                        <span className="font-semibold text-emerald-600">{docTitle}</span>
                    </p>

                    {/* Download Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                        {/* PDF Card */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
                            <div className="flex justify-center mb-4">
                                <div className="w-14 h-14 rounded-xl bg-red-50 flex items-center justify-center">
                                    <svg className="w-8 h-8 text-red-500" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4z" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-center font-bold text-gray-900 text-lg mb-2">Download PDF</h3>
                            <p className="text-center text-sm text-gray-500 mb-4">
                                Designed for direct submission, preserving formatting across all devices.
                            </p>
                            <button
                                onClick={() => void handleDownload('pdf')}
                                disabled={isDownloadingPDF}
                                className="w-full py-3 rounded-xl border-2 border-gray-300 text-sm font-semibold text-gray-700 hover:border-emerald-500 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {isDownloadingPDF ? 'Downloading...' : 'Get PDF'}
                            </button>
                        </div>

                        {/* Word Card */}
                        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow relative">
                            <div className="absolute top-4 right-4">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                                    💚 Pro
                                </span>
                            </div>
                            <div className="flex justify-center mb-4">
                                <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center">
                                    <svg className="w-8 h-8 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4z" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-center font-bold text-gray-900 text-lg mb-2">Download Word</h3>
                            <p className="text-center text-sm text-gray-500 mb-4">
                                Fully editable .docx format - best if you need to make final manual tweaks.
                            </p>
                            <button
                                onClick={() => void handleDownload('docx')}
                                disabled={true}
                                className="w-full py-3 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-400 bg-gray-50 cursor-not-allowed transition-all flex items-center justify-center gap-2"
                            >
                                <span>Coming Soon</span>
                                <span className="text-xs font-bold text-white bg-amber-400 px-2 py-0.5 rounded-full">Soon</span>
                            </button>
                        </div>
                    </div>

                    {/* Error Banner */}
                    {downloadError && !showErrorModal && (
                        <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 mb-6">
                            <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                            <p className="text-sm text-red-700 flex-1">{downloadError}</p>
                            <button onClick={() => setDownloadError(null)} className="text-red-400 hover:text-red-600 font-bold text-xl">×</button>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
                        <button
                            onClick={() => navigate(editRoute)}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-sm hover:bg-emerald-600 hover:border-emerald-600 transition-all min-w-[180px]"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Edit Manually
                        </button>
                        <button
                            onClick={() => navigate(listRoute)}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-gray-300 bg-white text-gray-700 font-semibold text-sm hover:bg-gray-50 hover:border-gray-400 transition-all min-w-[180px]"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                            </svg>
                            View All Build
                        </button>
                    </div>

                    {/* Tailor Another Link */}
                    <div className="flex justify-center mb-10">
                        <button
                            onClick={handleCreateAnother}
                            className="inline-flex items-center gap-2 text-emerald-600 hover:text-emerald-700 font-medium text-sm transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            {kind === 'resume' ? 'Tailor Another Resume?' : 'Tailor Another Cover Letter?'}
                        </button>
                    </div>

                    {/* What's NEXT Box */}
                    <div className="bg-gradient-to-br from-cyan-50 to-blue-50 border-2 border-cyan-200 rounded-2xl p-6 shadow-sm">
                        <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-3">
                            <span className="text-2xl">💡</span>
                            <span>What's NEXT DEXTER?</span>
                        </h3>
                        <p className="text-sm text-gray-700 leading-relaxed">
                            Apply within 24 hours for the best chances of visibility. {kind === 'resume' ? "We've also generated a matching cover letter draft for you" : "Make sure your resume is also optimized"}{' '}
                            <button
                                onClick={() => navigate(kind === 'resume' ? '/cover-letters' : '/resume-builder')}
                                className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline"
                            >
                                {kind === 'resume' ? 'view Cover Letter' : 'view Resume'}
                            </button>
                        </p>
                    </div>
                </div>
            </main>

            {/* Error Modal */}
            {showErrorModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                        <div className="flex justify-center mb-4">
                            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                                <svg className="w-6 h-6 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                            </div>
                        </div>
                        <h3 className="text-center text-xl font-bold text-gray-900 mb-2">
                            {lastFailedAction === 'pdf' ? 'PDF Generation Failed' : 'Document Generation Failed'}
                        </h3>
                        <p className="text-center text-gray-600 mb-6">
                            {downloadError || 'We encountered an error. Please try again.'}
                        </p>
                        <div className="flex gap-3 justify-center">
                            <button
                                onClick={() => { setShowErrorModal(false); setDownloadError(null); }}
                                className="px-6 py-2.5 border-2 border-gray-200 rounded-xl text-gray-700 font-semibold text-sm hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRetryDownload}
                                className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors"
                            >
                                Try Again
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Upgrade Modal — shown when download limit is exceeded */}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message="You have used all your resume downloads. Upgrade your plan to continue downloading."
                featureType="resume"
            />
        </div>
    );
}
