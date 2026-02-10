import { useEffect, useState } from 'react';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../components/layout/Navbar';
import { Search, FileText, CheckCircle, ArrowRight, ChevronRight, ChevronLeft, MapPin, Briefcase } from 'lucide-react';

// --- MOCK DATA ---

const JOB_MATCHES = [
    {
        id: 1,
        role: "AI Product Manager",
        company: "Wipro Technologies",
        location: "Richmond, VIC",
        type: "Full-Time",
        workMode: "On-Site",
        tags: ["Design", "User Experience", "Customer Experience"],
        logo: "https://upload.wikimedia.org/wikipedia/commons/a/a0/Wipro_Primary_Logo_Color_RGB.svg"
    },
    {
        id: 2,
        role: "VP of Apple Design",
        company: "Apple Inc.",
        location: "Cupertino, CA",
        type: "Full-Time",
        workMode: "On-Site",
        tags: ["Design", "User Experience", "Customer Experience"],
        logo: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg"
    },
    {
        id: 3,
        role: "AI Product Manager",
        company: "Netflix",
        location: "Los Gatos, CA",
        type: "Full-Time",
        workMode: "Remote",
        tags: ["Design", "Strategy", "Product"],
        logo: "https://upload.wikimedia.org/wikipedia/commons/0/08/Netflix_2015_logo.svg"
    }
];

const PREMIER_PICKS = [
    {
        id: 1,
        company: "Wipro",
        logo: "https://upload.wikimedia.org/wikipedia/commons/a/a0/Wipro_Primary_Logo_Color_RGB.svg",
        tags: ["Leadership", "Corporation", "Software"],
        roleCount: 22,
        location: "Richmond, VIC"
    },
    {
        id: 2,
        company: "HCL",
        logo: "https://upload.wikimedia.org/wikipedia/commons/9/95/HCL_Tech_logo_2022.svg",
        tags: ["Tech", "Corporation", "Computer"],
        roleCount: 15,
        location: "Noida, India"
    },
    {
        id: 3,
        company: "Tesla",
        logo: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Tesla_logo.png",
        tags: ["Automotive", "Energy", "Tech"],
        roleCount: 8,
        location: "Austin, TX"
    }
];

const BLOGS = [
    {
        id: 1,
        title: "How to Read a Job Description Like a Recruiter",
        image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=600",
        author: "Morgan Maxwell",
        category: "Career"
    },
    {
        id: 2,
        title: "Networking 101: Begging? It's Career Insurance",
        image: "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&q=80&w=600",
        author: "Alex Chen",
        category: "Networking"
    },
    {
        id: 3,
        title: "The Future of AI in Recruitment",
        image: "https://images.unsplash.com/photo-1485827404703-eb971c0caafa?auto=format&fit=crop&q=80&w=600",
        author: "Sarah Jones",
        category: "Tech"
    }
];

const TIMELINE_STEPS = [
    { label: "Connect & \"Accepted\"", status: "completed" },
    { label: "Profile Copy From Resume", status: "completed" },
    { label: "Synced (Steps for Job Search)", status: "completed" },
    { label: "Track Resume and Compass", status: "active" },
    { label: "Global Market Capability", status: "pending" }
];

