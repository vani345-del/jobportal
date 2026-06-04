import { useState, useRef, useEffect } from 'react';
import { Briefcase, GraduationCap, Building2, Wallet } from 'lucide-react';
import DOMPurify from 'dompurify';

interface JobDetailsContentProps {
    job: any;
}

export default function JobDetailsContent({ job }: JobDetailsContentProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [needsExpansion, setNeedsExpansion] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!contentRef.current) return;
        
        // Use ResizeObserver to accurately measure the content height
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                // 400px is our threshold. If content is taller, we show Read More.
                setNeedsExpansion(entry.target.scrollHeight > 400);
            }
        });
        
        resizeObserver.observe(contentRef.current);
        
        return () => resizeObserver.disconnect();
    }, [job.job_description]);

    const parseResponsibilities = () => {
        if (job.responsibilities) {
            // Check if it's already HTML (from rich text editor)
            if (job.responsibilities.includes('<')) {
                return null; // Will render as HTML
            }
            if (typeof job.responsibilities === 'string') {
                return job.responsibilities
                    .split(/\n|•|-/)
                    .map((r: string) => r.trim())
                    .filter((r: string) => r.length > 0)
                    .slice(0, 10);
            }
            return job.responsibilities.slice(0, 10);
        }
        if (job.job_description && !job.job_description.includes('<')) {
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
        const currency = job.salary_currency || '$';
        if (job.salary_min && job.salary_max) {
            return `${currency}${Math.round(job.salary_min).toLocaleString()} - ${currency}${Math.round(job.salary_max).toLocaleString()}`;
        }
        if (job.salary_min) {
            return `${currency}${Math.round(job.salary_min).toLocaleString()}+`;
        }
        return 'Not disclosed';
    };

    return (
        <div className="space-y-8">
            {/* Job Description Section */}
            <div className="p-0">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Job Description</h2>
                <div 
                    className={`relative w-full ${!isExpanded ? 'max-h-[400px] overflow-hidden' : ''}`}
                >
                    <div 
                        ref={contentRef}
                        className="text-gray-700 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:mb-3 [&_li]:mb-1 [&_p]:mb-3 [&_a]:text-blue-600 [&_a]:underline"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.job_description || '') }}
                    />
                    {!isExpanded && needsExpansion && (
                        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent" />
                    )}
                </div>
                {needsExpansion && (
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="mt-4 h-10 px-6 rounded-xl bg-[#059669] text-white text-sm font-bold hover:bg-[#047857] transition-all shadow-sm inline-flex items-center justify-center"
                    >
                        {isExpanded ? 'Show Less' : 'Read More'}
                    </button>
                )}
            </div>

            {/* Key Responsibilities Section */}
            {job.responsibilities && job.responsibilities.includes('<') ? (
                <div className="p-0">
                    <h2 className="text-lg font-bold text-gray-900 mb-4">Key Responsibilities</h2>
                    <div 
                        className="text-gray-700 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:mb-3 [&_li]:mb-1 [&_p]:mb-3 [&_a]:text-blue-600 [&_a]:underline"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.responsibilities) }}
                    />
                </div>
            ) : responsibilities && responsibilities.length > 0 ? (
                <div className="p-0">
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
            ) : null}

            {job.requirements && (
                <div className="p-0">
                    <h2 className="text-lg font-bold text-gray-900 mb-4">Requirements</h2>
                    <div 
                        className="text-gray-700 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:mb-3 [&_li]:mb-1 [&_p]:mb-3 [&_a]:text-blue-600 [&_a]:underline"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.requirements) }}
                    />
                </div>
            )}

            {/* Skills Required Section */}
            <div className="p-0">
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
            <div className="p-0">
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
