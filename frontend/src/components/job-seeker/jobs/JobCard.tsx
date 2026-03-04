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
    Wallet
} from "lucide-react";
import type { AppDispatch } from "../../../store";
import { saveJob, unsaveJob } from "../../../store/slices/jobsSlice";
import { fetchMyJobs, selectMyJobs } from "../../../store/slices/myJobsSlice";

interface JobCardProps {
    job: any;
}

export default function JobCard({ job }: JobCardProps) {
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const myJobs = useSelector(selectMyJobs);

    // Determine if job is already saved: check myJobs (cp.jobs) by apiJobId, jobLink, or title+company
    const rawCompanyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || '')
        : (job.company || '');
    const jobApiId = job.api_job_id || job.apiJobId || '';
    const jobLink = job.job_link || job.jobLink || '';
    const jobTitle = job.role || job.job_title || job.jobTitle || '';

    const isAlreadySaved = !!job.saved || myJobs.some(j => {
        // Match by apiJobId (most reliable)
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        // Match by jobLink
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        // Fallback: match by title + company
        if (j.jobTitle === jobTitle && j.companyName === rawCompanyName) return true;
        return false;
    });

    const [isSaved, setIsSaved] = useState<boolean>(isAlreadySaved);
    const [isSaving, setIsSaving] = useState(false);

    // Keep isSaved in sync when myJobs loads/changes (e.g. after page refresh)
    useEffect(() => {
        setIsSaved(isAlreadySaved);
    }, [isAlreadySaved]);

    // Real ATS score from SP matchScore (0-100); fallback to 0 if not available
    const score = typeof job.matchScore === 'number' ? Math.round(job.matchScore) : 0;
    const hasScore = typeof job.matchScore === 'number' && job.matchScore > 0;

    // Match band from SP: "Great Match", "Good Match", "Average", etc.
    const matchBand = job.matchBand || (score >= 80 ? 'Great Match' : score >= 60 ? 'Good Match' : score > 0 ? 'Fair Match' : '');

    // ATS card color based on score
    const isGoodMatch = score >= 60;
    const atsCardBg = score >= 80 ? 'bg-[#DCFCE7]' : score >= 60 ? 'bg-[#FEF9C3]' : score > 0 ? 'bg-gray-100' : 'bg-gray-50';
    const atsStrokeColor = score >= 80 ? '#059669' : score >= 60 ? '#CA8A04' : score > 0 ? '#6B7280' : '#D1D5DB';
    const atsTextColor = score >= 80 ? 'text-[#059669]' : score >= 60 ? 'text-[#CA8A04]' : 'text-gray-500';

    // Circular Progress for Score values
    const radius = 20;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;

    const timeAgo = (dateStr?: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const diff = Date.now() - date.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (days <= 0) return 'Today';
        if (days === 1) return '1d ago';
        return `${days}d ago`;
    };

    // Safely extract company name and logo
    const companyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || 'Company')
        : (job.company || 'Company');

    const companyLogo = job.logo || (typeof job.company === 'object' ? (job.company?.logoUrl || job.company?.logo_url) : '') || job.companyLogoUrl || '';
    const companyInitial = companyName[0]?.toUpperCase() || 'C';

    // Real data from SP
    const industry = job.industry || '';
    const jobDomain = job.jobDomain || '';
    const sponsorship = job.sponsorship;
    const workAuth = job.workAuthorization || '';

    // Sponsorship display logic
    const showH1b = sponsorship === true || sponsorship === 'Yes' || sponsorship === 'yes' ||
        (typeof workAuth === 'string' && workAuth.toLowerCase().includes('h1b'));

    const handleSaveToggle = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const numericId = Number(job._rawId || job.id);
        if (!numericId || isSaving) return;
        setIsSaving(true);
        try {
            const token = await getToken({ template: 'careerpanda' });
            if (!token) return;
            if (isSaved) {
                await dispatch(unsaveJob({ jobId: numericId, token })).unwrap();
            } else {
                await dispatch(saveJob({ jobId: numericId, token })).unwrap();
            }
            setIsSaved(!isSaved);
            // Refresh myJobs so the My Jobs page stays in sync
            dispatch(fetchMyJobs({ token }));
        } catch {
            // revert nothing — keep current state
        } finally {
            setIsSaving(false);
        }
    };

    const handleApply = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (job.jobLink) {
            window.open(job.jobLink, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6 sm:p-7 flex flex-col md:flex-row gap-8 hover:shadow-lg transition-all duration-300 group">

            {/* --- LEFT SECTION: JOB DETAILS --- */}
            <div className="flex-1 flex flex-col">
                {/* 1. Header Row (Logo + Title + Time) */}
                <div className="flex gap-4 items-start mb-2">
                    <div className="w-16 h-16 bg-white flex items-center justify-center p-0.5 shrink-0">
                        {companyLogo ? (
                            <img
                                src={companyLogo}
                                alt={companyName}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                    // Fallback to initial if image fails to load
                                    (e.target as HTMLImageElement).style.display = 'none';
                                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                                }}
                            />
                        ) : null}
                        <div className={`w-full h-full bg-[#EA4335] rounded-[0.75rem] flex items-center justify-center text-white font-black text-2xl italic shadow-inner ${companyLogo ? 'hidden' : ''}`}>
                            {companyInitial}
                        </div>
                    </div>
                    <div className="flex-1 pt-1">
                        <div className="flex items-center gap-3">
                            <h3 className="font-bold text-[#111827] text-lg sm:text-xl leading-tight">
                                {job.role || "Untitled Role"}
                            </h3>
                            {job.posted && (
                                <span className="bg-[#DCFCE7] text-[#059669] text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                                    {timeAgo(job.posted)}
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
                    {/* Row 1, Col 1 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                        <Building2 size={16} className="text-[#3B82F6]" />
                        <span>{typeof job.type === 'string' ? job.type : '—'}</span>
                    </div>
                    {/* Row 1, Col 2 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                        <MapPin size={16} className="text-[#3B82F6]" />
                        <span>{typeof job.location === 'string' && job.location ? job.location : 'Remote'}</span>
                    </div>
                    {/* Row 2, Col 1 */}
                    <div className="flex items-center">
                        <div className="bg-[#DBEAFE] text-[#2563EB] px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[11px] sm:text-xs font-bold">
                            <GraduationCap size={16} />
                            <span>{typeof job.experience === 'string' ? job.experience : 'Not specified'}</span>
                        </div>
                    </div>
                    {/* Row 2, Col 2 */}
                    <div className="flex items-center gap-2 text-gray-600 font-semibold text-[13px] sm:text-sm">
                        <Wallet size={16} className="text-[#3B82F6]" />
                        <span>{typeof job.salary === 'string' ? job.salary : 'Competitive'}</span>
                    </div>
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
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${isSaved ? 'bg-[#059669] text-white hover:bg-[#047857]' : 'bg-blue-50 text-[#1e293b] hover:bg-blue-100'
                                }`}
                        >
                            <Bookmark size={16} className={isSaved ? 'fill-white' : ''} />
                        </button>
                        <button className="h-9 px-3 sm:px-4 rounded-lg border border-[#059669] text-[#059669] text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 hover:bg-green-50 transition-all whitespace-nowrap shrink-0 shadow-sm">
                            <ChevronRight size={14} className="rotate-[-45deg]" />
                            Cover Letter
                        </button>
                        <button
                            onClick={handleApply}
                            className="h-9 px-4 sm:px-5 rounded-lg bg-[#059669] text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 hover:bg-[#047857] transition-all shadow-sm whitespace-nowrap shrink-0"
                        >
                            Apply Now!
                            <ExternalLink size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* --- RIGHT SECTION: REAL ATS SCORE CARD --- */}
            <div className={`w-full md:w-[150px] ${atsCardBg} rounded-[1.25rem] flex flex-col items-center justify-center p-5 text-center shrink-0 border border-green-50 self-stretch`}>
                <p className="text-xs font-bold text-black/80 mb-3 uppercase tracking-wider">ATS Score</p>

                <div className="relative w-16 h-16 flex items-center justify-center mb-3">
                    <svg className="w-full h-full transform -rotate-90 drop-shadow-sm" viewBox="0 0 50 50">
                        <circle
                            cx="25"
                            cy="25"
                            r={radius}
                            stroke="white"
                            strokeWidth="3"
                            fill="transparent"
                        />
                        <circle
                            cx="25"
                            cy="25"
                            r={radius}
                            stroke={atsStrokeColor}
                            strokeWidth="5"
                            fill="transparent"
                            strokeDasharray={circumference}
                            strokeDashoffset={offset}
                            strokeLinecap="round"
                        />
                    </svg>
                    <span className="absolute text-lg sm:text-xl font-black text-[#111827]">
                        {hasScore ? `${score}%` : '—'}
                    </span>
                </div>

                {matchBand && (
                    <p className={`${atsTextColor} text-xs font-extrabold mb-4 pb-2 border-b border-black/5`}>{matchBand}</p>
                )}

                {showH1b && (
                    <div className="flex items-center gap-1.5 text-gray-700 text-[11px] font-bold bg-white/50 px-2 py-1.5 rounded-md">
                        <Check size={14} className="text-[#059669]" />
                        <span className="whitespace-nowrap">H1B sponsor likely</span>
                    </div>
                )}
            </div>
        </div>
    );
}