const TOOLS = [
    { title: "Resume Score Checker", desc: "Check your resume score with AI instantly.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/REsumeScorechecker_nwmhos.png", color: "bg-green-50 text-green-600" },
    { title: "Panda Resume Builder", desc: "Create ATS-ready resumes in minutes.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/pandaresumebuilder_bwkqvg.png", color: "bg-blue-50 text-blue-600" },
    { title: "Cover Letter Generator", desc: "Create a tailored cover letter instantly.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281737/coverlettergeneration_gjotij.png", color: "bg-purple-50 text-purple-600" },
    { title: "Your Job Compass", desc: "Navigate your career path easily.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/yourjobcompass_h1tsat.png", color: "bg-orange-50 text-orange-600" },
    { title: "Top Companies Ahead", desc: "Discover top employers hiring now.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/topcompaniesashade_ejwnlq.png", color: "bg-teal-50 text-teal-600" },
    { title: "Career Resource", desc: "Guides and tips for your career.", image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/careerresources_zabiz9.png", color: "bg-gray-50 text-gray-600" }
];

// --- COMPONENTS ---

// --- COMPONENTS ---

function SectionHeader({ title, onExpand }: { title: string, onExpand?: () => void }) {
    return (
        <div className="flex justify-between items-end mb-4 2xl:mb-8">
            <h2 className="text-xl md:text-3xl 2xl:text-4xl font-bold text-gray-900 flex items-center gap-2">
                {title.startsWith("Panda") && <span className="text-2xl md:text-4xl 2xl:text-5xl">🐼</span>}
                {title}
            </h2>
            {onExpand && (
                <button className="text-[#059669] text-sm md:text-base 2xl:text-xl font-bold flex items-center gap-1 hover:underline">
                    View All <ChevronRight size={16} className="md:w-5 md:h-5 2xl:w-6 2xl:h-6" />
                </button>
            )}
        </div>
    );
}

function CarouselButton({ direction, onClick }: { direction: 'left' | 'right', onClick?: () => void }) {
    return (
        <button
            onClick={onClick}
            className={`absolute top-1/2 -translate-y-1/2 z-10 w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#FEF3C7] flex items-center justify-center text-gray-600 shadow-sm hover:bg-[#FDE68A] transition-colors ${direction === 'left' ? '-left-4 md:-left-5' : '-right-4 md:-right-5'}`}
        >
            {direction === 'left' ? <ChevronLeft size={18} className="md:w-6 md:h-6" /> : <ChevronRight size={18} className="md:w-6 md:h-6" />}
        </button>
    );
}

export default function Dashboard() {
    const { getToken, signOut } = useAuth();
    const { user } = useUser();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-[#fcfbf7]">
            <Navbar />

            <main className="max-w-4xl lg:max-w-5xl xl:max-w-7xl 2xl:max-w-[1920px] mx-auto px-6 sm:px-8 lg:px-12 xl:px-16 2xl:px-24 py-6 md:py-10 2xl:py-24 space-y-10 md:space-y-14 2xl:space-y-16">

                {/* 1. Header & Banner */}
                <div>
                    <h1 className="text-2xl md:text-4xl font-bold text-gray-900 mb-2">
                        Welcome {user?.firstName || 'Dexter Martin'} <span className="text-2xl md:text-4xl">👋</span>
                    </h1>
                    <p className="text-sm md:text-base text-gray-500 mb-8 md:mb-10">Pick up where you left off. Build, tailor, and land your next role faster.</p>

                    <div className="bg-[#ECFDF5] rounded-3xl p-6 md:p-10 flex items-center justify-between relative overflow-hidden border border-[#D1FAE5]">
                        <div className="relative z-10 w-full md:max-w-[60%] lg:max-w-[65%]">
                            <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-3 leading-tight">
                                Are you actively seeking new opportunities at this time?
                            </h2>
                            <p className="text-sm md:text-lg text-gray-600 mb-6">
                                Tell us about your job phase to unlock tailored benefits now.
                            </p>
                            <button className="bg-[#1F2937] text-white px-6 py-3 rounded-xl text-sm md:text-base font-medium flex items-center gap-2 hover:bg-black transition-colors shadow-lg shadow-gray-900/10">
                                <CheckCircle size={18} className="md:w-5 md:h-5" /> Check Efficiency now
                            </button>
                        </div>
                        <div className="hidden md:block absolute right-4 bottom-0 h-[115%] w-auto md:max-w-[35%] lg:max-w-[30%] pointer-events-none">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png"
                                alt="Pandas"
                                className="w-full h-full object-contain object-bottom"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Job Search Process Timeline */}
                <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100">
                    <h3 className="font-bold text-lg md:text-xl text-gray-900 mb-8">Your Job Search Process</h3>
                    <div className="relative flex items-center justify-between px-2">
                        {/* Line */}
                        <div className="absolute left-0 right-0 top-3 md:top-4 h-0.5 bg-gray-200 -z-0"></div>

                        {TIMELINE_STEPS.map((step, idx) => (
                            <div key={idx} className="relative z-10 flex flex-col items-center text-center max-w-[140px]">
                                <div className={`w-6 h-6 md:w-8 md:h-8 rounded-full border-2 flex items-center justify-center bg-white mb-3 ${step.status === 'completed' ? 'border-[#059669] text-[#059669]' :
                                    step.status === 'active' ? 'border-[#059669] bg-[#059669]' : 'border-gray-300'
                                    }`}>
                                    {step.status === 'completed' && <div className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 bg-[#059669] rounded-full" />}
                                    {step.status === 'active' && <div className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 bg-white rounded-full" />}
                                </div>
                                <span className={`text-[10px] md:text-sm font-medium leading-tight ${step.status === 'completed' || step.status === 'active' ? 'text-[#059669]' : 'text-gray-400'}`}>
                                    {step.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 3. Tools Grid (2 rows x 3 cols) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 2xl:gap-8">
                    {TOOLS.map((tool, idx) => (
                        <div key={idx} className="bg-white p-5 md:p-6 2xl:p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all flex items-start gap-4 cursor-pointer group hover:-translate-y-1">
                            <div className="w-12 h-12 md:w-14 md:h-14 2xl:w-20 2xl:h-20 shrink-0">
                                <img src={tool.image} alt={tool.title} className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h4 className="font-bold text-gray-900 text-sm md:text-lg 2xl:text-xl mb-1.5 group-hover:text-[#059669] transition-colors">{tool.title}</h4>
                                <p className="text-xs md:text-sm 2xl:text-base text-gray-500 leading-relaxed">{tool.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* 4. My Career Docs */}
                <div>
                    <SectionHeader title="My Career Docs" onExpand={() => { }} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                        {/* Resume Card */}
                        <div className="bg-white p-5 md:p-6 2xl:p-8 rounded-2xl border border-gray-100 shadow-sm flex gap-5 md:gap-6 hover:shadow-md transition-shadow">
                            <div className="w-24 h-32 md:w-32 md:h-40 2xl:w-40 2xl:h-56 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-center text-[8px] md:text-xs text-gray-400 p-2 overflow-hidden shrink-0">
                                [Resume Preview]
                            </div>
                            <div className="flex flex-col justify-between flex-1 py-1">
                                <div>
                                    <div className="flex justify-between items-start mb-2">
                                        <h4 className="font-bold text-sm md:text-lg 2xl:text-2xl text-gray-900 leading-tight">DIYA AGARWAL_SDE</h4>
                                        <button className="bg-[#059669] text-white text-[10px] md:text-xs px-2 py-1 rounded-md font-semibold md:px-3 md:py-1.5">Default</button>
                                    </div>
                                    <p className="text-[10px] md:text-xs text-gray-400">Edited 45m ago</p>
                                </div>
                                <div className="flex justify-between items-center mt-4">
                                    <span className="bg-[#ECFDF5] text-[#059669] text-[10px] md:text-xs font-bold px-2 py-1 md:px-3 md:py-1.5 rounded-full border border-[#D1FAE5]">Resume Score: 85%</span>
                                    <button className="text-gray-400 hover:text-gray-600 bg-gray-50 p-1.5 rounded-lg">
                                        <Search size={16} className="md:w-5 md:h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Cover Letter Card */}
                        <div className="bg-white p-5 md:p-6 2xl:p-8 rounded-2xl border border-gray-100 shadow-sm flex gap-5 md:gap-6 hover:shadow-md transition-shadow">
                            <div className="w-24 h-32 md:w-32 md:h-40 2xl:w-40 2xl:h-56 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-center text-[8px] md:text-xs text-gray-400 p-2 overflow-hidden shrink-0">
                                [Cover Letter Preview]
                            </div>
                            <div className="flex flex-col justify-between flex-1 py-1">
                                <div>
                                    <div className="flex justify-between items-start mb-2">
                                        <h4 className="font-bold text-sm md:text-lg 2xl:text-2xl text-gray-900 leading-tight">DIYA AGARWAL_SDE</h4>
                                        <button className="bg-[#059669] text-white text-[10px] md:text-xs px-2 py-1 rounded-md font-semibold md:px-3 md:py-1.5">Default</button>
                                    </div>
                                    <p className="text-[10px] md:text-xs text-gray-400">Edited Oct 23</p>
                                </div>
                                <div className="flex justify-between items-center mt-4">
                                    <span className="bg-[#ECFDF5] text-[#059669] text-[10px] md:text-xs font-bold px-2 py-1 md:px-3 md:py-1.5 rounded-full border border-[#D1FAE5]">Cover Letter</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 5. Perfect Job Matches */}
                <div className="relative">
                    <SectionHeader title="Your Perfect Job Matches" onExpand={() => { }} />
                    <CarouselButton direction="left" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 2xl:gap-8">
                        {JOB_MATCHES.map((job) => (
                            <div key={job.id} className="bg-white p-5 md:p-6 2xl:p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                <div className="flex items-start gap-4 mb-4 md:mb-6">
                                    <img src={job.logo} alt={job.company} className="w-10 h-10 md:w-12 md:h-12 object-contain rounded-lg border border-gray-100 p-1" />
                                    <div>
                                        <h4 className="font-bold text-gray-900 text-sm md:text-lg">{job.role}</h4>
                                        <p className="text-xs md:text-sm text-gray-500 font-medium">{job.company}</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2 text-[10px] md:text-xs text-gray-500 mb-4 font-medium">
                                    <span className="flex items-center gap-1"><MapPin size={12} /> {job.location}</span>
                                    <span>• {job.type}</span>
                                    <span>• {job.workMode}</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {job.tags.map(tag => (
                                        <span key={tag} className="bg-gray-50 text-gray-600 px-2 py-1 rounded text-[10px] md:text-xs border border-gray-100 font-medium">{tag}</span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <CarouselButton direction="right" />
                </div>

                {/* 6. Panda's Premier Picks */}
                <div className="relative">
                    <SectionHeader title="Panda's Premier Picks" onExpand={() => { }} />
                    <CarouselButton direction="left" />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 2xl:gap-8">
                        {PREMIER_PICKS.map((company) => (
                            <div key={company.id} className="bg-white p-5 md:p-6 2xl:p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                                <div>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <img src={company.logo} alt={company.company} className="w-10 h-10 md:w-12 md:h-12 object-contain" />
                                            <div>
                                                <h4 className="font-bold text-gray-900 text-sm md:text-lg">{company.company}</h4>
                                                <p className="text-[10px] md:text-xs text-gray-500 flex items-center gap-1 font-medium">
                                                    {company.tags.join(" • ")}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="bg-[#ECFDF5] text-[#059669] text-[10px] md:text-xs font-bold px-2 py-1 rounded border border-[#D1FAE5]">
                                            Hiring ⚡
                                        </span>
                                    </div>

                                    <div className="space-y-2 mb-6">
                                        <div className="text-[10px] md:text-xs text-gray-500 flex items-center gap-2 font-medium">
                                            <MapPin size={14} className="text-gray-400" /> {company.roleCount} Open Positions
                                        </div>
                                        <div className="text-[10px] md:text-xs text-gray-500 flex items-center gap-2 font-medium">
                                            <Briefcase size={14} className="text-gray-400" /> {company.location}
                                        </div>
                                    </div>
                                </div>

                                <button className="w-full bg-[#059669] text-white text-xs md:text-sm font-bold py-2.5 rounded-xl hover:bg-[#047857] transition-colors flex items-center justify-center gap-2">
                                    View Openings <ArrowRight size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                    <CarouselButton direction="right" />
                </div>

                {/* 7. Trending Blogs */}
                <div className="relative">
                    <SectionHeader title="Trending Blogs to Boost Your Life" onExpand={() => { }} />
                    {/* Tags */}
                    <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                        {['Career', 'Work Strategy', 'Study', 'Skills', 'Guidance', 'Future of Work'].map(tag => (
                            <span key={tag} className="px-3 py-1 bg-white border border-gray-200 rounded-full text-[10px] whitespace-nowrap text-gray-600 hover:border-[#059669] hover:text-[#059669] cursor-pointer transition-colors">
                                {tag}
                            </span>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {BLOGS.map(blog => (
                            <div key={blog.id} className="group cursor-pointer">
                                <div className="relative h-48 rounded-xl overflow-hidden mb-3">
                                    <img src={blog.image} alt={blog.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                    <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-bold text-gray-800">
                                        {blog.category}
                                    </span>
                                </div>
                                <h4 className="font-bold text-gray-900 text-sm mb-1 group-hover:text-[#059669] transition-colors line-clamp-2">
                                    {blog.title}
                                </h4>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                                    <div className="w-4 h-4 rounded-full bg-gray-200"></div> {/* Place holder avatar */}
                                    <span>{blog.author}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </main>
        </div>
    );
}
