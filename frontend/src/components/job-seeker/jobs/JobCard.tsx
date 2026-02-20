import {
    MapPin,
    Briefcase,
    ArrowRight,
    Bookmark
} from "lucide-react";
import type { Job } from "../../../store/slices/jobsSlice";

interface JobCardProps {
    job: Job;
}

export default function JobCard({ job }: JobCardProps) {
    // Determine ATS Score Color (Mock logic based on design)
    // Design shows 81% is Green, 92% is Teal/Green
    const score = Math.floor(Math.random() * (98 - 70 + 1)) + 70; // Mock score between 70-98

    // Circular Progress for Score
    const radius = 24;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;

    return (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-md transition-all relative group">
            {/* Top Row: Logo + Main Info + Score */}
            <div className="flex justify-between items-start mb-4">
                <div className="flex gap-4 sm:gap-6 flex-1">
                    {/* Logo Section */}
                    <div className="w-12 h-12 sm:w-14 sm:h-14 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-2 shadow-sm shrink-0">
                        {job.logo ? (
                            <img src={job.logo} alt={job.company} className="w-full h-full object-contain" />
                        ) : (
                            <Briefcase className="w-6 h-6 text-gray-400" />
                        )}
                    </div>

                    {/* Job Info Section */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold text-gray-900 text-lg sm:text-xl truncate">{job.role}</h3>
                            <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-full whitespace-nowrap">
                                {job.posted}
                            </span>
                        </div>

                        <p className="text-sm text-gray-500 font-medium mb-1 truncate">
                            {job.company}
                            <span className="text-gray-300 mx-2">•</span>
                            <span className="text-gray-400 font-normal truncate">Design • User Experience</span>
                        </p>

                        {/* Mobile Tags (Visible only on very small screens if needed, otherwise part of next row) */}
                        <div className="flex flex-wrap gap-2 mt-2">
                            <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                <Briefcase size={12} className="text-blue-500" />
                                {job.type}
                            </div>
                            <span className="text-gray-300">•</span>
                            <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                <MapPin size={12} className="text-blue-500" />
                                {job.location}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Score Circle (Target Design) */}
                <div className="hidden sm:flex flex-col items-center justify-center w-[70px] shrink-0 ml-4">
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">ATS Score</p>
                    <div className="relative w-14 h-14 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle
                                cx="28"
                                cy="28"
                                r={radius}
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="transparent"
                                className="text-gray-100"
                            />
                            <circle
                                cx="28"
                                cy="28"
                                r={radius}
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="transparent"
                                strokeDasharray={circumference}
                                strokeDashoffset={offset}
                                className="text-[#059669]"
                                strokeLinecap="round"
                            />
                        </svg>
                        <span className="absolute text-sm font-bold text-gray-900">{score}%</span>
                    </div>
                    <p className="text-[10px] font-bold text-[#059669] mt-1">Good Match</p>
                </div>
            </div>

            {/* Middle Row: Tags & Stats */}
            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 mb-5 pl-0 sm:pl-[80px]">
                <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg text-xs font-bold">
                    <span className="w-4 h-4 rounded-full bg-blue-100 flex items-center justify-center text-[10px]">⚖️</span>
                    1 Year of Experience
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                    <span className="text-gray-300">|</span>
                    {job.salary}
                </div>
            </div>

            <div className="pl-0 sm:pl-[80px] mb-4 text-xs text-gray-400 font-medium">
                200+ Applicants
            </div>

            {/* Bottom Row: Actions */}
            <div className="flex items-center gap-3 pl-0 sm:pl-[80px]">
                <button className="h-10 w-10 flex items-center justify-center rounded-xl border border-gray-200 text-gray-400 hover:text-[#059669] hover:border-[#059669] transition-colors shrink-0 bg-white">
                    <Bookmark size={18} />
                </button>
                <button className="h-10 px-6 rounded-xl border border-[#059669] text-[#059669] text-sm font-bold hover:bg-[#ECFDF5] transition-colors whitespace-nowrap flex-1 sm:flex-none">
                    Cover Letter
                </button>
                <button className="h-10 px-8 rounded-xl bg-[#059669] text-white text-sm font-bold hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none">
                    Apply Now! <ArrowRight size={16} />
                </button>
            </div>
        </div>
    );
}
