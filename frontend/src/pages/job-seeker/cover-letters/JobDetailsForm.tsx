import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import {
    setJobDetails,
    setEntryPointSource,
    setContextTrackedJobId,
    selectAutoPopulatedJobDetails,
    selectContextTrackedJobId,
    type JobDetails,
} from '../../../store/slices/cover-letters/wizardSlice';
import { WizardNavigation } from './components/WizardNavigation';
import { useWizardNavigation } from './hooks/useWizardNavigation';
import { fetchMyJobById } from '../../../store/slices/myJobsSlice';
import type { JobWithDetails } from '../../../store/slices/myJobsSlice';
import type { AppDispatch } from '../../../store';
import { coverLettersApi } from './api/coverLettersApi';
import { SavedJobsTab } from './components/SavedJobsTab';

const MAX_DESCRIPTION_LENGTH = 5000;

type TabKey = 'paste' | 'saved';

interface ExistingCoverLetterInfo {
    id: number;
    title: string;
    companyName: string;
    status: string;
}

export const JobDetailsForm: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const navigate = useNavigate();
    const { currentStep, goToStep, canProceed } = useWizardNavigation();
    const autoPopulatedJobDetails = useSelector(selectAutoPopulatedJobDetails);
    const contextTrackedJobId = useSelector(selectContextTrackedJobId);

    const [formData, setFormData] = useState<JobDetails>({
        job_title: '',
        company_name: '',
        job_description: '',
    });

    const [errors, setErrors] = useState<Partial<Record<keyof JobDetails, string>>>({});
    const [isContextMode, setIsContextMode] = useState(false);
    const [isHydratingJobDetails, setIsHydratingJobDetails] = useState(Boolean(contextTrackedJobId));
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Task 2.1: Tab state
    const [activeTab, setActiveTab] = useState<TabKey>('paste');

    // Task 2.2: Saved job selection state
    const [selectedSavedJobId, setSelectedSavedJobId] = useState<number | null>(null);
    const [existingCoverLetter, setExistingCoverLetter] = useState<ExistingCoverLetterInfo | null>(null);
    const [isCheckingExisting, setIsCheckingExisting] = useState(false);

    // First preference: load from tracked cp.jobs row when available.
    useEffect(() => {
        let isMounted = true;

        const hydrateFromTrackedJob = async () => {
            if (!contextTrackedJobId) {
                return false;
            }

            try {
                const token = await getToken();
                if (!token) {
                    return false;
                }

                const trackedJob = await dispatch(
                    fetchMyJobById({ jobId: contextTrackedJobId, token })
                ).unwrap();

                if (!isMounted) return true;

                setFormData({
                    job_title: trackedJob.jobTitle || '',
                    company_name: trackedJob.companyName || '',
                    job_description: trackedJob.jobDescription || '',
                });
                setIsContextMode(true);
                dispatch(setEntryPointSource('context'));
                return true;
            } catch (error) {
                console.warn('Failed to hydrate job details from tracked row:', error);
                return false;
            }
        };

        const hydrate = async () => {
            if (contextTrackedJobId && isMounted) {
                setIsHydratingJobDetails(true);
            }

            const loadedFromTracked = await hydrateFromTrackedJob();
            if (loadedFromTracked || !isMounted) {
                if (isMounted) {
                    setIsHydratingJobDetails(false);
                }
                return;
            }

            // Fallback: use locally auto-populated details.
            if (autoPopulatedJobDetails && Object.keys(autoPopulatedJobDetails).length > 0) {
                setFormData(autoPopulatedJobDetails);
                setIsContextMode(true);
                dispatch(setEntryPointSource('context'));
            } else {
                setIsContextMode(false);
                dispatch(setEntryPointSource('standalone'));
            }

            if (isMounted) {
                setIsHydratingJobDetails(false);
            }
        };

        hydrate();

        return () => {
            isMounted = false;
        };
    }, [contextTrackedJobId, autoPopulatedJobDetails, dispatch, getToken]);

    // Log init diagnostics for troubleshooting.
    useEffect(() => {
        console.log('🔍 JobDetailsForm initialization:', {
            autoPopulatedJobDetails,
            contextTrackedJobId,
            hasAutoPopulated: autoPopulatedJobDetails && Object.keys(autoPopulatedJobDetails).length > 0,
            keys: autoPopulatedJobDetails ? Object.keys(autoPopulatedJobDetails) : []
        });
    }, [autoPopulatedJobDetails, contextTrackedJobId]);

    const handleChange = (
        field: keyof JobDetails,
        value: string
    ) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        // Clear error when user starts typing
        if (errors[field]) {
            setErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    // Task 2.2: Saved job selection handler
    const handleSavedJobSelect = async (job: JobWithDetails) => {
        setSelectedSavedJobId(job.id);
        setExistingCoverLetter(null);

        // Populate form fields from the selected job
        setFormData({
            job_title: job.jobTitle || '',
            company_name: job.companyName || '',
            job_description: (job as any).jobDescription || '',
        });

        // Set contextTrackedJobId in wizard slice
        dispatch(setContextTrackedJobId(job.id));

        // If job description is missing from the list data, fetch full details
        if (!(job as any).jobDescription) {
            try {
                const token = await getToken();
                if (token) {
                    const trackedJob = await dispatch(
                        fetchMyJobById({ jobId: job.id, token })
                    ).unwrap();
                    setFormData({
                        job_title: trackedJob.jobTitle || '',
                        company_name: trackedJob.companyName || '',
                        job_description: trackedJob.jobDescription || '',
                    });
                }
            } catch (error) {
                console.warn('Failed to fetch full job details:', error);
            }
        }

        // Check for existing cover letter
        setIsCheckingExisting(true);
        try {
            const token = await getToken();
            if (token) {
                const response = await coverLettersApi.fetchExistingByJob(job.id, token);
                const data = response?.data?.data;
                if (data?.exists && data.cover_letter) {
                    setExistingCoverLetter({
                        id: data.cover_letter.id,
                        title: data.cover_letter.title,
                        companyName: data.cover_letter.company_name,
                        status: data.cover_letter.status,
                    });
                } else {
                    setExistingCoverLetter(null);
                }
            }
        } catch (error) {
            console.warn('Could not check for existing cover letter:', error);
            setExistingCoverLetter(null);
        } finally {
            setIsCheckingExisting(false);
        }
    };

    // Task 2.2: Saved job deselection handler
    const handleSavedJobDeselect = () => {
        setSelectedSavedJobId(null);
        setExistingCoverLetter(null);
        setFormData({ job_title: '', company_name: '', job_description: '' });
        dispatch(setContextTrackedJobId(null));
    };

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof JobDetails, string>> = {};

        if (!formData.job_title.trim()) {
            newErrors.job_title = 'Job title is required';
        }

        if (!formData.company_name.trim()) {
            newErrors.company_name = 'Company name is required';
        }

        if (!formData.job_description.trim()) {
            newErrors.job_description = 'Job description is required';
        } else if (formData.job_description.length > MAX_DESCRIPTION_LENGTH) {
            newErrors.job_description = `Job description is too long. Please limit to ${MAX_DESCRIPTION_LENGTH.toLocaleString()} characters.`;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleBack = () => {
        goToStep('resume');
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            setIsSubmitting(false);
            return;
        }

        setIsSubmitting(true);

        try {
            // Task 2.4: Ensure contextTrackedJobId is set when submitting with a saved job
            if (selectedSavedJobId) {
                dispatch(setContextTrackedJobId(selectedSavedJobId));
            }

            if (contextTrackedJobId || selectedSavedJobId) {
                const jobIdToCheck = selectedSavedJobId || contextTrackedJobId;
                const token = await getToken();
                if (token && jobIdToCheck) {
                    const existingResponse = await coverLettersApi.fetchExistingByJob(
                        jobIdToCheck,
                        token,
                    );

                    const existing = existingResponse?.data?.data;
                    if (existing?.exists && existing.cover_letter?.id) {
                        navigate(`/cover-letters/editor/${existing.cover_letter.id}`, {
                            state: { fromExistingCoverLetterByJob: true },
                        });
                        return;
                    }
                }
            }

            dispatch(setJobDetails(formData));
            goToStep('generating');
        } catch (error) {
            console.warn('Failed to validate existing cover letter before generation:', error);
            dispatch(setJobDetails(formData));
            goToStep('generating');
        } finally {
            setIsSubmitting(false);
        }
    };

    const remainingChars = MAX_DESCRIPTION_LENGTH - formData.job_description.length;
    const isDescriptionTooLong = remainingChars < 0;

    // Check if form is valid for enabling the submit button
    const isFormValid =
        formData.job_title.trim() !== '' &&
        formData.company_name.trim() !== '' &&
        formData.job_description.trim() !== '' &&
        !isDescriptionTooLong;

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                {/* Wizard Progress Indicator */}
                <div className="mb-8 max-w-4xl mx-auto">
                    <WizardNavigation
                        currentStep={currentStep}
                        canProceed={canProceed()}
                        onBack={handleBack}
                        onNext={handleSubmit}
                        showNext={false}
                    />
                </div>

                {/* Header */}
                <div className="mb-6 text-center">
                    <h1 className="mb-2 text-3xl font-bold text-gray-900">
                        Job Details
                    </h1>
                    <p className="text-gray-600">
                        {isContextMode ? 'Review and edit the job details' : 'Tell us about the position you\'re applying for'}
                    </p>
                </div>

                {/* Source Indicator - Only show in context mode */}
                {isContextMode && (
                    <div className="mb-6 max-w-4xl mx-auto">
                        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 flex items-center gap-2">
                            <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M18 5v8a2 2 0 01-2 2h-5l-5 4v-4H4a2 2 0 01-2-2V5a2 2 0 012-2h12a2 2 0 012 2zm-11-1a1 1 0 11-2 0 1 1 0 012 0z" clipRule="evenodd" />
                            </svg>
                            <span className="text-sm font-medium text-blue-800">From job posting</span>
                        </div>
                    </div>
                )}

                {/* Form Wrapper - keeps form centered even on ultra-wide */}
                <div className="mx-auto max-w-4xl">
                    <div className="rounded-xl bg-white shadow-lg border border-gray-100 overflow-hidden">
                        {/* Task 2.1: Tab UI */}
                        <div className="grid grid-cols-2 border-b border-gray-100">
                            {([
                                { key: 'paste' as TabKey, label: '📋 Paste Job Description' },
                                { key: 'saved' as TabKey, label: '💼 Select Saved Job' },
                            ]).map(tab => (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`py-4 text-sm font-semibold transition-all ${activeTab === tab.key
                                        ? 'text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/40'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="p-6 sm:p-8 md:p-10">
                            {/* Task 2.3: Existing cover letter banner */}
                            {existingCoverLetter && (
                                <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                                    <div className="flex items-start gap-3">
                                        <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                                            <CheckCircle size={20} className="text-emerald-600" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-semibold text-emerald-800">You have already created a cover letter for this job.</p>
                                            <p className="text-xs text-emerald-700 mt-1">
                                                Cover Letter: {existingCoverLetter.title || `Cover Letter #${existingCoverLetter.id}`}
                                            </p>
                                            <div className="flex flex-wrap gap-2 mt-3">
                                                <button
                                                    onClick={() => navigate(`/cover-letters/editor/${existingCoverLetter.id}`)}
                                                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                                                >
                                                    View Cover Letter
                                                </button>
                                                <span className="self-center text-xs text-emerald-600">or continue below to create a new one</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'saved' ? (
                                /* Task 2.1: Saved Jobs tab content */
                                <SavedJobsTab
                                    onJobSelect={handleSavedJobSelect}
                                    onJobDeselect={handleSavedJobDeselect}
                                    selectedJobId={selectedSavedJobId}
                                    isCheckingExisting={isCheckingExisting}
                                />
                            ) : (
                                /* Paste tab: existing manual entry form */
                                <>
                                    {isHydratingJobDetails && (
                                        <div className="mb-6 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#10B981] border-t-transparent" />
                                                <div>
                                                    <p className="text-sm font-semibold text-emerald-900">Loading your saved job details</p>
                                                    <p className="text-xs text-emerald-800">The form stays on this page while we fill the job description.</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Form fields - always visible so user can edit after selecting a saved job */}
                            {(activeTab === 'paste' || selectedSavedJobId) && (
                                <div className={`space-y-6 ${activeTab === 'saved' && selectedSavedJobId ? 'mt-6' : ''}`}>
                                    {/* Job Title */}
                                    <div>
                                        <label
                                            htmlFor="job_title"
                                            className="mb-2 block text-sm font-semibold text-gray-700"
                                        >
                                            Job Title <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            id="job_title"
                                            value={formData.job_title}
                                            onChange={(e) => handleChange('job_title', e.target.value)}
                                            disabled={isHydratingJobDetails}
                                            className={`w-full rounded-lg border px-4 py-3 transition-all focus:outline-none focus:ring-2 ${errors.job_title
                                                ? 'border-red-300 focus:ring-red-500'
                                                : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                                                }`}
                                            placeholder="e.g., Senior Software Engineer"
                                        />
                                        {errors.job_title && (
                                            <p className="mt-1 text-sm text-red-600">{errors.job_title}</p>
                                        )}
                                    </div>

                                    {/* Company Name */}
                                    <div>
                                        <label
                                            htmlFor="company_name"
                                            className="mb-2 block text-sm font-semibold text-gray-700"
                                        >
                                            Company Name <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            id="company_name"
                                            value={formData.company_name}
                                            onChange={(e) => handleChange('company_name', e.target.value)}
                                            disabled={isHydratingJobDetails}
                                            className={`w-full rounded-lg border px-4 py-3 transition-all focus:outline-none focus:ring-2 ${errors.company_name
                                                ? 'border-red-300 focus:ring-red-500'
                                                : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                                                }`}
                                            placeholder="e.g., Google"
                                        />
                                        {errors.company_name && (
                                            <p className="mt-1 text-sm text-red-600">
                                                {errors.company_name}
                                            </p>
                                        )}
                                    </div>

                                    {/* Job Description */}
                                    <div>
                                        <div className="mb-2 flex items-center justify-between">
                                            <label
                                                htmlFor="job_description"
                                                className="text-sm font-semibold text-gray-700"
                                            >
                                                Job Description <span className="text-red-500">*</span>
                                            </label>
                                            <span
                                                className={`text-xs font-medium ${isDescriptionTooLong
                                                    ? 'text-red-600'
                                                    : remainingChars < 1000
                                                        ? 'text-amber-600'
                                                        : 'text-gray-500'
                                                    }`}
                                            >
                                                {remainingChars.toLocaleString()} characters remaining
                                            </span>
                                        </div>
                                        {isHydratingJobDetails ? (
                                            <div className="w-full rounded-lg border border-gray-200 bg-gray-50 p-4">
                                                <div className="mb-3 h-3 w-5/12 rounded bg-gray-200 animate-pulse" />
                                                <div className="mb-2 h-3 w-full rounded bg-gray-200 animate-pulse" />
                                                <div className="mb-2 h-3 w-11/12 rounded bg-gray-200 animate-pulse" />
                                                <div className="mb-2 h-3 w-10/12 rounded bg-gray-200 animate-pulse" />
                                                <div className="h-3 w-8/12 rounded bg-gray-200 animate-pulse" />
                                            </div>
                                        ) : (
                                            <textarea
                                                id="job_description"
                                                value={formData.job_description}
                                                onChange={(e) =>
                                                    handleChange('job_description', e.target.value)
                                                }
                                                rows={12}
                                                className={`w-full rounded-lg border px-4 py-3 transition-all focus:outline-none focus:ring-2 ${errors.job_description
                                                    ? 'border-red-300 focus:ring-red-500'
                                                    : 'border-gray-300 focus:border-green-500 focus:ring-green-500'
                                                    }`}
                                                placeholder="Paste the full job description here..."
                                            />
                                        )}
                                        {errors.job_description && (
                                            <p className="mt-1 text-sm text-red-600">
                                                {errors.job_description}
                                            </p>
                                        )}
                                        <p className="mt-2 text-xs text-gray-500">
                                            Include the full job description for best results. The AI will
                                            analyze it to create a tailored cover letter. Maximum {MAX_DESCRIPTION_LENGTH.toLocaleString()} characters allowed.
                                        </p>
                                    </div>

                                    {/* Submit Button */}
                                    <div className="pt-4">
                                        <button
                                            onClick={handleSubmit}
                                            disabled={!isFormValid || isSubmitting || isHydratingJobDetails}
                                            className={`w-full rounded-lg px-6 py-3 text-sm font-semibold transition-all ${isFormValid && !isSubmitting && !isHydratingJobDetails
                                                ? 'bg-green-600 text-white hover:bg-green-700 shadow-md hover:shadow-lg'
                                                : 'cursor-not-allowed bg-gray-300 text-gray-500'
                                                }`}
                                        >
                                            {isHydratingJobDetails ? (
                                                <span className="inline-flex items-center gap-2">
                                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-500 border-t-transparent" />
                                                    Loading job details...
                                                </span>
                                            ) : isSubmitting ? (
                                                <span className="inline-flex items-center gap-2">
                                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                                    Generating...
                                                </span>
                                            ) : (
                                                'Generate Cover Letter'
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};
