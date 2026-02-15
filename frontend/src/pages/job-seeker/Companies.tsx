import { motion } from 'framer-motion';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { Search, Users, Building2, Globe, ArrowRight, ChevronLeft, ChevronRight, Briefcase } from 'lucide-react';

// --- TYPES ---

interface FeaturedCompany {
    id: number;
    name: string;
    logo: string;
    tags: string[];
    locations: string;
    employees: string;
    benefits: string;
    openPositions: { label: string; count: number | string }[];
    hiring: boolean;
}

interface GridCompany {
    id: number;
    name: string;
    logo: string;
    industry: string;
    tags: string[];
    description: string;
    website: string;
}

// --- MOCK DATA ---

const FEATURED_COMPANIES: FeaturedCompany[] = [
    {
        id: 1,
        name: "Amazon",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Amazon_icon.svg/2048px-Amazon_icon.svg.png",
        tags: ["E-commerce", "Cloud Services", "Software", "+ Digital Stream"],
        locations: "12 Locations",
        employees: "120,000+ Employees",
        benefits: "50+ Benefits",
        openPositions: [
            { label: "Sales", count: 23 },
            { label: "Cloud Service", count: 54 },
            { label: "Software Engineer", count: 443 },
            { label: "Digital...", count: "" }
        ],
        hiring: true
    },
    {
        id: 2,
        name: "HCL",
        logo: "https://upload.wikimedia.org/wikipedia/commons/9/95/HCL_Tech_logo_2022.svg",
        tags: ["Fintech", "Cloud Services", "Software", "+ SaaS", "+ OEM"],
        locations: "22 Locations",
        employees: "100,000+ Employees",
        benefits: "50+ Benefits",
        openPositions: [
            { label: "Sales", count: 18 },
            { label: "Cloud Services", count: 34 },
            { label: "Software Engineer", count: 156 },
            { label: "Digital...", count: "" }
        ],
        hiring: true
    },
    {
        id: 3,
        name: "Tesla",
        logo: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Tesla_logo.png",
        tags: ["Automotive", "Electronics", "Engineering", "+ Manufacturing"],
        locations: "12 Locations",
        employees: "120,000+ Employees",
        benefits: "50+ Benefits",
        openPositions: [
            { label: "Sales", count: 12 },
            { label: "Cloud Service", count: 24 },
            { label: "Software Engineer", count: 140 },
            { label: "Digital...", count: "" }
        ],
        hiring: true
    }
];

