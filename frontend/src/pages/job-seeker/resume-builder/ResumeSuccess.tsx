import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useSelector, useDispatch } from 'react-redux';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import {
    fetchResumeById,
    selectCurrentResume,
    selectResumesStatus,
} from '../../../store/slices/resume-builder/resumesSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
} from '../../../store/slices/resume-builder/templatesSlice';
import { resetJobOptimizer } from '../../../store/slices/resume-builder/jobOptimizerSlice';
import { selectSelectedFont } from '../../../store/slices/resume-builder/editorSlice';
import { resumeBuilderApi, RESUME_AUTH_EXPIRED_EVENT } from './api/resumeBuilderApi';
import type { AppDispatch, RootState } from '../../../store';

export const ResumeSuccess: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const resume = useSelector(selectCurrentResume);
    const status = useSelector(selectResumesStatus);
    const templates = useSelector(selectResumeTemplates);
    const selectedFont = useSelector((state: RootState) => selectSelectedFont(state));

    const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
    const [isDownloadingDOCX, setIsDownloadingDOCX] = useState(false);
    const [isPreviewing, setIsPreviewing] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [lastFailedAction, setLastFailedAction] = useState<'pdf' | 'docx' | null>(null);

    // Fetch resume if not already loaded
    useEffect(() => {
        const fetchData = async () => {
            if (!id) {
                navigate('/resume-builder');
                return;
            }
            try {
                const token = await getToken();
                if (token) {
                    await dispatch(fetchResumeById({ id: parseInt(id), token })).unwrap();
                }
            } catch (error) {
                console.error('Failed to fetch resume:', error);
            }
        };

        if (!resume || Number(resume.id) !== Number(id)) {
            fetchData();
        }
    }, [id, dispatch, navigate, resume]);

    // Fetch templates for preview rendering
    useEffect(() => {
        const loadTemplates = async () => {
            if (templates.length === 0) {
                const token = await getToken();
                if (token) {
                    dispatch(fetchResumeTemplates(token));
                }
            }
        };
        loadTemplates();
    }, [dispatch, templates.length, getToken]);

    useEffect(() => {
        const handleAuthExpired = () => {
            navigate('/login');
        };

        window.addEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        return () => {
            window.removeEventListener(RESUME_AUTH_EXPIRED_EVENT, handleAuthExpired as EventListener);
        };
    }, [navigate]);

    const handleDownloadPDF = async () => {
        if (!id) return;
        setIsDownloadingPDF(true);
        setDownloadError(null);

        try {
            const token = await getToken();
            if (!token) return;
            const response = await resumeBuilderApi.downloadPDF(parseInt(id), token, selectedFont);
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${resume?.headline || 'Resume'}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error: any) {
            setDownloadError(error.message || 'Failed to generate PDF. Please try again.');
            setLastFailedAction('pdf');
            setShowErrorModal(true);
        } finally {
            setIsDownloadingPDF(false);
        }
    };

    const handleDownloadDOCX = async () => {
        if (!id) return;
        setIsDownloadingDOCX(true);
        setDownloadError(null);

        try {
            const token = await getToken();
            if (!token) return;
            const response = await resumeBuilderApi.downloadDOCX(parseInt(id), token, selectedFont);
            const blob = new Blob([response.data], {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${resume?.headline || 'Resume'}.docx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error: any) {
            setDownloadError(error.message || 'Failed to generate Word document. Please try again.');
            setLastFailedAction('docx');
            setShowErrorModal(true);
        } finally {
            setIsDownloadingDOCX(false);
        }
    };

    const handleRetryDownload = () => {
        setShowErrorModal(false);
        setDownloadError(null);
        if (lastFailedAction === 'pdf') {
            handleDownloadPDF();
        } else if (lastFailedAction === 'docx') {
            handleDownloadDOCX();
        }
    };

    const handlePreview = () => {
        setIsPreviewing(!isPreviewing);
    };

    const handleEdit = () => {
        navigate(`/resume-builder/editor/${id}`);
    };

    const handleNewResume = () => {
        // Reset job optimizer state before navigating to job optimizer input
        dispatch(resetJobOptimizer());
        navigate('/resume-builder/job-optimizer/input');
    };

    // Get template for preview
    const getTemplate = () => {
        if (!resume) return null;
        // Try to find template from templates list
        return templates.find((t) => t.id === (resume as any).template_id);
    };

    const renderPreviewHtml = (htmlContent: string, data: any) => {
        let result = htmlContent;
        if (!data) return result;

        // Replace placeholders with resume data
        const placeholders: Record<string, string> = {
            full_name: `${data.personal_info?.first_name || ''} ${data.personal_info?.last_name || ''}`.trim(),
            headline: data.personal_info?.headline || data.headline || '',
            email: data.personal_info?.email || '',
            phone: data.personal_info?.phone || '',
            linkedin: data.personal_info?.linkedin || '',
            website: data.personal_info?.website || '',
            address: data.personal_info?.address || '',
            summary: data.about || '',
        };

        Object.entries(placeholders).forEach(([key, value]) => {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            result = result.replace(regex, value || '');
        });

        // Inject preview styles
        const previewStyles = `
            <style>
                body { 
                    padding: 30px !important; 
                    font-size: 16px !important; 
                    line-height: 1.6 !important;
                    background: #fff !important;
                }
                * { max-width: 100% !important; box-sizing: border-box !important; }
            </style>
        `;

        if (result.includes('</head>')) {
            result = result.replace('</head>', previewStyles + '</head>');
        } else {
            result = previewStyles + result;
        }

        return result;
    };

    if (status === 'loading' && !resume) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F3F1E4]">
                <div className="text-center">
                    <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    const template = getTemplate();

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            {/* Back Navigation */}
            <div className="bg-white border-b border-gray-100 px-6 py-4">
                <button
                    onClick={() => navigate('/dashboard')}
                    className="flex items-center text-sm text-gray-600 hover:text-emerald-600 transition-colors"
                >
                    <svg className="mr-1.5 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Back to Dashboard
                </button>
            </div>

            {/* Main Content */}
            <div className="max-w-3xl mx-auto px-4 py-12">
                {/* Success Icon */}
                <div className="flex justify-center mb-6">
                    <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center shadow-lg shadow-emerald-200/40">
                        <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                </div>

                {/* Success Heading */}
                <h1 className="text-center text-3xl font-bold text-gray-900 mb-2">
                    <span className="text-emerald-600">Nailed it!</span>{' '}
                    Your resume is optimized and ready to go ⚡
                </h1>
                <p className="text-center text-gray-500 mb-10">
                    You're all set to apply with confidence role of{' '}
                    <span className="font-semibold text-emerald-600">
                        {resume?.headline || 'Professional Resume'}
                    </span>
                </p>

                {/* Download Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
                    {/* PDF Card */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex justify-center mb-4">
                            <div className="w-14 h-14 rounded-xl bg-red-50 flex items-center justify-center">
                                <svg className="w-8 h-8 text-red-500" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4zM8.5 13h1.6l.5 2.6.5-2.6h1.5l-1.1 4h-1.6l-.5-2.5-.5 2.5h-1.5l-1.1-4zm-1 0H6v4h1.5v-1.3h.5c1 0 1.5-.6 1.5-1.4 0-.8-.5-1.3-1.5-1.3zm-.2 1.7h-.3v-1h.3c.3 0 .5.2.5.5s-.2.5-.5.5z" />
                                </svg>
                            </div>
                        </div>
                        <h3 className="text-center font-bold text-gray-900 text-lg mb-1">Download PDF</h3>
                        <p className="text-center text-xs text-gray-500 mb-5 leading-relaxed">
                            Designed for direct submission, preserving formatting across all devices.
                        </p>
                        <button
                            onClick={handleDownloadPDF}
                            disabled={isDownloadingPDF}
                            className="w-full py-3 px-4 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-700 
                                hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 
                                disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            {isDownloadingPDF ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                                    </svg>
                                    Downloading...
                                </span>
                            ) : (
                                'Get PDF'
                            )}
                        </button>
                    </div>

                    {/* DOCX Card */}
                    <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow relative">
                        <div className="absolute top-3 right-3">
                            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                💚 Pro
                            </span>
                        </div>
                        <div className="flex justify-center mb-4">
                            <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center">
                                <svg className="w-8 h-8 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4zM9.5 13H8l-1.5 4H8l.3-1h1.4l.3 1h1.5l-1.5-4h-.5zm-.3 2.3l.3-1.1.3 1.1H9.2zm4.8-2.3h-2v4h2c1.1 0 2-.9 2-2s-.9-2-2-2zm0 3h-.5v-2h.5c.6 0 1 .4 1 1s-.4 1-1 1z" />
                                </svg>
                            </div>
                        </div>
                        <h3 className="text-center font-bold text-gray-900 text-lg mb-1">Download Word</h3>
                        <p className="text-center text-xs text-gray-500 mb-5 leading-relaxed">
                            Fully editable .docx format, best if you need to make final manual tweaks.
                        </p>
                        <button
                            onClick={handleDownloadDOCX}
                            disabled={isDownloadingDOCX}
                            className="w-full py-3 px-4 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-700 
                                hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 
                                disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            {isDownloadingDOCX ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                                    </svg>
                                    Downloading...
                                </span>
                            ) : (
                                'Get Word'
                            )}
                        </button>
                    </div>
                </div>

                {/* Error Banner (shown when modal is dismissed but error persists) */}
                {downloadError && !showErrorModal && (
                    <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3">
                        <svg className="w-5 h-5 text-red-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        <p className="text-sm text-red-700 flex-1">{downloadError}</p>
                        <button onClick={() => setDownloadError(null)} className="text-red-400 hover:text-red-600">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-6">
                    <button
                        onClick={handlePreview}
                        className="flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-sm 
                            hover:bg-emerald-600 transition-all"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        {isPreviewing ? 'Hide Preview' : 'Preview Document'}
                    </button>

                    <button
                        onClick={handleEdit}
                        className="flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-sm 
                            hover:bg-emerald-600 transition-all"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit Manually
                    </button>

                    <button
                        onClick={() => navigate('/resume-builder')}
                        className="flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-gray-300 bg-white text-gray-700 font-semibold text-sm 
                            hover:bg-gray-50 transition-all"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        View All Build
                    </button>
                </div>

                {/* Tailor Another Link */}
                <div className="text-center mb-8">
                    <button
                        onClick={handleNewResume}
                        className="text-sm text-emerald-600 hover:text-emerald-700 font-medium hover:underline transition-colors flex items-center gap-1.5 mx-auto"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Tailor Another Resume?
                    </button>
                </div>

                {/* What's Next Section */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-8">
                    <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 mb-2">
                        <span>💡</span> What's NEXT DEXTER ?
                    </h3>
                    <p className="text-sm text-gray-600">
                        Apply within 24 hours for the best chances of visibility, we've also generated a matching cover letter draft for you{' '}
                        <button
                            onClick={() => navigate('/cover-letters')}
                            className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline transition-colors"
                        >
                            view Cover Letter
                        </button>
                    </p>
                </div>

                {/* Preview Panel (toggle) */}
                {isPreviewing && resume && (
                    <div className="mt-8 bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <h3 className="font-semibold text-gray-800">Document Preview</h3>
                            <button
                                onClick={() => setIsPreviewing(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-4 bg-gray-50 flex justify-center">
                            <div className="w-full max-w-2xl aspect-[1/1.41] bg-white shadow-sm border border-gray-200 overflow-hidden relative">
                                {template?.html_code ? (
                                    <iframe
                                        srcDoc={renderPreviewHtml(template.html_code, resume)}
                                        title="Resume Preview"
                                        className="w-[200%] h-[200%] border-none absolute top-0 left-0"
                                        style={{ transform: 'scale(0.5)', transformOrigin: 'top left' }}
                                    />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-gray-400 italic">
                                        Preview not available
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* PDF/DOCX Generation Error Modal - Requirement 14.3 */}
            {showErrorModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="error-modal-title"
                >
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                        <div className="flex justify-center mb-4">
                            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                        </div>
                        <h3
                            id="error-modal-title"
                            className="text-center text-xl font-bold text-gray-900 mb-2"
                        >
                            {lastFailedAction === 'pdf' ? 'PDF Generation Failed' : 'Document Generation Failed'}
                        </h3>
                        <p className="text-center text-gray-600 mb-6">
                            {downloadError || 'We encountered an error while generating your document. Please try again.'}
                        </p>
                        <div className="flex gap-3 justify-center">
                            <button
                                onClick={() => {
                                    setShowErrorModal(false);
                                    setDownloadError(null);
                                }}
                                className="px-6 py-2.5 border-2 border-gray-200 rounded-xl text-gray-700 font-semibold text-sm hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRetryDownload}
                                className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center gap-2"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Try Again
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ResumeSuccess;
