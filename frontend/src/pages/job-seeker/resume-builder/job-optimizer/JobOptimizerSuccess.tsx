import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useSelector, useDispatch } from 'react-redux';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../../components/modals/UpgradeModal';
import { useSubscriptionUsage } from '../../../../hooks/useSubscriptionUsage';
import {
    fetchResumeById,
    selectCurrentResume,
    selectResumesStatus,
} from '../../../../store/slices/resume-builder/resumesSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
} from '../../../../store/slices/resume-builder/templatesSlice';
import { selectSelectedFont, selectSectionOrder, selectHiddenSections, setSectionOrder } from '../../../../store/slices/resume-builder/editorSlice';
import { resumeBuilderApi, RESUME_AUTH_EXPIRED_EVENT } from '../api/resumeBuilderApi';
import { extractSectionOrderFromTemplate } from '../utils/templateParser';
import { selectTemplateSections } from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import type { AppDispatch, RootState } from '../../../../store';
import toast from 'react-hot-toast';

const sanitizeFileName = (value: string): string => {
    return value
        // Strip known file extensions first to prevent double-extension downloads
        .replace(/\.(pdf|docx|doc|txt)$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .trim();
};

const parseContentDispositionFilename = (contentDisposition?: string): string | null => {
    if (!contentDisposition) return null;
    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1]);
        } catch {
            return utf8Match[1];
        }
    }
    const plainMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
    return plainMatch?.[1] || null;
};

