import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { Search, Filter, MoreVertical, Edit2, Trash2, FileText, Download, ArrowRight, Wand2 } from 'lucide-react';

// --- TYPES ---

interface Template {
    id: number;
    title: string;
    image: string;
}

interface UserResume {
    id: number;
    filename: string;
    status: 'Active' | 'Tailored' | 'Draft';
    lastModified: string;
    atsScore: number; // 0-100
    atsLabel: 'Excellent' | 'Good' | 'Medium' | 'Low';
}

// --- MOCK DATA ---

const MOCK_TEMPLATES: Template[] = Array(6).fill(null).map((_, i) => ({
    id: i + 1,
    title: `Professional Template ${i + 1}`,
    image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/resume1_st4j0i.png"
}));

const MOCK_RESUMES: UserResume[] = [
    { id: 1, filename: "Senior Product Designer", status: "Active", lastModified: "22 Jan 2026", atsScore: 92, atsLabel: "Excellent" },
    { id: 2, filename: "UX Researcher @ Google", status: "Tailored", lastModified: "20 Jan 2026", atsScore: 85, atsLabel: "Good" },
    { id: 3, filename: "AI Product Designer", status: "Tailored", lastModified: "14 Jan 2026", atsScore: 65, atsLabel: "Medium" },
    { id: 4, filename: "Digital Marketing (Draft)", status: "Draft", lastModified: "10 Jan 2026", atsScore: 45, atsLabel: "Medium" },
    { id: 5, filename: "AI Engineer (Draft)", status: "Draft", lastModified: "04 Jan 2026", atsScore: 30, atsLabel: "Low" },
    { id: 6, filename: "Product Manager", status: "Draft", lastModified: "01 Jan 2026", atsScore: 42, atsLabel: "Medium" },
];

// --- SUB-COMPONENTS ---

function CircularScore({ score }: { score: number }) {
    const radius = 16;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    let color = "text-red-500";
    if (score >= 80) color = "text-[#00A36C]";
    else if (score >= 60) color = "text-orange-500";
    else if (score >= 40) color = "text-yellow-500";

    return (
        <div className="relative flex items-center justify-center w-10 h-10">
            <svg className="transform -rotate-90 w-10 h-10">
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    className="text-gray-200"
                />
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className={color}
                />
            </svg>
            <span className={`absolute text-[10px] font-bold text-gray-700`}>{score}%</span>
        </div>
    );
}

