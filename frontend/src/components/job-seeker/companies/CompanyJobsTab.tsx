import React, { useEffect, useState } from 'react';
import { Search, MapPin, Bookmark, Building2, Clock, Star, ExternalLink, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import type { AppDispatch, RootState } from '../../../store';
import {
    createJobTracking,
    ensureJobTracking,
    updateJobStatus,
    selectMyJobs,
} from '../../../store/slices/myJobsSlice';
import { saveJob, unsaveJob } from '../../../store/slices/jobsSlice';
import { ConfirmationPopup } from '../../../pages/job-seeker/my-jobs/components/ConfirmationPopup';
import { normalizeLogoUrl } from '../../../lib/logoUrl';
import { useToast } from '../../../context/ToastContext';
import { encodeId } from '../../../utils/idEncoder';
import CompanyLogo from '../../common/CompanyLogo';
import { setAutoPopulatedJobDetails, setContextTrackedJobId, setEntryPointSource } from '../../../store/slices/cover-letters/wizardSlice';
import { useSubscriptionUsage } from '../../../hooks/useSubscriptionUsage';
import UpgradeModal from '../../modals/UpgradeModal';
import { fetchCompanyJobs } from '../../../store/slices/companiesSlice';

interface CompanyJobsTabProps {
    jobs: any[];
    companyName: string;
    logoUrl: string;
    totalJobs?: number;
    companyId?: number;
}

interface CompanyJobCardProps {
    job: any;
    companyLogo?: string;
    companyName?: string;
    checkApplyLimit?: () => Promise<boolean>;
}

const CompanyJobCard: React.FC<CompanyJobCardProps> = ({ job, companyLogo, companyName, checkApplyLimit }) => {
    const dispatch = useDispatch<AppDispatch>();
    const myJobs = useSelector(selectMyJobs);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [isSaving, setIsSaving] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [isOpeningCoverLetter, setIsOpeningCoverLetter] = useState(false);
    const [logoFailed, setLogoFailed] = useState(false);
    const jobLink = job.job_link || job.jobLink || job.link || '';
    const safeCompanyLogo = normalizeLogoUrl(companyLogo);

    // Bookmark state
    const jobApiId = job.api_job_id || job.apiJobId || '';
    const jobTitle = job.role || job.job_title || job.jobTitle || '';
    const rawCompanyName = companyName || '';

    const getTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        if (j.jobTitle === jobTitle && j.companyName === rawCompanyName) return true;
        return false;
    });

    const isAlreadySaved = !!job.saved || myJobs.some(j => {
        if (!j.saved) return false;
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        if (j.jobTitle === jobTitle && j.companyName === rawCompanyName) return true;
        return false;
    });
    const [isSaved, setIsSaved] = useState(isAlreadySaved);

    useEffect(() => {
        if (isApplying) return;
        setIsSaved(isAlreadySaved);
    }, [isAlreadySaved, isApplying]);

    const handleSaveToggle = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        const numericId = Number(job._rawId || job.id);
        if (!numericId || isSaving) return;
        setIsSaving(true);
        const prev = isSaved;
        setIsSaved(!isSaved);
        try {
            const token = await getToken();
            if (!token) { setIsSaved(prev); showToast('Authentication required', 'error'); return; }
            const tracked = getTrackedJob();
            if (prev) {
                await dispatch(unsaveJob({ jobId: tracked?.id || numericId, token })).unwrap();
                showToast('Job removed from saved list', 'success');
            } else {
                if (tracked && !tracked.saved) {
                    await dispatch(updateJobStatus({ jobId: tracked.id, status: 'saved', token })).unwrap();
                    showToast('Job saved successfully', 'success');
                } else {
                    await dispatch(saveJob({ jobId: numericId, token })).unwrap();
                    showToast('Job saved successfully', 'success');
                }
            }
        } catch {
            setIsSaved(prev);
            showToast('Failed to update saved status', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleApply = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (checkApplyLimit) {
            const allowed = await checkApplyLimit();
            if (!allowed) {
                return;
            }
        }
        if (jobLink) {
            window.open(jobLink, '_blank', 'noopener,noreferrer');
        }
        setShowConfirmation(true);
    };

    const handleConfirmed = async () => {
        if (isApplying) return;
        setIsApplying(true);
        try {
            if (checkApplyLimit) {
                const allowed = await checkApplyLimit();
                if (!allowed) {
                    setShowConfirmation(false);
                    return;
                }
            }
            const token = await getToken();
            if (!token) { showToast('Authentication required', 'error'); return; }
            let tracked = getTrackedJob();
            if (tracked) {
                await dispatch(updateJobStatus({ jobId: tracked.id, status: 'applied', token })).unwrap();
            } else {
                const newTracking = await dispatch(ensureJobTracking({ jobId: job._rawId || job.id, token })).unwrap();
                if (!newTracking.applied) {
                    await dispatch(updateJobStatus({ jobId: newTracking.id, status: 'applied', token })).unwrap();
                }
            }
            showToast('Application recorded successfully!', 'success');
        } catch (err: any) {
            showToast(err?.message || 'Failed to record application', 'error');
        } finally {
            setIsApplying(false);
            setShowConfirmation(false);
        }
    };

    const handleCoverLetter = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        if (isOpeningCoverLetter) return;

        setIsOpeningCoverLetter(true);

        const numericId = Number(job._rawId || job.id);
        const tracked = getTrackedJob();
        const trackedJobId = tracked?.id ? Number(tracked.id) : null;

        if (trackedJobId) {
            dispatch(setContextTrackedJobId(trackedJobId));
        }

        dispatch(setEntryPointSource('context'));
        dispatch(setAutoPopulatedJobDetails({
            job_title: jobTitle,
            company_name: rawCompanyName,
            job_description: job.jobDescription || job.job_description || job.description || '',
        }));

        const params = new URLSearchParams({
            jobTitle: jobTitle,
            companyName: rawCompanyName,
            jobDescription: job.jobDescription || job.job_description || job.description || '',
        });
        if (trackedJobId) {
            params.set('trackedJobId', String(trackedJobId));
        }
        navigate(`/cover-letters/templates?${params.toString()}`);

        // Keep tracking in sync without delaying route transition.
        void (async () => {
            try {
                const token = await getToken();
                if (!token || !numericId || trackedJobId) {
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

    const handleCreateAI = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        const numericId = Number(job._rawId || job.id);
        const tracked = getTrackedJob();
        const trackedJobId = tracked?.id ? Number(tracked.id) : null;

        const params = new URLSearchParams({
            jobId: encodeId(numericId),
        });
        if (trackedJobId) {
            params.set('trackedJobId', String(trackedJobId));
        }
        const jobTitle = job.role || job.job_title || job.title || '';
        
        // getCoverLetterJobDescription is not defined here, so we recreate it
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
            if (directDescription) return directDescription;
            const requirements = toText(currentJob?.requirements);
            const responsibilities = toText(currentJob?.responsibilities);
            return [requirements, responsibilities].filter(Boolean).join('\n\n').trim();
        };

        const jobDescription = getCoverLetterJobDescription(job);

        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`, {
            state: {
                jobTitle: jobTitle,
                jobDescription: jobDescription
            }
        });
    };

    const salary = job.salary || job.salary_range || job.salaryRange || null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => { if (showConfirmation) return; window.scrollTo(0, 0); navigate(`/jobs/${encodeId(job._rawId || job.id)}`); }}
            className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col md:flex-row gap-6 hover:shadow-lg transition-shadow relative cursor-pointer"
        >
            {/* Logo */}
            <div className="shrink-0">
                <CompanyLogo logoUrl={safeCompanyLogo} companyName={companyName || 'Company'} size="xl" className="border border-gray-100 shadow-sm" />
            </div>

            {/* Content */}
            <div className="flex-1">
                <div className="mb-2 pr-8">
                    <h3 className="text-xl font-bold text-gray-900 mb-1">{jobTitle}</h3>
                    <p className="text-gray-500 font-medium text-sm flex items-center gap-2">
                        <span className="text-gray-900">{companyName}</span>
                        {job.location && <><span className="w-1 h-1 bg-gray-300 rounded-full" />{job.location}</>}
                    </p>
                </div>

                <div className="mb-4">
                    <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">
                        {(job.description || job.job_description || `${jobTitle} role at ${companyName}.`).replace(/<[^>]*>?/gm, '')}
                    </p>
                </div>

                <div className="flex flex-wrap gap-3 mb-6">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                        <Building2 size={14} className="text-blue-500" />
                        {job.type || job.job_type || 'Full Time'}
                    </div>
                    {job.location && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                            <MapPin size={14} className="text-blue-500" />
                            {job.location}
                        </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                        <Clock size={14} className="text-blue-500" />
                        {job.posted || 'Recently posted'}
                    </div>
                </div>

                {/* Footer: Salary & Actions */}
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pt-4 border-t border-gray-50">
                    {/* Salary */}
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-green-50 rounded-full">
                            <span className="text-sm font-bold text-green-600">$</span>
                        </div>
                        <span className="text-base font-bold text-gray-900">
                            {salary
                                ? <>{salary}<span className="text-sm text-gray-400 font-normal">/yr</span></>
                                : <span className="text-sm text-gray-400 font-normal">Salary not specified</span>
                            }
                        </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
                        {/* Bookmark */}
                        <button
                            onClick={handleSaveToggle}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-100 cursor-not-allowed text-gray-400' : (isSaved ? 'bg-[#059669] text-white hover:bg-[#047857]' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100')}`}
                        >
                            <Bookmark size={16} className={isSaved && !agentManaged?.isManagedByAgent ? 'fill-white' : ''} />
                        </button>
                        {/* Create with AI */}
                        <button
                            onClick={handleCreateAI}
                            className={`h-9 px-4 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${agentManaged?.isManagedByAgent ? 'opacity-50 cursor-not-allowed bg-gray-100 border-gray-300 text-gray-500' : 'border-[#8B5CF6] text-[#8B5CF6] hover:bg-purple-50'}`}
                        >
                            <Star size={14} className={agentManaged?.isManagedByAgent ? 'fill-gray-500' : 'fill-[#8B5CF6]'} /> {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Tailor Resume'}
                        </button>
                        {/* Cover Letter */}
                        <button
                            onClick={handleCoverLetter}
                            disabled={isOpeningCoverLetter}
                            className={`h-9 px-3 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${agentManaged?.isManagedByAgent ? 'opacity-50 cursor-not-allowed bg-gray-100 text-gray-500' : (isOpeningCoverLetter ? 'opacity-70 cursor-wait bg-[#FCE7F3] text-black' : 'bg-[#FCE7F3] text-black hover:bg-pink-100')}`}
                            style={agentManaged?.isManagedByAgent ? {} : { background: '#FCE7F3', color: '#000000' }}
                        >
                            <ChevronRight size={14} className="rotate-[-45deg]" /> {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isOpeningCoverLetter ? 'Opening...' : 'Cover Letter')}
                        </button>
                        {/* Apply Now */}
                        <button
                            onClick={handleApply}
                            className={`h-9 px-4 rounded-lg text-white text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm ${agentManaged?.isManagedByAgent ? 'bg-gray-400 cursor-not-allowed opacity-70' : 'hover:opacity-90'}`}
                            style={agentManaged?.isManagedByAgent ? {} : { background: '#EE9413' }}
                        >
                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Apply Now'} {!agentManaged?.isManagedByAgent && <ExternalLink size={14} />}
                        </button>
                    </div>
                </div>
            </div>

            {showConfirmation && (
                <div onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                    <ConfirmationPopup
                        message="Please confirm that you have submitted your application on the company's website."
                        onConfirm={handleConfirmed}
                        onCancel={() => setShowConfirmation(false)}
                        type="application"
                        isLoading={isApplying}
                    />
                </div>
            )}
        </motion.div>
    );
};

const CompanyJobsTab: React.FC<CompanyJobsTabProps> = ({ jobs, companyName, logoUrl, totalJobs = 0, companyId }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const { usage, checkLimit } = useSubscriptionUsage();
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const { showToast } = useToast();
    const dispatch = useDispatch<AppDispatch>();
    const [currentPage, setCurrentPage] = useState(1);
    const jobsPerPage = 10;
    const totalPages = Math.max(1, Math.ceil(totalJobs / jobsPerPage));

    const handlePageChange = (page: number) => {
        if (!companyId) return;
        setCurrentPage(page);
        dispatch(fetchCompanyJobs({ companyId, page, limit: jobsPerPage }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const checkApplyLimit = async () => {
        const limitCheck = await checkLimit('apply');
        if (!limitCheck.allowed) {
            if (String(limitCheck.message || '').toLowerCase().includes('authentication')) {
                showToast('Authentication required', 'error');
                return false;
            }
            setShowUpgradeModal(true);
            return false;
        }
        return true;
    };

    const filteredJobs = jobs.filter(job =>
        (job.role || job.job_title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (job.location || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-2">
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Search by job title or location"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-transparent outline-none text-gray-700 placeholder-gray-400 font-medium"
                    />
                </div>
            </div>

            <div className="space-y-4">
                {filteredJobs.length > 0 ? (
                    filteredJobs.map((job) => (
                        <CompanyJobCard
                            key={job.id}
                            job={job}
                            companyName={companyName}
                            companyLogo={logoUrl}
                            checkApplyLimit={checkApplyLimit}
                        />
                    ))
                ) : (
                    <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 border-dashed">
                        <p className="text-gray-500 font-medium">
                            {searchQuery ? `No jobs found matching "${searchQuery}"` : 'No job openings at the moment.'}
                        </p>
                    </div>
                )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && !searchQuery && (
                <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 rounded-xl shadow-sm mt-6">
                    <div className="flex flex-1 justify-between sm:hidden">
                        <button
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Previous
                        </button>
                        <button
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </div>
                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                        <div>
                            <p className="text-sm text-gray-700">
                                Showing <span className="font-medium">{Math.min(totalJobs, (currentPage - 1) * jobsPerPage + 1)}</span> to <span className="font-medium">{Math.min(currentPage * jobsPerPage, totalJobs)}</span> of{' '}
                                <span className="font-medium">{totalJobs}</span> jobs
                            </p>
                        </div>
                        <div>
                            <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                <button
                                    onClick={() => handlePageChange(currentPage - 1)}
                                    disabled={currentPage === 1}
                                    className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <span className="sr-only">Previous</span>
                                    <ChevronRight size={16} className="rotate-180" />
                                </button>
                                {[...Array(totalPages)].map((_, idx) => {
                                    const page = idx + 1;
                                    const isCurrent = page === currentPage;
                                    
                                    if (totalPages > 7) {
                                        if (page !== 1 && page !== totalPages && Math.abs(page - currentPage) > 1) {
                                            if (page === 2 || page === totalPages - 1) return <span key={page} className="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-gray-700 ring-1 ring-inset ring-gray-300 focus:outline-offset-0">...</span>;
                                            return null;
                                        }
                                    }

                                    return (
                                        <button
                                            key={page}
                                            onClick={() => handlePageChange(page)}
                                            className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold focus:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] ${isCurrent ? 'z-10 bg-[#059669] text-white focus-visible:outline-[#059669]' : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:outline-offset-0'}`}
                                        >
                                            {page}
                                        </button>
                                    );
                                })}
                                <button
                                    onClick={() => handlePageChange(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <span className="sr-only">Next</span>
                                    <ChevronRight size={16} />
                                </button>
                            </nav>
                        </div>
                    </div>
                </div>
            )}

            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message="You've reached your job application limit. Upgrade to apply to more jobs and unlock premium features!"
                featureType="apply"
                usageStats={usage}
            />
        </div>
    );
};

export default CompanyJobsTab;
