import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { AlertCircle, Home, ChevronRight, Flag } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobDetailsHeader from '../../../components/job-seeker/jobs/JobDetailsHeader';
import JobMatchKeywords from '../../../components/job-seeker/jobs/JobMatchKeywords';
import JobDetailsContent from '../../../components/job-seeker/jobs/JobDetailsContent';
import SimilarJobsSection from '../../../components/job-seeker/jobs/SimilarJobsSection';
import FreshCareerPicksWidget from '../../../components/job-seeker/jobs/FreshCareerPicksWidget';
import JobDetailsLoadingSkeleton from '../../../components/job-seeker/jobs/JobDetailsLoadingSkeleton';
import { ConfirmationPopup } from '../my-jobs/components/ConfirmationPopup';
import ReportJobModal from '../../../components/job-seeker/jobs/ReportJobModal';
import { reportJobApi } from './api/reportJobApi';
import { useToast } from '../../../context/ToastContext';
import type { RootState, AppDispatch } from '../../../store';
import {
    fetchJobById,
    fetchSimilarJobs,
    fetchRecommendedJobs,
    selectSelectedJob,
    selectSimilarJobs,
    selectRecommendedJobs,
    selectJobDetailsLoading,
    selectSimilarJobsLoading,
    setSelectedJob
} from '../../../store/slices/jobsSlice';
import {
    createJobTracking,
    ensureJobTracking,
    deleteJobTracking,
    updateJobStatus,
    fetchMyJobs,
    fetchMyJobById,
    selectMyJobs
} from '../../../store/slices/myJobsSlice';
import {
    setAutoPopulatedJobDetails,
    setContextTrackedJobId,
    setEntryPointSource,
} from '../../../store/slices/cover-letters/wizardSlice';
import { decodeId, encodeId } from '../../../utils/idEncoder';
import { resumeBuilderApi } from '../resume-builder/api/resumeBuilderApi';
import { coverLettersApi } from '../cover-letters/api/coverLettersApi';

