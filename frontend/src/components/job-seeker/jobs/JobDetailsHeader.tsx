import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, ExternalLink, FileText, Bookmark, Star } from 'lucide-react';
import { normalizeLogoUrl } from '../../../lib/logoUrl';

interface JobDetailsHeaderProps {
    job: any;
    onApply: () => void;
    onCoverLetter: () => void;
    onCreateAIResume?: () => void;
    onBookmark: () => void;
    isBookmarked: boolean;
    isCoverLetterLoading?: boolean;
    jobStatus?: 'saved' | 'applied' | 'interviewed' | 'offered' | 'rejected' | null;
    existingResumeId?: number | null;
    existingCoverLetterId?: number | null;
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
    existingResumeId,
    existingCoverLetterId,
}: JobDetailsHeaderProps) {
    const [logoFailed, setLogoFailed] = useState(false);
    const navigate = useNavigate();
    // Calculate time ago
    const timeAgo = (dateStr?: string | Date | number) => {
        if (!dateStr) return '1d ago';
        let date = new Date(dateStr);
        if (typeof dateStr === 'string' && !isNaN(Number(dateStr))) {
            date = new Date(Number(dateStr));
        } else if (typeof dateStr === 'number') {
            date = new Date(dateStr);
        }

        if (isNaN(date.getTime())) return 'Recently posted';
        const diff = Math.max(0, Date.now() - date.getTime());
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (isNaN(days)) return 'Recently posted';
        if (days <= 0) return 'Today';
        if (days === 1) return '1d ago';
        if (days < 7) return `${days}d ago`;
        const weeks = Math.floor(days / 7);
        if (weeks < 5) return `${weeks}w ago`;
        const months = Math.floor(days / 30);
        if (months < 1) return `${weeks}w ago`;
        return `${months}mo ago`;
    };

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
            <span className={`px-3 py-1 rounded-full tenxt-xs font-bold border ${config.color}`}>
                {config.label}
            </span>
        );
    };

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
            <div className="flex flex-col md:flex-row gap-6">
                {/* Left section: Logo and job info */}
                <div className="flex-1">
                    <div className="flex gap-4 items-start mb-4">
                        {/* Company Logo */}
                        <div className="w-20 h-20 bg-white flex items-center justify-center p-1 shrink-0 rounded-lg shadow-sm">
                            {companyLogo && !logoFailed ? (
                                <img
                                    src={companyLogo}
                                    alt={job.company.company_name}
                                    className="w-full h-full object-contain"
                                    onError={() => setLogoFailed(true)}
                                />
                            ) : (
                                <div className="w-full h-full bg-[#3B82F6] rounded-lg flex items-center justify-center text-white font-black text-2xl shadow-inner">
                                    {companyInitial}
                                </div>
                            )}
                        </div>

                        {/* Job Title and Company */}
                        <div className="flex-1">
                            <h1 className="font-bold text-gray-900 text-xl sm:text-2xl leading-tight mb-2">
                                {job.job_title}
                            </h1>
                            <a
                                href={job.company?.website || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-gray-700 font-semibold text-base hover:text-[#059669] transition-colors"
                            >
                                {job.company?.company_name || 'Company'}
                            </a>
                            <div className="flex flex-wrap items-center gap-3 mt-3">
                                {/* Location Badge */}
                                <div className="flex items-center gap-1.5 text-gray-600 text-sm">
                                    <MapPin size={16} className="text-[#3B82F6]" />
                                    <span className="font-medium">{location}</span>
                                </div>
                                {/* Posted Date Badge */}
                                <span className="bg-[#DCFCE7] text-[#059669] text-xs font-bold px-3 py-1 rounded-full">
                                    {timeAgo(job.post_date)}
                                </span>
                                {/* Status Badge */}
                                {getStatusBadge()}
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-3 mt-4">
                        <button
                            onClick={onBookmark}
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${isBookmarked ? 'bg-[#059669] text-white hover:bg-[#047857]' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100'}`}
                            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                        >
                            <Bookmark
                                size={16}
                                className={isBookmarked ? 'fill-white' : ''}
                            />
                        </button>
                        {onCreateAIResume && (
                            <button
                                onClick={existingResumeId ? () => navigate(`/resume-builder/editor/${existingResumeId}`) : onCreateAIResume}
                                className={`h-10 px-5 rounded-xl border text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all ${existingResumeId
                                    ? 'border-emerald-500 text-emerald-600 hover:bg-emerald-50'
                                    : 'border-[#8B5CF6] text-[#8B5CF6] hover:bg-purple-50'
                                    }`}
                            >
                                {existingResumeId ? (
                                    <><FileText size={16} /> Check Resume</>
                                ) : (
                                    <><Star size={16} className="fill-[#8B5CF6]" /> Tailor Resume</>
                                )}
                            </button>
                        )}
                        <button
                            onClick={existingCoverLetterId ? () => navigate(`/cover-letters/editor/${existingCoverLetterId}`) : onCoverLetter}
                            disabled={isCoverLetterLoading && !existingCoverLetterId}
                            className={`h-10 px-5 rounded-xl border text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all ${existingCoverLetterId
                                ? 'border-emerald-500 text-emerald-600 hover:bg-emerald-50'
                                : `border-[#059669] text-[#059669] ${isCoverLetterLoading ? 'opacity-70 cursor-wait' : 'hover:bg-green-50'}`
                                }`}
                        >
                            {existingCoverLetterId ? (
                                <><FileText size={16} /> View Cover Letter</>
                            ) : isCoverLetterLoading ? (
                                <span className="inline-flex items-center gap-2">
                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#059669] border-t-transparent" />
                                    Opening...
                                </span>
                            ) : (
                                <><FileText size={16} /> Cover Letter</>
                            )}
                        </button>
                        <button
                            onClick={onApply}
                            disabled={!job.job_link}
                            className={`h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all shadow-sm ${job.job_link
                                ? 'bg-[#059669] hover:bg-[#047857]'
                                : 'bg-gray-300 cursor-not-allowed'
                                }`}
                        >
                            Apply Now
                            <ExternalLink size={16} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
