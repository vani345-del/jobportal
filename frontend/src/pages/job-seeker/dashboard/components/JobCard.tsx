import { useNavigate } from 'react-router-dom';
import { MapPin, Briefcase, Star, Users } from 'lucide-react';
import type { DashboardJob } from '../types';
import { encodeId } from '../../../../utils/idEncoder';

function formatSalary(min?: number, max?: number): string | null {
    if (min == null && max == null) return null;
    const fmt = (v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}K` : `$${v}`);
    if (min != null && max != null) return `${fmt(min)} - ${fmt(max)}`;
    if (min != null) return `${fmt(min)}+`;
    return `Up to ${fmt(max!)}`;
}

export default function JobCard(props: DashboardJob) {
    const {
        id,
        title,
        company,
        companyLogo,
        location,
        employmentType,
        workMode,
        experienceRequired,
        salaryMin,
        salaryMax,
        applicantCount,
        rating,
    } = props;

    const navigate = useNavigate();
    const salary = formatSalary(salaryMin, salaryMax);
    const initial = company?.[0]?.toUpperCase() ?? 'C';

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/jobs/${encodeId(id)}`)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/jobs/${encodeId(id)}`);
                }
            }}
            className="bg-white rounded-2xl border border-gray-100 p-4 md:p-5 min-w-[260px] max-w-[300px] flex-shrink-0 snap-start cursor-pointer hover:shadow-md hover:-translate-y-1 transition-all group"
        >
            {/* Header: Logo + Title + Company + Rating */}
            <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden p-1">
                    {companyLogo ? (
                        <img
                            src={companyLogo}
                            alt={company}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                                (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                            }}
                        />
                    ) : null}
                    <span className={`text-sm font-bold text-gray-500 ${companyLogo ? 'hidden' : ''}`}>{initial}</span>
                </div>
                <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-gray-900 text-sm leading-tight truncate group-hover:text-[#059669] transition-colors">
                        {title}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs text-gray-500 truncate">{company}</span>
                        {rating != null && (
                            <span className="flex items-center gap-0.5 text-xs text-amber-500 shrink-0">
                                <Star size={12} className="fill-amber-400 text-amber-400" />
                                {rating.toFixed(1)}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Tags: Employment type + Work mode */}
            <div className="flex flex-wrap gap-1.5 mb-3">
                {employmentType && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px] font-medium">
                        <Briefcase size={11} />
                        {employmentType}
                    </span>
                )}
                {workMode && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 text-[11px] font-medium">
                        {workMode}
                    </span>
                )}
            </div>

            {/* Details: Location, Experience, Salary */}
            <div className="space-y-1.5 mb-3 text-xs text-gray-600">
                {location && (
                    <div className="flex items-center gap-1.5">
                        <MapPin size={13} className="text-gray-400 shrink-0" />
                        <span className="truncate">{location}</span>
                    </div>
                )}
                {experienceRequired && (
                    <div className="flex items-center gap-1.5">
                        <Briefcase size={13} className="text-gray-400 shrink-0" />
                        <span className="truncate">{experienceRequired}</span>
                    </div>
                )}
                {salary && (
                    <div className="font-semibold text-gray-800 text-xs">{salary}</div>
                )}
            </div>

            {/* Footer: Applicant count */}
            {applicantCount != null && (
                <div className="flex items-center gap-1 text-[11px] text-gray-400 pt-2 border-t border-gray-50">
                    <Users size={12} />
                    <span>{applicantCount} applicant{applicantCount !== 1 ? 's' : ''}</span>
                </div>
            )}
        </div>
    );
}
