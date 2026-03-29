import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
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
import { selectSelectedFont } from '../../../store/slices/resume-builder/editorSlice';
import { resetJobOptimizer } from '../../../store/slices/resume-builder/jobOptimizerSlice';
import { resumeBuilderApi } from '../resume-builder/api/resumeBuilderApi';
import { coverLettersApi } from '../cover-letters/api/coverLettersApi';
import type { AppDispatch, RootState } from '../../../store';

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
    const fullName = normalizeDownloadSegment(
        `${resume?.first_name || ''} ${resume?.last_name || ''}`.trim() ||
        `${resume?.user?.first_name || ''} ${resume?.user?.last_name || ''}`.trim(),
        'User'
    );
    const role = normalizeDownloadSegment(resume?.headline || '', 'Role');
    const company = normalizeDownloadSegment(
        resume?.experiences?.[0]?.company_name || resume?.experiences?.[0]?.company || '',
        ''
    );

    const parts = [fullName, 'Resume', role];
    if (company) parts.push(company);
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

    const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
    const [isDownloadingDOCX, setIsDownloadingDOCX] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [showErrorModal, setShowErrorModal] = useState(false);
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

    const docTitle = useMemo(() => {
        if (kind === 'resume') {
            return resume?.headline || fallbackNameByKind.resume;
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
            navigate('/resume-builder/job-optimizer/input');
            return;
        }
        navigate('/cover-letters/templates');
    };

    const handleDownload = async (format: 'pdf' | 'docx') => {
        if (!id) return;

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
                    ? await resumeBuilderApi.downloadPDF(docId, token, selectedFont)
                    : await resumeBuilderApi.downloadDOCX(docId, token, selectedFont);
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
            setDownloadError(error?.message || `Failed to download ${format.toUpperCase()}`);
            setLastFailedAction(format);
            setShowErrorModal(true);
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

    if (status === 'loading' && !resume && !coverLetter) {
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
        <div className="h-screen flex flex-col bg-[#FDFEFF] overflow-hidden">
            <DashboardNavbar />

            <div className="flex-1 flex flex-col items-center justify-center px-4 py-3">
                <div className="w-full max-w-xl">
                    <div className="flex justify-center mb-2">
                        <div className="w-11 h-11 rounded-full bg-emerald-100 flex items-center justify-center shadow-md shadow-emerald-200/40">
                            <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                    </div>

                    <h1 className="text-center text-xl sm:text-2xl font-bold text-gray-900 mb-1">
                        {kind === 'resume' ? 'Nailed it! Your resume is optimized ⚡' : 'You are good to go! Your cover letter is ready 🌟'}
                    </h1>
                    <p className="text-center text-xs text-gray-500 mb-4">
                        {subtitle}
                        {' '}
                        <span className="font-semibold text-emerald-600">{docTitle}</span>
                    </p>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-white rounded-xl border border-gray-100 p-3 shadow-sm">
                            <div className="flex justify-center mb-2">
                                <div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center">
                                    <svg className="w-5 h-5 text-red-500" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4z" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-center font-bold text-gray-900 text-sm mb-0.5">Download PDF</h3>
                            <p className="text-center text-[10px] text-gray-500 mb-2">Preserves formatting across all devices.</p>
                            <button onClick={() => void handleDownload('pdf')} disabled={isDownloadingPDF} className="w-full py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 transition-all">
                                {isDownloadingPDF ? 'Downloading...' : 'Get PDF'}
                            </button>
                        </div>
                        <div className="bg-white rounded-xl border border-gray-100 p-3 shadow-sm relative">
                            <div className="absolute top-2 right-2">
                                <span className="text-[9px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">💚 Pro</span>
                            </div>
                            <div className="flex justify-center mb-2">
                                <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                                    <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4z" />
                                    </svg>
                                </div>
                            </div>
                            <h3 className="text-center font-bold text-gray-900 text-sm mb-0.5">Download Word</h3>
                            <p className="text-center text-[10px] text-gray-500 mb-2">Editable .docx for manual tweaks.</p>
                            <button onClick={() => void handleDownload('docx')} disabled={isDownloadingDOCX} className="w-full py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 transition-all">
                                {isDownloadingDOCX ? 'Downloading...' : 'Get WORD'}
                            </button>
                        </div>
                    </div>

                    {downloadError && !showErrorModal && (
                        <div className="mb-3 rounded-lg bg-red-50 border border-red-200 p-2.5 flex items-center gap-2">
                            {downloadError}
                            <button onClick={() => setDownloadError(null)} className="text-red-400 hover:text-red-600 font-bold">x</button>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 mb-3">
                        <button
                            onClick={() => navigate(editRoute)}
                            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-xs hover:bg-emerald-600 transition-all"
                        >
                            Edit Manually
                        </button>
                        <button
                            onClick={() => navigate(listRoute)}
                            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-gray-700 font-semibold text-xs hover:bg-gray-50 transition-all"
                        >
                            View All Build
                        </button>
                    </div>

                    <div className="flex items-center justify-center gap-4 mb-3">
                        <button onClick={handleCreateAnother} className="text-xs text-emerald-600 hover:text-emerald-700 font-medium hover:underline">
                            {kind === 'resume' ? 'Tailor Another Resume?' : 'Tailor Another Cover Letter?'}
                        </button>
                        <span className="text-gray-300">|</span>
                        <button onClick={() => navigate('/dashboard')} className="text-xs text-gray-500 hover:text-gray-700 font-medium hover:underline">
                            Back to Dashboard
                        </button>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900 mb-0.5">
                            <span>💡</span> What's Next?
                        </h3>
                        <p className="text-xs text-gray-600">
                            Apply within 24 hours for best visibility.
                            {' '}
                            <button
                                onClick={() => navigate(kind === 'resume' ? '/cover-letters' : '/resume-builder')}
                                className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline"
                            >
                                {kind === 'resume' ? 'Generate Cover Letter' : 'Build Resume'}
                            </button>
                        </p>
                    </div>
                </div>
            </div>

            {showErrorModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                        <h3 className="text-center text-xl font-bold text-gray-900 mb-2">
                            {lastFailedAction === 'pdf' ? 'PDF Generation Failed' : 'Document Generation Failed'}
                        </h3>
                        <p className="text-center text-gray-600 mb-6">
                            {downloadError || 'We encountered an error. Please try again.'}
                        </p>
                        <div className="flex gap-3 justify-center">
                            <button onClick={() => { setShowErrorModal(false); setDownloadError(null); }} className="px-6 py-2.5 border-2 border-gray-200 rounded-xl text-gray-700 font-semibold text-sm hover:bg-gray-50">Cancel</button>
                            <button onClick={handleRetryDownload} className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700">Try Again</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
