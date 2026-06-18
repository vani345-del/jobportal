import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, UploadCloud, CheckCircle2, MapPin, Briefcase, Calendar, X } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import type { AppDispatch, RootState } from '../../../store';
import { resumeBuilderApi } from '../resume-builder/api/resumeBuilderApi';
import { jobMatchApi } from '../../../services/jobMatchApi';
import {
    fetchSavedJobsForMatch,
    fetchResumesForMatch,
    selectSavedJob,
    clearSavedJobSelection,
    setJobDescriptionText,
    setJobTitle,
    setJobDescriptionSource,
    setSelectedResumeId,
    resetAnalyzerForm,
} from '../../../store/slices/jobMatchSlice';
import type { SavedJob, ResumeItem } from '../../../services/jobMatchApi';
import { formatUtcToLocal } from '../../../lib/dateTime';

// ─── Tab ─────────────────────────────────────────────────────────────────────

type TabKey = 'paste' | 'saved';

const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    return formatUtcToLocal(iso, { format: 'MMM D, YYYY', fallback: '' });
};

const resolveResumeDisplayName = (resume: ResumeItem): string => {
    const raw = resume.file_name || resume.headline || 'Untitled Resume';
    // Strip known file extensions so uploaded resumes show "My_Resume" not "My_Resume.pdf"
    return raw.replace(/\.(pdf|docx|doc|txt)$/i, '');
};

// ─── Saved Job Card ──────────────────────────────────────────────────────────

