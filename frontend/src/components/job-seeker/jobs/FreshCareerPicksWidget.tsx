import { MapPin, Wallet } from 'lucide-react';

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
        if (job.salary_min && job.salary_max) {
            const minK = Math.round(job.salary_min / 1000);
            const maxK = Math.round(job.salary_max / 1000);
            return `$${minK}k - $${maxK}k`;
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
                            <div className="w-10 h-10 bg-white flex items-center justify-center p-0.5 shrink-0 rounded">
                                {job.company?.logo_url ? (
                                    <img
                                        src={job.company.logo_url}
                                        alt={job.company.company_name}
                                        className="w-full h-full object-contain"
                                    />
                                ) : (
                                    <div className="w-full h-full bg-[#3B82F6] rounded flex items-center justify-center text-white font-bold text-sm">
                                        {(job.company?.company_name || 'C')[0].toUpperCase()}
                                    </div>
                                )}
                            </div>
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