const GRID_COMPANIES: GridCompany[] = [
    {
        id: 1,
        name: "SevenOne Media",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/SevenOne_Entertainment_Group_logo.svg/1200px-SevenOne_Entertainment_Group_logo.svg.png", // Placceholder
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "SevenOne Media is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 2,
        name: "3i info tech",
        logo: "https://upload.wikimedia.org/wikipedia/commons/1/18/3i_Infotech_Logo.jpg",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "3i Infotech Limited is a global information technology company, offering a wide range of IT services...",
        website: "Website"
    },
    {
        id: 3,
        name: "3M",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/3M_wordmark.svg/1200px-3M_wordmark.svg.png",
        industry: "Science • Technology • Mindset",
        tags: ["SaaS", "Hiring"],
        description: "3M is a global science company that applies 3M technology to improve lives daily...",
        website: "Website"
    },
    {
        id: 4,
        name: "SevenOne Media",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/SevenOne_Entertainment_Group_logo.svg/1200px-SevenOne_Entertainment_Group_logo.svg.png",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "SevenOne Media is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 5,
        name: "4life Research",
        logo: "https://upload.wikimedia.org/wikipedia/en/thumb/e/e4/4Life_Research_Logo.svg/1200px-4Life_Research_Logo.svg.png",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "4Life Research, Inc. is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 6,
        name: "ITC Limited",
        logo: "https://upload.wikimedia.org/wikipedia/commons/f/ff/ITC_Limited_Logo.svg",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "ITC Limited is the premier name and largest name in India's large product chain for convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 7,
        name: "CNBC Media",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/CNBC_logo.svg/1024px-CNBC_logo.svg.png",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "CNBC Media, Inc. is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 8,
        name: "Boeing",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Boeing_full_logo.svg/1200px-Boeing_full_logo.svg.png",
        industry: "Travel • Aircraft • Engineering",
        tags: ["SaaS", "Hiring"],
        description: "Boeing, Inc. is the premier name and largest aircraft manufacturing in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 9,
        name: "SAP",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/SAP_2011_logo.svg/2560px-SAP_2011_logo.svg.png",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "7-Eleven, Inc. is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    // More duplicates to fill space after banner
    {
        id: 10,
        name: "SevenOne Media",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/SevenOne_Entertainment_Group_logo.svg/1200px-SevenOne_Entertainment_Group_logo.svg.png",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "SevenOne Media is the premier name and largest chain in the convenience-retailing industry. They...",
        website: "Website"
    },
    {
        id: 11,
        name: "3i info tech",
        logo: "https://upload.wikimedia.org/wikipedia/commons/1/18/3i_Infotech_Logo.jpg",
        industry: "Media • Marketing • Video Production",
        tags: ["SaaS", "Hiring"],
        description: "3i Infotech Limited is a global information technology company.",
        website: "Website"
    },
    {
        id: 12,
        name: "3M",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/3M_wordmark.svg/1200px-3M_wordmark.svg.png",
        industry: "Science • Technology • Mindset",
        tags: ["SaaS", "Hiring"],
        description: "3M is a global science company that applies 3M technology.",
        website: "Website"
    },
];

const JOB_FUNCTIONS = [
    "Administrative", "Arts & Design", "Business", "Consulting", "Customer Support",
    "Education", "Engineering", "Human Resources", "Legal", "Marketing", "Media",
    "Military Protective Service", "Product & Project Management", "Research & Science",
    "Sales", "Manufacturing"
];

// --- COMPONENT ---

export default function Companies() {
    // API Integration Note: 
    // In a real application, replace these static arrays with data fetched from your backend.
    // Example:
    // const [companies, setCompanies] = useState<GridCompany[]>([]);
    // useEffect(() => {
    //   axios.get('/api/companies').then(res => setCompanies(res.data));
    // }, []);

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8 lg:space-y-12">

                {/* 1. Page Header & Featured Carousel */}
                <section>
                    <div className="flex justify-between items-center mb-6">
                        <h1 className="text-2xl lg:text-3xl xl:text-4xl font-bold text-gray-900">Featured Companies</h1>
                        <div className="flex gap-2">
                            <button className="p-2 md:p-3 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] text-gray-700 transition-colors">
                                <ChevronLeft size={20} className="md:w-6 md:h-6" />
                            </button>
                            <button className="p-2 md:p-3 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] text-gray-700 transition-colors">
                                <ChevronRight size={20} className="md:w-6 md:h-6" />
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {FEATURED_COMPANIES.map((company) => (
                            <motion.div
                                key={company.id}
                                whileHover={{ y: -5 }}
                                className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden group"
                            >
                                <div className="flex items-start justify-between mb-6">
                                    <div className="flex gap-4">
                                        <div className="w-16 h-16 md:w-20 md:h-20 rounded-xl border border-gray-100 p-2 flex items-center justify-center bg-white">
                                            <img src={company.logo} alt={company.name} className="w-full h-full object-contain" />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-xl md:text-2xl text-gray-900">{company.name}</h3>
                                            <div className="flex flex-wrap gap-1 mt-1 text-[10px] md:text-xs text-gray-500 max-w-[200px]">
                                                {company.tags.map((tag, i) => <span key={i}>{i > 0 && "•"} {tag}</span>)}
                                            </div>
                                        </div>
                                    </div>
                                    {company.hiring && (
                                        <span className="flex items-center gap-1 text-[10px] md:text-xs font-semibold text-green-600 bg-green-50 px-2 py-1 rounded-full">
                                            <div className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse"></div>
                                            Actively Hiring
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-3 mb-6">
                                    <div className="flex items-center gap-3 text-xs md:text-sm text-gray-600 font-medium">
                                        <Globe size={14} className="text-blue-500 md:w-4 md:h-4" /> {company.locations}
                                        <Users size={14} className="text-blue-500 ml-2 md:w-4 md:h-4" /> {company.employees}
                                    </div>
                                    <div className="flex items-center gap-3 text-xs md:text-sm text-gray-600 font-medium">
                                        <Building2 size={14} className="text-blue-500 md:w-4 md:h-4" /> {company.benefits}
                                    </div>
                                </div>

                                <div className="mb-6">
                                    <p className="text-[10px] md:text-xs font-bold text-gray-900 mb-2 flex items-center gap-1">
                                        <Briefcase size={12} className="md:w-4 md:h-4" /> {company.openPositions.reduce((acc, curr) => acc + (typeof curr.count === 'number' ? curr.count : 0), 0)} Open Positions:
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {company.openPositions.map((pos, i) => (
                                            <span key={i} className={`text-[10px] md:text-xs px-2 py-1 rounded border ${i === company.openPositions.length - 1 ? 'border-gray-200 text-gray-500' : 'border-green-100 text-green-700 bg-green-50'}`}>
                                                {pos.label} {pos.count && `(${pos.count})`}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <button className="w-full py-3 bg-[#059669] text-white rounded-xl font-bold text-sm md:text-base hover:bg-[#047857] transition-colors flex items-center justify-center gap-2">
                                    View Details <ArrowRight size={16} className="md:w-5 md:h-5" />
                                </button>
                            </motion.div>
                        ))}
                    </div>
                </section>

                {/* 2. Main Content: Sidebar filters + Grid */}
                <div className="flex flex-col lg:flex-row gap-8">

                    {/* -- LEFT SIDEBAR -- */}
                    <aside className="w-full lg:w-[280px] shrink-0 space-y-6">
                        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 sticky top-32">
                            <h3 className="font-bold text-lg md:text-xl text-gray-900 mb-6">Filters</h3>

                            <div className="space-y-4 md:space-y-5">
                                <div>
                                    <label className="text-xs md:text-sm font-semibold text-gray-700 mb-1.5 block">Company Name</label>
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                                        <input type="text" placeholder="Search company name" className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-gray-200 text-xs md:text-sm focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none" />
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs md:text-sm font-semibold text-gray-700 mb-1.5 block">Company Location</label>
                                    <select className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-xs md:text-sm text-gray-500 bg-white focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none appearance-none">
                                        <option>Select Location</option>
                                        <option>New York</option>
                                        <option>London</option>
                                        <option>Remote</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs md:text-sm font-semibold text-gray-700 mb-1.5 block">Job Title</label>
                                    <input type="text" placeholder="Enter job title" className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-xs md:text-sm focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none" />
                                </div>

                                <div className="pt-2">
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-xs md:text-sm font-semibold text-gray-700">Job Function</label>
                                        <ChevronLeft size={14} className="-rotate-90 text-gray-400" />
                                    </div>
                                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                        {JOB_FUNCTIONS.map((func) => (
                                            <label key={func} className="flex items-center gap-2 cursor-pointer group">
                                                <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500" />
                                                <span className="text-xs md:text-sm text-gray-600 group-hover:text-green-600 transition-colors">{func}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </aside>

                    {/* -- RIGHT GRID -- */}
                    <div className="flex-1">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                            {/* First 9 items */}
                            {GRID_COMPANIES.slice(0, 9).map((company) => (
                                <motion.div
                                    key={company.id}
                                    whileHover={{ y: -5 }}
                                    className="bg-white rounded-2xl p-5 md:p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="w-12 h-12 md:w-16 md:h-16 rounded border border-gray-100 p-1 flex items-center justify-center bg-white">
                                                <img src={company.logo} alt={company.name} className="w-full h-full object-contain" />
                                            </div>
                                            <a href="#" className="text-[10px] md:text-xs text-green-600 font-semibold hover:underline flex items-center gap-1">
                                                <Globe size={10} className="md:w-3 md:h-3" /> {company.website}
                                            </a>
                                        </div>
                                        <h3 className="font-bold text-gray-900 mb-1 md:text-lg">{company.name}</h3>
                                        <p className="text-[10px] md:text-xs text-gray-500 mb-2 truncate">{company.industry}</p>
                                        <div className="flex gap-2 mb-3">
                                            {company.tags.map(tag => (
                                                <span key={tag} className="text-[10px] md:text-xs px-2 py-0.5 rounded bg-gray-50 text-gray-600 border border-gray-100 flex items-center gap-1">
                                                    {tag === "Hiring" && <div className="w-1 h-1 rounded-full bg-green-500"></div>}
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                        <p className="text-[11px] md:text-sm text-gray-500 leading-relaxed line-clamp-3 mb-4">
                                            {company.description}
                                        </p>
                                    </div>
                                    <button className="w-full py-2 bg-[#059669] text-white rounded-lg font-bold text-xs md:text-sm hover:bg-[#047857] transition-colors flex items-center justify-center gap-1 md:py-3">
                                        View Details <ArrowRight size={12} className="md:w-4 md:h-4" />
                                    </button>
                                </motion.div>
                            ))}
                        </div>

                        {/* RESPONSIVE BANNER SECTION */}
                        <div className="w-full rounded-3xl overflow-hidden bg-gradient-to-r from-blue-50 to-green-50 mb-8 border border-blue-100 shadow-sm flex flex-col md:flex-row relative">
                            {/* Text Content */}
                            <div className="w-full md:w-2/3 p-6 md:p-10 lg:p-12 z-10 flex flex-col justify-center">
                                <h2 className="text-xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-2 leading-tight">
                                    Feeling Lost in Your Career? <span className="text-blue-600">Don't Worry</span><br /> Career Panda's With <span className="text-green-600">You 🐼</span>
                                </h2>
                                <p className="text-xs md:text-base text-gray-600 mb-6 max-w-md">
                                    Get real-time feedback, improve your answers, and boost your chances in top employees.
                                </p>
                                <div>
                                    <button className="bg-[#3B82F6] text-white px-6 py-2.5 rounded-lg text-sm md:text-base font-bold shadow-lg shadow-blue-500/30 hover:bg-blue-600 transition-colors flex items-center gap-2">
                                        Consult Now! <ArrowRight size={16} className="md:w-5 md:h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Image - Responsive Position */}
                            <div className="relative w-full md:w-1/3 h-48 md:h-auto z-0 flex items-end justify-center md:justify-end">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770354426/e83a4a9e-68ee-468e-b026-730250ac8b70_1_d98wsy.png"
                                    alt="Panda Banner"
                                    className="h-full w-auto object-contain object-bottom md:absolute md:bottom-0 md:right-0 md:h-full md:w-full md:object-right-bottom"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                            {/* Remaining items */}
                            {GRID_COMPANIES.slice(9).map((company, idx) => (
                                <motion.div
                                    key={`more-${idx}`}
                                    whileHover={{ y: -5 }}
                                    className="bg-white rounded-2xl p-5 md:p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="w-12 h-12 md:w-16 md:h-16 rounded border border-gray-100 p-1 flex items-center justify-center bg-white">
                                                <img src={company.logo} alt={company.name} className="w-full h-full object-contain" />
                                            </div>
                                            <a href="#" className="text-[10px] md:text-xs text-green-600 font-semibold hover:underline flex items-center gap-1">
                                                <Globe size={10} className="md:w-3 md:h-3" /> {company.website}
                                            </a>
                                        </div>
                                        <h3 className="font-bold text-gray-900 mb-1 md:text-lg">{company.name}</h3>
                                        <p className="text-[10px] md:text-xs text-gray-500 mb-2 truncate">{company.industry}</p>
                                        <div className="flex gap-2 mb-3">
                                            {company.tags.map(tag => (
                                                <span key={tag} className="text-[10px] md:text-xs px-2 py-0.5 rounded bg-gray-50 text-gray-600 border border-gray-100 flex items-center gap-1">
                                                    {tag === "Hiring" && <div className="w-1 h-1 rounded-full bg-green-500"></div>}
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                        <p className="text-[11px] md:text-sm text-gray-500 leading-relaxed line-clamp-3 mb-4">
                                            {company.description}
                                        </p>
                                    </div>
                                    <button className="w-full py-2 bg-[#059669] text-white rounded-lg font-bold text-xs md:text-sm hover:bg-[#047857] transition-colors flex items-center justify-center gap-1 md:py-3">
                                        View Details <ArrowRight size={12} className="md:w-4 md:h-4" />
                                    </button>
                                </motion.div>
                            ))}
                        </div>

                        {/* Pagination */}
                        <div className="flex justify-center items-center gap-2">
                            <button className="w-8 h-8 md:w-10 md:h-10 rounded bg-[#059669] text-white flex items-center justify-center text-sm md:text-base font-bold">1</button>
                            <button className="w-8 h-8 md:w-10 md:h-10 rounded bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm md:text-base font-medium">2</button>
                            <button className="w-8 h-8 md:w-10 md:h-10 rounded bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm md:text-base font-medium">3</button>
                            <span className="text-gray-400">...</span>
                            <button className="w-8 h-8 md:w-10 md:h-10 rounded bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm md:text-base font-medium">40</button>
                            <button className="w-8 h-8 md:w-10 md:h-10 rounded bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center justify-center text-sm md:text-base font-medium"><ChevronRight size={16} /></button>
                        </div>
                    </div>
                </div>

            </main>
        </div>
    );
}
