import React, { useState } from 'react';
import { Search, MapPin, Briefcase, Bookmark, Building2, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../store';
import {
    createJobTracking,
    deleteJobTracking,
    selectMyJobs
} from '../../../store/slices/myJobsSlice';

interface CompanyJobsTabProps {
    jobs: any[];
    companyName: string;
    logoUrl: string;
}

// --- Internal Components ---

interface CompanyJobCardProps {
    job: any; // Using any for now to match slice state
    companyLogo?: string;
    companyName?: string;
}

const ExternalLinkIcon = ({ size }: { size: number }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
);

const CompanyJobCard: React.FC<CompanyJobCardProps> = ({ job, companyLogo, companyName }) => {
    const dispatch = useDispatch<AppDispatch>();
    const myJobs = useSelector(selectMyJobs);
    const { getToken } = useAuth();
    const [isBookmarking, setIsBookmarking] = useState(false);

    // Check if job is bookmarked
    const trackedJob = myJobs.find(j => j.id === job.id && j.userId);
    const isBookmarked = trackedJob?.saved || false;

    // Handle bookmark toggle
    const handleBookmarkClick = async (e: React.MouseEvent) => {
        e.stopPropagation();

        if (isBookmarking) return;
        setIsBookmarking(true);

        try {
            const token = await getToken({ template: 'careerpanda' });
            if (!token) {
                console.error('No auth token available');
                return;
            }

            if (isBookmarked && trackedJob) {
                await dispatch(deleteJobTracking({ jobId: trackedJob.id, token })).unwrap();
            } else {
                await dispatch(createJobTracking({ jobId: job.id, token })).unwrap();
            }
        } catch (error) {
            console.error('Failed to toggle bookmark:', error);
        } finally {
            setIsBookmarking(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl border border-gray-100 p-6 flex flex-col md:flex-row gap-6 hover:shadow-lg transition-shadow group relative"
        >
            {/* Bookmark Icon */}
            <button
                onClick={handleBookmarkClick}
                disabled={isBookmarking}
                className={`absolute top-6 right-6 flex items-center justify-center transition-all disabled:opacity-50 ${isBookmarked ? 'text-[#059669]' : 'text-gray-300 hover:text-[#059669]'}`}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
            >
                <Bookmark
                    size={24}
                    fill={isBookmarked ? "#059669" : "none"}
                    className={isBookmarked ? 'text-[#059669]' : ''}
                />
            </button>

            {/* Logo Section */}
            <div className="shrink-0">
                <div className="w-16 h-16 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-3 shadow-sm">
                    {companyLogo ? (
                        <img src={companyLogo} alt={companyName} className="w-full h-full object-contain" />
                    ) : (
                        <Building2 className="w-8 h-8 text-gray-300" />
                    )}
                </div>
            </div>

            {/* Content Section */}
            <div className="flex-1">
                {/* Header */}
                <div className="mb-2 pr-8">
                    <h3 className="text-xl font-bold text-gray-900 mb-1">{job.role}</h3>
                    <p className="text-gray-500 font-medium text-sm flex items-center gap-2">
                        In <span className="text-gray-900">{companyName}</span>
                        {job.location && <span className="w-1 h-1 bg-gray-300 rounded-full"></span>}
                        {job.location}
                    </p>
                </div>

                {/* Description (Truncated) */}
                <div className="mb-4">
                    <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">
                        {job.description || `As a ${job.role} at ${companyName}, you will play a key role in defining, building, and maintaining our core infrastructure. You will work closely with cross-functional teams to deliver high-quality solutions...`}
                    </p>
                </div>

                {/* Tags / Chips */}
                <div className="flex flex-wrap gap-3 mb-6">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                        <Building2 size={14} className="text-blue-500" />
                        On-site Mode
                    </div>
                    {job.location && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                            <MapPin size={14} className="text-blue-500" />
                            {job.location}
                        </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                        <Clock size={14} className="text-blue-500" />
                        Full Time
                    </div>
                </div>

                {/* Footer: Salary & Actions */}
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pt-4 border-t border-gray-50">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-green-50 rounded-full text-green-600">
                            <span className="text-lg font-bold">$</span>
                        </div>
                        <span className="text-lg font-bold text-gray-900">
                            {job.salary || "$1,50,000 - $3,25,000"}<span className="text-sm text-gray-400 font-normal">/yr</span>
                        </span>
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto">
                        <button className="flex-1 md:flex-none px-6 py-2.5 rounded-xl border border-pink-200 text-pink-600 font-bold text-sm hover:bg-pink-50 transition-colors flex items-center justify-center gap-2">
                            <Briefcase size={16} />
                            Cover Letter
                        </button>
                        <button className="flex-1 md:flex-none px-6 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold text-sm transition-colors shadow-lg shadow-orange-100 flex items-center justify-center gap-2">
                            Apply Now <ExternalLinkIcon size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

const CompanyJobsTab: React.FC<CompanyJobsTabProps> = ({ jobs, companyName, logoUrl }) => {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredJobs = jobs.filter(job =>
        job.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.location?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            {/* Search Bar */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-2">
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Search by job title"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-transparent outline-none text-gray-700 placeholder-gray-400 font-medium"
                    />
                </div>
            </div>

            {/* Jobs List */}
            <div className="space-y-4">
                {filteredJobs.length > 0 ? (
                    filteredJobs.map((job) => (
                        <CompanyJobCard
                            key={job.id}
                            job={job}
                            companyName={companyName}
                            companyLogo={logoUrl}
                        />
                    ))
                ) : (
                    <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 border-dashed">
                        <p className="text-gray-500 font-medium">No jobs found matching "{searchQuery}"</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CompanyJobsTab;