export const JobOptimizerSuccess: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const resume = useSelector(selectCurrentResume);
    const status = useSelector(selectResumesStatus);
    const templates = useSelector(selectResumeTemplates);
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const optimizerTemplateSections = useSelector((state: RootState) => selectTemplateSections(state as any));

    // Fetch usage stats for the upgrade modal
    const { usage, refetch: refetchUsage } = useSubscriptionUsage();

    const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
    const [isDownloadingDOCX, setIsDownloadingDOCX] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [showLimitModal, setShowLimitModal] = useState(false);
    const [lastFailedAction, setLastFailedAction] = useState<'pdf' | 'docx' | null>(null);

    // Detect if an error is a download limit error
    const isDownloadLimitMessage = (message: string): boolean => {
        const msg = (message || '').toLowerCase();
        return (
            msg.includes('download limit') ||
            msg.includes('resume downloads') ||
            msg.includes('used all your resume downloads') ||
            msg.includes('job-tailored resume') ||
            msg.includes('job tailored resume') ||
            msg.includes('upgrade your plan') ||
            msg.includes('purchase an add-on') ||
            msg.includes('purchase an addon')
        );
    };

    const extractDownloadErrorMessage = async (error: any): Promise<string> => {
        const responseData = error?.response?.data;

        if (responseData instanceof Blob) {
            try {
                const text = await responseData.text();
                if (text) {
                    try {
                        const parsed = JSON.parse(text);
                        if (typeof parsed?.message === 'string') return parsed.message;
                        if (Array.isArray(parsed?.message)) return parsed.message.join(', ');
                    } catch {
                        return text;
                    }
                }
            } catch {
                // Fall through to other handlers.
            }
        }

        if (typeof responseData?.message === 'string') return responseData.message;
        if (Array.isArray(responseData?.message)) return responseData.message.join(', ');
        if (typeof responseData === 'string') return responseData;
        if (typeof error?.message === 'string') return error.message;
        return '';
    };

    useEffect(() => {
        const fetchData = async () => {
            if (!id) { navigate('/resume-builder'); return; }
            try {
                const token = await getToken();
                if (token) await dispatch(fetchResumeById({ id: parseInt(id), token })).unwrap();
            } catch (error) {
                console.error('Failed to fetch resume:', error);
            }
        };
        if (!resume || Number(resume.id) !== Number(id)) fetchData();
    }, [id, dispatch, navigate, resume, getToken]);

    useEffect(() => {
        const loadTemplates = async () => {
            if (templates.length === 0) {
                const token = await getToken();
                if (token) dispatch(fetchResumeTemplates(token));
            }
        };
        loadTemplates();
    }, [dispatch, templates.length, getToken]);

    useEffect(() => {
        const handleAuthExpired = () => navigate('/login');
        window.addEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        return () => window.removeEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
    }, [navigate]);

    // Derive section order and sync it to editorSlice so PDF/DOCX downloads
    // render every user-owned section (template-native + user extras) in the
    // correct order. The optimizer backend computes a merged order — template
    // sections first, followed by any user-owned sections the template does
    // not natively render (e.g. user has Projects but the template has none),
    // EXCEPT summary which stays template-gated.
    //
    // Priority:
    //   1. `templateSections` returned by the backend during this optimizer
    //      run (most accurate, contains template + user extras).
    //   2. The resume row's persisted `section_order` (matches #1; survives
    //      page reload after Redux state has been cleared).
    //   3. Derive from the template HTML (legacy fallback for direct visits
    //      where neither #1 nor #2 is available).
    useEffect(() => {
        // Priority 1: optimizer-run section order from Redux state.
        if (optimizerTemplateSections && optimizerTemplateSections.length > 0) {
            dispatch(setSectionOrder(optimizerTemplateSections));
            return;
        }

        // Priority 2: persisted section_order on the loaded resume row. The
        // backend stores this as a JSON-stringified array on the column, so
        // we parse defensively (already-an-array shape is also accepted).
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

        // Priority 3: legacy fallback — derive from the template HTML.
        if (!resume?.template_id || templates.length === 0) return;
        const template = templates.find((t: any) => t.id === resume.template_id);
        if (!template) return;
        const htmlCode = template?.html_code || (template as any).htmlCode || '';
        if (!htmlCode) return;
        const order = extractSectionOrderFromTemplate(htmlCode);
        if (order.length > 0) {
            dispatch(setSectionOrder(order));
        }
    }, [optimizerTemplateSections, resume, templates, dispatch]);

    const handleDownloadPDF = async () => {
        if (!id) return;
        setIsDownloadingPDF(true);
        setDownloadError(null);
        try {
            const token = await getToken();
            if (!token) return;
            const response = await resumeBuilderApi.downloadPDF(parseInt(id), token, selectedFont, sectionOrder, hiddenSections);
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const cd = (response.headers as Record<string, string | undefined>)['content-disposition']
                || (response.headers as Record<string, string | undefined>)['Content-Disposition'];
            const headerName = parseContentDispositionFilename(cd);
            const fallbackName = sanitizeFileName(resume?.file_name || resume?.headline || 'Resume') || 'Resume';
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = headerName || `${fallbackName}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error: any) {
            const errorMessage = await extractDownloadErrorMessage(error);
            if (isDownloadLimitMessage(errorMessage)) {
                // Refetch usage stats to show current limits in modal
                await refetchUsage();
                setShowLimitModal(true);
            } else {
                setDownloadError(errorMessage || 'Failed to generate PDF. Please try again.');
                setLastFailedAction('pdf');
                setShowErrorModal(true);
            }
        } finally {
            setIsDownloadingPDF(false);
        }
    };

    const handleDownloadDOCX = async () => {
        const isEnabled = false;
        if (!isEnabled) {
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

        if (!id) return;
        setIsDownloadingDOCX(true);
        setDownloadError(null);
        try {
            const token = await getToken();
            if (!token) return;
            const response = await resumeBuilderApi.downloadDOCX(parseInt(id), token, selectedFont, sectionOrder, hiddenSections);
            const blob = new Blob([response.data], {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            });
            const cd = (response.headers as Record<string, string | undefined>)['content-disposition']
                || (response.headers as Record<string, string | undefined>)['Content-Disposition'];
            const headerName = parseContentDispositionFilename(cd);
            const fallbackName = sanitizeFileName(resume?.file_name || resume?.headline || 'Resume') || 'Resume';
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = headerName || `${fallbackName}.docx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error: any) {
            const errorMessage = await extractDownloadErrorMessage(error);
            if (isDownloadLimitMessage(errorMessage)) {
                // Refetch usage stats to show current limits in modal
                await refetchUsage();
                setShowLimitModal(true);
            } else {
                setDownloadError(errorMessage || 'Failed to generate Word document. Please try again.');
                setLastFailedAction('docx');
                setShowErrorModal(true);
            }
        } finally {
            setIsDownloadingDOCX(false);
        }
    };

    const handleRetryDownload = () => {
        setShowErrorModal(false);
        setDownloadError(null);
        if (lastFailedAction === 'pdf') handleDownloadPDF();
        else if (lastFailedAction === 'docx') handleDownloadDOCX();
    };

    const handleEditManually = () => navigate(`/resume-builder/editor/${id}`, {
        state: { sectionOrder },
    });

    // Show loading state if we don't have resume data yet OR if we're loading
    const isLoading = !resume || (status === 'loading' && Number(resume.id) !== Number(id));

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600"></div>
                    <p className="text-gray-600 text-sm">Loading your optimized resume...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <DashboardNavbar />

            <main className="flex-1 py-6 px-4 sm:px-6 lg:px-8">
                {/* Back to Dashboard Link */}
                <div className="max-w-3xl mx-auto mb-6">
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
                    <div className="flex justify-center mb-4">
                        <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg">
                            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                    </div>

                    {/* Heading */}
                    <h1 className="text-center text-3xl sm:text-4xl font-bold text-gray-900 mb-2">
                        <span className="text-emerald-500">Nailed it!</span> Your resume is optimized and ready to go ⚡
                    </h1>

                    {/* Subtitle */}
                    <p className="text-center text-base text-gray-600 mb-6">
                        You're all set to apply with confidence role of{' '}
                        <span className="font-semibold text-emerald-600">{resume?.headline || 'Senior Software Engineer'}</span>
                    </p>

                    {/* Download Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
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
                                onClick={handleDownloadPDF}
                                disabled={isDownloadingPDF}
                                className="w-full py-3 rounded-xl border-2 border-gray-300 text-sm font-semibold text-gray-700 hover:border-emerald-500 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {isDownloadingPDF ? 'Downloading...' : 'Get PDF (2.4 MB)'}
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
                                Fully editable .docx format - best if you need to make final manual twaks.
                            </p>
                            <button
                                onClick={handleDownloadDOCX}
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
                        <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 mb-5">
                            <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                            <p className="text-sm text-red-700 flex-1">{downloadError}</p>
                            <button onClick={() => setDownloadError(null)} className="text-red-400 hover:text-red-600 font-bold text-xl">×</button>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-5">
                        <button
                            onClick={handleEditManually}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-sm hover:bg-emerald-600 hover:border-emerald-600 transition-all min-w-[180px]"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Edit Manually
                        </button>
                        <button
                            onClick={() => navigate('/resume-builder')}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-gray-300 bg-white text-gray-700 font-semibold text-sm hover:bg-gray-50 hover:border-gray-400 transition-all min-w-[180px]"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                            </svg>
                            View All Build
                        </button>
                    </div>

                    {/* Tailor Another Resume Link */}
                    <div className="flex justify-center mb-6">
                        <button
                            onClick={() => navigate('/resume-builder/job-optimizer/input')}
                            className="inline-flex items-center gap-2 text-emerald-600 hover:text-emerald-700 font-medium text-sm transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Tailor Another Resume?
                        </button>
                    </div>

                    {/* What's NEXT DEXTER Box */}
                    <div className="bg-gradient-to-br from-cyan-50 to-blue-50 border-2 border-cyan-200 rounded-2xl p-6 shadow-sm">
                        <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-3">
                            <span className="text-2xl">💡</span>
                            <span>What's NEXT DEXTER ?</span>
                        </h3>
                        <p className="text-sm text-gray-700 leading-relaxed">
                            Apply within 24 hours for the best chances of visibility. we're also generated a matching cover letter draft for you{' '}
                            <button
                                onClick={() => navigate('/cover-letters')}
                                className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline"
                            >
                                view Cover Letter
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

            {/* Download Limit Modal */}
            <UpgradeModal
                isOpen={showLimitModal}
                onClose={() => setShowLimitModal(false)}
                message="You've reached your resume download limit. Upgrade to download more resumes and unlock premium features!"
                featureType="resume"
                usageStats={usage}
            />
        </div>
    );
};

export default JobOptimizerSuccess;
