import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    setJobContext,
    setSelectedResumeId,
    fetchOptimizerResumes,
    uploadOptimizerResume,
    selectUserResumes,
    selectIsLoadingResumes,
    selectOptimizerResumesError,
    selectSelectedResumeId,
    selectUploadStatus,
    selectUploadError,
    clearUploadError,
    resetJobOptimizer,
    type JobContext,
} from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import { ensureJobTracking, fetchMyJobById } from '../../../../store/slices/myJobsSlice';
import type { AppDispatch, RootState } from '../../../../store';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { ArrowLeft, RefreshCw, Plus, FileText, CheckCircle, Upload, X } from 'lucide-react';
import { decodeId } from '../../../../utils/idEncoder';
import { resumeBuilderApi } from '../api/resumeBuilderApi';

/**
 * JobInputForm - Combined Step 1: Input Details
 *
 * Layout (matching the design):
 *   Left side  → Select a resume to optimize (cards of user resumes + Create New)
 *   Right side → Paste the Job Description (job title + description textarea)
 *   Bottom     → "Try an Example" section
 *   Footer     → credits counter + back / Choose Template buttons
 *
 * Two entry points:
 *   1. Manual  → user navigates from Resume Builder landing, fills in everything
 *   2. Job-card → redirected with lightweight ids (?jobId=...&trackedJobId=...), fields are hydrated from tracked cp.jobs data
 */

const STEP_IMAGES = {
    inputDetails: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104513/Adobe_Express_-_file_14_1_oxu4b3.png',
    chooseTemplate: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png',
    aiAnalyze: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1774077069/Adobe_Express_-_file_15_1_r7bibn.png',
};

/* ── Stepper icons ── */
const StepIcon: React.FC<{ active: boolean; done?: boolean; label: string; imageSrc: string }> = ({ active, done, label, imageSrc }) => (
    <div className="flex flex-col items-center gap-1">
        <div
            className={`w-12 h-12 rounded-full flex items-center justify-center text-xl border-2 transition-all
                ${done ? 'bg-green-100 border-green-500' : active ? 'bg-green-50 border-green-500' : 'bg-gray-100 border-gray-300'}`}
        >
            <img src={imageSrc} alt={label} className="w-7 h-7 object-contain" />
        </div>
        <span className={`text-xs font-semibold ${active || done ? 'text-green-600' : 'text-gray-400'}`}>{label}</span>
    </div>
);

const Stepper: React.FC = () => (
    <div className="flex items-center justify-center gap-0 mb-8">
        <StepIcon active label="Input Details" imageSrc={STEP_IMAGES.inputDetails} />
        <div className="w-20 sm:w-32 h-0.5 bg-gray-300 mx-1 mt-[-18px]" />
        <StepIcon active={false} label="Choose Template" imageSrc={STEP_IMAGES.chooseTemplate} />
        <div className="w-20 sm:w-32 h-0.5 bg-gray-300 mx-1 mt-[-18px]" />
        <StepIcon active={false} label="AI Analyze" imageSrc={STEP_IMAGES.aiAnalyze} />
    </div>
);

/* ── Example job data ── */
const EXAMPLE_JOB = {
    title: 'Product Designer',
    description: `We're looking for a Product Designer who can turn complex problems into simple, elegant user experiences. You'll work closely with product managers, engineers, and founders to design intuitive, user-centered products from idea to launch. This role is ideal for someone who enjoys ownership, fast iteration, and shaping real products used by thousands of people every day.`,
};

interface FormErrors {
    jobTitle?: string;
    jobDescription?: string;
}

const MAX_JOB_DESCRIPTION_LENGTH = 5000;

interface ExistingOptimizationInfo {
    id: number;
    headline: string;
    status: string;
}

