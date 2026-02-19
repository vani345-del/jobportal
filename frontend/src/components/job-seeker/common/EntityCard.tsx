
import {
    Bookmark,
    MapPin,
    Briefcase,
    ArrowRight,
    Users
} from "lucide-react";
import type { Company } from "../../../store/slices/companiesSlice";

// We can import the Job interface from the old component for now, or redefine it here 
// to avoid circular dependency if we delete the old one.
// Let's redefine it to be self-contained.
export interface Job {
    id: string;
    role: string;
    company: string;
    logo: string;
    location: string;
    type: string;
    salary: string;
    experience?: string; // Optional as not all jobs might have it
    posted: string;
    tags?: string[]; // Optional
    featured?: boolean;
}

type EntityCardProps =
    | { type: 'company'; data: Company; layout?: 'row' | 'column' }
    | { type: 'job'; data: Job; layout?: 'row' | 'column' };

export default function EntityCard({ type, data, layout = 'row' }: EntityCardProps) {
    // Helper to get common fields safely
    const isCompany = type === 'company';
    const isJob = type === 'job';

    // Cast data for specific access
    const companyData = isCompany ? (data as Company) : null;
    const jobData = isJob ? (data as Job) : null;

    const featured = isCompany ? companyData?.featured : jobData?.featured;
    const logo = isCompany ? companyData?.logo_url : jobData?.logo;
    const name = isCompany ? companyData?.company_name : jobData?.role;

    // For subtitle: Job uses "Company Name • Design...", Company uses "Industry • Type"

    // Company Card Layout
    if (isCompany && companyData) {
        // Design for Featured Companies (Keep existing)
        if (featured) {
            return (
                <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all h-full flex flex-col">
                    {/* Header: Logo & Status */}
                    <div className="flex justify-between items-start mb-3">
                        <div className="h-12 w-12 border border-gray-100 rounded-xl flex items-center justify-center p-2">
                            {logo ? (
                                <img src={logo} alt={name} className="h-full w-full object-contain" />
                            ) : (
                                <Briefcase className="w-6 h-6 text-gray-400" />
                            )}
                        </div>
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full uppercase tracking-wider border border-green-100">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                            Actively Hiring
                        </span>
                    </div>

                    {/* Company Info */}
                    <div className="mb-4">
                        <h3 className="text-lg font-bold text-gray-900 mb-0.5 leading-tight">{name}</h3>
                        <p className="text-xs text-gray-500 font-medium mb-3">{companyData.industry} • {companyData.company_type || 'Technology'}</p>

                        <div className="flex flex-wrap gap-2 mt-1">
                            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                                <MapPin size={10} className="text-blue-500" />
                                12 Locations
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                                <Users size={10} className="text-blue-500" />
                                {companyData.company_size?.toLocaleString() || '100+'} Employees
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                                <Briefcase size={10} className="text-blue-500" />
                                50+ Benefits
                            </div>
                        </div>
                    </div>

                    {/* Job Stats */}
                    <div className="flex-1 border-t border-gray-50 pt-3 mt-1">
                        <div className="flex items-center gap-1.5 mb-2">
                            <Briefcase size={14} className="text-gray-400" />
                            <span className="text-xs font-bold text-gray-700">
                                {companyData.job_count || 0} Open Positions:
                            </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 mb-4">
                            {companyData.job_categories && companyData.job_categories.length > 0 ? (
                                companyData.job_categories.map((cat, idx) => (
                                    <span key={idx} className="text-[10px] font-medium text-[#059669] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#059669]/20">
                                        {cat.name} <span className="text-[#059669]/70">({cat.count})</span>
                                    </span>
                                ))
                            ) : (
                                <span className="text-[10px] text-gray-400 italic">Various roles available</span>
                            )}
                        </div>
                    </div>

                    {/* Action Button */}
                    <button
                        onClick={() => window.location.href = `/companies/${companyData.id}`}
                        className="w-full bg-[#059669] text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 mt-auto"
                    >
                        View Details <ArrowRight size={14} />
                    </button>
                </div>
            );
        }

        // Design for Regular Companies (New Design request)
        // Logo, Title, 3 lines of text (Plus Jakarta Sans, 14px, 18px line height), Website Link
        return (
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all h-full flex flex-col items-start text-left">
                {/* Logo */}
                <div className="h-14 w-14 border border-gray-100 rounded-xl flex items-center justify-center p-2 mb-4 bg-white shadow-sm">
                    {logo ? (
                        <img src={logo} alt={name} className="h-full w-full object-contain" />
                    ) : (
                        <Briefcase className="w-8 h-8 text-gray-400" />
                    )}
                </div>

                {/* Company Name */}
                <h3 className="text-xl font-bold text-gray-900 mb-1">{name}</h3>

                {/* Industry/Tags row */}
                <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-2">
                    {companyData.industry} • {companyData.company_type || 'Business'}
                </p>

                {/* Website Link */}
                {companyData.website && (
                    <a
                        href={companyData.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#059669] text-xs font-bold flex items-center gap-1 mb-4 hover:underline"
                    >
                        Website <ArrowRight size={12} className="-rotate-45" />
                    </a>
                )}

                {/* Description */}
                <p
                    className="text-gray-500 mb-6 line-clamp-3 flex-1"
                    style={{
                        fontFamily: '"Plus Jakarta Sans", sans-serif',
                        fontWeight: 500,
                        fontSize: '14px',
                        lineHeight: '18px',
                        letterSpacing: '0px'
                    }}
                >
                    {companyData.about_company ? companyData.about_company.replace(/<[^>]*>?/gm, '') : `${name} is a leading company in the ${companyData.industry} industry, known for innovation and excellence.`}
                </p>

                {/* View Details Button (Styled like Featured) */}
                <button
                    onClick={() => window.location.href = `/companies/${companyData.id}`}
                    className="w-full bg-[#059669] text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 mt-auto"
                >
                    View Details <ArrowRight size={14} />
                </button>
            </div>
        );
    }

    // Job Card Layout (Column / Vertical)
    if (isJob && jobData && layout === 'column') {
        return (
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all h-full flex flex-col group">
                <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-2 shadow-sm">
                        {logo ? (
                            <img src={logo} alt={name} className="w-full h-full object-contain" />
                        ) : (
                            <Briefcase className="w-6 h-6 text-gray-400" />
                        )}
                    </div>
                    {jobData.posted && (
                        <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2 py-1 rounded-full">{jobData.posted}</span>
                    )}
                </div>

                <div className="mb-4">
                    <h3 className="font-bold text-gray-900 text-lg mb-1 line-clamp-1" title={name}>{name}</h3>
                    <p className="text-sm text-gray-500 font-medium mb-3">{jobData.company}</p>

                    <div className="flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-600 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                            <MapPin size={10} className="text-gray-400" /> {jobData.location}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-600 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                            <Briefcase size={10} className="text-gray-400" /> {jobData.type}
                        </span>
                    </div>
                </div>

                <div className="mt-auto pt-4 border-t border-gray-50">
                    <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-bold text-gray-400 uppercase">Salary</span>
                        <span className="text-sm font-bold text-gray-900">{jobData.salary}</span>
                    </div>

                    <button className="w-full bg-white border border-[#059669] text-[#059669] hover:bg-[#059669] hover:text-white py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2">
                        Apply Now <ArrowRight size={14} />
                    </button>
                </div>
            </div>
        );
    }

    // Job Card Layout (Row / Horizontal - Default)
    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-md transition-all">
            {/* Top Row: Logo + Header */}
            <div className="flex justify-between items-start mb-6">
                <div className="flex gap-4 sm:gap-6">
                    <div className="w-14 h-14 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-2.5 shadow-sm">
                        {logo ? (
                            <img src={logo} alt={name} className="w-full h-full object-contain" />
                        ) : (
                            <Briefcase className="w-8 h-8 text-gray-400" />
                        )}
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900 text-xl sm:text-2xl mb-1">{name}</h3>

                        {/* Subtitle Logic */}
                        <p className="text-base text-gray-500 font-medium leading-relaxed">
                            {jobData?.company}
                            <span className="text-gray-300 mx-1.5">•</span>
                            <span className="text-gray-400 font-normal">Design • User Experience • Customer Experience</span>
                        </p>

                        {/* Extra Info under subtitle */}
                        <div className="flex items-center gap-1.5 text-xs text-[#059669] font-bold mt-2">
                            <span className="w-2 h-2 rounded-full bg-[#059669]"></span> 5 SPOT Available
                        </div>
                    </div>
                </div>

                {/* Right Side Badges */}
                <div className="flex flex-col items-end gap-2">
                    <span className="text-xs sm:text-sm text-[#059669] bg-[#ECFDF5] px-3 py-1.5 rounded-lg font-bold whitespace-nowrap">
                        {jobData?.posted}
                    </span>
                </div>
            </div>

            {/* Tags Row */}
            <div className="flex flex-wrap gap-2.5 mb-6 ml-0 sm:ml-[80px]">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <MapPin size={14} className="text-gray-400" />
                    {jobData?.location}
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <Briefcase size={14} className="text-gray-400" />
                    {jobData?.type}
                </div>
                <div className="hidden sm:flex items-center gap-2 text-xs sm:text-sm text-blue-600 bg-blue-50 px-3 py-2 rounded-lg border border-blue-100 font-bold">
                    <span className="w-4 h-4 rounded-full border border-blue-400 flex items-center justify-center text-[9px]">✓</span>
                    Top Match
                </div>
            </div>

            {/* Bottom Row / Actions */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between ml-0 sm:ml-[80px] gap-4 sm:gap-6 pt-2">
                <div>
                    <p className="text-[11px] text-gray-400 uppercase tracking-widest font-bold mb-1">TYPICAL SALARY RANGE</p>
                    <p className="text-base sm:text-lg font-bold text-gray-900">{jobData?.salary}</p>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button className="h-11 w-11 flex items-center justify-center rounded-xl border border-gray-200 text-gray-400 hover:text-[#059669] hover:border-[#059669] transition-colors shrink-0">
                        <Bookmark size={20} />
                    </button>
                    <button className="h-11 px-6 rounded-xl border border-[#059669] text-[#059669] text-sm font-bold hover:bg-[#ECFDF5] transition-colors whitespace-nowrap flex-1 sm:flex-none">
                        Cover Letter
                    </button>
                    <button className="h-11 px-8 rounded-xl bg-[#059669] text-white text-sm font-bold hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none">
                        Apply Now! <ArrowRight size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}