const SavedJobCard: React.FC<{
    job: SavedJob;
    selected: boolean;
    onClick: () => void;
}> = ({ job, selected, onClick }) => (
    <div
        onClick={onClick}
        className={`relative cursor-pointer rounded-xl border-2 p-4 transition-all hover:shadow-md ${selected
                ? 'border-emerald-500 bg-emerald-50 shadow-md'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
    >
        {selected && (
            <span className="absolute top-2 right-2">
                <CheckCircle2 size={18} className="text-emerald-500" />
            </span>
        )}
        <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-base">
                {job.companyLogoUrl ? (
                    <img src={job.companyLogoUrl} alt={job.companyName} className="w-8 h-8 rounded-md object-contain" />
                ) : (
                    <span>🏢</span>
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900 text-sm truncate">{job.jobTitle}</p>
                <p className="text-xs text-gray-500 truncate">{job.companyName}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                    {(job.city || job.state) && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                            <MapPin size={9} /> {[job.city, job.state].filter(Boolean).join(', ')}
                        </span>
                    )}
                    {(job.workMode || job.jobMode) && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                            <Briefcase size={9} /> {job.workMode || job.jobMode}
                        </span>
                    )}
                    {job.savedDate && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
                            <Calendar size={9} /> {formatDate(job.savedDate)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    </div>
);

// ─── Resume Card ──────────────────────────────────────────────────────────────

const ResumeCard: React.FC<{
    resume: ResumeItem;
    selected: boolean;
    onClick: () => void;
}> = ({ resume, selected, onClick }) => (
    <div
        onClick={onClick}
        className={`relative cursor-pointer rounded-xl border-2 p-3 transition-all hover:shadow-md ${selected
                ? 'border-emerald-500 bg-emerald-50 shadow-md'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
    >
        {selected && (
            <span className="absolute top-2 right-2">
                <CheckCircle2 size={16} className="text-emerald-500" />
            </span>
        )}
        <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                <span className="text-red-500 text-sm">📄</span>
            </div>
            <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 text-xs truncate">
                    {resolveResumeDisplayName(resume)}
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                    Updated {formatDate(resume.createdOn || resume.created_on)}
                </p>
                {resume.is_default && (
                    <span className="inline-block mt-1 text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded uppercase tracking-wider">
                        Default
                    </span>
                )}
            </div>
        </div>
    </div>
);

// ─── Page ─────────────────────────────────────────────────────────────────────

export const JobMatchAnalyzer: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    const {
        savedJobs,
        savedJobsLoading,
        resumes,
        resumesLoading,
        selectedJob,
        selectedResumeId,
        jobDescriptionText,
        jobTitle,
        analysisLoading,
        analysisError,
    } = useSelector((s: RootState) => s.jobMatch);

    const [activeTab, setActiveTab] = useState<TabKey>('paste');
    const [uploadingResume, setUploadingResume] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
    const [uploadToast, setUploadToast] = useState<string | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [subscriptionData, setSubscriptionData] = useState<{
        canCreate: boolean;
        message: string | null;
        current: number;
        max: number;
        planName: string;
        usageStats?: any;
    } | null>(null);
    const [isCheckingSubscription, setIsCheckingSubscription] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 3000);
    };

    // Auto-dismiss toast after 3 s
    useEffect(() => {
        if (!uploadToast) return;
        const t = setTimeout(() => setUploadToast(null), 3000);
        return () => clearTimeout(t);
    }, [uploadToast]);

    // Reset form when component mounts to clear old data
    useEffect(() => {
        dispatch(resetAnalyzerForm());
    }, [dispatch]);

    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (!token) return;
            dispatch(fetchSavedJobsForMatch(token));
            dispatch(fetchResumesForMatch(token));
        };
        void load();
    }, [getToken, dispatch]);

    // Handle tab change
    const handleTabChange = (tab: TabKey) => {
        setActiveTab(tab);
        if (tab === 'paste') {
            dispatch(clearSavedJobSelection());
            dispatch(setJobDescriptionSource('manual'));
        } else {
            dispatch(setJobDescriptionSource('saved_job'));
        }
    };

    // Handle saved job selection
    const handleSelectJob = (job: SavedJob) => {
        if (selectedJob?.id === job.id) {
            dispatch(clearSavedJobSelection());
        } else {
            dispatch(selectSavedJob(job));
        }
    };

    // Handle resume card select
    const handleSelectResume = (resumeId: number) => {
        dispatch(setSelectedResumeId(resumeId === selectedResumeId ? null : resumeId));
    };

    // Handle file upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check if the resume name already exists
        const nameExists = resumes.some(r => r.file_name === file.name);
        if (nameExists) {
            setUploadError(`The PDF file already exists. Please try to change the file name or upload another resume.`);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        if (!validTypes.includes(file.type)) {
            setUploadError('Only PDF and DOCX files are accepted.');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setUploadError('File must be under 5MB.');
            return;
        }

        try {
            setUploadingResume(true);
            setUploadError(null);
            const token = await getToken();
            if (!token) return;

            const res = await resumeBuilderApi.uploadResumeForOptimizer(file, token);
            const newResumeId = res.data?.data?.id;
            if (newResumeId) {
                // Refresh resumes list and select new
                dispatch(fetchResumesForMatch(token));
                dispatch(setSelectedResumeId(newResumeId));
                setUploadedFileName(file.name);
                setUploadToast(`✓ "${file.name}" uploaded and selected!`);
            }
        } catch (err: any) {
            // Extract the backend's user-friendly message from the Axios error response.
            // The backend may return { message } directly or nested as { data: { message } }.
            const backendMessage =
                err.response?.data?.message ||
                err.response?.data?.error ||
                err.response?.data?.data?.message;
            setUploadError(backendMessage || 'Upload failed. Please try another file.');
        } finally {
            setUploadingResume(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // Handle Match Now
    const handleMatchNow = async () => {
        showToast('error', 'The AI service is temporarily stopped. This feature will be available when we go live!');
        return;

        const canProceed =
            (activeTab === 'paste' && jobTitle.trim() && jobDescriptionText.trim()) ||
            (activeTab === 'saved' && selectedJob);

        if (!canProceed) return;
        if (!selectedResumeId && resumes.length === 0) return;

        const token = await getToken();
        if (!token) return;

        // SUBSCRIPTION CHECK: Can user create job match?
        setIsCheckingSubscription(true);
        try {
            const response = await jobMatchApi.canCreateJobMatch(token);
            
            // Handle new format (when limit is reached)
            if (response.data.success === false && !response.data.allowed) {
                setSubscriptionData({
                    canCreate: false,
                    message: response.data.message || 'You have reached your plan limit.',
                    current: response.data.usageStats?.jobMatches?.current || 0,
                    max: response.data.usageStats?.jobMatches?.max || 1,
                    planName: response.data.usageStats?.planName || 'free',
                    usageStats: response.data.usageStats,
                });
                setShowUpgradeModal(true);
                setIsCheckingSubscription(false);
                return;
            }

            // Only proceed if subscription check passed
            setIsCheckingSubscription(false);

            const dto = {
                resumeId: selectedResumeId || undefined,
                jobId: selectedJob?.id,
                jobTitle: selectedJob?.jobTitle || jobTitle,
                jobDescription: selectedJob?.jobDescription || jobDescriptionText,
                companyName: selectedJob?.companyName,
                jobDescriptionSource: (activeTab === 'saved' ? 'saved_job' : 'manual') as 'manual' | 'saved_job',
            };

            // Navigate to processing screen
            navigate('/job-match/processing', { state: { dto, token } });
        } catch (error) {
            console.error('Failed to check subscription:', error);
            setIsCheckingSubscription(false);
            // Continue anyway if check fails (don't block user)
            const dto = {
                resumeId: selectedResumeId || undefined,
                jobId: selectedJob?.id,
                jobTitle: selectedJob?.jobTitle || jobTitle,
                jobDescription: selectedJob?.jobDescription || jobDescriptionText,
                companyName: selectedJob?.companyName,
                jobDescriptionSource: (activeTab === 'saved' ? 'saved_job' : 'manual') as 'manual' | 'saved_job',
            };
            navigate('/job-match/processing', { state: { dto, token } });
        }
    };

    const canStart =
        selectedResumeId &&
        ((activeTab === 'paste' && jobTitle.trim() && jobDescriptionText.trim()) ||
            (activeTab === 'saved' && selectedJob));

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-jakarta">
            {toast && (
                <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-md rounded-lg px-4 py-3 text-sm font-semibold shadow-2xl text-center ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {toast.message}
                </div>
            )}
            <DashboardNavbar />
            {/* Upload Toast */}
            {uploadToast && (
                <div className="fixed top-20 right-5 z-40 flex items-center gap-3 bg-emerald-600 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-lg animate-in slide-in-from-top-2 transition-all">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>{uploadToast}</span>
                    <button onClick={() => setUploadToast(null)} className="ml-1 hover:opacity-75">
                        <X size={14} />
                    </button>
                </div>
            )}
            <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

                {/* ── Header ──────────────────────────────────────────────── */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/jobmatch')}
                        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
                    >
                        <ChevronLeft size={16} /> Back to Job compass
                    </button>
                </div>

                <div className="text-center">
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                        AI Job <span className="text-emerald-600">Match Hub</span>
                    </h1>
                    <p className="text-sm text-gray-500 mt-2 max-w-lg mx-auto">
                        Paste a job description below, and let our AI analyze fit gaps, keyword optimization, and cover letter generation instantly.
                    </p>
                </div>

                {/* ── Main Card ────────────────────────────────────────────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

                    {/* Tabs */}
                    <div className="grid grid-cols-2 border-b border-gray-100">
                        {[
                            { key: 'paste' as TabKey, label: '📋 Paste Job Description' },
                            { key: 'saved' as TabKey, label: '💼 Select Saved Job' },
                        ].map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => handleTabChange(tab.key)}
                                className={`py-4 text-sm font-semibold transition-all ${activeTab === tab.key
                                        ? 'text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/40'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="p-6 space-y-6">

                        {/* ── Tab Content ───────────────────────────────────── */}
                        {activeTab === 'paste' ? (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                                        Job Title <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Senior Frontend Engineer"
                                        value={jobTitle}
                                        onChange={e => dispatch(setJobTitle(e.target.value))}
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300 bg-gray-50"
                                    />
                                </div>
                                <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <label className="text-sm font-semibold text-gray-700">
                                            Job Description Text <span className="text-red-400">*</span>
                                        </label>
                                        {jobDescriptionText && (
                                            <button
                                                onClick={() => dispatch(setJobDescriptionText(''))}
                                                className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                                            >
                                                ✕ Clear Text
                                            </button>
                                        )}
                                    </div>
                                    <textarea
                                        rows={8}
                                        placeholder="Paste the full job description here (Responsibilities, Requirements, About the role)..."
                                        value={jobDescriptionText}
                                        onChange={e => dispatch(setJobDescriptionText(e.target.value))}
                                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300 bg-gray-50 resize-none"
                                    />
                                    <div className="flex justify-end mt-1">
                                        <span className="text-[10px] text-gray-400">Auto-Format</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
                                        💼 Your Saved Jobs
                                    </h3>
                                    <div className="flex items-center gap-2">
                                        <button className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                                            <ChevronLeft size={16} className="text-gray-400" />
                                        </button>
                                        <button className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
                                            <ChevronLeft size={16} className="text-gray-400 rotate-180" />
                                        </button>
                                    </div>
                                </div>

                                {savedJobsLoading ? (
                                    <div className="flex items-center gap-2 py-8 justify-center text-gray-400">
                                        <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                        Loading saved jobs...
                                    </div>
                                ) : savedJobs.length === 0 ? (
                                    <div className="text-center py-8 text-gray-400">
                                        <p className="text-sm">No saved jobs found.</p>
                                        <p className="text-xs mt-1">Save jobs from the Jobs page to access them here.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                                        {savedJobs.map(job => (
                                            <SavedJobCard
                                                key={job.id}
                                                job={job}
                                                selected={selectedJob?.id === job.id}
                                                onClick={() => handleSelectJob(job)}
                                            />
                                        ))}
                                        <div
                                            className="cursor-pointer rounded-xl border-2 border-dashed border-gray-200 p-4 flex items-center justify-center text-sm text-gray-400 hover:border-gray-300 transition-colors"
                                            onClick={() => navigate('/jobs')}
                                        >
                                            Browse →
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── Resume Selection ──────────────────────────────── */}
                        <div className="border-t border-gray-100 pt-5">
                            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-1.5">
                                📄 Choose Your Resume
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {/* Resume cards */}
                                {resumesLoading ? (
                                    <div className="col-span-2 flex items-center gap-2 py-4 text-gray-400 text-sm">
                                        <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                        Loading resumes...
                                    </div>
                                ) : (
                                    <>
                                        {/* Default / first resume card */}
                                        {resumes.slice(0, 1).map(r => (
                                            <ResumeCard
                                                key={r.id}
                                                resume={r}
                                                selected={selectedResumeId === r.id}
                                                onClick={() => handleSelectResume(r.id)}
                                            />
                                        ))}

                                        {/* Library dropdown for rest */}
                                        <div className="rounded-xl border-2 border-gray-200 bg-white p-3">
                                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Select from Library</p>
                                            <select
                                                className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-emerald-300"
                                                value={selectedResumeId || ''}
                                                onChange={e => dispatch(setSelectedResumeId(e.target.value ? parseInt(e.target.value) : null))}
                                            >
                                                <option value="">— Select a resume —</option>
                                                {resumes.map(r => (
                                                    <option key={r.id} value={r.id}>
                                                        {r.is_default ? '[Default] ' : ''}{resolveResumeDisplayName(r)}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </>
                                )}

                                {/* Upload New Resume */}
                                <div
                                    className="rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-3 flex flex-col items-center justify-center text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50 transition-all"
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    {uploadingResume ? (
                                        <div className="flex flex-col items-center gap-2">
                                            <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                                            <span className="text-xs text-gray-500">Uploading...</span>
                                        </div>
                                    ) : uploadedFileName ? (
                                        <>
                                            <CheckCircle2 size={20} className="text-emerald-500 mb-1" />
                                            <p className="text-xs font-semibold text-emerald-700 truncate max-w-30 text-center" title={uploadedFileName}>{uploadedFileName}</p>
                                            <p className="text-[10px] text-emerald-500 mt-0.5">Uploaded ✓ · Replace?</p>
                                        </>
                                    ) : (
                                        <>
                                            <UploadCloud size={20} className="text-gray-400 mb-1" />
                                            <p className="text-xs font-semibold text-gray-600">Upload New Resume</p>
                                            <p className="text-[10px] text-gray-400 mt-0.5">PDF or DOCX up to 5MB</p>
                                        </>
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf,.docx"
                                    className="hidden"
                                    onChange={handleFileUpload}
                                />
                            </div>

                            {uploadError && (
                                <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                                    <svg className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                    </svg>
                                    <p className="text-xs text-red-700">{uploadError}</p>
                                </div>
                            )}
                        </div>

                        {/* ── Ready + CTA ────────────────────────────────────── */}
                        <div className="border-t border-gray-100 pt-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-xl shrink-0">🐼</div>
                                <div>
                                    <p className="font-bold text-gray-900 text-sm">Ready to analyze?</p>
                                    <p className="text-[10px] text-gray-400">Uses 1 Credit • Estimated time: ~10s</p>
                                </div>
                            </div>
                            <button
                                disabled={!canStart || analysisLoading || isCheckingSubscription}
                                onClick={handleMatchNow}
                                className={`inline-flex items-center gap-2 px-7 py-2.5 rounded-xl font-bold text-sm transition-all shadow-md ${canStart && !analysisLoading && !isCheckingSubscription
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white hover:shadow-lg'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    }`}
                            >
                                {isCheckingSubscription && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>}
                                {isCheckingSubscription ? 'Checking...' : '✨ Match Now with AI'}
                            </button>
                        </div>

                        {analysisError && (
                            <p className="text-sm text-red-500 text-center">{analysisError}</p>
                        )}
                    </div>
                </div>

                {/* ── Recent Matches ────────────────────────────────────────── */}
                <RecentMatchesPreview navigate={navigate} />

            </main>

            {/* Upgrade Modal */}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message={subscriptionData?.message || undefined}
                current={subscriptionData?.current}
                max={subscriptionData?.max}
                planName={subscriptionData?.planName}
                featureType="match"
                usageStats={subscriptionData?.usageStats}
            />
        </div>
    );
};

// ─── Recent Matches mini preview ──────────────────────────────────────────────

const getMatchBadge = (score: number) => {
    if (score >= 80) return { label: `${score}% Match`, cls: 'bg-emerald-100 text-emerald-700' };
    if (score >= 65) return { label: `${score}% Match`, cls: 'bg-amber-100 text-amber-700' };
    return { label: `${score}% Match`, cls: 'bg-red-100 text-red-700' };
};

const RecentMatchesPreview: React.FC<{ navigate: ReturnType<typeof useNavigate> }> = ({ navigate }) => {
    const { history } = useSelector((s: RootState) => s.jobMatch);
    const recent = history.slice(0, 3);

    if (recent.length === 0) return null;

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="font-bold text-gray-900">Recent Matches</h3>
                    <p className="text-xs text-gray-400">Review your previously generated insights.</p>
                </div>
                <button
                    onClick={() => navigate('/job-match/history')}
                    className="text-xs text-emerald-600 font-semibold hover:text-emerald-700"
                >
                    View All →
                </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {recent.map(item => {
                    const score = item.matchScore ?? 0;
                    const badge = getMatchBadge(score);
                    return (
                        <div key={item.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-lg">🏢</span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}>{badge.label}</span>
                            </div>
                            <p className="font-bold text-gray-900 text-sm truncate">{item.jobTitle}</p>
                            <p className="text-xs text-gray-500 mb-3">{item.companyName || '—'}</p>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] text-gray-400">
                                    {item.createdOn ? formatUtcToLocal(item.createdOn, { format: 'MMM D, YYYY', fallback: '' }) : ''}
                                </span>
                                <button
                                    onClick={() => navigate(`/job-match/results/${item.id}`)}
                                    className="text-xs text-emerald-600 font-semibold hover:text-emerald-700"
                                >
                                    View Report
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default JobMatchAnalyzer;
