import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useSelector, useDispatch } from 'react-redux';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import {
    fetchResumeById,
    selectCurrentResume,
    selectResumesStatus,
} from '../../../../store/slices/resume-builder/resumesSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
} from '../../../../store/slices/resume-builder/templatesSlice';
import { selectSelectedFont } from '../../../../store/slices/resume-builder/editorSlice';
import { resumeBuilderApi, RESUME_AUTH_EXPIRED_EVENT } from '../api/resumeBuilderApi';
import type { AppDispatch, RootState } from '../../../../store';

export const JobOptimizerSuccess: React.FC = () => {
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
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [lastFailedAction, setLastFailedAction] = useState<'pdf' | 'docx' | null>(null);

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
        if (lastFailedAction === 'pdf') handleDownloadPDF();
        else if (lastFailedAction === 'docx') handleDownloadDOCX();
    };

    const handleEditManually = () => navigate(`/resume-builder/editor/${id}`);

    if (status === 'loading' && !resume) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#FDFEFF]">
                <div className="text-center">
                    <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600"></div>
                    <p className="text-gray-600 text-sm">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col bg-[#FDFEFF]">
            <DashboardNavbar />
            <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
                <div className="mx-auto w-full max-w-6xl">
                    <div className="rounded-3xl border border-emerald-100 bg-white px-4 py-5 shadow-sm sm:px-6 sm:py-6 lg:px-8 lg:py-8">
                        {/* Success Icon */}
                        <div className="flex justify-center mb-3 sm:mb-4">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-emerald-100 flex items-center justify-center shadow-md shadow-emerald-200/40">
                                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                        </div>

                        <h1 className="text-center text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 mb-1">
                            Nailed it! Your resume is optimized ⚡
                        </h1>
                        <p className="text-center text-xs sm:text-sm text-gray-500 mb-5 sm:mb-6">
                            Ready to apply for{' '}
                            <span className="font-semibold text-emerald-600">{resume?.headline || 'Professional Resume'}</span>
                        </p>

                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5">
                            <div className="xl:col-span-8 space-y-4">
                                {/* Download Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                    <div className="bg-white rounded-xl border border-gray-100 p-3.5 sm:p-4 shadow-sm">
                                        <div className="flex justify-center mb-2">
                                            <div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center">
                                                <svg className="w-5 h-5 text-red-500" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4z" />
                                                </svg>
                                            </div>
                                        </div>
                                        <h3 className="text-center font-bold text-gray-900 text-sm mb-0.5">Download PDF</h3>
                                        <p className="text-center text-[10px] text-gray-500 mb-2">Preserves formatting across all devices.</p>
                                        <button onClick={handleDownloadPDF} disabled={isDownloadingPDF} className="w-full py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 transition-all">
                                            {isDownloadingPDF ? 'Downloading...' : 'Get PDF'}
                                        </button>
                                    </div>
                                    <div className="bg-white rounded-xl border border-gray-100 p-3.5 sm:p-4 shadow-sm relative">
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
                                        <button onClick={handleDownloadDOCX} disabled={isDownloadingDOCX} className="w-full py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:border-emerald-300 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 transition-all">
                                            {isDownloadingDOCX ? 'Downloading...' : 'Get WORD'}
                                        </button>
                                    </div>
                                </div>

                                {/* Error Banner */}
                                {downloadError && !showErrorModal && (
                                    <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 flex items-center gap-2">
                                        <p className="text-xs text-red-700 flex-1">{downloadError}</p>
                                        <button onClick={() => setDownloadError(null)} className="text-red-400 hover:text-red-600 font-bold">×</button>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <button onClick={handleEditManually} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-emerald-500 bg-emerald-500 text-white font-semibold text-xs hover:bg-emerald-600 transition-all">
                                        Edit Manually
                                    </button>
                                    <button onClick={() => navigate('/resume-builder')} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-gray-700 font-semibold text-xs hover:bg-gray-50 transition-all">
                                        View All Build
                                    </button>
                                </div>
                            </div>

                            <div className="xl:col-span-4 space-y-4">
                                {/* Links row */}
                                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 sm:p-4">
                                    <p className="text-xs font-semibold text-gray-700 mb-2">Quick Actions</p>
                                    <div className="flex flex-col items-start gap-2 text-left">
                                        <button onClick={() => navigate('/resume-builder/job-optimizer/input')} className="text-xs text-emerald-600 hover:text-emerald-700 font-medium hover:underline">
                                            Tailor Another Resume?
                                        </button>
                                        <button onClick={() => navigate('/dashboard')} className="text-xs text-gray-500 hover:text-gray-700 font-medium hover:underline">
                                            Back to Dashboard
                                        </button>
                                    </div>
                                </div>

                                {/* What's Next */}
                                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 sm:p-4">
                                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900 mb-1">
                                        <span>💡</span> What's Next?
                                    </h3>
                                    <p className="text-xs text-gray-600">
                                        Apply within 24 hours for best visibility.{' '}
                                        <button onClick={() => navigate('/cover-letters')} className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline">
                                            Generate Cover Letter
                                        </button>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Error Modal */}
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
};

export default JobOptimizerSuccess;