export default function ResumeBuilder() {
    const [resumes, setResumes] = useState<UserResume[]>([]);
    const [loading, setLoading] = useState(true);

    // Simulate API fetch
    useEffect(() => {
        const fetchResumes = async () => {
            setLoading(true);
            // Simulate network delay
            await new Promise(resolve => setTimeout(resolve, 800));
            setResumes(MOCK_RESUMES);
            setLoading(false);
        };
        fetchResumes();
    }, []);

    const handleDelete = (id: number) => {
        console.log(`Deleting resume with id: ${id}`);
        setResumes(prev => prev.filter(r => r.id !== id));
    };

    const handleEdit = (id: number) => {
        console.log(`Editing resume with id: ${id}`);
    };

    const handleCreate = () => {
        console.log("Creating new resume...");
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-12">

                {/* HEADER */}
                <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
                    <div>
                        <h1 className="text-2xl md:text-3xl xl:text-4xl font-bold text-gray-900 mb-2">Resume Manager</h1>
                        <p className="text-gray-600 text-sm md:text-lg max-w-2xl">
                            Create, organize, and tailor your resumes in one place. Set a default resume, customize for each job, track usage, and optimize instantly with smart tools.
                        </p>
                    </div>
                    <button
                        onClick={handleCreate}
                        className="bg-[#00A36C] hover:bg-[#008f5d] text-white px-6 py-2.5 rounded-lg text-sm md:text-base font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                        Create Resume <span>+</span>
                    </button>
                </div>

                {/* TOP CARDS SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card 1 */}
                    <motion.div whileHover={{ y: -5 }} className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-full">
                        <div className="flex gap-4 mb-4">
                            <div className="w-16 h-16 shrink-0 bg-purple-50 rounded-lg flex items-center justify-center p-2">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355307/Adobe_Express_-_file_11_1_tbfppx.png" alt="Optimization" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg md:text-xl text-gray-900 leading-tight mb-2">Job-Optimized Resume Builder</h3>
                                <p className="text-xs md:text-sm text-gray-500">Pick a template, fill new info, and your professional resume ready in minutes.</p>
                            </div>
                        </div>
                        <button className="w-full bg-[#8B5CF6] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold uppercase tracking-wide hover:bg-[#7C3AED] transition-colors flex items-center justify-center gap-2">
                            <Wand2 size={14} className="md:w-4 md:h-4" /> Generate My Resume
                        </button>
                    </motion.div>

                    {/* Card 2 */}
                    <motion.div whileHover={{ y: -5 }} className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-full">
                        <div className="flex gap-4 mb-4">
                            <div className="w-16 h-16 shrink-0 bg-green-50 rounded-lg flex items-center justify-center p-2">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355305/Adobe_Express_-_file_10_1_x6jwy8.png" alt="Settings" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h3 className="flex items-center gap-2 text-xs md:text-sm font-semibold text-gray-500 mb-1">
                                    <span className="text-gray-900">Cherry Classic</span> <span className="text-[#00A36C]">• Default</span>
                                </h3>
                                <h3 className="font-bold text-lg md:text-xl text-gray-900 leading-tight mb-2">Ready-to-Use Resume Template</h3>
                                <p className="text-xs md:text-sm text-gray-500">Pick a template, fill in your info, and your professional resume is ready.</p>
                            </div>
                        </div>
                        <button className="w-full bg-[#00A36C] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold uppercase tracking-wide hover:bg-[#008f5d] transition-colors flex items-center justify-center gap-2">
                            Change Template <ArrowRight size={14} className="md:w-4 md:h-4" />
                        </button>
                    </motion.div>

                    {/* Card 3 - Stats */}
                    <motion.div whileHover={{ y: -5 }} className="bg-[#E0F2FE] rounded-xl p-6 border border-blue-100 shadow-sm flex flex-col justify-between h-full">
                        <div>
                            <h3 className="font-bold text-lg md:text-xl text-gray-900 mb-1">Resume Optimization History</h3>
                            <p className="text-xs md:text-sm text-gray-500 mb-4">Access all your job-tailored resumes with match scores and insights.</p>

                            <div className="space-y-3">
                                <div>
                                    <div className="flex justify-between text-xs md:text-sm font-semibold text-gray-700 mb-1">
                                        <span className="flex items-center gap-1"><Download size={12} className="text-blue-500 md:w-4 md:h-4" /> Downloads</span>
                                        <span>2/10</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-blue-100 rounded-full overflow-hidden">
                                        <div className="h-full w-[20%] bg-blue-500 rounded-full"></div>
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs md:text-sm font-semibold text-gray-700 mb-1">
                                        <span className="flex items-center gap-1"><Wand2 size={12} className="text-purple-500 md:w-4 md:h-4" /> AI Tailoring</span>
                                        <span>3/4</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-purple-100 rounded-full overflow-hidden">
                                        <div className="h-full w-[75%] bg-purple-500 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button className="w-full mt-4 bg-[#3B82F6] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold uppercase tracking-wide hover:bg-[#2563EB] transition-colors">
                            View All Insights
                        </button>
                    </motion.div>
                </div>

                {/* TEMPLATES GRID */}
                <section>
                    <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-1">Resume Templates</h2>
                    <p className="text-sm md:text-lg text-gray-500 mb-6">Choose a template to design a polished, job-ready resume</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {MOCK_TEMPLATES.map((template) => (
                            <div key={template.id} className="group bg-white rounded-xl p-4 border border-gray-100 shadow-sm hover:shadow-lg transition-all">
                                <div className="aspect-[3/4] rounded-lg overflow-hidden bg-gray-50 mb-4 border border-gray-100 relative">
                                    <img src={template.image} alt={template.title} className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105" />
                                    {/* Overlay on Hover */}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors"></div>
                                </div>
                                <div className="flex justify-center">
                                    <button className="bg-[#00A36C] text-white px-8 py-2 rounded-full text-sm md:text-base font-bold shadow-lg shadow-green-900/10 hover:shadow-green-900/20 hover:-translate-y-0.5 transition-all opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0">
                                        Use Template
                                    </button>
                                </div>
                                {/* Mobile visible button fallback */}
                                <div className="flex justify-center md:hidden mt-2">
                                    <button className="bg-[#00A36C] text-white px-8 py-2 rounded-full text-sm font-bold shadow-sm w-full">Use Template</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* AI SUGGESTION BANNER */}
                <div className="bg-gradient-to-r from-[#ECFDF5] to-[#F0FDF4] rounded-2xl border border-[#D1FAE5] shadow-sm relative overflow-hidden flex flex-col md:flex-row items-center py-6 md:py-0 min-h-[180px]">
                    {/* Left Image (Mess) */}
                    <div className="hidden md:block absolute left-0 top-0 h-full w-auto max-w-[40%] opacity-100 pointer-events-none z-0">
                        <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355335/42888e3b-f55d-4f55-99c5-5d9cc3bd2f45_1_1_sydcfj.png" alt="Background" className="h-full w-full object-cover object-left" />
                    </div>

                    {/* Content Middle */}
                    <div className="flex-1 md:pl-10 p-6 md:pr-48 text-center md:text-left z-10">
                        <h2 className="text-xl md:text-3xl font-serif font-bold text-gray-900 mb-2">
                            <span className="text-[#00A36C]">Psst...</span> Panda Has a Smart<br className="hidden md:block" /> Suggestion Just for You 👀
                        </h2>
                        <p className="text-xs md:text-base text-gray-500 mb-4 max-w-lg">Premium unlocks advanced AI tips and personalized insights made just for you.</p>
                        <button className="bg-[#00A36C] text-white px-6 py-2 rounded-lg text-sm md:text-base font-bold shadow-lg shadow-green-900/10 hover:bg-[#008f5d] transition-colors">
                            Upgrade Now 👑
                        </button>
                    </div>

                    {/* Right Image (Panda) */}
                    <div className="md:absolute md:right-4 md:-bottom-4 w-32 md:w-56 xl:w-64 shrink-0 z-10 mt-4 md:mt-0">
                        <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355300/Adobe_Express_-_file_13_1_1_tjjjxr.png" alt="Panda" className="w-full h-auto object-contain" />
                    </div>
                </div>

                {/* RESUME TABLE DASHBOARD */}
                <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 md:p-8 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
                        <h2 className="text-xl md:text-2xl font-bold text-gray-900">My Resumes</h2>

                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <div className="relative flex-1 md:w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input type="text" placeholder="Search..." className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm md:text-base focus:outline-none focus:ring-1 focus:ring-green-500" />
                            </div>
                            <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm md:text-base font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                                <Filter size={16} className="md:w-5 md:h-5" /> Filters
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[800px]">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[40%]">File Name</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Status</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Last Modified</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">ATS Score</th>
                                    <th className="px-6 py-4 text-right text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    // Loading Skeletons
                                    Array(4).fill(null).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-3/4"></div></td>
                                            <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded-full w-20"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                                            <td className="px-6 py-4"><div className="h-10 w-10 rounded-full bg-gray-200"></div></td>
                                            <td className="px-6 py-4 text-right"><div className="h-4 bg-gray-200 rounded w-8 ml-auto"></div></td>
                                        </tr>
                                    ))
                                ) : (
                                    resumes.map((resume) => (
                                        <tr key={resume.id} className="group hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2 rounded-lg ${resume.filename.includes('Draft') ? 'bg-gray-100 text-gray-500' : 'bg-orange-50 text-orange-600'}`}>
                                                        <FileText size={20} className="md:w-6 md:h-6" />
                                                    </div>
                                                    <div>
                                                        <div className="font-semibold text-gray-900 md:text-base group-hover:text-[#00A36C] transition-colors cursor-pointer">{resume.filename}</div>
                                                        <div className="text-xs md:text-sm text-gray-400">Created via Job-Optimizer</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-3 py-1 rounded-full text-xs md:text-sm font-semibold border 
                                            ${resume.status === 'Active' ? 'bg-green-50 text-green-600 border-green-100' :
                                                        resume.status === 'Tailored' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                                            'bg-gray-100 text-gray-600 border-gray-200'}`}>
                                                    {resume.status === 'Active' && '● Active'}
                                                    {resume.status === 'Tailored' && 'Tailored'}
                                                    {resume.status === 'Draft' && 'Draft'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-sm md:text-base text-gray-500">
                                                {resume.lastModified}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <CircularScore score={resume.atsScore} />
                                                    <span className="text-xs md:text-sm font-medium text-gray-600">{resume.atsLabel}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => handleEdit(resume.id)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={() => handleDelete(resume.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                        <Trash2 size={16} />
                                                    </button>
                                                    <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                                                        <MoreVertical size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination / Footer */}
                    <div className="p-4 border-t border-gray-100 text-xs md:text-sm text-gray-500 flex justify-between items-center">
                        <span>Showing 1 of 10 resumes</span>
                        <div className="flex gap-1">
                            <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50">Previous</button>
                            <button className="px-3 py-1 border border-gray-200 rounded hover:bg-gray-50">Next</button>
                        </div>
                    </div>
                </section>

            </main>
        </div>
    );
}
