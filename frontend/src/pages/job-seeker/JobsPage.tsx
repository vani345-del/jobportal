
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import EntityCard from '../../components/job-seeker/common/EntityCard';
import {
    ResumeBuilderWidget,
    CoverLetterWidget,
    FreshArticlesWidget,
    ConsultationWidget
} from '../../components/job-seeker/jobs/SidebarWidgets';
import {
    Search,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Briefcase,
    Rocket,
    Building2,
    GraduationCap
} from 'lucide-react';

const CATEGORIES = [
    { label: "University Jobs", icon: <GraduationCap size={18} />, color: "bg-green-100 text-green-700" },
    { label: "Startup Jobs", icon: <Rocket size={18} />, color: "bg-blue-100 text-blue-700" },
    { label: "Contract Jobs", icon: <Briefcase size={18} />, color: "bg-orange-100 text-orange-700" },
    { label: "Corporate Jobs", icon: <Building2 size={18} />, color: "bg-purple-100 text-purple-700" },
];

const JOB_TAGS = ["UI Designer", "UX Designer", "Product Designer", "Chain", "Remote", "Hybrid", "Internship", "Mid-Level"];

const MOCK_JOBS = [
    {
        id: "1",
        role: "Product Designer",
        company: "Google Inc.",
        logo: "https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_2015_logo.svg",
        location: "New York, NY, United States",
        type: "Full Time • Onsite",
        salary: "$300k/yr - 500k/yr",
        experience: "3-5 Yrs Experience",
        posted: "1d ago",
        tags: ["Design", "User Experience", "Customer Experience"],
        featured: true
    },
    {
        id: "2",
        role: "Senior Product Designer",
        company: "Mastercard",
        logo: "https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg",
        location: "New York, NY, United States",
        type: "Full Time • Hybrid",
        salary: "$400k/yr - 800k/yr",
        experience: "5-8 Yrs Experience",
        posted: "2d ago",
        tags: ["Design", "User Experience", "Payments"],
        featured: false
    },
    {
        id: "3",
        role: "AI Product Manager",
        company: "Anyflow Technologies",
        logo: "https://cdn-icons-png.flaticon.com/512/5969/5969044.png", // Placeholder
        location: "San Francisco, CA",
        type: "Full Time • Remote",
        salary: "$200k/yr - 400k/yr",
        experience: "2-4 Yrs Experience",
        posted: "3d ago",
        tags: ["Product", "AI", "Startup"],
        featured: false
    },
    {
        id: "4",
        role: "Senior Product Manager",
        company: "Amazon Inc.",
        logo: "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
        location: "Seattle, WA, United States",
        type: "Full Time • Onsite",
        salary: "$700k/yr - 1M/yr",
        experience: "8+ Yrs Experience",
        posted: "1w ago",
        tags: ["Product", "Ecommerce", "Leadership"],
        featured: false
    },
    {
        id: "5",
        role: "Design Manager",
        company: "Apple Inc.",
        logo: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg",
        location: "Cupertino, CA, United States",
        type: "Full Time • Onsite",
        salary: "$800k/yr - 1.5M/yr",
        experience: "10+ Yrs Experience",
        posted: "2w ago",
        tags: ["Design", "Hardware", "Management"],
        featured: false
    },
    {
        id: "6",
        role: "UX Researcher",
        company: "Netflix",
        logo: "https://upload.wikimedia.org/wikipedia/commons/0/08/Netflix_2015_logo.svg",
        location: "Los Gatos, CA, United States",
        type: "Full Time • Remote",
        salary: "$500k/yr - 900k/yr",
        experience: "4-6 Yrs Experience",
        posted: "3d ago",
        tags: ["Design", "Research", "Streaming"],
        featured: false
    }
];

