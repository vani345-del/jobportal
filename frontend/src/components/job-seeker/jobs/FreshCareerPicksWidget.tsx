import { MapPin, Wallet } from 'lucide-react';
import CompanyLogo from '../../common/CompanyLogo';

interface FreshCareerPicksWidgetProps {
    jobs: any[];
    onJobClick: (jobId: number) => void;
}

export default function FreshCareerPicksWidget({
    jobs,
    onJobClick
}: FreshCareerPicksWidgetProps) {
    // Format salary
    const formatSalary = (job: any) => {
        const currency = job.salary_currency || '$';
        if (job.salary_min && job.salary_max) {
            return `${currency}${Math.round(job.salary_min).toLocaleString()} - ${currency}${Math.round(job.salary_max).toLocaleString()}`;
        }
        if (job.salary_min) {
            return `${currency}${Math.round(job.salary_min).toLocaleString()}+`;
        }
        return 'Not disclosed';
    };

    // Format location
    const formatLocation = (job: any) => {
        return [job.city, job.state, job.country]
            .filter(Boolean)
            .join(', ') || 'Remote';
    };

    return (
        <div className="hidden lg:block w-80 xl:w-96 bg-white rounded-[1.5rem] border border-gray-100 p-6 sticky top-8">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Fresh Career Picks</h2>
            <div className="space-y-4">
                {jobs.slice(0, 5).map((job) => (
                    <div
                        key={job.id}
                        onClick={() => onJobClick(job.id)}
                        className="p-4 border border-gray-100 rounded-xl hover:shadow-md transition-all cursor-pointer group"
                    >
                        {/* Company Logo */}
                        <div className="flex items-start gap-3 mb-3">
                            <CompanyLogo
                                logoUrl={job.company?.logo_url}
                                companyName={job.company?.company_name || 'Company'}
                                size="xs"
                            />
                            <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-gray-900 text-sm leading-tight truncate group-hover:text-[#059669] transition-colors">
                                    {job.job_title}
                                </h3>
                                <p className="text-xs text-gray-600 font-medium truncate">
                                    {job.company?.company_name || 'Company'}
                                </p>
                            </div>
                        </div>

                        {/* Location */}
                        <div className="flex items-center gap-1.5 text-gray-600 text-xs mb-2">
                            <MapPin size={12} className="text-[#3B82F6] shrink-0" />
                            <span className="truncate">{formatLocation(job)}</span>
                        </div>

                        {/* Salary */}
                        <div className="flex items-center gap-1.5 text-gray-600 text-xs">
                            <Wallet size={12} className="text-[#3B82F6] shrink-0" />
                            <span className="bg-[#D4F6EC] text-gray-700 px-2 py-1 rounded-md font-semibold">{formatSalary(job)}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
