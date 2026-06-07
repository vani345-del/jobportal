import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/clerk-react";
import {
    MapPin,
    Bookmark,
    ChevronRight,
    Building2,
    ExternalLink,
    GraduationCap,
    Check,
    Wallet,
    Star,
    MoreHorizontal
} from "lucide-react";
import { createPortal } from 'react-dom';
import { useNavigate } from "react-router-dom";
import type { AppDispatch } from "../../../store";
import { saveJob, unsaveJob } from "../../../store/slices/jobsSlice";
import { fetchMyJobs, selectMyJobs, selectMyJobsStatus, createJobTracking, ensureJobTracking, updateJobStatus } from "../../../store/slices/myJobsSlice";
import { getTrackedJob as matchTrackedJob } from '../../../utils/getTrackedJob';
import type { RootState } from '../../../store';
import { normalizeLogoUrl } from "../../../lib/logoUrl";
import { useToast } from "../../../context/ToastContext";
import { encodeId } from '../../../utils/idEncoder';
import { setAutoPopulatedJobDetails, setContextTrackedJobId, setEntryPointSource } from '../../../store/slices/cover-letters/wizardSlice';
import { formatRelativeTime } from '../../../lib/dateTime';
import CompanyLogo from '../../common/CompanyLogo';

interface JobCardProps {
    job: any;
    onCreateAIResume?: (job: any) => void;
    checkApplyLimit?: () => Promise<boolean>;
}

