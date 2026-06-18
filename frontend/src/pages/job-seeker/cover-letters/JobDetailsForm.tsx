import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MapPin, Briefcase, Calendar } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import {
    setJobDetails,
    setEntryPointSource,
    setContextTrackedJobId,
    setAutoPopulatedJobDetails,
    selectAutoPopulatedJobDetails,
    selectContextTrackedJobId,
    selectEntryPointSource,
    selectJobDetails,
    type JobDetails,
} from '../../../store/slices/cover-letters/wizardSlice';
import { WizardNavigation } from './components/WizardNavigation';
import { useWizardNavigation } from './hooks/useWizardNavigation';
import {
    fetchSavedJobsForMatch,
} from '../../../store/slices/jobMatchSlice';
import { fetchMyJobById } from '../../../store/slices/myJobsSlice';
import type { AppDispatch, RootState } from '../../../store';
import { coverLettersApi } from './api/coverLettersApi';
import type { SavedJob } from '../../../services/jobMatchApi';

const MAX_DESCRIPTION_LENGTH = 10000;

type TabKey = 'details' | 'saved';

const toText = (value: unknown): string => {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) {
        return value
            .map((item) => (typeof item === 'string' ? item.trim() : ''))
            .filter(Boolean)
            .join('\n');
    }
    return '';
};

const resolveJobDescription = (job: any, fallback?: string): string => {
    const direct =
        toText(job?.jobDescription) ||
        toText(job?.job_description) ||
        toText(job?.description) ||
        toText(job?.full_description) ||
        toText(job?.summary) ||
        toText(job?.overview);

    if (direct) return direct;

    const requirements = toText(job?.requirements);
    const responsibilities = toText(job?.responsibilities);
    const combined = [requirements, responsibilities].filter(Boolean).join('\n\n').trim();
    return combined || (fallback || '').trim();
};

