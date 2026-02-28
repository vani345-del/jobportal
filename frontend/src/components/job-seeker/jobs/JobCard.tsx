import {
    MapPin,
    Bookmark,
    Star,
    ChevronRight,
    Building2,
    ExternalLink,
    GraduationCap,
    Wallet
} from "lucide-react";
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../store';
import {
    createJobTracking,
    deleteJobTracking,
    selectMyJobs
} from '../../../store/slices/myJobsSlice';
import {
    setAutoPopulatedJobDetails,
    setEntryPointSource,
} from '../../../store/slices/cover-letters/wizardSlice';

interface JobCardProps {
    job: any;
    onBookmarkChange?: () => void;
    onApply?: (job: any) => void;
    onShowToast?: (message: string, type: 'success' | 'error') => void;
}

export default function JobCard({ job, onBookmarkChange, onApply, onShowToast }: JobCardProps) {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const myJobs = useSelector(selectMyJobs);
    const { getToken } = useAuth();
    const [isBookmarking, setIsBookmarking] = useState(false);

    // Support both camelCase (from backend) and snake_case (legacy)
    const jobTitle = job.jobTitle || job.job_title || "Product Designer";
    const companyName = job.company?.companyName || job.company?.company_name || job.companyName || job.company?.company_name || "Google.Inc";

    // Check if job is bookmarked
    // Enhanced check: try ID first, then title + company as fallback
    const trackedJob = myJobs.find(j =>
        (j.id === job.id && j.userId) ||
        (j.jobTitle === jobTitle && j.companyName === companyName)
    );
    const isBookmarked = trackedJob?.saved || false;

    const timeAgo = (dateStr?: string) => {
        if (!dateStr) return '1 Days ago';
        const date = new Date(dateStr);
        const diff = Date.now() - date.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (days <= 0) return 'Today';
        return `${days} Days ago`;
    };

    const rating = 3.9;
    const reviewsCount = '22.k';

    // Handle bookmark toggle
    const handleBookmarkClick = async (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent card navigation

        if (isBookmarking) return;
        setIsBookmarking(true);

        try {
            const token = await getToken({ template: 'careerpanda' });
            if (!token) {
                onShowToast?.('Authentication required to save jobs', 'error');
                return;
            }

            if (isBookmarked && trackedJob) {
                await dispatch(deleteJobTracking({ jobId: trackedJob.id, token })).unwrap();
                onShowToast?.('Job removed from saved', 'success');
            } else {
                await dispatch(createJobTracking({ jobId: job.id, token })).unwrap();
                onShowToast?.('Job saved successfully!', 'success');
            }
            onBookmarkChange?.();
        } catch (error: any) {
            console.error('Failed to toggle bookmark:', error);
            onShowToast?.(error?.message || 'Failed to update bookmark', 'error');
        } finally {
            setIsBookmarking(false);
        }
    };

    // Handle Apply Now click
    const handleApplyClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onApply) {
            onApply(job);
        } else if (job.jobLink || job.job_link) {
            window.open(job.jobLink || job.job_link, '_blank', 'noopener,noreferrer');
        }
    };

    // Handle Cover Letter click - Context Entry Point (Scenario 1)
    const handleCoverLetterClick = (e: React.MouseEvent) => {
        e.stopPropagation();

        // Extract job details from job object with fallbacks
        let companyName = job.company?.companyName || job.company?.company_name || job.companyName || '';

        // If still empty, try to extract from job description
        if (!companyName && (job.jobDescription || job.job_description)) {
            const description = job.jobDescription || job.job_description;
            const lines = description.split('\n');
            if (lines.length > 0) {
                companyName = lines[0].trim();
            }
        }

        // Extract job details from job object
        const jobDetailsToPopulate = {
            job_title: jobTitle,
            company_name: companyName,
            job_description: job.jobDescription || job.job_description || ''
        };

        console.log('📋 Cover letter details from JobCard:', jobDetailsToPopulate);

        // Dispatch Redux actions to set entry point and auto-populated details
        dispatch(setAutoPopulatedJobDetails(jobDetailsToPopulate));
        dispatch(setEntryPointSource('context'));

        // Navigate to template selection (start of the flow)
        navigate('/cover-letters/templates');
    };

    // Handle card click for navigation
    const handleCardClick = (e: React.MouseEvent) => {
        // Don't navigate if clicking on buttons or links
        const target = e.target as HTMLElement;
        if (target.closest('button') || target.closest('a')) {
            return;
        }
        navigate(`/jobs/${job.id}`);
    };

    // Handle keyboard navigation
    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(`/jobs/${job.id}`);
        }
    };

    // Support both camelCase (from backend) and snake_case (legacy)
    const logoUrl = job.company?.logoUrl || job.company?.logo_url;
    const postDate = job.postDate || job.post_date;
    const city = job.city;
    const state = job.state;
    const location = [city, state].filter(Boolean).join(', ') || 'New York, NY';
    const jobWorkMode = job.jobWorkMode || job.job_work_mode || 'Full-Time • Onsite';
    const experienceYears = job.experienceYears || job.experience_years;
    const salaryMin = job.salaryMin || job.salary_min;
    const salaryMax = job.salaryMax || job.salary_max;
    const salaryCurrency = job.salaryCurrency || job.salary_currency || '$';

    return (
        <div
            className="bg-white rounded-[1.5rem] border border-gray-100 p-6 hover:shadow-lg transition-all duration-300 group cursor-pointer"
            onClick={handleCardClick}
            onKeyPress={handleKeyPress}
            role="button"
            tabIndex={0}
            aria-label={`View details for ${jobTitle} at ${companyName}`}
        >

            {/* --- LEFT SECTION: JOB DETAILS --- */}
            <div className="flex-1 flex flex-col">
                {/* 1. Header Row (Logo + Title + Time) */}
                <div className="flex gap-4 items-start mb-2">
                    <div className="w-14 h-14 bg-white flex items-center justify-center p-0.5 shrink-0">
                        {logoUrl ? (
                            <img src={logoUrl} alt={companyName} className="w-full h-full object-contain" />
                        ) : (
                            <div className="w-full h-full bg-[#EA4335] rounded-full flex items-center justify-center text-white font-black text-xl italic shadow-inner">G</div>
                        )}
                    </div>
                    <div className="flex-1 pt-0.5">
                        <div className="flex items-center gap-2">
                            <h3 className="font-bold text-[#111827] text-base sm:text-lg leading-tight">
                                {jobTitle}
                            </h3>
                            <span className="bg-[#DCFCE7] text-[#059669] text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap">
                                {timeAgo(postDate)}
                            </span>
                        </div>
                        <div className="text-gray-500 text-[13px] font-medium mt-1 flex items-center gap-1.5 leading-none">
                            <span className="font-bold text-gray-700">{companyName}</span>
                            <span className="text-gray-300">/</span>
                            <span>Design</span>
                            <span className="text-gray-300">•</span>
                            <span>User Experience</span>
                        </div>
                        {/* Ratings */}
                        <div className="flex items-center gap-1.5 mt-2 leading-none">
                            <Star size={13} className="text-[#059669] fill-[#059669]" />
                            <span className="text-[13px] font-bold text-gray-700">{rating} ({reviewsCount} reviews)</span>
                        </div>
                    </div>
                </div>

                {/* 2. Divider */}
                <hr className="border-gray-50 my-5" />

                {/* 3. Metadata Grid (2 Rows x 2 Columns) */}
                <div className="grid grid-cols-2 gap-y-3 mb-5">
                    {/* Row 1, Col 1 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px]">
                        <Building2 size={16} className="text-[#3B82F6]" />
                        <span>{jobWorkMode}</span>
                    </div>
                    {/* Row 1, Col 2 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px]">
                        <MapPin size={16} className="text-[#3B82F6]" />
                        <span>{location}</span>
                    </div>
                    {/* Row 2, Col 1 */}
                    <div className="flex items-center">
                        <div className="bg-[#DBEAFE] text-[#2563EB] px-3 py-1 rounded-full flex items-center gap-1.5 text-[11px] font-bold">
                            <GraduationCap size={15} />
                            <span>{experienceYears ? `${experienceYears}+ year${experienceYears > 1 ? 's' : ''} of Experience` : '1+ year of Experience'}</span>
                        </div>
                    </div>
                    {/* Row 2, Col 2 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px]">
                        <Wallet size={16} className="text-[#3B82F6]" />
                        <span>
                            {salaryMin && salaryMax
                                ? `${salaryCurrency}${Math.round(salaryMin / 1000)}k - ${salaryCurrency}${Math.round(salaryMax / 1000)}k`
                                : salaryMax
                                    ? `Up to ${salaryCurrency}${Math.round(salaryMax / 1000)}k`
                                    : '$200k - $500k'
                            }
                        </span>
                    </div>
                </div>

                {/* 4. Footer Row (Applicants + Actions in one line) */}
                <div className="flex items-center justify-between mt-auto">
                    <span className="text-gray-400 text-[12px] font-semibold whitespace-nowrap">200+ Applicants</span>

                    <div className="flex items-center gap-2 sm:gap-3 overflow-hidden flex-nowrap">
                        <button
                            onClick={handleBookmarkClick}
                            disabled={isBookmarking}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 disabled:opacity-50 ${isBookmarked ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100'}`}
                            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                        >
                            <Bookmark
                                size={16}
                                fill={isBookmarked ? "#059669" : "none"}
                                className={isBookmarked ? 'text-emerald-600' : ''}
                            />
                        </button>
                        <button
                            onClick={handleCoverLetterClick}
                            className="h-9 px-3 sm:px-4 rounded-xl border border-[#059669] text-[#059669] text-xs font-bold flex items-center gap-1.5 hover:bg-green-50 transition-all whitespace-nowrap shrink-0"
                        >
                            <ChevronRight size={14} className="rotate-[-45deg]" />
                            Cover Letter
                        </button>
                        <button
                            onClick={handleApplyClick}
                            className="h-9 px-4 sm:px-5 rounded-xl bg-[#059669] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#047857] transition-all shadow-sm whitespace-nowrap shrink-0"
                        >
                            Apply Now!
                            <ExternalLink size={14} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