export default function JobCard({ job, checkApplyLimit }: JobCardProps) {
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

    const getCoverLetterJobDescription = (currentJob: any): string => {
        const directDescription =
            toText(currentJob?.jobDescription) ||
            toText(currentJob?.job_description) ||
            toText(currentJob?.description) ||
            toText(currentJob?.full_description) ||
            toText(currentJob?.summary) ||
            toText(currentJob?.overview);

        if (directDescription) {
            return directDescription;
        }

        const requirements = toText(currentJob?.requirements);
        const responsibilities = toText(currentJob?.responsibilities);
        return [requirements, responsibilities].filter(Boolean).join('\n\n').trim();
    };

    // Handler for Cover Letter button (match JobDetailsPage flow)
    const handleCoverLetter = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (!job || isOpeningCoverLetter) return;

        setIsOpeningCoverLetter(true);

        // Check direct artifact ID from search results first (most reliable)
        if (job.coverLetterId) {
            navigate(`/cover-letters/success/${job.coverLetterId}`, {
                state: { fromExistingCoverLetterByJob: true },
            });
            setIsOpeningCoverLetter(false);
            return;
        }

        // Use already-loaded tracked data first for instant routing.
        // Any server sync runs in the background after navigation.
        let tracked: ReturnType<typeof getTrackedJob> | undefined = getTrackedJob();

        if (tracked?.coverLetterId) {
            navigate(`/cover-letters/success/${tracked.coverLetterId}`, {
                state: { fromExistingCoverLetterByJob: true },
            });
            setIsOpeningCoverLetter(false);
            return;
        }

        const numericId = Number(job._rawId || job.id);
        const trackedJobId = tracked?.id ? Number(tracked.id) : null;

        if (trackedJobId) {
            dispatch(setContextTrackedJobId(trackedJobId));
        }

        dispatch(setEntryPointSource('context'));
        const coverLetterDescription = getCoverLetterJobDescription(job);

        dispatch(setAutoPopulatedJobDetails({
            job_title: job.role || job.job_title || '',
            company_name: typeof job.company === 'object' ? (job.company?.companyName || job.company?.company_name || job.company?.name || '') : (job.company || ''),
            job_description: coverLetterDescription,
        }));

        const params = new URLSearchParams({
            source: 'job-card',
            jobTitle: job.role || job.job_title || '',
            companyName: typeof job.company === 'object' ? (job.company?.companyName || job.company?.company_name || job.company?.name || '') : (job.company || ''),
            jobDescription: coverLetterDescription,
        });
        if (trackedJobId) {
            params.set('trackedJobId', String(trackedJobId));
        }
        navigate(`/cover-letters/templates?${params.toString()}`);

        // Keep tracking and latest artifact IDs in sync without blocking route transition.
        void (async () => {
            try {
                const token = await getToken();
                if (!token) {
                    return;
                }

                if (!tracked?.coverLetterId) {
                    try {
                        const freshJobs = await dispatch(fetchMyJobs({ token })).unwrap();
                        const refreshedTracked = getTrackedJob(freshJobs);
                        if (refreshedTracked?.coverLetterId) {
                            navigate(`/cover-letters/success/${refreshedTracked.coverLetterId}`, {
                                state: { fromExistingCoverLetterByJob: true },
                            });
                            return;
                        }
                    } catch {
                        // best-effort only
                    }
                }

                if (!numericId || trackedJobId) {
                    return;
                }

                const ensured = await dispatch(ensureJobTracking({ jobId: numericId, token })).unwrap();
                const ensuredId = Number(ensured?.id) || null;
                if (ensuredId) {
                    dispatch(setContextTrackedJobId(ensuredId));
                }
            } catch {
                // non-blocking background sync
            }
        })();
    };
    const navigate = useNavigate();

    // Handler for Create AI Resume button
    const handleCreateAIResume = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (!job || isOpeningResume) return;

        setIsOpeningResume(true);

        // Check direct artifact ID from search results first (most reliable)
        if (job.optimizedResumeId) {
            navigate(`/resume-builder/editor/${job.optimizedResumeId}`);
            setIsOpeningResume(false);
            return;
        }

        // Use already-loaded tracked data for instant routing — no blocking network fetch.
        // JobInputForm's checkExistingOptimization handles the case where a resume was
        // created in a previous session and shows an "Open Existing Resume" banner there.
        const tracked = getTrackedJob();

        if (tracked?.optimizedResumeId) {
            navigate(`/resume-builder/editor/${tracked.optimizedResumeId}`);
            setIsOpeningResume(false);
            return;
        }

        const numericId = Number(job._rawId || job.id);
        const trackedJobId = tracked?.id ? Number(tracked.id) : null;

        const params = new URLSearchParams({
            jobId: encodeId(numericId)
        });
        if (trackedJobId) {
            params.set('trackedJobId', String(trackedJobId));
        }

        const jobTitle = job.role || job.job_title || job.title || '';
        const coverLetterDescription = getCoverLetterJobDescription(job);

        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`, {
            state: {
                jobTitle: jobTitle,
                jobDescription: coverLetterDescription
            }
        });
        setIsOpeningResume(false);
    };
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const myJobs = useSelector(selectMyJobs);
    const myJobsStatus = useSelector(selectMyJobsStatus);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);

    // Determine if job is already saved: only explicit saved entries should mark bookmark active
    const rawCompanyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || '')
        : (job.company || '');
    const jobApiId = job.api_job_id || job.apiJobId || '';
    const jobLink = job.job_link || job.jobLink || '';
    const jobTitle = job.role || job.job_title || job.jobTitle || '';

    const getTrackedJob = (jobsList = myJobs) => matchTrackedJob(
        { jobApiId, jobLink, jobTitle, rawCompanyName },
        jobsList,
    );

    // After myJobs has loaded, treat it as the single source of truth for bookmark state.
    const trackedJob = getTrackedJob();

    // Use direct artifact IDs from search results (most reliable), fall back to trackedJob matching
    const effectiveResumeId = job.optimizedResumeId || trackedJob?.optimizedResumeId || null;
    const effectiveCoverLetterId = job.coverLetterId || trackedJob?.coverLetterId || null;

    const isAlreadySaved = myJobsStatus === 'idle' ? !!job.saved : !!trackedJob?.saved;

    const [isSaved, setIsSaved] = useState<boolean>(isAlreadySaved);
    const [isSaving, setIsSaving] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [isOpeningCoverLetter, setIsOpeningCoverLetter] = useState(false);
    const [isOpeningResume, setIsOpeningResume] = useState(false);

    // Keep isSaved in sync when myJobs loads/changes (e.g. after page refresh)
    useEffect(() => {
        if (isApplying) return;
        setIsSaved(isAlreadySaved);
    }, [isAlreadySaved, isApplying]);



    // Real ATS score from SP matchScore (0-100); fallback to 0 if not available
    const score = typeof job.matchScore === 'number' ? Math.round(job.matchScore) : 0;
    const hasScore = typeof job.matchScore === 'number' && job.matchScore > 0;

    // Match band from SP: "Great Match", "Good Match", "Average", etc.
    const matchBand = job.matchBand || (score >= 80 ? 'Great Match' : score >= 60 ? 'Good Match' : score > 0 ? 'Fair Match' : '');

    // ATS card color based on score
    const isGoodMatch = score >= 60;
    // Always green for the circle
    const atsStrokeColor = '#059669';
    const atsTextColor = score >= 80 ? 'text-[#059669]' : score >= 60 ? 'text-[#CA8A04]' : 'text-gray-500';

    // Circular Progress for Score values
    const radius = 32;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;

    const timeAgo = (dateStr?: string | Date | number) => {
        if (!dateStr) return 'Recently posted';
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return 'Recently posted';

        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);

        // 1. If under 12 hours old, "12h ago" wins (even if posted today)
        if (diffHours <= 12) return '12h ago';

        const isToday = date.getDate() === now.getDate() &&
                        date.getMonth() === now.getMonth() &&
                        date.getFullYear() === now.getFullYear();

        // 2. If it's older than 12 hours, but still posted today
        if (isToday) return 'Today';

        // 3. If it wasn't today but within 24 hours
        if (diffHours <= 24) return '24h ago';

        return formatRelativeTime(dateStr, { style: 'short', fallback: 'Recently posted' });
    };

    // Safely extract company name and logo
    const companyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || 'Company')
        : (job.company || 'Company');

    const companyLogo = normalizeLogoUrl(
        job.logo ||
        (typeof job.company === 'object' ? (job.company?.logoUrl || job.company?.logo_url) : '') ||
        job.companyLogoUrl ||
        job.company_logo_url ||
        ''
    ) || '';


    // Real data from SP
    const industry = job.industry || '';
    const jobDomain = job.jobDomain || '';
    const sponsorship = job.sponsorship;
    const workAuth = job.workAuthorization || '';

    // Sponsorship display logic
    const showH1b = sponsorship === true || sponsorship === 'Yes' || sponsorship === 'yes' ||
        (typeof workAuth === 'string' && workAuth.toLowerCase().includes('h1b'));

    const typeSegments = typeof job.type === 'string'
        ? job.type.split('•').map((part: string) => part.trim()).filter(Boolean)
        : [];
    const primaryType = typeSegments[0] || '';
    const workMode = typeSegments[1] || '';
    const salaryValue = typeof job.salary === 'string' && job.salary ? job.salary : '';

    const parsedExperience = typeof job.experience === 'string'
        ? Number(job.experience.match(/\d+/)?.[0])
        : NaN;
    const experienceValue = typeof job.experience === 'string' && job.experience ? job.experience : '';

    const locationValue = typeof job.location === 'string' && job.location ? job.location : '';

    const metaCandidates = [
        typeof jobDomain === 'string' ? jobDomain : '',
        typeof industry === 'string' ? industry : '',
        ...(Array.isArray(job.tags) ? job.tags.filter((tag: unknown) => typeof tag === 'string') : []),
    ]
        .map((entry) => String(entry).trim())
        .filter(Boolean);
    const mobileMetaLine = Array.from(new Set(metaCandidates));

    const applicantsValue = typeof job.applicants === 'number' && job.applicants > 0
        ? `${job.applicants}+ Applicants`
        : '';

    const mobileRadius = 18;
    const mobileCircumference = 2 * Math.PI * mobileRadius;
    const mobileOffset = mobileCircumference - (score / 100) * mobileCircumference;

    const handleSaveToggle = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        const numericId = Number(job._rawId || job.id);
        if (!numericId || isSaving) return;
        setIsSaving(true);
        // Do NOT optimistic update here because the guard might reject it
        try {
            const token = await getToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }
            const tracked = getTrackedJob();
            if (isSaved) {
                await dispatch(unsaveJob({ jobId: tracked?.id || numericId, token })).unwrap();
                setIsSaved(false);
                showToast('Job removed from saved list', 'success');
            } else {
                if (tracked && !tracked.saved) {
                    await dispatch(updateJobStatus({
                        jobId: tracked.id,
                        status: 'saved',
                        token,
                    })).unwrap();
                    setIsSaved(true);
                    showToast('Job saved successfully', 'success');
                } else {
                    await dispatch(saveJob({ jobId: numericId, token })).unwrap();
                    setIsSaved(true);
                    showToast('Job saved successfully', 'success');
                }
            }
            // Fire-and-forget refresh for My Jobs page sync
            dispatch(fetchMyJobs({ token }));
        } catch (_err: any) {
            const errorMsg = typeof _err === 'string' ? _err : _err?.message || '';
            if (
                errorMsg.includes('AGENT_MANAGED') || 
                errorMsg.toLowerCase().includes('agent') || 
                _err?.statusCode === 403 || 
                _err?.errorCode === 'AGENT_MANAGED'
            ) {
                showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            } else {
                showToast('Failed to update saved status', 'error');
            }
        } finally {
            setIsSaving(false);
        }
    };

    const [showApplicationConfirmation, setShowApplicationConfirmation] = useState(false);

    // Apply Now button logic matching JobDetailsPage
    const handleApply = async (e: React.MouseEvent) => {
        console.log('[JobCard] handleApply clicked. agentManaged state:', agentManaged);
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (!job || !job.jobLink) return;
        if (checkApplyLimit) {
            const allowed = await checkApplyLimit();
            if (!allowed) {
                return;
            }
        }
        window.open(job.jobLink, '_blank', 'noopener,noreferrer');
        setShowApplicationConfirmation(true);
    };

    // Confirm application logic (tracks as applied)
    const handleApplicationConfirmed = async (e?: React.MouseEvent) => {
        e?.preventDefault();
        e?.stopPropagation();
        if (isApplying) return;
        setIsApplying(true);
        try {
            if (checkApplyLimit) {
                const allowed = await checkApplyLimit();
                if (!allowed) {
                    setShowApplicationConfirmation(false);
                    return;
                }
            }
            const token = await getToken();
            if (!token) {
                showToast('Authentication required', 'error');
                setShowApplicationConfirmation(false);
                return;
            }
            // Try to find tracked job by api id/job link/title+company.
            let trackedJob = getTrackedJob();
            if (trackedJob) {
                if (!trackedJob.applied) {
                    await dispatch(updateJobStatus({
                        jobId: trackedJob.id,
                        status: 'applied',
                        token
                    })).unwrap();
                }
            } else {
                const newTracking = await dispatch(ensureJobTracking({ jobId: job._rawId || job.id, token })).unwrap();
                if (!newTracking.applied) {
                    await dispatch(updateJobStatus({
                        jobId: newTracking.id,
                        status: 'applied',
                        token
                    })).unwrap();
                }
            }
            // Refresh tracked jobs so status chips/bookmark state stay in sync.
            dispatch(fetchMyJobs({ token }));
            showToast('Your application has been submitted successfully. We wish you the best!', 'success');
            setShowApplicationConfirmation(false);
        } catch (error: any) {
            showToast(error?.message || 'Failed to submit application', 'error');
            setShowApplicationConfirmation(false);
        } finally {
            setIsApplying(false);
        }
    };

    const handleApplicationCancelled = (e?: React.MouseEvent) => {
        e?.preventDefault();
        e?.stopPropagation();
        if (isApplying) return;
        setShowApplicationConfirmation(false);
    };

    const applicationConfirmationModal = showApplicationConfirmation && typeof document !== 'undefined'
        ? createPortal(
            <div
                className="fixed inset-0 z-10000 flex items-center justify-center bg-black/55"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isApplying) return;
                    setShowApplicationConfirmation(false);
                }}
            >
                <div
                    className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 relative"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                    }}
                >
                    <div className="flex flex-col items-center text-center mb-6">
                        <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-4 bg-emerald-50 text-emerald-600">
                            <ExternalLink size={40} />
                        </div>
                        <h3 className="text-2xl font-black text-[#111827] tracking-tight mb-2">Confirm Application</h3>
                        <p className="text-gray-500 font-medium mt-2 leading-relaxed">Please confirm that you have submitted your application on the company's website.</p>
                    </div>
                    <div className="flex flex-col gap-3">
                        <button
                            onClick={handleApplicationConfirmed}
                            disabled={isApplying}
                            className={`w-full py-4 px-6 rounded-2xl font-bold text-sm transition-all shadow-lg active:scale-[0.98] bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200/50 ${isApplying ? 'opacity-70 cursor-wait' : ''}`}
                        >
                            {isApplying ? 'Processing...' : 'Yes, I applied!'}
                        </button>
                        <button
                            onClick={handleApplicationCancelled}
                            disabled={isApplying}
                            className={`w-full py-4 px-6 rounded-2xl font-bold text-sm border border-gray-100 text-gray-600 hover:bg-gray-50 transition-all active:scale-[0.98] ${isApplying ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        )
        : null;

    return (
        <>
            <div className="md:hidden bg-white rounded-[18px] border border-[#D6DBE3] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <CompanyLogo logoUrl={companyLogo} companyName={companyName} size="sm" />

                        <div className="min-w-0">
                            {(job.postedLabel || job.posted) && (
                                <span className="inline-flex bg-[#D4F6E0] text-[#0B9A66] text-[10px] font-semibold px-2.5 py-1 rounded-full leading-none">
                                    {job.postedLabel || timeAgo(job.posted)}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="shrink-0 text-right hidden">
                        <div className="relative w-14 h-14 flex items-center justify-center ml-auto">
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                                <circle cx="22" cy="22" r={mobileRadius} stroke="#E7EEF3" strokeWidth="3.5" fill="transparent" />
                                <circle
                                    cx="22"
                                    cy="22"
                                    r={mobileRadius}
                                    stroke={atsStrokeColor}
                                    strokeWidth="3.5"
                                    fill="transparent"
                                    strokeDasharray={mobileCircumference}
                                    strokeDashoffset={mobileOffset}
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span className="absolute text-[9px] font-semibold text-[#1F2937]">
                                {hasScore ? `${score}%` : '--'}
                            </span>
                        </div>
                        {matchBand && (
                            <p className="mt-0.5 text-[10px] font-medium text-[#059669] leading-none">
                                {String(matchBand).replace(/\s+/g, '')}
                            </p>
                        )}
                    </div>
                </div>

                <h3 className="mt-2 text-[17px] leading-[1.15] font-semibold text-[#111827]">
                    {job.role || 'Untitled Role'}
                </h3>
                <p className="mt-0.5 text-[13px] font-normal text-[#4B5563]">{companyName}</p>
                {mobileMetaLine.length > 0 && (
                    <p className="mt-1 text-[11px] font-normal text-[#4B5563] leading-snug">
                        {mobileMetaLine.slice(0, 3).join(' • ')}
                    </p>
                )}

                <hr className="my-2.5 border-[#E4E7EC]" />

                <div className="space-y-2">
                    {(primaryType || workMode || salaryValue) && (
                        <div className="flex flex-wrap gap-2">
                            {primaryType && <span className="px-3 py-1 rounded-full bg-[#E9EEF4] text-[12px] font-medium text-[#4B5563] leading-none">{primaryType}</span>}
                            {workMode && <span className="px-3 py-1 rounded-full bg-[#E9EEF4] text-[12px] font-medium text-[#4B5563] leading-none">{workMode}</span>}
                            {salaryValue && <span className="px-3 py-1 rounded-full bg-[#E9EEF4] text-[12px] font-medium text-[#4B5563] leading-none">{salaryValue}</span>}
                        </div>
                    )}
                    {(experienceValue || locationValue) && (
                        <div className="flex flex-wrap gap-2">
                            {experienceValue && <span className="px-3 py-1 rounded-full bg-[#E9EEF4] text-[12px] font-medium text-[#4B5563] leading-none">{experienceValue}</span>}
                            {locationValue && (
                                <span className="px-3 py-1 rounded-full bg-[#E9EEF4] text-[12px] font-medium text-[#4B5563] leading-none">
                                    {locationValue}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                <div className="mt-2.5 flex items-center justify-between">
                    {applicantsValue ? (
                        <span className="text-[11px] font-medium text-[#6B7280]">{applicantsValue}</span>
                    ) : (
                        <span></span>
                    )}
                    <button type="button" className="h-6 w-6 inline-flex items-center justify-center text-[#4B5563]" aria-label="More options">
                        <MoreHorizontal size={16} />
                    </button>
                </div>
            </div>

            <div className="hidden md:flex bg-white rounded-3xl border border-gray-100 p-6 sm:p-7 flex-col md:flex-row gap-8 hover:shadow-lg transition-all duration-300 group">

                {/* --- LEFT SECTION: JOB DETAILS --- */}
                <div className="flex-1 flex flex-col">
                    {/* 1. Header Row (Logo + Title + Time) */}
                    <div className="flex gap-4 items-start mb-2">
                        <CompanyLogo logoUrl={companyLogo} companyName={companyName} size="xl" />
                        <div className="flex-1 pt-1">
                            <div className="flex items-center gap-3">
                                <h3 className="font-bold text-[#111827] text-lg sm:text-xl leading-tight">
                                    {job.role || "Untitled Role"}
                                </h3>
                                {(job.postedLabel || job.posted) && (
                                    <span className="bg-[#DCFCE7] text-panda-green text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                                        {job.postedLabel || timeAgo(job.posted)}
                                    </span>
                                )}
                                {isGoodMatch && (
                                    <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                                        Top Match
                                    </span>
                                )}
                            </div>
                            <div className="text-gray-500 text-[13px] font-medium mt-1 flex items-center gap-1.5 leading-none flex-wrap">
                                <span className="font-bold text-gray-700">{companyName}</span>
                                {industry && (
                                    <>
                                        <span className="text-gray-300">/</span>
                                        <span>{industry}</span>
                                    </>
                                )}
                                {jobDomain && (
                                    <>
                                        <span className="text-gray-300">•</span>
                                        <span>{jobDomain}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* 2. Divider */}
                    <hr className="border-gray-50 my-5" />

                    {/* 3. Metadata Grid (2 Rows x 2 Columns) */}
                    <div className="grid grid-cols-2 gap-y-3 mb-5">
                        {/* Row 1, Col 1 - Type */}
                        {job.type && (
                            <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                                <Building2 size={16} className="text-[#3B82F6]" />
                                <span>{job.type}</span>
                            </div>
                        )}
                        {/* Row 1, Col 2 - Location */}
                        {locationValue && (
                            <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                                <MapPin size={16} className="text-[#3B82F6]" />
                                <span>{locationValue}</span>
                            </div>
                        )}
                        {/* Row 2, Col 1 - Experience */}
                        {experienceValue && (
                            <div className="flex items-center">
                                <div className="bg-[#DBEAFE] text-[#2563EB] px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[11px] sm:text-xs font-bold">
                                    <GraduationCap size={16} />
                                    <span>{experienceValue}</span>
                                </div>
                            </div>
                        )}
                        {/* Row 2, Col 2 - Salary */}
                        {salaryValue && (
                            <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                                <Wallet size={16} className="text-[#3B82F6]" />
                                <span>{salaryValue}</span>
                            </div>
                        )}
                    </div>

                    {/* 4. Footer Row (Tags + Actions) */}
                    <div className="flex items-center justify-between mt-auto">
                        {/* Skills tags */}
                        <div className="flex items-center gap-1.5 overflow-hidden flex-1 mr-2">
                            {(job.tags || []).slice(0, 3).map((tag: string, idx: number) => (
                                <span key={idx} className="px-3 py-1 rounded-full bg-gray-50 text-gray-500 text-[11px] sm:text-xs font-medium whitespace-nowrap">{tag}</span>
                            ))}
                            {(job.tags || []).length > 3 && (
                                <span className="text-gray-400 text-[11px] font-semibold">+{job.tags.length - 3}</span>
                            )}
                        </div>

                        <div className="flex items-center gap-2 sm:gap-3 overflow-hidden flex-nowrap">
                            <button
                                onClick={handleSaveToggle}
                                disabled={false}
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-100 cursor-not-allowed text-gray-400' : (isSaved ? 'bg-panda-green text-white hover:bg-[#047857]' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100')}
                                    `}
                            >
                                <Bookmark size={16} className={isSaved && !agentManaged?.isManagedByAgent ? 'fill-white' : ''} />
                            </button>
                            <button
                                onClick={handleCreateAIResume}
                                disabled={isOpeningResume}
                                className={`h-10 px-5 rounded-xl border border-[#8B5CF6] text-[#8B5CF6] text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 leading-none ${agentManaged?.isManagedByAgent ? 'opacity-50 cursor-not-allowed bg-gray-100 border-gray-300 text-gray-500' : (isOpeningResume ? 'cursor-wait opacity-70' : 'hover:bg-purple-50')} `}
                            >
                                <Star size={16} className={agentManaged?.isManagedByAgent ? 'fill-gray-500' : 'fill-[#8B5CF6]'} />
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isOpeningResume ? 'Opening...' : effectiveResumeId ? 'Check Resume' : 'Tailor Resume')}
                            </button>
                            <button
                                onClick={handleCoverLetter}
                                disabled={isOpeningCoverLetter}
                                className={`h-9 px-3 sm:px-4 rounded-lg border border-panda-green text-panda-green text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 leading-none shadow-sm ${agentManaged?.isManagedByAgent ? 'opacity-50 cursor-not-allowed bg-gray-100 border-gray-300 text-gray-500' : (isOpeningCoverLetter ? 'cursor-wait opacity-70' : 'hover:bg-green-50')} `}
                            >
                                <ChevronRight size={14} className="-rotate-45" />
                                <span className="whitespace-nowrap">{agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isOpeningCoverLetter ? 'Opening...' : effectiveCoverLetterId ? 'Check Cover Letter' : 'Cover Letter')}</span>
                            </button>
                            <button
                                onClick={handleApply}
                                disabled={false}
                                className={`h-9 px-4 sm:px-5 rounded-lg text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm whitespace-nowrap shrink-0 ${agentManaged?.isManagedByAgent ? 'bg-gray-400 cursor-not-allowed opacity-70' : 'bg-panda-green hover:bg-[#047857]'} `}
                            >
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Apply Now'}
                                {!agentManaged?.isManagedByAgent && <ExternalLink size={14} />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* --- RIGHT SECTION: REAL ATS SCORE CARD --- */}
                <div
                    className={`w-full md:w-37.5 rounded-2xl flex flex-col items-center justify-center p-5 text-center shrink-0 border border-green-50 self-stretch hidden`}
                    style={{ background: 'linear-gradient(270deg, #FFFFFF 0%, #BCF9E6 100%)' }}
                >
                    <p className="text-xs font-bold text-black/80 mb-3 uppercase tracking-wider">ATS Score</p>

                    <div className="relative w-24 h-24 flex items-center justify-center mb-3">
                        <svg className="w-full h-full transform -rotate-90 drop-shadow-sm" viewBox="0 0 72 72">
                            <circle
                                cx="36"
                                cy="36"
                                r={radius}
                                stroke="white"
                                strokeWidth="4"
                                fill="transparent"
                            />
                            <circle
                                cx="36"
                                cy="36"
                                r={radius}
                                stroke={atsStrokeColor}
                                strokeWidth="7"
                                fill="transparent"
                                strokeDasharray={circumference}
                                strokeDashoffset={offset}
                                strokeLinecap="round"
                            />
                        </svg>
                        <span className="absolute text-2xl sm:text-3xl font-black text-[#111827]">
                            {hasScore ? `${score}%` : '—'}
                        </span>
                    </div>

                    {matchBand && (
                        <p className={`${atsTextColor} text-xs font-extrabold mb-4 pb-2 border-b border-black/5`}>{matchBand}</p>
                    )}

                    {showH1b && (
                        <div className="flex items-center gap-1.5 text-gray-700 text-[11px] font-bold bg-white/50 px-2 py-1.5 rounded-md">
                            <Check size={14} className="text-panda-green" />
                            <span className="whitespace-nowrap">H1B sponsor likely</span>
                        </div>
                    )}
                </div>
            </div>

            {applicationConfirmationModal}
        </>
    );
}