const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (diff === 0) return 'Today';
    if (diff < 7) return `${diff}d ago`;
    if (diff < 30) return `${Math.floor(diff / 7)}w ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

// ── Saved Job Card (same style as JobMatchAnalyzer) ──────────────────────────
const SavedJobCard: React.FC<{ job: SavedJob; selected: boolean; onClick: () => void }> = ({ job, selected, onClick }) => (
    <div
        onClick={onClick}
        className={`relative cursor-pointer rounded-xl border-2 p-4 transition-all hover:shadow-md ${selected ? 'border-emerald-500 bg-emerald-50 shadow-md' : 'border-gray-200 bg-white hover:border-gray-300'}`}
    >
        {selected && <span className="absolute top-2 right-2"><CheckCircle2 size={18} className="text-emerald-500" /></span>}
        <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-base">
                {job.companyLogoUrl
                    ? <img src={job.companyLogoUrl} alt={job.companyName} className="w-8 h-8 rounded-md object-contain" />
                    : <span>🏢</span>}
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

// ── Main Component ────────────────────────────────────────────────────────────
export const JobDetailsForm: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const { currentStep, goToStep, canProceed } = useWizardNavigation();

    const autoPopulatedJobDetails = useSelector(selectAutoPopulatedJobDetails);
    const contextTrackedJobId = useSelector(selectContextTrackedJobId);
    const entryPointSource = useSelector(selectEntryPointSource);
    const submittedJobDetails = useSelector(selectJobDetails);
    const { savedJobs, savedJobsLoading } = useSelector((s: RootState) => s.jobMatch);

    // Determine how the user arrived:
    // - "context" flow: from a job card button (entryPointSource === 'context')
    // - "returning" flow: came back from generating page (submittedJobDetails exists)
    // - "manual" flow: everything else (user navigated here through the wizard manually)
    const isContextFlow = entryPointSource === 'context';
    const isReturningFromGeneration = !isContextFlow
        && !!submittedJobDetails
        && !!(submittedJobDetails.job_title || submittedJobDetails.company_name);

    // Compute initial form data once at mount based on arrival mode
    const getInitialFormData = (): JobDetails => {
        if (isContextFlow && autoPopulatedJobDetails) return { ...autoPopulatedJobDetails };
        if (isReturningFromGeneration && submittedJobDetails) return { ...submittedJobDetails };
        return { job_title: '', company_name: '', job_description: '' };
    };

    const [activeTab, setActiveTab] = useState<TabKey>('details');
    const [selectedJob, setSelectedJob] = useState<SavedJob | null>(null);
    const [formData, setFormData] = useState<JobDetails>(getInitialFormData);
    const [errors, setErrors] = useState<Partial<Record<keyof JobDetails, string>>>({});
    // Start loading for any context flow — contextTrackedJobId may arrive after mount (background
    // async in JobCard), so we must not rely on it being truthy at initialisation time.
    const [isHydratingJobDetails, setIsHydratingJobDetails] = useState(isContextFlow);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [usageStats, setUsageStats] = useState<{ current: number; max: number; remaining: number } | null>(null);
    const [isLoadingUsageStats, setIsLoadingUsageStats] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [subscriptionData, setSubscriptionData] = useState<{
        canCreate: boolean;
        message: string | null;
        current: number;
        max: number;
        planName: string;
        usageStats?: any;
    } | null>(null);

    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 3000);
    };

    // On mount: if this is a manual flow (not context, not returning), clear any
    // stale wizard context so old data never leaks into a fresh session.
    useEffect(() => {
        if (!isContextFlow && !isReturningFromGeneration) {
            dispatch(setAutoPopulatedJobDetails(null));
            dispatch(setContextTrackedJobId(null));
            dispatch(setEntryPointSource('standalone'));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load saved jobs
    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchSavedJobsForMatch(token));
        };
        load();
    }, [dispatch, getToken]);

    // Fetch usage stats for cover letters
    useEffect(() => {
        let isMounted = true;

        const fetchUsageStats = async () => {
            setIsLoadingUsageStats(true);
            try {
                const token = await getToken();
                if (!token || !isMounted) return;

                const response = await coverLettersApi.canCreateCoverLetter(token);
                if (!isMounted) return;

                // Handle success case (limits not exceeded)
                if (response.data?.allowed) {
                    const stats = response.data.usageStats;
                    if (stats?.coverLetters) {
                        setUsageStats({
                            current: stats.coverLetters.current || 0,
                            max: stats.coverLetters.max || 0,
                            remaining: stats.coverLetters.remaining || 0,
                        });
                    }
                } 
                // Handle limit exceeded case
                else if (response.data?.usageStats) {
                    const coverLetters = response.data.usageStats.coverLetters;
                    if (coverLetters) {
                        setUsageStats({
                            current: coverLetters.current || 0,
                            max: coverLetters.max || 0,
                            remaining: coverLetters.remaining || 0,
                        });
                    }
                }
            } catch (error) {
                console.error('[JobDetailsForm] Failed to fetch usage stats:', error);
                if (isMounted) {
                    setUsageStats(null);
                }
            } finally {
                if (isMounted) {
                    setIsLoadingUsageStats(false);
                }
            }
        };

        fetchUsageStats();

        return () => {
            isMounted = false;
        };
    }, [getToken]);

    // Hydrate full job details from backend for context flow (job card arrival).
    // contextTrackedJobId may arrive after mount, so we watch it in the deps array.
    useEffect(() => {
        if (!isContextFlow) return;

        // If tracking ID is not available yet, keep the skeleton until it arrives.
        // If there is no tracked ID at all (tracking failed), fall back to autoPopulated data.
        if (!contextTrackedJobId) {
            if (autoPopulatedJobDetails) {
                setFormData(autoPopulatedJobDetails);
            }
            setIsHydratingJobDetails(false);
            return;
        }

        if (selectedJob) {
            setIsHydratingJobDetails(false);
            return;
        }

        let isMounted = true;

        const hydrate = async () => {
            setIsHydratingJobDetails(true);
            try {
                const token = await getToken();
                if (!token || !isMounted) return;
                const job = await dispatch(fetchMyJobById({ jobId: contextTrackedJobId, token })).unwrap();
                if (!isMounted) return;
                const fallbackJobDescription = autoPopulatedJobDetails?.job_description || '';
                setFormData({
                    job_title: job.jobTitle || job.job_title || autoPopulatedJobDetails?.job_title || '',
                    company_name: job.companyName || job.company_name || autoPopulatedJobDetails?.company_name || '',
                    job_description: resolveJobDescription(job, fallbackJobDescription),
                });
            } catch {
                // Fallback to the auto-populated data we already have
                if (autoPopulatedJobDetails && isMounted) {
                    setFormData(autoPopulatedJobDetails);
                }
            } finally {
                if (isMounted) setIsHydratingJobDetails(false);
            }
        };

        hydrate();
        return () => { isMounted = false; };
    }, [
        isContextFlow,
        contextTrackedJobId,
        selectedJob,
        dispatch,
        getToken,
        autoPopulatedJobDetails,
    ]);

    const handleChange = (field: keyof JobDetails, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }));
    };

    // Select a saved job → populate form + set job id in wizard
    const handleSelectJob = useCallback((job: SavedJob) => {
        const nextEntryPointSource = isContextFlow ? 'context' : 'standalone';

        if (selectedJob?.id === job.id) {
            setSelectedJob(null);
            dispatch(setContextTrackedJobId(null));
            dispatch(setAutoPopulatedJobDetails(null));
            dispatch(setEntryPointSource(nextEntryPointSource));
            setFormData({ job_title: '', company_name: '', job_description: '' });
        } else {
            setSelectedJob(job);
            const jobDetails: JobDetails = {
                job_title: job.jobTitle || '',
                company_name: job.companyName || '',
                job_description: resolveJobDescription(job),
            };
            setFormData(jobDetails);
            dispatch(setAutoPopulatedJobDetails(jobDetails));
            dispatch(setContextTrackedJobId(job.id));
            dispatch(setEntryPointSource(nextEntryPointSource));
            setErrors({});
            // Switch to details tab to show populated form
            setActiveTab('details');
        }
    }, [selectedJob, dispatch, isContextFlow]);

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof JobDetails, string>> = {};
        if (!formData.job_title.trim()) newErrors.job_title = 'Job title is required';
        if (!formData.company_name.trim()) newErrors.company_name = 'Company name is required';
        if (!formData.job_description.trim()) newErrors.job_description = 'Job description is required';
        else if (formData.job_description.length > MAX_DESCRIPTION_LENGTH)
            newErrors.job_description = `Too long. Max ${MAX_DESCRIPTION_LENGTH.toLocaleString()} characters.`;
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        showToast('error', 'The AI service is temporarily stopped. Please create your cover letter manually. This feature will be available when we go live!');
        return;

        if (!validateForm()) return;
        setIsSubmitting(true);
        
        // Check subscription limits BEFORE proceeding
        try {
            const token = await getToken();
            if (!token) {
                setIsSubmitting(false);
                return;
            }

            const response = await coverLettersApi.canCreateCoverLetter(token);
            
            // Handle limit exceeded case (allowed: false)
            if (!response.data.allowed) {
                const coverLetters = response.data.usageStats?.coverLetters;
                setSubscriptionData({
                    canCreate: false,
                    message: response.data.message || 'You have reached your cover letter limit.',
                    current: coverLetters?.current || 0,
                    max: coverLetters?.max || 1,
                    planName: response.data.usageStats?.planName || 'free',
                    usageStats: response.data.usageStats,
                });
                setIsSubmitting(false);
                setShowUpgradeModal(true);
                return; // STOP - do not proceed
            }

            // Only proceed if subscription check passed
            if (contextTrackedJobId) {
                const existingResponse = await coverLettersApi.fetchExistingByJob(contextTrackedJobId, token);
                const existing = existingResponse?.data?.data;
                if (existing?.exists && existing.cover_letter?.id) {
                    navigate(`/cover-letters/success/${existing.cover_letter.id}`, {
                        state: { fromExistingCoverLetterByJob: true },
                    });
                    return;
                }
            }
            dispatch(setJobDetails(formData));
            goToStep('generating');
        } catch (error) {
            console.error('Failed to check subscription:', error);
            // Continue anyway if check fails (don't block user)
            try {
                if (contextTrackedJobId) {
                    const token = await getToken();
                    if (token) {
                        const existingResponse = await coverLettersApi.fetchExistingByJob(contextTrackedJobId, token);
                        const existing = existingResponse?.data?.data;
                        if (existing?.exists && existing.cover_letter?.id) {
                            navigate(`/cover-letters/success/${existing.cover_letter.id}`, {
                                state: { fromExistingCoverLetterByJob: true },
                            });
                            return;
                        }
                    }
                }
            } catch {
                // Ignore
            }
            dispatch(setJobDetails(formData));
            goToStep('generating');
        } finally {
            setIsSubmitting(false);
        }
    };

    const remainingChars = MAX_DESCRIPTION_LENGTH - formData.job_description.length;
    const isDescriptionTooLong = remainingChars < 0;
    const isFormValid = formData.job_title.trim() !== '' && formData.company_name.trim() !== '' && formData.job_description.trim() !== '' && !isDescriptionTooLong;

    const tabs: { key: TabKey; label: string }[] = [
        { key: 'details', label: '📋 Job Details' },
        { key: 'saved', label: '💼 Saved Jobs' },
    ];

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-jakarta">
            {toast && (
                <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-md rounded-lg px-4 py-3 text-sm font-semibold shadow-2xl text-center ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {toast.message}
                </div>
            )}
            <DashboardNavbar />
            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8">

                {/* Wizard Progress */}
                <div className="mb-4 sm:mb-5 flex items-start gap-2 sm:gap-3">
                    <button
                        onClick={() => goToStep('resume')}
                        className="shrink-0 mt-1 sm:mt-0 inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        Back
                    </button>
                    <div className="min-w-0 flex-1">
                        <WizardNavigation
                            currentStep={currentStep}
                            canProceed={canProceed()}
                            onBack={() => goToStep('resume')}
                            onNext={handleSubmit}
                            showBack={false}
                            showNext={false}
                            compact
                            hideActions
                        />
                    </div>
                </div>

                {/* Header */}
                <div className="mb-5 sm:mb-6 text-center">
                    <h1 className="mb-1.5 text-xl sm:text-3xl lg:text-4xl font-bold text-gray-900">
                        Tell Us What You're Applying For
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                        Paste the job description or role details here so we know exactly what you're aiming for.
                    </p>
                </div>

                {/* Main card — same style as JobMatchAnalyzer */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">

                    {/* Tabs */}
                    <div className="grid grid-cols-2 border-b border-gray-100">
                        {tabs.map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`py-4 text-sm font-semibold transition-all ${activeTab === tab.key
                                    ? 'text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/40'
                                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="p-6 space-y-6">

                        {/* ── Job Details Tab ── */}
                        {activeTab === 'details' && (
                            isHydratingJobDetails ? (
                                /* Full skeleton shown while auto-filling from job card */
                                <div className="space-y-5 animate-pulse">
                                    {/* Banner skeleton */}
                                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 flex items-center gap-3">
                                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#10B981] border-t-transparent shrink-0" />
                                        <div className="h-4 w-48 rounded-full bg-emerald-200" />
                                    </div>

                                    {/* Two field label + input skeletons */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[0, 1].map(i => (
                                            <div key={i}>
                                                <div className="h-4 w-32 rounded-full bg-gray-200 mb-2" />
                                                <div className="h-10 w-full rounded-xl bg-gray-100" />
                                            </div>
                                        ))}
                                    </div>

                                    {/* Description label + multiline skeleton */}
                                    <div>
                                        <div className="h-4 w-36 rounded-full bg-gray-200 mb-2" />
                                        <div className="w-full rounded-xl border border-gray-100 bg-gray-50 p-4 space-y-2.5">
                                            {[100, 92, 78, 100, 88, 65, 100, 74, 55, 83].map((w, i) => (
                                                <div key={i} className="h-3 rounded-full bg-gray-200" style={{ width: `${w}%` }} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {selectedJob && (
                                        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                                                <span className="text-sm font-medium text-emerald-800">
                                                    Populated from: <strong>{selectedJob.jobTitle}</strong> at {selectedJob.companyName}
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setSelectedJob(null);
                                                    dispatch(setContextTrackedJobId(null));
                                                    dispatch(setAutoPopulatedJobDetails(null));
                                                    dispatch(setEntryPointSource(isContextFlow ? 'context' : 'standalone'));
                                                    setFormData({ job_title: '', company_name: '', job_description: '' });
                                                }}
                                                className="text-xs text-emerald-600 hover:text-emerald-800 font-semibold shrink-0"
                                            >
                                                ✕ Clear
                                            </button>
                                        </div>
                                    )}

                                    {/* Title + Company */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="job_title" className="block text-sm font-semibold text-gray-700 mb-1.5">
                                                Targeted Job Title <span className="text-red-400">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="job_title"
                                                value={formData.job_title}
                                                onChange={e => handleChange('job_title', e.target.value)}
                                                placeholder="Enter Job Title"
                                                className={`w-full px-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 bg-gray-50 ${errors.job_title ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-300'}`}
                                            />
                                            {errors.job_title && <p className="mt-1 text-xs text-red-600">{errors.job_title}</p>}
                                        </div>
                                        <div>
                                            <label htmlFor="company_name" className="block text-sm font-semibold text-gray-700 mb-1.5">
                                                Company name <span className="text-red-400">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="company_name"
                                                value={formData.company_name}
                                                onChange={e => handleChange('company_name', e.target.value)}
                                                placeholder="Enter Company Name"
                                                className={`w-full px-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 bg-gray-50 ${errors.company_name ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-300'}`}
                                            />
                                            {errors.company_name && <p className="mt-1 text-xs text-red-600">{errors.company_name}</p>}
                                        </div>
                                    </div>

                                    {/* Job Description */}
                                    <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <label htmlFor="job_description" className="text-sm font-semibold text-gray-700">
                                                Job Description <span className="text-red-400">*</span>
                                            </label>
                                            <span className={`text-xs font-medium ${isDescriptionTooLong ? 'text-red-600' : remainingChars < 1000 ? 'text-amber-600' : 'text-gray-400'}`}>
                                                {remainingChars.toLocaleString()} left
                                            </span>
                                        </div>
                                        <textarea
                                            id="job_description"
                                            value={formData.job_description}
                                            onChange={e => handleChange('job_description', e.target.value)}
                                            rows={10}
                                            placeholder="Drop the job description here and let AI whip up a personalized cover letter for you! ✨"
                                            className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 bg-gray-50 resize-none ${errors.job_description ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-300'}`}
                                        />
                                        {errors.job_description && <p className="mt-1 text-xs text-red-600">{errors.job_description}</p>}
                                    </div>
                                </div>
                            )
                        )}

                        {/* ── Saved Jobs Tab ── */}
                        {activeTab === 'saved' && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
                                        💼 Your Saved Jobs
                                    </h3>
                                </div>

                                {savedJobsLoading ? (
                                    <div className="flex items-center gap-2 py-8 justify-center text-gray-400">
                                        <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                        <span className="text-sm">Loading saved jobs...</span>
                                    </div>
                                ) : savedJobs.length === 0 ? (
                                    <div className="text-center py-10 text-gray-400">
                                        <p className="text-sm">No saved jobs found.</p>
                                        <p className="text-xs mt-1">Save jobs from the Jobs page to access them here.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                                        {Array.from(new Map(savedJobs.map(j => [j.id, j])).values()).map(job => (
                                            <SavedJobCard
                                                key={job.id}
                                                job={job}
                                                selected={selectedJob?.id === job.id}
                                                onClick={() => handleSelectJob(job)}
                                            />
                                        ))}
                                        <div
                                            className="cursor-pointer rounded-xl border-2 border-dashed border-gray-200 p-4 flex items-center justify-center text-sm text-gray-400 hover:border-gray-300 transition-colors"
                                            onClick={() => navigate('/my-jobs')}
                                        >
                                            Browse more jobs →
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ── Finish Button ── */}
                        <div className="border-t border-gray-100 pt-4 flex justify-end">
                            <button
                                onClick={handleSubmit}
                                disabled={!isFormValid || isSubmitting || isHydratingJobDetails}
                                className={`rounded-xl px-8 py-2.5 text-sm font-semibold text-white transition-all shadow-md flex items-center gap-2 ${isFormValid && !isSubmitting && !isHydratingJobDetails ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-lg' : 'cursor-not-allowed bg-gray-300 text-gray-400'}`}
                            >
                                {isSubmitting ? (
                                    <span className="inline-flex items-center gap-2">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                        Generating...
                                    </span>
                                ) : 'Finish Up'}
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── Usage Stats at Bottom (matching job optimizer style) ── */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
                    {/* Credits */}
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                        {isLoadingUsageStats ? (
                            <span className="inline-flex items-center gap-2 bg-gray-100 px-2.5 py-1 rounded-full">
                                <div className="h-3 w-3 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
                                <span className="text-gray-600">Loading usage...</span>
                            </span>
                        ) : usageStats ? (
                            <>
                                <span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                                    ℹ️ You've used <strong className="text-gray-700">{usageStats.current} out of {usageStats.max}</strong> cover letter credits this month.
                                </span>
                                <span className="text-sm text-gray-400">want need more?</span>
                                <button 
                                    onClick={() => navigate('/billing')}
                                    className="text-green-600 font-bold text-xs hover:underline"
                                >
                                    💚 Upgrade to pro !
                                </button>
                            </>
                        ) : (
                            <span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                                ℹ️ <span className="text-gray-600">Unable to load usage stats</span>
                            </span>
                        )}
                    </div>
                </div>
            </main>

            {/* Upgrade Modal */}
            {showUpgradeModal && subscriptionData && (
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    usageStats={subscriptionData.usageStats}
                    featureType="cover_letter"
                />
            )}
        </div>
    );
};
