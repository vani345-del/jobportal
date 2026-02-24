import { useState } from 'react';
import { Briefcase, GraduationCap, Building2, Wallet } from 'lucide-react';

interface JobDetailsContentProps {
    job: any;
}

export default function JobDetailsContent({ job }: JobDetailsContentProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    // Check if description needs truncation
    const needsTruncation = job.job_description && job.job_description.length > 1000;
    const displayDescription = needsTruncation && !isExpanded
        ? job.job_description.substring(0, 500) + '...'
        : job.job_description;

    // Parse responsibilities (try to extract from description or use responsibilities field)
    const parseResponsibilities = () => {
        if (job.responsibilities) {
            // If responsibilities is a string, split by newlines or bullet points
            if (typeof job.responsibilities === 'string') {
                return job.responsibilities
                    .split(/\n|•|-/)
                    .map((r: string) => r.trim())
                    .filter((r: string) => r.length > 0)
                    .slice(0, 10);
            }
            return job.responsibilities.slice(0, 10);
        }
        // Try to extract from description
        if (job.job_description) {
            const lines = job.job_description.split('\n');
            const responsibilities = lines
                .filter((line: string) => line.trim().match(/^[•\-\*]\s/))
                .map((line: string) => line.replace(/^[•\-\*]\s/, '').trim())
                .slice(0, 10);
            return responsibilities.length > 0 ? responsibilities : [];
        }
        return [];
    };

    const responsibilities = parseResponsibilities();

    // Format salary
    const formatSalary = () => {
        if (job.salary_min && job.salary_max) {
            const minK = Math.round(job.salary_min / 1000);
            const maxK = Math.round(job.salary_max / 1000);
            return `$${minK}k - $${maxK}k`;
        }
        return 'Not disclosed';
    };

    return (
        <div className="space-y-6">
            {/* Job Description Section */}
            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Job Description</h2>
                <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-wrap">
                    {displayDescription}
                </div>
                {needsTruncation && (
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="mt-4 text-[#059669] font-semibold text-sm hover:text-[#047857] transition-colors"
                    >
                        {isExpanded ? 'Show Less' : 'Read More'}
                    </button>
                )}
            </div>

            {/* Key Responsibilities Section */}
            {responsibilities.length > 0 && (
                <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-gray-900 mb-4">Key Responsibilities</h2>
                    <ul className="space-y-2">
                        {responsibilities.map((responsibility: string, index: number) => (
                            <li key={index} className="flex items-start gap-3 text-gray-700 text-sm">
                                <span className="w-1.5 h-1.5 bg-[#059669] rounded-full mt-2 shrink-0"></span>
                                <span>{responsibility}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Skills Required Section */}
            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Skills Required</h2>
                {job.skills && job.skills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                        {job.skills.map((skill: string, index: number) => (
                            <span
                                key={index}
                                className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-full text-sm font-semibold"
                            >
                                {skill}
                            </span>
                        ))}
                    </div>
                ) : (
                    <p className="text-gray-500 text-sm">No specific skills listed</p>
                )}
            </div>

            {/* Additional Details Section */}
            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Additional Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Experience */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                            <Briefcase size={20} className="text-[#3B82F6]" />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Experience</p>
                            <p className="text-sm font-semibold text-gray-900">
                                {job.experience_years
                                    ? `${job.experience_years}+ years`
                                    : job.job_level || 'Not specified'}
                            </p>
                        </div>
                    </div>

                    {/* Education */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                            <GraduationCap size={20} className="text-[#3B82F6]" />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Education</p>
                            <p className="text-sm font-semibold text-gray-900">
                                {job.education_qualification || 'Not specified'}
                            </p>
                        </div>
                    </div>

                    {/* Industry */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                            <Building2 size={20} className="text-[#3B82F6]" />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Industry</p>
                            <p className="text-sm font-semibold text-gray-900">
                                {job.industry || 'Not specified'}
                            </p>
                        </div>
                    </div>

                    {/* Salary */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                            <Wallet size={20} className="text-[#3B82F6]" />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Salary Range</p>
                            <p className="text-sm font-semibold text-gray-900">{formatSalary()}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
