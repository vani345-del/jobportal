import { Search, ChevronDown, GraduationCap, ShieldCheck, Crown, Heart, Server } from 'lucide-react';
import { useState } from 'react';
import FiltersForm from '../../jobs/FiltersForm';

const CATEGORIES = [
    { label: "University", classificationKey: "is_university_job", icon: <GraduationCap size={18} />, color: "bg-green-100 text-green-700" },
    { label: "H1-B Sponsored", classificationKey: "is_h1b_sponsored", icon: <ShieldCheck size={18} />, color: "bg-blue-100 text-blue-700" },
    { label: "Prime Vendors", classificationKey: "is_prime_vendor", icon: <Crown size={18} />, color: "bg-amber-100 text-amber-700" },
    { label: "Non-profit Organization", classificationKey: "is_non_profit_job", icon: <Heart size={18} />, color: "bg-rose-100 text-rose-700" },
    { label: "Data Centers", classificationKey: "is_data_center_job", icon: <Server size={18} />, color: "bg-purple-100 text-purple-700" },
];

const JOB_TAGS = ["UI Designer", "UX Designer", "Product Designer", "Chain", "Remote", "Hybrid", "Internship"];

export default function JobFilters() {
    return (
        <div className="space-y-6">
            {/* Top Categories Row */}
            <div className="border border-dashed border-blue-300 rounded-xl p-2 bg-blue-50/50 flex gap-4 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((cat, idx) => (
                    <button key={idx} className="flex-1 min-w-[160px] flex items-center justify-center gap-2 px-4 py-3 bg-white rounded-lg border border-gray-100 shadow-sm hover:shadow-md transition-all">
                        <span className={`p-1.5 rounded-md ${cat.color}`}>{cat.icon}</span>
                        <span className="font-bold text-gray-700 text-sm">{cat.label}</span>
                    </button>
                ))}
            </div>

            {/* Filter Tags Row */}
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">JOB ROLES</p>
                    <EditFiltersButton />
                </div>

                <div className="flex flex-wrap gap-2">
                    {JOB_TAGS.map((tag, idx) => (
                        <button key={idx} className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${idx === 0 ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}>
                            {tag}
                        </button>
                    ))}
                </div>
            </div>

            {/* Job Type Filter Row */}
            <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">JOB TYPE</p>
                <div className="flex flex-wrap gap-2">
                    {['Full - Time', 'Contract', 'Internship', 'C2C', 'C2H', 'W2'].map((type, idx) => (
                        <button key={idx} className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${idx === 0 ? 'bg-[#ECFDF5] text-[#059669] border-[#059669]' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}>
                            {type}
                        </button>
                    ))}
                </div>
            </div>

            {/* Search Bar Row */}
            <div className="flex gap-4">
                <div className="relative flex-1">
                    <input
                        type="text"
                        placeholder="Search for jobs..."
                        className="w-full h-12 rounded-xl border border-gray-200 pl-12 pr-4 text-sm font-medium focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                    />
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                </div>

                <button className="h-12 px-6 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-bold flex items-center gap-2 hover:bg-gray-50">
                    Recommended <ChevronDown size={16} />
                </button>
            </div>
        </div>
    );
}

function EditFiltersButton() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button onClick={() => setOpen(true)} className="text-xs font-bold text-[#059669] bg-[#ECFDF5] px-3 py-1.5 rounded-lg flex items-center gap-1">
                <span className="text-lg leading-none">+</span> Edit Filters
            </button>
            <FiltersForm open={open} onClose={() => setOpen(false)} onSave={(v) => console.log('filters saved', v)} />
        </>
    );
}
