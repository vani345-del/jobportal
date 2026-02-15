import { useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { Search, MapPin, Briefcase, Clock, ChevronDown, Bookmark, CheckCircle, Clock3, XCircle } from 'lucide-react';

// --- MOCK DATA ---

const STATS = [
    {
        id: 1,
        title: "Total Tracked",
        count: 12,
        icon: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/totaltracked_icon_u5g8t7.png", // Placeholder or use Lucide if image not available
        bgColor: "bg-blue-50",
        borderColor: "border-blue-100",
        textColor: "text-blue-600",
        countColor: "text-blue-600"
    },
    {
        id: 2,
        title: "Application Submitted",
        count: 4,
        icon: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/applicationsubmitted_icon_b7g8t7.png", // Placeholder
        bgColor: "bg-green-50",
        borderColor: "border-green-100",
        textColor: "text-green-600",
        countColor: "text-green-600"
    },
    {
        id: 3,
        title: "Interview Stage",
        count: 2,
        icon: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/interviewstage_icon_r3g8t7.png", // Placeholder
        bgColor: "bg-red-50",
        borderColor: "border-red-100",
        textColor: "text-red-600",
        countColor: "text-red-600"
    }
];

const FILTERS = [
    { id: 'all', label: 'All Jobs' },
    { id: 'saved', label: 'Saved', icon: Bookmark },
    { id: 'applied', label: 'Applied', icon: CheckCircle },
    { id: 'interviewed', label: 'Interviewed', icon: Clock3 }, // Using Clock3 as a proxy for 'Interviewed' icon
    { id: 'offered', label: 'Offered', icon: CheckCircle },
    { id: 'rejected', label: 'Rejected', icon: XCircle },
];

const JOBS = [
    {
        id: 1,
        title: "AI Product Manager",
        company: "Wyreflow Technologies",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/React-icon.svg/1200px-React-icon.svg.png", // Placeholder
        location: "New York, NY, United State",
        type: "Full-Time",
        workMode: "Onsite",
        date: "Jan 30, 2026",
        status: "saved",
        statusLabel: "saved",
        statusColor: "bg-yellow-50 text-yellow-600 border-yellow-200"
    },
    {
        id: 2,
        title: "Product Manager",
        company: "Google.Inc",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/768px-Google_%22G%22_logo.svg.png",
        location: "New York, NY, United State",
        type: "Full-Time",
        workMode: "Onsite",
        date: "Jan 30, 2026",
        status: "applied",
        statusLabel: "Applied",
        statusColor: "bg-green-50 text-green-600 border-green-200"
    },
    {
        id: 3,
        title: "UX Designer",
        company: "Mastercard",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Mastercard_logo.svg/1280px-Mastercard_logo.svg.png",
        location: "New York, NY, United State",
        type: "Full-Time",
        workMode: "Onsite",
        date: "Jan 30, 2026",
        status: "interview",
        statusLabel: "Interview",
        statusColor: "bg-blue-50 text-blue-600 border-blue-200"
    }
];

export default function MyJobs() {
    // Fix for build errors: added strict types to variants
    const [activeFilter, setActiveFilter] = useState('all');

    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const itemVariants: Variants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.5, ease: "easeOut" as const }
        }
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <motion.main
                className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-12 space-y-8"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >

                {/* Hero Section */}
                <motion.div className="space-y-2" variants={itemVariants}>
                    <h1 className="text-3xl md:text-5xl font-bold text-gray-900">
                        My Job Tracker
                    </h1>
                    <p className="text-gray-500 text-sm md:text-lg">
                        Keep all your job applications neatly tracked
                    </p>
                </motion.div>

                {/* Stats Grid */}
                <motion.div className="grid grid-cols-1 md:grid-cols-3 gap-6" variants={itemVariants}>
                    {STATS.map((stat) => (
                        <motion.div
                            key={stat.id}
                            whileHover={{ y: -5 }}
                            className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex items-center justify-between transition-shadow hover:shadow-md cursor-default"
                        >
                            <div>
                                <h3 className="text-gray-600 font-medium mb-2 md:text-lg">{stat.title}</h3>
                                <p className={`text-4xl md:text-6xl font-bold ${stat.countColor}`}>{stat.count}</p>
                            </div>
                            <div className={`w-16 h-16 md:w-24 md:h-24 flex items-center justify-center rounded-2xl overflow-hidden`}>
                                {/* Replace with actual image or icon */}
                                {stat.icon.startsWith('http') ? (
                                    <img src={stat.icon} alt={stat.title} className="w-full h-full object-contain" />
                                ) : (
                                    <div className={`w-full h-full ${stat.bgColor} flex items-center justify-center`}>
                                        <Briefcase size={32} className={`md:w-10 md:h-10 ${stat.textColor}`} />
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </motion.div>

                {/* Control Bar & Filter Tabs */}
                <motion.div className="space-y-6" variants={itemVariants}>
                    {/* Tabs */}
                    <div className="bg-white p-2 md:p-3 rounded-xl flex flex-wrap gap-2 md:gap-4 overflow-x-auto border border-gray-100 shadow-sm no-scrollbar">
                        {FILTERS.map((filter) => {
                            const Icon = filter.icon;
                            const isActive = activeFilter === filter.id;
                            return (
                                <button
                                    key={filter.id}
                                    onClick={() => setActiveFilter(filter.id)}
                                    className={`
                                        flex items-center gap-2 px-4 py-2 md:px-6 md:py-3 rounded-lg text-sm md:text-base font-medium transition-all whitespace-nowrap
                                        ${isActive
                                            ? 'bg-white text-[#059669] border border-[#059669] shadow-sm'
                                            : 'text-gray-500 hover:bg-gray-50 border border-transparent'
                                        }
                                    `}
                                >
                                    {Icon && <Icon size={16} className="md:w-5 md:h-5" />}
                                    {filter.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Search & Sort */}
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1 relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 md:w-6 md:h-6" size={20} />
                            <input
                                type="text"
                                placeholder="Search by titles, and companies"
                                className="w-full bg-white border border-gray-200 rounded-lg pl-12 pr-4 py-3 md:py-4 text-sm md:text-base focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all"
                            />
                        </div>
                        <div className="relative w-full md:w-64">
                            <select className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 md:py-4 text-sm md:text-base font-medium text-gray-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#059669]/20">
                                <option>Newest</option>
                                <option>Oldest</option>
                                <option>Status</option>
                            </select>
                            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none md:w-6 md:h-6" size={16} />
                        </div>
                    </div>
                </motion.div>

                {/* Job List */}
                <motion.div className="space-y-4" variants={itemVariants}>
                    {JOBS.map((job) => (
                        <motion.div
                            key={job.id}
                            whileHover={{ scale: 1.005 }}
                            className="bg-white rounded-2xl md:rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm hover:shadow-md transition-all"
                        >
                            <div className="flex flex-col lg:flex-row gap-6 lg:items-center justify-between">
                                {/* Left: Logo & Info */}
                                <div className="flex items-start gap-4 md:gap-6">
                                    <div className="w-12 h-12 md:w-20 md:h-20 shrink-0 bg-white border border-gray-100 rounded-xl md:rounded-2xl p-2 flex items-center justify-center">
                                        <img src={job.logo} alt={job.company} className="w-full h-full object-contain" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3 mb-1 md:mb-2">
                                            <h3 className="font-bold text-lg md:text-2xl text-gray-900">{job.title}</h3>
                                            <span className={`px-3 py-1 rounded-full text-xs md:text-sm font-medium border ${job.statusColor}`}>
                                                {job.statusLabel}
                                            </span>
                                        </div>
                                        <p className="text-sm md:text-lg text-gray-600 font-medium mb-3">{job.company}</p>

                                        <div className="flex flex-wrap gap-3 text-xs md:text-base text-gray-500">
                                            <span className="flex items-center gap-1.5">
                                                <MapPin size={14} className="text-blue-500 md:w-5 md:h-5" /> {job.location}
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <Briefcase size={14} className="text-blue-500 md:w-5 md:h-5" /> {job.type} • {job.workMode}
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <Clock size={14} className="text-blue-500 md:w-5 md:h-5" /> {job.date}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Right: Actions */}
                                <div className="flex items-center gap-3 mt-4 lg:mt-0 lg:self-center">
                                    <button className="text-gray-500 hover:text-gray-900 font-medium text-sm md:text-base underline underline-offset-4 decoration-gray-300 hover:decoration-gray-900 transition-all">
                                        View Details
                                    </button>

                                    {job.status === 'saved' && (
                                        <button className="bg-[#059669] hover:bg-[#047857] text-white px-6 py-3 rounded-xl text-sm md:text-base font-semibold transition-colors shadow-lg shadow-green-900/10 hover:shadow-green-900/20">
                                            Mark Applied
                                        </button>
                                    )}

                                    {job.status === 'applied' && (
                                        <button className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-6 py-3 rounded-xl text-sm md:text-base font-semibold transition-colors">
                                            Interview Applied
                                        </button>
                                    )}

                                    {job.status === 'interview' && (
                                        <button className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-6 py-3 rounded-xl text-sm md:text-base font-semibold transition-colors">
                                            Log Result
                                        </button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>

            </motion.main>
        </div>
    );
}