export default function JobsPage() {
    return (
        <div className="min-h-screen bg-[#FDFBF7] font-sans">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">

                {/* --- 1. Top Category Carousel --- */}
                <div className="flex items-center gap-4 mb-8">
                    <button className="h-10 w-10 md:h-14 md:w-14 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-black hover:border-black transition-colors shrink-0">
                        <ChevronLeft size={20} className="md:w-6 md:h-6" />
                    </button>
                    <div className="flex gap-4 overflow-x-auto no-scrollbar flex-1 pb-2">
                        {CATEGORIES.map((cat, idx) => (
                            <button key={idx} className={`flex items-center gap-2.5 px-6 py-3.5 rounded-xl border border-transparent hover:border-gray-200 transition-all shadow-sm ${idx === 0 ? 'bg-white ring-1 ring-gray-200' : 'bg-white hover:bg-gray-50'}`}>
                                <span className={`p-2 rounded-lg ${cat.color}`}>{cat.icon}</span>
                                <span className="font-bold text-gray-700 whitespace-nowrap text-sm md:text-lg">{cat.label}</span>
                            </button>
                        ))}
                    </div>
                    <button className="h-10 w-10 md:h-14 md:w-14 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-black hover:border-black transition-colors shrink-0">
                        <ChevronRight size={20} className="md:w-6 md:h-6" />
                    </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">

                    {/* --- LEFT COLUMN: JOBS LIST (8/12) --- */}
                    <div className="xl:col-span-8 space-y-6">

                        {/* Tags Filter */}
                        <div className="flex flex-wrap gap-2.5">
                            {JOB_TAGS.map((tag, idx) => (
                                <button key={idx} className={`px-5 py-2 rounded-full text-sm md:text-base font-medium border transition-colors ${idx === 0 || idx === 1 ? 'bg-[#059669] text-white border-[#059669]' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}>
                                    {tag}
                                </button>
                            ))}
                            <button className="px-5 py-2 rounded-full text-sm md:text-base font-bold text-white bg-[#059669] flex items-center gap-1.5">
                                <Rocket size={14} className="md:w-5 md:h-5" /> OPPORTUNITIES
                            </button>
                        </div>

                        {/* Search Bar */}
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search Jobs..."
                                className="w-full bg-white border border-gray-200 rounded-xl py-4 pl-12 pr-32 text-base md:text-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/20 transition-shadow"
                            />
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 md:w-6 md:h-6" size={24} />

                            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                <span className="text-sm md:text-lg text-gray-400 font-medium hidden sm:block">Sort by:</span>
                                <button className="flex items-center gap-1 text-sm md:text-base font-bold text-gray-700 bg-gray-50 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-100">
                                    Recommended <ChevronDown size={16} className="md:w-5 md:h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Results Count */}
                        <p className="text-lg md:text-xl font-bold text-gray-900">
                            1 - 20 of 258 Product Designer
                        </p>

                        {/* Jobs Grid */}
                        <div className="space-y-4">
                            {/*
                                TODO: Replace MOCK_JOBS with API data.
                                Example:
                                const { data: jobs, isLoading } = useQuery(['jobs'], fetchJobs);
                            */}
                            {MOCK_JOBS.map((job) => (
                                <EntityCard key={job.id} type="job" data={job} />
                            ))}
                        </div>

                        {/* Smart Suggestion Banner (In-feed) */}
                        <div className="bg-[#FFF8E1] rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6 border border-[#FEF3C7] relative overflow-hidden">
                            <div className="relative z-10 max-w-md">
                                <h3 className="text-xl md:text-2xl font-bold text-[#92400E] mb-2 font-serif italic">Psst... <span className="not-italic font-sans text-gray-900">Panda Has a Smart Suggestion Just for You 👀</span></h3>
                                <p className="text-sm md:text-base text-[#92400E]/80 mb-4">Premium jobs curated based on your skills and search history. Don't miss out!</p>
                                <button className="bg-[#059669] text-white px-6 py-2.5 rounded-lg text-sm md:text-base font-bold shadow-lg shadow-green-200 hover:bg-[#047857] transition-all">
                                    Upgrade Now 🚀
                                </button>
                            </div>
                            <div className="hidden sm:block absolute right-0 bottom-0 h-full w-auto max-w-[40%] translate-y-4">
                                {/* Placeholder for Panda holding envelope logic */}
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png" className="h-full w-auto object-contain opacity-50 mix-blend-multiply" alt="Panda" />
                            </div>
                        </div>

                        {/* Pagination */}
                        <div className="flex justify-center pt-8 gap-2">
                            {[1, 2, 3, 4, '...'].map((p, idx) => (
                                <button key={idx} className={`w-10 h-10 md:w-12 md:h-12 rounded-lg flex items-center justify-center font-bold text-sm md:text-base transition-colors ${p === 1 ? 'bg-[#059669] text-white shadow-lg shadow-green-200' : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'}`}>
                                    {p}
                                </button>
                            ))}
                            <button className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50">
                                <ChevronRight size={18} className="md:w-5 md:h-5" />
                            </button>
                        </div>

                    </div>

                    {/* --- RIGHT COLUMN: SIDEBAR (4/12) --- */}
                    <div className="hidden xl:block xl:col-span-4 space-y-6">
                        <ResumeBuilderWidget />
                        <CoverLetterWidget />
                        <FreshArticlesWidget />
                        <ConsultationWidget />
                    </div>

                </div>
            </div>
        </div>
    );
}
