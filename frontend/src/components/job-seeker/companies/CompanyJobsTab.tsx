import React, { useState } from 'react';
import { Search, MapPin, Bookmark, Building2, Clock, Star, ExternalLink, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import type { AppDispatch } from '../../../store';
import {
    createJobTracking,
    updateJobStatus,
    selectMyJobs,
} from '../../../store/slices/myJobsSlice';
import { saveJob, unsaveJob } from '../../../store/slices/jobsSlice';
import { ConfirmationPopup } from '../../../pages/job-seeker/my-jobs/components/ConfirmationPopup';
import { SuccessToast } from '../../../pages/job-seeker/my-jobs/components/SuccessToast';
import { normalizeLogoUrl } from '../../../lib/logoUrl';

interface CompanyJobsTabProps {
    jobs: any[];
    companyName: string;
    logoUrl: string;
}

interface CompanyJobCardProps {
    job: any;
    companyLogo?: string;
    companyName?: string;
}

const CompanyJobCard: React.FC<CompanyJobCardProps> = ({ job, companyLogo, companyName }) => {
    const dispatch = useDispatch<AppDispatch>();
    const myJobs = useSelector(selectMyJobs);
    const { getToken } = useAuth();
    const navigate = useNavigate();

    const [isSaving, setIsSaving] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isApplying, setIsApplying] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [logoFailed, setLogoFailed] = useState(false);
    const jobLink = job.job_link || job.jobLink || job.link || '';
    const safeCompanyLogo = normalizeLogoUrl(companyLogo);

    // Bookmark state
    const jobApiId = job.api_job_id || job.apiJobId || '';
    const jobTitle = job.role || job.job_title || job.jobTitle || '';
    const rawCompanyName = companyName || '';

    const isAlreadySaved = !!job.saved || myJobs.some(j => {
        if (!j.saved) return false;
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        if (j.jobTitle === jobTitle && j.companyName === rawCompanyName) return true;
        return false;
    });
    const [isSaved, setIsSaved] = useState(isAlreadySaved);

    const handleSaveToggle = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const numericId = Number(job._rawId || job.id);
        if (!numericId || isSaving) return;
        setIsSaving(true);
        const prev = isSaved;
        setIsSaved(!isSaved);
        try {
            const token = await getToken();
            if (!token) { setIsSaved(prev); return; }
            if (prev) {
                await dispatch(unsaveJob({ jobId: numericId, token })).unwrap();
            } else {
                await dispatch(saveJob({ jobId: numericId, token })).unwrap();
            }
        } catch {
            setIsSaved(prev);
        } finally {
            setIsSaving(false);
        }
    };

    const handleApply = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (jobLink) {
            window.open(jobLink, '_blank', 'noopener,noreferrer');
        }
        setShowConfirmation(true);
    };

    const handleConfirmed = async () => {
        if (isApplying) return;
        setIsApplying(true);
        try {
            const token = await getToken();
            if (!token) { setToast({ message: 'Authentication required', type: 'error' }); return; }
            const trackedJob = myJobs.find(j =>
                j.jobTitle === jobTitle && j.companyName === rawCompanyName
            );
            if (trackedJob) {
                await dispatch(updateJobStatus({ jobId: trackedJob.id, status: 'applied', token })).unwrap();
            } else {
                const newTracking = await dispatch(createJobTracking({ jobId: job._rawId || job.id, token })).unwrap();
                await dispatch(updateJobStatus({ jobId: newTracking.id, status: 'applied', token })).unwrap();
            }
            setToast({ message: 'Application recorded successfully!', type: 'success' });
        } catch (err: any) {
            setToast({ message: err?.message || 'Failed to record application', type: 'error' });
        } finally {
            setIsApplying(false);
            setShowConfirmation(false);
        }
    };

    const handleCoverLetter = (e: React.MouseEvent) => {
        e.stopPropagation();
        const params = new URLSearchParams({
            jobTitle: jobTitle,
            companyName: rawCompanyName,
            jobDescription: job.jobDescription || job.job_description || job.description || '',
        });
        navigate(`/cover-letters/templates?${params.toString()}`);
    };

    const handleCreateAI = (e: React.MouseEvent) => {
        e.stopPropagation();
        const params = new URLSearchParams({
            jobId: (job._rawId || job.id)?.toString() || '',
            jobTitle: jobTitle,
            jobDescription: job.jobDescription || job.job_description || job.description || '',
        });
        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`);
    };

    const salary = job.salary || job.salary_range || job.salaryRange || null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => { if (showConfirmation) return; window.scrollTo(0, 0); navigate(`/jobs/${job._rawId || job.id}`); }}
            className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col md:flex-row gap-6 hover:shadow-lg transition-shadow relative cursor-pointer"
        >
            {/* Logo */}
            <div className="shrink-0">
                <div className="w-16 h-16 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-3 shadow-sm">
                    {safeCompanyLogo && !logoFailed ? (
                        <img src={safeCompanyLogo} alt={companyName} className="w-full h-full object-contain" onError={() => setLogoFailed(true)} />
                    ) : (
                        <Building2 className="w-8 h-8 text-gray-300" />
                    )}
                </div>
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
                        {job.description || job.job_description || `${jobTitle} role at ${companyName}.`}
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
                            disabled={isSaving}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${isSaved ? 'bg-[#059669] text-white' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100'}`}
                        >
                            <Bookmark size={16} className={isSaved ? 'fill-white' : ''} />
                        </button>
                        {/* Create with AI */}
                        <button
                            onClick={handleCreateAI}
                            className="h-9 px-4 rounded-xl border border-[#8B5CF6] text-[#8B5CF6] text-xs font-bold flex items-center gap-1.5 hover:bg-purple-50 transition-all"
                        >
                            <Star size={14} className="fill-[#8B5CF6]" /> Create with AI
                        </button>
                        {/* Cover Letter */}
                        <button
                            onClick={handleCoverLetter}
                            className="h-9 px-3 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all"
                            style={{ background: '#FCE7F3', color: '#000000' }}
                        >
                            <ChevronRight size={14} className="rotate-[-45deg]" /> Cover Letter
                        </button>
                        {/* Apply Now */}
                        <button
                            onClick={handleApply}
                            className="h-9 px-4 rounded-lg text-white text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm"
                            style={{ background: '#EE9413' }}
                        >
                            Apply Now <ExternalLink size={14} />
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
            {toast && <SuccessToast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
        </motion.div>
    );
};

const CompanyJobsTab: React.FC<CompanyJobsTabProps> = ({ jobs, companyName, logoUrl }) => {
    const [searchQuery, setSearchQuery] = useState('');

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
                        <CompanyJobCard key={job.id} job={job} companyName={companyName} companyLogo={logoUrl} />
                    ))
                ) : (
                    <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 border-dashed">
                        <p className="text-gray-500 font-medium">
                            {searchQuery ? `No jobs found matching "${searchQuery}"` : 'No job openings at the moment.'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CompanyJobsTab;
