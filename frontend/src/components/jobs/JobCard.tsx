import { useNavigate } from "react-router-dom";
import {
    Bookmark,
    MapPin,
    Clock,
    Briefcase,
    DollarSign,
    ArrowRight
} from "lucide-react";

export interface Job {
    id: string;
    role: string;
    company: string;
    logo: string;
    location: string;
    type: string;
    salary: string;
    experience: string;
    posted: string;
    tags: string[];
    featured?: boolean;
}

export default function JobCard({ job }: { job: Job }) {
    return (
        <div className={`bg-white rounded-2xl p-5 border transition-all hover:shadow-md ${job.featured ? 'border-[#059669]/30 shadow-sm' : 'border-gray-100'}`}>
            {/* Top Row: Logo + Header */}
            <div className="flex justify-between items-start mb-6">
                <div className="flex gap-4 sm:gap-6">
                    <div className="w-14 h-14 bg-white border border-gray-100 rounded-xl flex items-center justify-center p-2.5 shadow-sm">
                        <img src={job.logo} alt={job.company} className="w-full h-full object-contain" />
                    </div>
                    <div>
                        <h3 className="font-bold text-gray-900 text-xl sm:text-2xl mb-1">{job.role}</h3>
                        <p className="text-base text-gray-500 font-medium leading-relaxed">
                            {job.company} <span className="text-gray-300 mx-1.5">•</span> <span className="text-gray-400 font-normal">Design • User Experience • Customer Experience</span>
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-[#059669] font-bold mt-2">
                            <span className="w-2 h-2 rounded-full bg-[#059669]"></span> 5 SPOT Available
                        </div>
                    </div>
                </div>
                {/* 1d ago badge */}
                <span className="text-xs sm:text-sm text-[#059669] bg-[#ECFDF5] px-3 py-1.5 rounded-lg font-bold whitespace-nowrap">
                    {job.posted}
                </span>
            </div>

            {/* Tags Row */}
            <div className="flex flex-wrap gap-2.5 mb-6 ml-0 sm:ml-[80px]">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <MapPin size={14} className="text-gray-400" />
                    {job.location}
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg border border-gray-100 font-medium">
                    <Briefcase size={14} className="text-gray-400" />
                    {job.type}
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
                    <p className="text-base sm:text-lg font-bold text-gray-900">{job.salary}</p>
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
