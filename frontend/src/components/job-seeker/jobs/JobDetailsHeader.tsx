import { useState } from 'react';
import { MapPin, ExternalLink, FileText, Bookmark, Star } from 'lucide-react';
import { normalizeLogoUrl } from '../../../lib/logoUrl';
import { formatRelativeTime } from '../../../lib/dateTime';

interface JobDetailsHeaderProps {
    job: any;
    onApply: () => void;
    onCoverLetter: () => void;
    onCreateAIResume?: () => void;
    onBookmark: () => void;
    isBookmarked: boolean;
    isCoverLetterLoading?: boolean;
    jobStatus?: 'saved' | 'applied' | 'interviewed' | 'offered' | 'rejected' | null;
    optimizedResumeId?: number | null;
    coverLetterId?: number | null;
}

export default function JobDetailsHeader({
    job,
    onApply,
    onCoverLetter,
    onCreateAIResume,
    onBookmark,
    isBookmarked,
    isCoverLetterLoading = false,
    jobStatus,
    optimizedResumeId,
    coverLetterId
}: JobDetailsHeaderProps) {
    const [logoFailed, setLogoFailed] = useState(false);
    const timeAgo = (dateStr?: string | Date | number) =>
        formatRelativeTime(dateStr, { style: 'short', fallback: '1d ago' });

    // Format location
    const location = [job.city, job.state, job.country]
        .filter(Boolean)
        .join(', ') || 'Location not specified';

    // Company logo fallback
    const companyInitial = (job.company?.company_name || 'C')[0].toUpperCase();
    const companyLogo = normalizeLogoUrl(job.company?.logo_url || job.company?.logoUrl || job.companyLogoUrl || job.company_logo_url);

    // Get status badge configuration
    const getStatusBadge = () => {
        if (!jobStatus) return null;

        const statusConfig = {
            offered: { label: 'Offered', color: 'bg-purple-100 text-purple-700 border-purple-200' },
            rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200' },
            interviewed: { label: 'Interview Stage', color: 'bg-blue-100 text-blue-700 border-blue-200' },
            applied: { label: 'Applied', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
            saved: { label: 'Saved', color: 'bg-green-100 text-green-700 border-green-200' },
        };

        const config = statusConfig[jobStatus];
        if (!config) return null;

        return (
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${config.color}`}>
                {config.label}
            </span>
        );
    };

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-4 sm:p-6">
            <div className="flex flex-col gap-4">
                {/* Top row: Logo + Job Title + Company */}
                <div className="flex gap-3 sm:gap-4 items-start">
                    {/* Company Logo */}
                    <div className="w-14 h-14 sm:w-20 sm:h-20 bg-white flex items-center justify-center p-1 shrink-0 rounded-lg shadow-sm border border-gray-100">
                        {companyLogo && !logoFailed ? (
                            <img
                                src={companyLogo}
                                alt={job.company.company_name}
                                className="w-full h-full object-contain"
                                onError={() => setLogoFailed(true)}
                            />
                        ) : (
                            <div className="w-full h-full bg-[#3B82F6] rounded-lg flex items-center justify-center text-white font-black text-xl sm:text-2xl shadow-inner">
                                {companyInitial}
                            </div>
                        )}
                    </div>

                    {/* Job Title and Company */}
                    <div className="flex-1 min-w-0">
                        <h1 className="font-bold text-gray-900 text-lg sm:text-2xl leading-tight mb-1">
                            {job.job_title}
                        </h1>
                        <a
                            href={job.company?.website || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-gray-700 font-semibold text-sm sm:text-base hover:text-[#059669] transition-colors"
                        >
                            {job.company?.company_name || 'Company'}
                        </a>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                            {/* Location Badge */}
                            <div className="flex items-center gap-1 text-gray-600 text-xs sm:text-sm">
                                <MapPin size={14} className="text-[#3B82F6] shrink-0" />
                                <span className="font-medium truncate max-w-[180px] sm:max-w-none">{location}</span>
                            </div>
                            {/* Posted Date Badge */}
                            <span className="bg-[#DCFCE7] text-[#059669] text-xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap">
                                {timeAgo(job.post_date)}
                            </span>
                            {/* Status Badge */}
                            {getStatusBadge()}
                        </div>
                    </div>
                </div>

                {/* Action Buttons — full width row on mobile */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <button
                        onClick={onBookmark}
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${isBookmarked ? 'bg-[#059669] text-white hover:bg-[#047857]' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100'}`}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                    >
                        <Bookmark size={16} className={isBookmarked ? 'fill-white' : ''} />
                    </button>
                    {onCreateAIResume && (
                        <button
                            onClick={onCreateAIResume}
                            className="h-9 sm:h-10 px-3 sm:px-5 rounded-xl border border-[#8B5CF6] text-[#8B5CF6] text-xs sm:text-sm font-bold flex items-center gap-1.5 hover:bg-purple-50 transition-all whitespace-nowrap shrink-0"
                        >
                            <Star size={14} className="fill-[#8B5CF6]" />
                            {optimizedResumeId ? 'Check Resume' : 'Tailor Resume'}
                        </button>
                    )}
                    <button
                        onClick={onCoverLetter}
                        disabled={isCoverLetterLoading}
                        className={`h-9 sm:h-10 px-3 sm:px-5 rounded-xl border border-[#059669] text-[#059669] text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${isCoverLetterLoading ? 'opacity-70 cursor-wait' : 'hover:bg-green-50'}`}
                    >
                        {isCoverLetterLoading ? (
                            <span className="inline-flex items-center gap-1.5">
                                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#059669] border-t-transparent" />
                                Opening...
                            </span>
                        ) : (
                            <>
                                <FileText size={14} />
                                <span>{coverLetterId ? 'Check Cover Letter' : 'Cover Letter'}</span>
                            </>
                        )}
                    </button>
                    <button
                        onClick={onApply}
                        disabled={!job.job_link}
                        className={`h-9 sm:h-10 px-4 sm:px-6 rounded-xl text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm ${job.job_link
                            ? 'bg-[#059669] hover:bg-[#047857]'
                            : 'bg-gray-300 cursor-not-allowed'
                            }`}
                    >
                        Apply Now
                        <ExternalLink size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}