export default function JobDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const decodedJobId = decodeId(id);
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const { showToast } = useToast();

    const selectedJob = useSelector(selectSelectedJob);
    const similarJobs = useSelector(selectSimilarJobs);
    const recommendedJobs = useSelector(selectRecommendedJobs);
    const isLoading = useSelector(selectJobDetailsLoading);
    const similarJobsLoading = useSelector(selectSimilarJobsLoading);
    const jobsState = useSelector((state: RootState) => state.jobs);
    const myJobs = useSelector(selectMyJobs);
    const trackedJobFromState = location.state?.trackedJob;
    const isTrackedRoute = Boolean(trackedJobFromState);
    const trackedRouteId = Number(trackedJobFromState?.id || 0);

    const isSelectedJobForCurrentRoute = (() => {
        if (!selectedJob) return false;

        // My Jobs route passes tracked job in navigation state.
        if (isTrackedRoute) {
            return Number((selectedJob as any).id) === trackedRouteId;
        }

        if (!decodedJobId) return false;
        return Number((selectedJob as any).id) === Number(decodedJobId);
    })();

    // Local state for UI interactions
    const [showApplicationConfirmation, setShowApplicationConfirmation] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [isBookmarked, setIsBookmarked] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [isReporting, setIsReporting] = useState(false);
    const [isOpeningCoverLetter, setIsOpeningCoverLetter] = useState(false);
    const [existingResumeId, setExistingResumeId] = useState<number | null>(null);
    const [existingCoverLetterId, setExistingCoverLetterId] = useState<number | null>(null);

    // Always start details view from top on route change.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [id]);

    const mapTrackedJobToSelectedJob = (tracked: any) => ({
        id: tracked.id,
        api_job_id: tracked.apiJobId,
        job_link: tracked.jobLink,
        company_name: tracked.companyName,
        company: {
            company_name: tracked.companyName,
            logo_url: tracked.companyLogoUrl || tracked.logo || tracked.company?.logo_url || tracked.company?.logoUrl || null,
        },
        job_title: tracked.jobTitle,
        job_description: tracked.jobDescription,
        easy_apply: tracked.easyApply,
        job_apply_grad: tracked.jobApplyGrad,
        job_benefits: tracked.jobBenefits,
        job_domain: tracked.jobDomain,
        job_sub_domain: tracked.jobSubDomain,
        education_qualification: tracked.educationQualification,
        experience_years: tracked.experienceYears,
        post_date: tracked.postDate,
        last_date: tracked.lastDate,
        role: tracked.role,
        job_level: tracked.jobLevel,
        city: tracked.city,
        state: tracked.state,
        country: tracked.country,
        salary_max: tracked.salaryMax,
        salary_min: tracked.salaryMin,
        salary_type: tracked.salaryType,
        salary_currency: tracked.salaryCurrency,
        security_clearance: tracked.securityClearance,
        shift_schedule: tracked.shiftSchedule,
        sponsorship: tracked.sponsorship,
        requirements: tracked.requirements,
        responsibilities: tracked.responsibilities,
        skills: tracked.skills,
        travel_requirement: tracked.travelRequirement,
        job_work_mode: tracked.jobMode,
        status: tracked.status,
        technical: tracked.technical,
        work_authorization: tracked.workAuthorization,
        _isTrackedSource: true,
    });

    // Validate job ID and fetch data
    useEffect(() => {
        if (!decodedJobId) {
            navigate('/jobs', { replace: true });
            return;
        }

        (async () => {
            let loadedFromTrackedSource = false;

            // If we navigated from My Jobs, immediately hydrate UI from tracking row.
            if (trackedJobFromState) {
                dispatch(setSelectedJob(mapTrackedJobToSelectedJob(trackedJobFromState)));
                loadedFromTrackedSource = true;
            }

            const token = await getToken();
            if (token) {
                dispatch(fetchMyJobs({ token }));

                // Refresh tracked route by tracked id only.
                if (trackedJobFromState && trackedRouteId > 0) {
                    try {
                        const trackedFromApi = await dispatch(fetchMyJobById({ jobId: trackedRouteId, token })).unwrap();
                        dispatch(setSelectedJob(mapTrackedJobToSelectedJob(trackedFromApi)));
                        loadedFromTrackedSource = true;
                    } catch {
                        // Fall back to state snapshot.
                    }
                }
            }

            if (!loadedFromTrackedSource) {
                dispatch(fetchJobById(decodedJobId));
            }

            dispatch(fetchRecommendedJobs(5));
        })();
    }, [id, decodedJobId, dispatch, navigate, getToken, trackedJobFromState, trackedRouteId]);

    // Fetch similar jobs when selectedJob loads
    useEffect(() => {
        if (selectedJob && selectedJob.id && !(selectedJob as any)._isTrackedSource) {
            dispatch(fetchSimilarJobs({ jobId: selectedJob.id, limit: 5 }));
        }
    }, [selectedJob, dispatch]);

    // Check if job is bookmarked
    useEffect(() => {
        if (!selectedJob || !myJobs) return;
        const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
        const link = selectedJob.job_link || selectedJob.jobLink || '';
        const title = selectedJob.job_title || selectedJob.jobTitle || '';
        const company = selectedJob.company?.company_name || selectedJob.company_name || '';
        const trackedJob = myJobs.find(j => {
            if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
            if (link && j.jobLink && j.jobLink === link) return true;
            if (j.jobTitle === title && j.companyName === company) return true;
            return false;
        });
        setIsBookmarked(!!trackedJob && !!trackedJob.saved);
    }, [selectedJob, myJobs]);

    // Check for existing tailored resume and cover letter for this job
    useEffect(() => {
        if (!selectedJob) return;
        const rawJobId = Number(selectedJob.id);
        if (!rawJobId) return;

        const checkExisting = async () => {
            try {
                const token = await getToken();
                if (!token) return;

                const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
                const link = selectedJob.job_link || selectedJob.jobLink || '';
                const title = selectedJob.job_title || selectedJob.jobTitle || '';
                const company = selectedJob.company?.company_name || selectedJob.company_name || '';

                let trackedEntry = myJobs.find(j => {
                    if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                    if (link && j.jobLink && j.jobLink === link) return true;
                    if (j.jobTitle === title && j.companyName === company) return true;
                    return false;
                });

                // If no tracked entry yet, ensure one exists so we can look up cover letters
                if (!trackedEntry) {
                    try {
                        const ensured = await dispatch(ensureJobTracking({ jobId: rawJobId, token })).unwrap();
                        if (ensured?.id) trackedEntry = ensured;
                    } catch {
                        // non-blocking
                    }
                }

                const trackedJobId = trackedEntry?.id ? Number(trackedEntry.id) : null;

                const [resumeRes, clRes] = await Promise.allSettled([
                    resumeBuilderApi.fetchExistingOptimizationByJob(rawJobId, token),
                    trackedJobId
                        ? coverLettersApi.fetchExistingByJob(trackedJobId, token)
                        : Promise.resolve(null),
                ]);

                if (resumeRes.status === 'fulfilled' && resumeRes.value?.data?.data?.exists) {
                    setExistingResumeId(resumeRes.value.data.data.resume?.id ?? null);
                } else {
                    setExistingResumeId(null);
                }

                if (clRes.status === 'fulfilled' && clRes.value && (clRes.value as any)?.data?.data?.exists) {
                    setExistingCoverLetterId((clRes.value as any).data.data.cover_letter?.id ?? null);
                } else {
                    setExistingCoverLetterId(null);
                }
            } catch {
                // non-blocking
            }
        };

        checkExisting();

        window.addEventListener('focus', checkExisting);
        return () => window.removeEventListener('focus', checkExisting);
    }, [selectedJob, myJobs, getToken]);

    // Get current job status with priority
    const getJobStatus = (): 'saved' | 'applied' | 'interviewed' | 'offered' | 'rejected' | null => {
        if (!selectedJob) return null;

        const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
        const link = selectedJob.job_link || selectedJob.jobLink || '';
        const title = selectedJob.job_title || selectedJob.jobTitle || '';
        const company = selectedJob.company?.company_name || selectedJob.company_name || '';
        const trackedJob = myJobs.find(j => {
            if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
            if (link && j.jobLink && j.jobLink === link) return true;
            if (j.jobTitle === title && j.companyName === company) return true;
            return false;
        });
        if (!trackedJob) return null;

        // Priority: Offered > Rejected > Interviewed > Applied > Saved
        if (trackedJob.offered) return 'offered';
        if (trackedJob.rejected) return 'rejected';
        if (trackedJob.interviewed) return 'interviewed';
        if (trackedJob.applied) return 'applied';
        if (trackedJob.saved) return 'saved';

        return null;
    };

    const getErrorMessage = (error: any, fallback: string) => {
        if (typeof error === 'string') return error;
        return error?.message || fallback;
    };

    // Handle bookmark toggle
    const handleBookmark = async () => {
        if (!selectedJob) return;

        const wasBookmarked = isBookmarked;

        try {
            const token = await getToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            if (wasBookmarked) {
                // Find the tracking entry to get its ID
                const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
                const link = selectedJob.job_link || selectedJob.jobLink || '';
                const title = selectedJob.job_title || selectedJob.jobTitle || '';
                const company = selectedJob.company?.company_name || selectedJob.company_name || '';
                const trackedJob = myJobs.find(j => {
                    if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                    if (link && j.jobLink && j.jobLink === link) return true;
                    if (j.jobTitle === title && j.companyName === company) return true;
                    return false;
                });
                if (trackedJob) {
                    setIsBookmarked(false);
                    await dispatch(deleteJobTracking({ jobId: trackedJob.id, token })).unwrap();
                    showToast('Job removed from saved list', 'success');
                    // Refresh myJobs to stay in sync
                    dispatch(fetchMyJobs({ token }));
                }
            } else {
                setIsBookmarked(true);
                const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
                const link = selectedJob.job_link || selectedJob.jobLink || '';
                const title = selectedJob.job_title || selectedJob.jobTitle || '';
                const company = selectedJob.company?.company_name || selectedJob.company_name || '';
                const findTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
                    if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                    if (link && j.jobLink && j.jobLink === link) return true;
                    if (j.jobTitle === title && j.companyName === company) return true;
                    return false;
                });

                let trackedJob = findTrackedJob();
                if (trackedJob) {
                    if (!trackedJob.saved) {
                        await dispatch(updateJobStatus({
                            jobId: trackedJob.id,
                            status: 'saved',
                            token,
                        })).unwrap();
                    }
                } else {
                    try {
                        await dispatch(createJobTracking({ jobId: selectedJob.id, token })).unwrap();
                    } catch (createErr: any) {
                        if (createErr?.statusCode === 409 || createErr?.status === 409 || createErr?.response?.status === 409) {
                            const refreshedJobs = await dispatch(fetchMyJobs({ token })).unwrap();
                            trackedJob = findTrackedJob(refreshedJobs);
                            if (trackedJob && !trackedJob.saved) {
                                await dispatch(updateJobStatus({
                                    jobId: trackedJob.id,
                                    status: 'saved',
                                    token,
                                })).unwrap();
                            } else if (!trackedJob) {
                                throw createErr;
                            }
                        } else {
                            throw createErr;
                        }
                    }
                }
                showToast('Job saved successfully', 'success');
                // Refresh myJobs to stay in sync
                dispatch(fetchMyJobs({ token }));
            }
        } catch (error: any) {
            setIsBookmarked(wasBookmarked);
            showToast(getErrorMessage(error, 'Failed to update bookmark'), 'error');
        }
    };

    // Handle Apply Now button click
    const handleApplyNow = () => {
        if (!selectedJob || !selectedJob.job_link) return;

        // Check if it's an internal job (easy_apply = true)
        if (selectedJob.easy_apply) {
            // Internal job - directly mark as applied
            handleInternalApplication();
        } else {
            // Third-party job - open link and show confirmation
            window.open(selectedJob.job_link, '_blank', 'noopener,noreferrer');
            setShowApplicationConfirmation(true);
        }
    };

    // Handle internal job application
    const handleInternalApplication = async () => {
        if (!selectedJob) return;
        if (isApplying) return;
        setIsApplying(true);

        try {
            const token = await getToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
            const link = selectedJob.job_link || selectedJob.jobLink || '';
            const title = selectedJob.job_title || selectedJob.jobTitle || '';
            const company = selectedJob.company?.company_name || selectedJob.company_name || '';
            const findTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
                if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                if (link && j.jobLink && j.jobLink === link) return true;
                if (j.jobTitle === title && j.companyName === company) return true;
                return false;
            });

            let trackedJob = findTrackedJob();
            if (trackedJob) {
                if (!trackedJob.applied) {
                    await dispatch(updateJobStatus({
                        jobId: trackedJob.id,
                        status: 'applied',
                        token
                    })).unwrap();
                }
            } else {
                try {
                    const newTracking = await dispatch(createJobTracking({ jobId: selectedJob.id, token })).unwrap();
                    await dispatch(updateJobStatus({
                        jobId: newTracking.id,
                        status: 'applied',
                        token
                    })).unwrap();
                } catch (createErr: any) {
                    if (createErr?.statusCode === 409 || createErr?.status === 409 || createErr?.response?.status === 409) {
                        const refreshedJobs = await dispatch(fetchMyJobs({ token })).unwrap();
                        trackedJob = findTrackedJob(refreshedJobs);
                        if (trackedJob) {
                            if (!trackedJob.applied) {
                                await dispatch(updateJobStatus({
                                    jobId: trackedJob.id,
                                    status: 'applied',
                                    token
                                })).unwrap();
                            }
                        } else {
                            throw createErr;
                        }
                    } else {
                        throw createErr;
                    }
                }
            }

            dispatch(fetchMyJobs({ token }));
            setIsBookmarked(false);

            showToast('Your application has been submitted successfully. We wish you the best!', 'success');
        } catch (error: any) {
            showToast(getErrorMessage(error, 'Failed to submit application'), 'error');
        } finally {
            setIsApplying(false);
        }
    };

    // Handle third-party application confirmation
    const handleApplicationConfirmed = async () => {
        if (!selectedJob) return;
        if (isApplying) return;
        setIsApplying(true);

        try {
            const token = await getToken();
            if (!token) {
                showToast('Authentication required', 'error');
                return;
            }

            const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
            const link = selectedJob.job_link || selectedJob.jobLink || '';
            const title = selectedJob.job_title || selectedJob.jobTitle || '';
            const company = selectedJob.company?.company_name || selectedJob.company_name || '';
            const findTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
                if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                if (link && j.jobLink && j.jobLink === link) return true;
                if (j.jobTitle === title && j.companyName === company) return true;
                return false;
            });

            let trackedJob = findTrackedJob();
            if (trackedJob) {
                if (!trackedJob.applied) {
                    await dispatch(updateJobStatus({
                        jobId: trackedJob.id,
                        status: 'applied',
                        token
                    })).unwrap();
                }
            } else {
                try {
                    const newTracking = await dispatch(createJobTracking({ jobId: selectedJob.id, token })).unwrap();
                    await dispatch(updateJobStatus({
                        jobId: newTracking.id,
                        status: 'applied',
                        token
                    })).unwrap();
                } catch (createErr: any) {
                    if (createErr?.statusCode === 409 || createErr?.status === 409 || createErr?.response?.status === 409) {
                        const refreshedJobs = await dispatch(fetchMyJobs({ token })).unwrap();
                        trackedJob = findTrackedJob(refreshedJobs);
                        if (trackedJob) {
                            if (!trackedJob.applied) {
                                await dispatch(updateJobStatus({
                                    jobId: trackedJob.id,
                                    status: 'applied',
                                    token
                                })).unwrap();
                            }
                        } else {
                            throw createErr;
                        }
                    } else {
                        throw createErr;
                    }
                }
            }

            setShowApplicationConfirmation(false);
            dispatch(fetchMyJobs({ token }));
            setIsBookmarked(false);
            showToast('Your application has been submitted successfully. We wish you the best!', 'success');
        } catch (error: any) {
            setShowApplicationConfirmation(false);
            showToast(getErrorMessage(error, 'Failed to update application status'), 'error');
        } finally {
            setIsApplying(false);
        }
    };

    // Handle application confirmation cancel
    const handleApplicationCancelled = () => {
        setShowApplicationConfirmation(false);
    };

    // Handle cover letter button - Context Entry Point (Scenario 1)
    const handleCoverLetter = async () => {
        if (!selectedJob || isOpeningCoverLetter) return;

        // If a cover letter already exists for this job, go view it directly
        if (existingCoverLetterId) {
            navigate(`/cover-letters/editor/${existingCoverLetterId}`);
            return;
        }

        setIsOpeningCoverLetter(true);

        try {

            const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
            const link = selectedJob.job_link || selectedJob.jobLink || '';
            const title = selectedJob.job_title || selectedJob.jobTitle || '';
            const company = selectedJob.company?.company_name || selectedJob.company_name || '';
            const tracked = myJobs.find((j) => {
                if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
                if (link && j.jobLink && j.jobLink === link) return true;
                if (j.jobTitle === title && j.companyName === company) return true;
                return false;
            });
            const trackedJobId = tracked?.id ? Number(tracked.id) : null;

            if (trackedJobId) {
                dispatch(setContextTrackedJobId(trackedJobId));
            }

            // Extract company name with fallbacks
            let companyName = selectedJob.company_name || '';

            // If company_name is empty, try to get it from company object
            if (!companyName && selectedJob.company) {
                companyName = selectedJob.company.companyName || selectedJob.company.company_name || '';
            }

            // If still empty, try to extract from job description (look for company name patterns)
            if (!companyName && selectedJob.job_description) {
                // Try to find company name in first line or common patterns
                const lines = selectedJob.job_description.split('\n');
                if (lines.length > 0) {
                    companyName = lines[0].trim();
                }
            }

            // Extract job details from selected job
            const jobDetailsToPopulate = {
                job_title: selectedJob.job_title || '',
                company_name: companyName,
                job_description: selectedJob.job_description || ''
            };

            console.log('📋 Cover letter details to populate:', jobDetailsToPopulate);

            // Dispatch Redux actions to set entry point and auto-populated details
            dispatch(setAutoPopulatedJobDetails(jobDetailsToPopulate));
            dispatch(setEntryPointSource('context'));

            // Navigate to template selection (start of the flow)
            const params = new URLSearchParams({
                jobTitle: jobDetailsToPopulate.job_title,
                companyName: jobDetailsToPopulate.company_name,
                jobDescription: jobDetailsToPopulate.job_description,
            });
            if (trackedJobId) {
                params.set('trackedJobId', String(trackedJobId));
            }
            navigate(`/cover-letters/templates?${params.toString()}`);

            // Ensure tracking in background so routing is instant.
            void (async () => {
                try {
                    const token = await getToken();
                    const rawJobId = Number(decodedJobId || selectedJob.id);
                    if (!token || !rawJobId || trackedJobId) {
                        return;
                    }

                    const ensured = await dispatch(ensureJobTracking({ jobId: rawJobId, token })).unwrap();
                    const ensuredId = Number(ensured?.id) || null;
                    if (ensuredId) {
                        dispatch(setContextTrackedJobId(ensuredId));
                    }
                } catch {
                    // non-blocking background sync
                }
            })();
        } catch {
            setIsOpeningCoverLetter(false);
        }
    };

    // Handle Create AI Resume button - Entry Point from Job Details (Requirement 2.2)
    const handleCreateAIResume = () => {
        if (!selectedJob) return;

        // If an optimized resume already exists for this job, go view it
        if (existingResumeId) {
            navigate(`/resume-builder/editor/${existingResumeId}`);
            return;
        }

        const apiId = selectedJob.api_job_id || selectedJob.apiJobId || '';
        const link = selectedJob.job_link || selectedJob.jobLink || '';
        const title = selectedJob.job_title || selectedJob.jobTitle || '';
        const company = selectedJob.company?.company_name || selectedJob.company_name || '';

        const tracked = myJobs.find((j) => {
            if (apiId && j.apiJobId && j.apiJobId === apiId) return true;
            if (link && j.jobLink && j.jobLink === link) return true;
            if (j.jobTitle === title && j.companyName === company) return true;
            return false;
        });
        const trackedJobId = tracked?.id ? Number(tracked.id) : null;

        // Navigate to Job Optimizer input page with job data via URL params
        const params = new URLSearchParams({
            jobId: encodeId(selectedJob.id)
        });

        if (trackedJobId) {
            params.set('trackedJobId', String(trackedJobId));
        }

        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`);
    };

    // Handle recommended job click
    const handleRecommendedJobClick = (jobId: string | number) => {
        navigate(`/jobs/${encodeId(jobId)}`);
    };

    // Handle Report Job
    const handleReportJob = async (reason: string) => {
        if (!selectedJob) return;
        setIsReporting(true);
        try {
            const token = await getToken();
            if (!token) {
                setShowReportModal(false);
                showToast('Authentication required', 'error');
                return;
            }
            await reportJobApi.reportJob(selectedJob.id, reason, token);
            setShowReportModal(false);
            showToast('Your report has been submitted Successfully', 'success');
        } catch (error: any) {
            const backendMessage =
                error?.response?.data?.message ||
                error?.response?.data?.error ||
                'Failed to submit report. Please try again.';
            setShowReportModal(false);
            showToast(backendMessage, 'error');
        } finally {
            setIsReporting(false);
        }
    };

    // Error state
    if (jobsState.selectedJobStatus === 'failed') {
        return (
            <div className="min-h-screen bg-[#F3F1E4] font-sans">
                <DashboardNavbar />
                <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-8">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-md mx-auto mt-20 p-8 bg-red-50 rounded-2xl border border-red-100"
                    >
                        <div className="text-center">
                            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to Load Job</h2>
                            <p className="text-gray-600 mb-6">{jobsState.error || 'Job not found'}</p>
                            <div className="flex gap-3 justify-center">
                                <button
                                    onClick={() => {
                                        if (!decodedJobId) {
                                            return;
                                        }
                                        dispatch(fetchJobById(decodedJobId));
                                    }}
                                    className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors"
                                >
                                    Try Again
                                </button>
                                <Link
                                    to="/jobs"
                                    className="px-6 py-2 bg-white text-gray-700 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    Back to Jobs
                                </Link>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        );
    }

    // Loading state
    if (isLoading || !selectedJob || !isSelectedJobForCurrentRoute) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] font-sans">
                <DashboardNavbar />
                <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-9">
                            <JobDetailsLoadingSkeleton />
                        </div>
                        <div className="hidden lg:block lg:col-span-3">
                            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6 h-96 animate-pulse"></div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Main content
    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">
                {/* Breadcrumb Navigation */}
                <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6 relative z-[60]">
                    <Link
                        to="/dashboard"
                        className="flex items-center gap-1 hover:text-[#059669] transition-colors cursor-pointer no-underline text-gray-500"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Home size={16} />
                        <span>Home</span>
                    </Link>
                    <ChevronRight size={16} className="text-gray-400" />
                    <Link
                        to="/jobs"
                        className="hover:text-[#059669] transition-colors cursor-pointer no-underline text-gray-500"
                        onClick={(e) => e.stopPropagation()}
                    >
                        Jobs
                    </Link>
                    <ChevronRight size={16} className="text-gray-400" />
                    <span className="text-gray-700 font-medium truncate max-w-md">
                        Job Details
                    </span>
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Main Content - 9/12 */}
                    <div className="lg:col-span-9 space-y-6">
                        {/* Job Details Header */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                        >
                            <JobDetailsHeader
                                job={selectedJob}
                                onApply={handleApplyNow}
                                onCoverLetter={handleCoverLetter}
                                onCreateAIResume={handleCreateAIResume}
                                onBookmark={handleBookmark}
                                isBookmarked={isBookmarked}
                                isCoverLetterLoading={isOpeningCoverLetter}
                                jobStatus={getJobStatus()}
                                hasExistingResume={existingResumeId !== null}
                                hasExistingCoverLetter={existingCoverLetterId !== null}
                            />
                        </motion.div>

                        {/* Unified Job Details Section */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.1 }}
                            className="bg-white rounded-[1.5rem] border border-gray-100 p-6 md:p-8 relative"
                        >
                            <div className="space-y-10">
                                {/* Job Match Keywords */}
                                {selectedJob.skills && selectedJob.skills.length > 0 && (
                                    <JobMatchKeywords skills={selectedJob.skills} maxDisplay={15} />
                                )}

                                {/* Job Details Content */}
                                <JobDetailsContent job={selectedJob} />
                            </div>

                            {/* Relocated Report Button */}
                            <div className="mt-12 pt-6 border-t border-gray-50 flex justify-end">
                                <button
                                    onClick={() => setShowReportModal(true)}
                                    className="flex items-center gap-2 text-xs font-bold text-red-400 hover:text-red-600 transition-all uppercase tracking-wider group bg-red-50/50 hover:bg-red-50 px-4 py-2 rounded-lg"
                                >
                                    <Flag size={14} className="fill-red-400 group-hover:fill-red-600" />
                                    Report this job
                                </button>
                            </div>
                        </motion.div>

                        {/* Similar Jobs - Conditional */}
                        {similarJobs && similarJobs.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.4 }}
                            >
                                <SimilarJobsSection
                                    jobs={similarJobs}
                                    loading={similarJobsLoading}
                                    currentJobId={selectedJob.id}
                                    onShowToast={(message, type) => showToast(message, type)}
                                />
                            </motion.div>
                        )}
                    </div>

                    {/* Sidebar - 3/12 */}
                    <div className="lg:col-span-3">
                        {/* Fresh Career Picks - Conditional */}
                        {recommendedJobs && recommendedJobs.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.3, delay: 0.2 }}
                            >
                                <FreshCareerPicksWidget
                                    jobs={recommendedJobs}
                                    onJobClick={handleRecommendedJobClick}
                                />
                            </motion.div>
                        )}
                    </div>
                </div>
            </div>

            {/* Report Job Modal */}
            <ReportJobModal
                isOpen={showReportModal}
                onClose={() => setShowReportModal(false)}
                onSubmit={handleReportJob}
                isSubmitting={isReporting}
            />

            {/* Application Confirmation Popup */}
            {showApplicationConfirmation && (
                <ConfirmationPopup
                    message="Please confirm that you have submitted your application on the company's website."
                    onConfirm={handleApplicationConfirmed}
                    onCancel={handleApplicationCancelled}
                    type="application"
                    isLoading={isApplying}
                />
            )}
        </div>
    );
}