const JobInputForm: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const trackedJobIdFromQuery = Number(searchParams.get('trackedJobId') || 0);
    const hasTrackedJobId = Number.isFinite(trackedJobIdFromQuery) && trackedJobIdFromQuery > 0;
    const jobMatchResultId = searchParams.get('jobMatchResultId');
    const flowParam = searchParams.get('flow'); // 'tailored' when coming from job-card Tailor Resume button
    const isFromJobMatch = Boolean(jobMatchResultId); // Job-match flow → show review page
    const isTailoredResumeFlow = flowParam === 'tailored'; // Tailored resume from job card → skip review page
    const isFromJobCard = Boolean(searchParams.get('jobId') || hasTrackedJobId); // Job card flow
    const isFromAnyJobSource = isFromJobMatch || isFromJobCard || isTailoredResumeFlow; // Either flow

    // Redux
    const selectedJob = useSelector((state: RootState) => state.jobs?.selectedJob);
    const resumes = useSelector(selectUserResumes);
    const isLoadingResumes = useSelector(selectIsLoadingResumes);
    const resumesError = useSelector(selectOptimizerResumesError);
    const reduxSelectedResumeId = useSelector(selectSelectedResumeId);
    const uploadStatus = useSelector(selectUploadStatus);
    const uploadError = useSelector(selectUploadError);

    // Local state
    const [jobTitle, setJobTitle] = useState('');
    const [jobDescription, setJobDescription] = useState('');
    const [errors, setErrors] = useState<FormErrors>({});
    const [showWarning, setShowWarning] = useState(false);
    const [touched, setTouched] = useState({ jobTitle: false, jobDescription: false });
    const [localSelectedResumeId, setLocalSelectedResumeId] = useState<number | null>(reduxSelectedResumeId);
    const [activeResumeTab, setActiveResumeTab] = useState<'uploaded' | 'saved'>('saved');
    const [isDragging, setIsDragging] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);
    const [isHydratingJobContext, setIsHydratingJobContext] = useState(false);
    const [resolvedTrackedJobId, setResolvedTrackedJobId] = useState<number | null>(
        hasTrackedJobId ? trackedJobIdFromQuery : null
    );
    const [existingOptimization, setExistingOptimization] = useState<ExistingOptimizationInfo | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const decodedJobId = decodeId(searchParams.get('jobId'));
    const parsedJobId = decodedJobId ? parseInt(decodedJobId, 10) : undefined;

    // Allowed file types
    const ALLOWED_TYPES = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
    ];
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

    const normalizeName = useCallback((value: string): string => {
        return value
            .toLowerCase()
            .replace(/\.(pdf|docx|doc)$/i, '')
            .replace(/[^a-z0-9]/g, '');
    }, []);

    /* ── Reset optimizer state on mount to clear previous optimization data ── */
    useEffect(() => {
        dispatch(resetJobOptimizer());
    }, [dispatch]);

    /* ── Fetch resumes on mount ── */
    useEffect(() => {
        (async () => {
            const token = await getToken();
            if (token) dispatch(fetchOptimizerResumes(token));
        })();
    }, [dispatch, getToken]);

    /* ── Auto-fill from location.state / Redux / tracked cp.jobs row ── */
    useEffect(() => {
        let isMounted = true;

        const hydrate = async () => {
            const jobId = searchParams.get('jobId');
            const stateData = location.state as { jobTitle?: string; jobDescription?: string; resumeId?: number; cpJobId?: number; trackedJobId?: number } | null;
            const stateTitle = stateData?.jobTitle || '';
            const stateDesc = stateData?.jobDescription || '';
            const stateResumeId = stateData?.resumeId;
            const stateCpJobId = stateData?.cpJobId;
            const stateTrackedJobId = stateData?.trackedJobId;

            console.log('[JobInputForm] hydrate:', { isFromJobMatch, stateCpJobId, stateTrackedJobId, resolvedTrackedJobId });

            const initialTitle = stateTitle || (jobId && selectedJob ? (selectedJob.job_title || '') : '');
            const initialDescription = stateDesc || (jobId && selectedJob ? (selectedJob.job_description || '') : '');

            if (initialTitle) {
                setJobTitle((prev) => prev || initialTitle);
            }

            if (initialDescription) {
                setJobDescription((prev) => prev || initialDescription);
            }

            if (stateResumeId) {
                setLocalSelectedResumeId(stateResumeId);
            }

            // Early Redux dispatch for job-match flow when data comes from location.state
            if (isFromJobMatch && (initialTitle || initialDescription)) {
                const ctx: JobContext = {
                    jobTitle: initialTitle,
                    jobDescription: initialDescription,
                    source: 'job-listing',
                    jobId: resolvedTrackedJobId || undefined,
                };
                dispatch(setJobContext(ctx));
            }

            // For job-card/job-match entry: resolve cp.jobs tracking id, then hydrate missing fields from cp.jobs.
            const hasCpJobId = Number.isFinite(parsedJobId) || (stateCpJobId && Number.isFinite(stateCpJobId));
            const hasTrackedJobIdFromState = stateTrackedJobId && Number.isFinite(stateTrackedJobId);
            const hasJobDataAlready = !!(initialTitle.trim() && initialDescription.trim());
            const needsTrackingResolution = isFromAnyJobSource && (!resolvedTrackedJobId || !initialDescription.trim()) && (hasCpJobId || hasTrackedJobId);

            // If we already have job data, resolve tracking without showing the blocking loader
            // and immediately check for existing optimized resumes
            if (hasJobDataAlready && !resolvedTrackedJobId && (hasTrackedJobIdFromState || hasCpJobId)) {
                try {
                    const token = await getToken();
                    if (!token || !isMounted) return;

                    let trackedId: number | null = null;

                    // If we already have the tracked job ID from state (job-match flow), use it directly
                    if (hasTrackedJobIdFromState) {
                        trackedId = stateTrackedJobId as number;
                        console.log('[JobInputForm] using trackedJobId from state:', trackedId);
                    } else {
                        // Otherwise resolve from cp.jobs ID
                        const cpJobId = Number.isFinite(parsedJobId) ? parsedJobId : stateCpJobId;
                        if (cpJobId && Number.isFinite(cpJobId)) {
                            const tracked = await dispatch(
                                ensureJobTracking({ jobId: cpJobId as number, token })
                            ).unwrap();
                            trackedId = Number(tracked?.id) || null;
                            console.log('[JobInputForm] resolved trackedId from cpJobId:', trackedId);
                        }
                    }

                    if (trackedId && isMounted) {
                        setResolvedTrackedJobId(trackedId);
                        // Check for existing optimized resume immediately
                        try {
                            const checkRes = await resumeBuilderApi.fetchExistingOptimizationByJob(trackedId, token);
                            const checkData = checkRes.data?.data;
                            console.log('[JobInputForm] existing check:', checkData?.exists, checkData?.resume?.id);
                            if (isMounted && checkData?.exists && checkData.resume) {
                                setExistingOptimization({
                                    id: checkData.resume.id,
                                    headline: checkData.resume.headline,
                                    status: checkData.resume.status,
                                });
                            }
                        } catch {
                            // non-critical
                        }
                    }
                } catch {
                    // non-critical
                }
                return;
            }

            if (!needsTrackingResolution) return;

            setIsHydratingJobContext(true);

            try {
                const token = await getToken();
                if (!token || !isMounted) return;

                let trackedId = resolvedTrackedJobId;

                // Resolve tracked job ID from cp.jobs ID (from jobId query param or location.state)
                const cpJobId = Number.isFinite(parsedJobId) ? parsedJobId : stateCpJobId;
                if (!trackedId && cpJobId && Number.isFinite(cpJobId)) {
                    const tracked = await dispatch(
                        ensureJobTracking({ jobId: cpJobId as number, token })
                    ).unwrap();
                    trackedId = Number(tracked?.id) || null;
                }

                if (!trackedId) return;

                if (isMounted) {
                    setResolvedTrackedJobId(trackedId);
                }

                const trackedJob = await dispatch(
                    fetchMyJobById({ jobId: trackedId, token })
                ).unwrap();

                if (!isMounted) return;

                if (trackedJob?.jobTitle) {
                    setJobTitle((prev) => prev || trackedJob.jobTitle);
                }

                if (trackedJob?.jobDescription) {
                    setJobDescription((prev) => prev || trackedJob.jobDescription);
                }

                // Early Redux dispatch for job-match flow to persist data across navigation
                if (isFromJobMatch && trackedJob) {
                    const ctx: JobContext = {
                        jobTitle: trackedJob.jobTitle || '',
                        jobDescription: trackedJob.jobDescription || '',
                        source: 'job-listing',
                        jobId: trackedId || undefined,
                    };
                    dispatch(setJobContext(ctx));
                }
            } catch (error) {
                console.warn('Failed to auto-fill optimizer job details from tracked job:', error);
            } finally {
                if (isMounted) {
                    setIsHydratingJobContext(false);
                }
            }
        };

        hydrate();

        return () => {
            isMounted = false;
        };
    }, [searchParams, selectedJob, location.state, isFromJobMatch, isFromAnyJobSource, resolvedTrackedJobId, parsedJobId, dispatch, getToken]);

    /* ── Sync redux resume selection ── */
    useEffect(() => {
        if (reduxSelectedResumeId) setLocalSelectedResumeId(reduxSelectedResumeId);
    }, [reduxSelectedResumeId]);

    // Uploaded resumes (manual file uploads)
    const uploadedResumes = resumes.filter((r: any) => r.is_manual === true);

    // Saved resumes (created in resume builder and finished/downloaded)
    const savedResumes = resumes.filter((r: any) =>
        r.is_manual !== true &&
        (r.status === 'completed' || r.status === 'downloaded')
    );

    const visibleResumes = activeResumeTab === 'uploaded' ? uploadedResumes : savedResumes;

    /* ── Auto-select a sensible tab when data loads ── */
    useEffect(() => {
        if (savedResumes.length === 0 && uploadedResumes.length > 0) {
            setActiveResumeTab('uploaded');
        }
    }, [savedResumes.length, uploadedResumes.length]);

    /* ── Auto-select first visible resume if none selected in current tab ── */
    useEffect(() => {
        const selectedIsVisible = visibleResumes.some((r: any) => r.id === localSelectedResumeId);
        if ((!localSelectedResumeId || !selectedIsVisible) && visibleResumes.length > 0) {
            const defaultResume = visibleResumes.find((r: any) => r.is_default) || visibleResumes[0];
            setLocalSelectedResumeId(defaultResume.id);
        }
    }, [visibleResumes, localSelectedResumeId]);

    /* ── Validation ── */
    const validate = (): boolean => {
        const errs: FormErrors = {};
        let valid = true;
        if (!jobTitle.trim()) { errs.jobTitle = 'Job title is required'; valid = false; }
        if (!jobDescription.trim()) {
            errs.jobDescription = 'Job description is required';
            valid = false;
        } else if (jobDescription.trim().length < 50) {
            errs.jobDescription = `Job description must be at least 50 characters (${jobDescription.trim().length}/50)`;
            valid = false;
        } else if (jobDescription.trim().length > MAX_JOB_DESCRIPTION_LENGTH) {
            errs.jobDescription = `Job description must be 5000 characters or less (${jobDescription.trim().length}/${MAX_JOB_DESCRIPTION_LENGTH})`;
            valid = false;
        }
        setShowWarning(false);
        setErrors(errs);
        return valid;
    };

    const handleBlur = (field: 'jobTitle' | 'jobDescription') => {
        setTouched({ ...touched, [field]: true });
        validate();
    };

    const isFormValid =
        jobTitle.trim() !== '' &&
        jobDescription.trim().length >= 50 &&
        jobDescription.trim().length <= MAX_JOB_DESCRIPTION_LENGTH &&
        localSelectedResumeId !== null;

    /* ── Submit → go to Choose Template ── */
    const handleNext = () => {
        setTouched({ jobTitle: true, jobDescription: true });
        if (!validate() || !localSelectedResumeId) return;

        const ctx: JobContext = {
            jobTitle: jobTitle.trim(),
            jobDescription: jobDescription.trim(),
            source: (isFromJobMatch || isTailoredResumeFlow) ? 'job-listing' : 'manual',
            jobId: resolvedTrackedJobId || undefined,
            // Job-match flow: carry the result ID so review page can fetch the real score
            ...(isFromJobMatch && jobMatchResultId ? { jobMatchResultId: parseInt(jobMatchResultId, 10) } : {}),
            // Tailored resume flow: flag it so OptimizationProgress skips review
            ...(isTailoredResumeFlow ? { isTailoredResumeFlow: true } : {}),
        };

        dispatch(setJobContext(ctx));
        dispatch(setSelectedResumeId(localSelectedResumeId));
        navigate('/resume-builder/job-optimizer/select-template');
    };

    useEffect(() => {
        let isMounted = true;

        const checkExistingOptimization = async () => {
            if (!resolvedTrackedJobId) {
                if (isMounted) setExistingOptimization(null);
                return;
            }

            try {
                const token = await getToken();
                if (!token) return;

                const response = await resumeBuilderApi.fetchExistingOptimizationByJob(resolvedTrackedJobId, token);
                if (!isMounted) return;

                const result = response.data?.data;
                if (result?.exists && result.resume) {
                    setExistingOptimization({
                        id: result.resume.id,
                        headline: result.resume.headline,
                        status: result.resume.status,
                    });
                } else {
                    setExistingOptimization(null);
                }
            } catch (error) {
                if (isMounted) setExistingOptimization(null);
                console.warn('Failed to check existing optimized resume by job id:', error);
            }
        };

        checkExistingOptimization();

        return () => {
            isMounted = false;
        };
    }, [resolvedTrackedJobId, getToken]);

    /* ── Try an Example ── */
    const handleTryExample = () => {
        setJobTitle(EXAMPLE_JOB.title);
        setJobDescription(EXAMPLE_JOB.description);
    };

    /* ── File upload helpers ── */
    const validateFile = useCallback((file: File): string | null => {
        if (!ALLOWED_TYPES.includes(file.type)) {
            return 'Only PDF and DOCX files are supported.';
        }
        if (file.size > MAX_FILE_SIZE) {
            return 'File size must be under 5 MB.';
        }
        return null;
    }, []);

    const handleFileUpload = useCallback(async (file: File) => {
        const validationError = validateFile(file);
        if (validationError) {
            setFileError(validationError);
            return;
        }

        const incomingName = normalizeName(file.name);
        const duplicateResume = resumes.find((resume: any) => {
            const fileName = normalizeName(resume.file_name || '');
            const headlineName = normalizeName(resume.headline || '');
            return incomingName.length > 0 && (incomingName === fileName || incomingName === headlineName);
        });

        if (duplicateResume) {
            setFileError('This resume is already uploaded. Please use a different resume.');
            return;
        }

        setFileError(null);
        dispatch(clearUploadError());
        const token = await getToken();
        if (token) {
            dispatch(uploadOptimizerResume({ file, token }));
        }
    }, [dispatch, getToken, normalizeName, resumes, validateFile]);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleFileUpload(file);
    }, [handleFileUpload]);

    const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFileUpload(file);
        // Reset so the same file can be re-selected
        if (fileInputRef.current) fileInputRef.current.value = '';
    }, [handleFileUpload]);

    const selectedResume = resumes.find((r: any) => r.id === localSelectedResumeId);
    const shouldShowBlockingHydrationLoader = isFromAnyJobSource && isHydratingJobContext && !jobDescription.trim();
    const shouldShowMissingDescriptionError = isFromAnyJobSource && !isHydratingJobContext && !jobDescription.trim();
    const formatDate = (d: string) => {
        const dt = new Date(d);
        return dt.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    };

    return (
        <div className="min-h-screen bg-[#FDFEFF]">
            <DashboardNavbar />

            <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
                {/* Back link */}
                <button
                    onClick={() => navigate('/resume-builder')}
                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
                >
                    <ArrowLeft size={16} /> Back to Resume Builder
                </button>

                {/* Stepper */}
                <Stepper />

                {/* Title */}
                <div className="text-center mb-8">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Job-Optimized Resume Builder</h1>
                    <p className="text-gray-500 mt-1 text-sm sm:text-base">Job-optimized resumes that make your experience shine.</p>
                </div>

                {isHydratingJobContext && !shouldShowBlockingHydrationLoader && (
                    <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
                        <p className="text-sm font-medium text-green-800">Preparing your tracked job details from cp.jobs...</p>
                    </div>
                )}

                {existingOptimization && (
                    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                                <CheckCircle size={20} className="text-emerald-600" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-emerald-800">You have already created a resume for this job.</p>
                                <p className="text-xs text-emerald-700 mt-1">
                                    Resume: {existingOptimization.headline || `Resume #${existingOptimization.id}`}
                                </p>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    <button
                                        onClick={() => navigate(`/resume-builder/editor/${existingOptimization.id}`)}
                                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                                    >
                                        View Resume
                                    </button>
                                    <span className="self-center text-xs text-emerald-600">or continue below to create a new one</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {shouldShowMissingDescriptionError && (
                    <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-3">
                        <div className="mt-0.5 h-5 w-5 rounded-full border-2 border-red-500 text-red-600 flex items-center justify-center text-xs font-bold">!</div>
                        <p className="text-sm font-medium text-red-800">
                            Job description is missing for this job. Please paste the full description to continue.
                        </p>
                    </div>
                )}

                {shouldShowBlockingHydrationLoader ? (
                    <div className="mb-8 rounded-xl border border-green-200 bg-white p-10 sm:p-14 flex flex-col items-center justify-center text-center shadow-sm">
                        <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-600 border-t-transparent mb-4" />
                        <h2 className="text-lg sm:text-xl font-bold text-gray-900">Loading job details</h2>
                        <p className="text-sm text-gray-600 mt-1">Please wait while we fetch the full job description from cp.jobs.</p>
                    </div>
                ) : (
                    <>

                        {/* ── Two-column layout ── */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                            {/* LEFT — Resume selector */}
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 flex flex-col">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                                        <FileText size={20} className="text-green-600" />
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-lg text-gray-900">Select a resume to Optimize</h2>
                                        <p className="text-xs text-gray-500">Choose which resume you want to tailor for this job posting</p>
                                    </div>
                                </div>

                                {/* Loading / Error */}
                                {isLoadingResumes && (
                                    <div className="flex items-center justify-center py-12">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
                                    </div>
                                )}

                                {resumesError && (
                                    <div className="text-sm text-red-600 bg-red-50 rounded-lg p-3 mb-3">{resumesError}</div>
                                )}

                                {!isLoadingResumes && !resumesError && (
                                    <div className="flex gap-2 mb-4 bg-gray-50 rounded-xl p-1.5 border border-gray-100">
                                        <button
                                            onClick={() => setActiveResumeTab('uploaded')}
                                            className={`flex-1 text-xs sm:text-sm font-semibold py-2 rounded-lg transition-all ${activeResumeTab === 'uploaded'
                                                ? 'bg-white text-emerald-700 shadow-sm border border-gray-200'
                                                : 'text-gray-500 hover:text-gray-700'
                                                }`}
                                        >
                                            <span className="sm:hidden">Uploaded</span>
                                            <span className="hidden sm:inline">Uploaded Resumes</span>
                                        </button>
                                        <button
                                            onClick={() => setActiveResumeTab('saved')}
                                            className={`flex-1 text-xs sm:text-sm font-semibold py-2 rounded-lg transition-all ${activeResumeTab === 'saved'
                                                ? 'bg-white text-emerald-700 shadow-sm border border-gray-200'
                                                : 'text-gray-500 hover:text-gray-700'
                                                }`}
                                        >
                                            <span className="sm:hidden">Saved</span>
                                            <span className="hidden sm:inline">Saved Resumes</span>
                                        </button>
                                    </div>
                                )}

                                {!isLoadingResumes && visibleResumes.length === 0 && !resumesError && activeResumeTab === 'saved' && (
                                    <div className="py-6 px-1 text-sm">
                                        <p className="text-gray-600 leading-relaxed mb-3">
                                            Upload Resume or Create a New Resume with our Resume Builder, to Create a Job Optimized Resume, We required a Base Resume for this.
                                        </p>
                                        <p className="font-bold text-gray-900 leading-relaxed mb-4">
                                            No resume available.
                                            <br />
                                            Upload a resume or create one using our Resume Builder to optimize it for this job.
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                onClick={() => setActiveResumeTab('uploaded')}
                                                className="inline-flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                                            >
                                                <Upload size={14} /> Upload Resume
                                            </button>
                                            <button
                                                onClick={() => navigate('/resume-builder/templates')}
                                                className="inline-flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                                            >
                                                <Plus size={14} /> Create Resume
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {!isLoadingResumes && visibleResumes.length === 0 && !resumesError && activeResumeTab === 'uploaded' && (
                                    <div className="py-6 px-1 text-sm">
                                        <p className="font-semibold text-gray-900 mb-2">No uploaded resumes found.</p>
                                        <p className="text-gray-600 leading-relaxed">Upload a PDF or DOCX resume to use it as your base resume for optimization.</p>
                                    </div>
                                )}

                                {/* Resume cards */}
                                {!isLoadingResumes && visibleResumes.length > 0 && (
                                    <div className="space-y-2 flex-1 overflow-y-auto max-h-[320px] pr-1">
                                        {visibleResumes.map((resume: any) => {
                                            const isSelected = localSelectedResumeId === resume.id;
                                            const isDefault = resume.is_default;
                                            return (
                                                <div
                                                    key={resume.id}
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => setLocalSelectedResumeId(resume.id)}
                                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setLocalSelectedResumeId(resume.id); }}
                                                    className={`w-full text-left flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer
                                                ${isSelected
                                                            ? 'border-green-500 bg-green-50/60 shadow-sm'
                                                            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}`}
                                                >
                                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0
                                                ${isSelected ? 'bg-green-100' : 'bg-gray-100'}`}>
                                                        <FileText size={16} className={isSelected ? 'text-green-600' : 'text-gray-400'} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-semibold text-sm text-gray-900 truncate">
                                                                {(() => {
                                                                    // Priority: file_name (stripped extension) > default format > headline
                                                                    if (resume.file_name) {
                                                                        return resume.file_name.replace(/\.(pdf|docx|doc)$/i, '');
                                                                    }
                                                                    return resume.headline || 'Untitled Resume';
                                                                })()}
                                                            </span>
                                                            {isDefault && (
                                                                <span className="text-[10px] font-bold text-green-600 bg-green-100 px-1.5 py-0.5 rounded uppercase tracking-wide flex-shrink-0">
                                                                    DEFAULT
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-400 mt-0.5">
                                                            Updated {formatDate(resume.updated_on || resume.created_on)}
                                                        </p>
                                                    </div>
                                                    {isSelected && (
                                                        <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
                                                    )}
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); navigate(`/resume-builder/editor/${resume.id}`); }}
                                                        className="p-1.5 text-gray-400 hover:text-green-600 rounded-md hover:bg-green-50 transition-colors flex-shrink-0"
                                                        title="Edit resume"
                                                    >
                                                        <RefreshCw size={14} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Create new resume button */}
                                {!isLoadingResumes && activeResumeTab === 'saved' && visibleResumes.length > 0 && (
                                    <button
                                        onClick={() => navigate('/resume-builder/templates')}
                                        className="mt-3 w-full flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-gray-300 hover:border-green-400 hover:bg-green-50/40 transition-all text-left"
                                    >
                                        <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0">
                                            <Plus size={16} className="text-green-600" />
                                        </div>
                                        <div>
                                            <span className="font-semibold text-sm text-gray-900">Create New Resume</span>
                                            <p className="text-xs text-gray-400">Start fresh with a new resume designed to highlight your skills and experience.</p>
                                        </div>
                                    </button>
                                )}

                                {/* ── Upload Resume Zone ── */}
                                {!isLoadingResumes && activeResumeTab === 'uploaded' && (
                                    <div className="mt-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="flex-1 h-px bg-gray-200" />
                                            <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">or upload</span>
                                            <div className="flex-1 h-px bg-gray-200" />
                                        </div>

                                        {/* Hidden file input */}
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.docx,.doc"
                                            className="hidden"
                                            onChange={handleFileInputChange}
                                        />

                                        {/* Drop zone */}
                                        <div
                                            onDragOver={handleDragOver}
                                            onDragLeave={handleDragLeave}
                                            onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                            className={`relative flex flex-col items-center justify-center gap-2 p-5 rounded-xl border-2 border-dashed cursor-pointer transition-all
                                        ${isDragging
                                                    ? 'border-green-500 bg-green-50'
                                                    : 'border-gray-300 hover:border-green-400 hover:bg-green-50/40'
                                                }
                                        ${uploadStatus === 'uploading' ? 'pointer-events-none opacity-60' : ''}`}
                                        >
                                            {uploadStatus === 'uploading' ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
                                                    <p className="text-sm font-medium text-green-700">Uploading & parsing resume…</p>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                                        <Upload size={20} className="text-green-600" />
                                                    </div>
                                                    <p className="text-sm font-medium text-gray-700">
                                                        {isDragging ? 'Drop your file here' : 'Drag & drop or click to upload'}
                                                    </p>
                                                    <p className="text-xs text-gray-400">PDF or DOCX, max 5 MB</p>
                                                </>
                                            )}
                                        </div>

                                        {/* Upload error */}
                                        {(fileError || uploadError) && (
                                            <div className="mt-2 flex items-start gap-2 text-sm text-red-600 bg-red-50 rounded-lg p-3">
                                                <X size={16} className="mt-0.5 flex-shrink-0" />
                                                <span>{fileError || uploadError}</span>
                                                <button
                                                    onClick={() => { setFileError(null); dispatch(clearUploadError()); }}
                                                    className="ml-auto text-red-400 hover:text-red-600"
                                                >
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        )}

                                        {/* Upload success message */}
                                        {uploadStatus === 'succeeded' && (
                                            <div className="mt-2 flex items-center gap-2 text-sm text-green-700 bg-green-50 rounded-lg p-3">
                                                <CheckCircle size={16} className="flex-shrink-0" />
                                                <span>Resume uploaded and selected successfully!</span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Mini preview of selected resume */}
                                {selectedResume && (
                                    <div className="mt-4 bg-gray-50 rounded-lg border border-gray-200 p-4 hidden lg:block">
                                        <div className="text-center">
                                            <div className="w-full aspect-[3/4] max-h-[220px] bg-white rounded border border-gray-200 flex items-center justify-center overflow-hidden">
                                                <div className="text-xs text-gray-400 p-4 text-center">
                                                    <FileText size={32} className="mx-auto text-gray-300 mb-2" />
                                                    <p className="font-medium text-gray-500">{selectedResume.headline || 'Resume Preview'}</p>
                                                    <p className="text-gray-400 mt-1">Completeness: {(selectedResume as any).completeness_percent || 0}%</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* RIGHT — Job description */}
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 flex flex-col">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center text-lg">📋</div>
                                    <div>
                                        <h2 className="font-bold text-lg text-gray-900">Paste the Job Description</h2>
                                        <p className="text-xs text-gray-500">Copy and paste the full job posting to get started. The more details, the better the optimization.</p>
                                    </div>
                                </div>

                                {/* Job Title */}
                                <div className="mb-4">
                                    <label htmlFor="jobTitle" className="block text-sm font-medium text-gray-700 mb-1.5">
                                        Job Title
                                    </label>
                                    <input
                                        id="jobTitle"
                                        type="text"
                                        value={jobTitle}
                                        onChange={(e) => setJobTitle(e.target.value)}
                                        onBlur={() => handleBlur('jobTitle')}
                                        placeholder="e.g., Senior Software Engineer"
                                        className={`w-full px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 text-sm transition-colors
                                    ${touched.jobTitle && errors.jobTitle
                                                ? 'border-red-400 focus:ring-red-400'
                                                : 'border-gray-300 focus:ring-green-500 focus:border-green-500'}`}
                                    />
                                    {touched.jobTitle && errors.jobTitle && (
                                        <p className="mt-1 text-xs text-red-500">{errors.jobTitle}</p>
                                    )}
                                </div>

                                {/* Description */}
                                <div className="flex-1 flex flex-col">
                                    <label htmlFor="jobDescription" className="block text-sm font-medium text-gray-700 mb-1.5">
                                        Description
                                    </label>
                                    <textarea
                                        id="jobDescription"
                                        value={jobDescription}
                                        onChange={(e) => setJobDescription(e.target.value)}
                                        onBlur={() => handleBlur('jobDescription')}
                                        placeholder="Paste the full job description here..."
                                        rows={12}
                                        className={`w-full flex-1 px-4 py-2.5 border rounded-lg focus:outline-none focus:ring-2 text-sm resize-vertical transition-colors
                                    ${touched.jobDescription && errors.jobDescription
                                                ? 'border-red-400 focus:ring-red-400'
                                                : 'border-gray-300 focus:ring-green-500 focus:border-green-500'}`}
                                    />
                                    {touched.jobDescription && errors.jobDescription && (
                                        <p className="mt-1 text-xs text-red-500">{errors.jobDescription}</p>
                                    )}
                                    {shouldShowMissingDescriptionError && (
                                        <p className="mt-1 text-xs text-red-500">Job description is required to proceed.</p>
                                    )}
                                    {showWarning && !errors.jobDescription && (
                                        <p className="mt-1 text-xs text-yellow-600">
                                            ⚠ The job description is quite short. For better results, add more details.
                                        </p>
                                    )}
                                    <div className="mt-1 flex items-center justify-between">
                                        <p className={`text-xs ${jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH
                                            ? 'text-red-500 font-semibold'
                                            : jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH * 0.9
                                                ? 'text-yellow-600'
                                                : 'text-gray-400'
                                            }`}>
                                            {jobDescription.length}/{MAX_JOB_DESCRIPTION_LENGTH} characters
                                        </p>
                                        {jobDescription.length > MAX_JOB_DESCRIPTION_LENGTH && (
                                            <p className="text-xs text-red-500 font-semibold">
                                                Please reduce by {jobDescription.length - MAX_JOB_DESCRIPTION_LENGTH} characters
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ── Try an Example ── */}
                        {!isFromAnyJobSource && (
                            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 sm:p-5 mb-8">
                                <div className="flex items-start gap-3">
                                    <span className="text-xl mt-0.5">💡</span>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-bold text-base text-gray-900 mb-1">Try an Example</h3>
                                        <p className="font-semibold text-sm text-gray-800">{EXAMPLE_JOB.title}</p>
                                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{EXAMPLE_JOB.description}</p>
                                    </div>
                                    <button
                                        onClick={handleTryExample}
                                        className="flex-shrink-0 bg-yellow-100 hover:bg-yellow-200 text-yellow-800 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                                    >
                                        Use This
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* ── Footer (credits + buttons) ── */}
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                            {/* Credits */}
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                <span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
                                    ℹ️ You've used <strong className="text-gray-700">1 out of 3</strong> optimization credits this month.
                                </span>
                                <span className="text-sm text-gray-400">want need more?</span>
                                <button className="text-green-600 font-bold text-xs hover:underline">💚 Upgrade to pro !</button>
                            </div>

                            {/* Buttons */}
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => navigate('/resume-builder')}
                                    className="px-6 py-2.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                                >
                                    back
                                </button>
                                <button
                                    onClick={handleNext}
                                    disabled={!isFormValid || isHydratingJobContext}
                                    className={`px-8 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2
                                ${isFormValid && !isHydratingJobContext
                                            ? 'bg-green-600 text-white hover:bg-green-700 shadow-md hover:shadow-lg'
                                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                                >
                                    Choose Template 🐾
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
};

export default JobInputForm;
