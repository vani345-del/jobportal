import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { Search, Filter, Edit2, Trash2, PlayCircle } from 'lucide-react';

// --- TYPES ---

interface Match {
    id: number;
    role: string;
    company: string;
    logo: string;
    status: 'High Match' | 'Top 5% Applicant';
    lastSearched: string;
    score: number;
    scoreLabel: 'Excellent' | 'Good' | 'Medium' | 'Low';
}

// --- MOCK DATA ---

const MOCK_MATCHES: Match[] = [
    {
        id: 1,
        role: "Senior Product Designer",
        company: "Master Version",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/MasterCard_Logo.svg/1200px-MasterCard_Logo.svg.png",
        status: "High Match",
        lastSearched: "22 Jan 2026",
        score: 92,
        scoreLabel: "Excellent"
    },
    {
        id: 2,
        role: "UX Researcher",
        company: "Google",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/Google_%22G%22_Logo.svg/1200px-Google_%22G%22_Logo.svg.png",
        status: "High Match",
        lastSearched: "20 Jan 2026",
        score: 85,
        scoreLabel: "Good"
    },
    {
        id: 3,
        role: "AI Product Designer",
        company: "WireFlow Technologies",
        logo: "https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg",
        status: "Top 5% Applicant",
        lastSearched: "20 Jan 2026",
        score: 69,
        scoreLabel: "Medium"
    },
    {
        id: 4,
        role: "Digital Marketing",
        company: "Innovative Technologies",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/TCS_Logo.svg/1200px-TCS_Logo.svg.png",
        status: "High Match",
        lastSearched: "20 Jan 2026",
        score: 58,
        scoreLabel: "Medium"
    },
    {
        id: 5,
        role: "AI Engineer",
        company: "Amazon",
        logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Amazon_icon.svg/2048px-Amazon_icon.svg.png",
        status: "Top 5% Applicant",
        lastSearched: "20 Jan 2026",
        score: 30,
        scoreLabel: "Low"
    },
    {
        id: 6,
        role: "Backend Engineer",
        company: "Apple Inc",
        logo: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg",
        status: "Top 5% Applicant",
        lastSearched: "20 Jan 2026",
        score: 50,
        scoreLabel: "Medium"
    }
];

// --- SUB-COMPONENTS ---

function ScoreGauge({ score }: { score: number }) {
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    let color = "text-red-500";
    if (score >= 80) color = "text-green-500";
    else if (score >= 60) color = "text-orange-500";
    else if (score >= 40) color = "text-yellow-500";

    return (
        <div className="relative flex items-center justify-center w-12 h-12">
            <svg className="transform -rotate-90 w-12 h-12">
                <circle
                    cx="24"
                    cy="24"
                    r={String(radius)}
                    stroke="#E5E7EB"
                    strokeWidth="4"
                    fill="transparent"
                />
                <circle
                    cx="24"
                    cy="24"
                    r={String(radius)}
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="transparent"
                    strokeDasharray={String(circumference)}
                    strokeDashoffset={String(strokeDashoffset)}
                    strokeLinecap="round"
                    className={color}
                />
            </svg>
            <span className="absolute text-[10px] font-bold text-gray-700">{score}%</span>
        </div>
    );
}

export default function CareerHub() {
    const navigate = useNavigate();
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Simulate fetch
        setTimeout(() => {
            setMatches(MOCK_MATCHES);
            setLoading(false);
        }, 800);
    }, []);

    const handleDelete = (id: number) => {
        console.log("Delete match", id);
        setMatches(prev => prev.filter(m => m.id !== id));
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8 lg:space-y-12">

                {/* 1. HERO BANNER */}
                <div
                    className="rounded-3xl p-8 md:p-12 relative overflow-hidden shadow-sm flex flex-col md:flex-row items-center justify-between"
                    style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #FFEBC7 100%)' }}
                >
                    {/* Dotted Pattern Overlay */}
                    <div className="absolute top-0 right-0 w-1/2 h-full opacity-30 pointer-events-none z-0"
                        style={{ backgroundImage: 'radial-gradient(#F59E0B 2px, transparent 2px)', backgroundSize: '24px 24px' }}>
                    </div>

                    <div className="z-10 max-w-xl">
                        <h1 className="text-2xl md:text-5xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                            Panda's Career Compass <span className="text-3xl md:text-5xl">🧭</span>
                        </h1>
                        <p className="text-sm md:text-lg text-gray-700 mb-6 leading-relaxed">
                            Ensure your resume gets noticed! Our ATS-Friendly Resume Evaluator scans your resume against industry-standard Applicant Tracking Systems.
                        </p>
                        <button className="bg-[#EA580C] hover:bg-[#C2410C] text-white px-8 py-3 rounded-xl font-bold text-sm md:text-base shadow-lg shadow-orange-500/20 transition-all flex items-center gap-2">
                            <PlayCircle size={18} fill="currentColor" stroke="none" className="text-white/20 md:w-5 md:h-5" /> See Your Match!
                        </button>
                    </div>

                    <div className="z-10 mt-6 md:mt-0 md:w-1/3 flex justify-center md:justify-end">
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356792/Adobe_Express_-_file_20_1_is1wu3.png"
                            alt="Briefcase"
                            className="w-48 md:w-64 h-auto object-contain drop-shadow-lg"
                        />
                    </div>
                </div>

                {/* 2. MATCH HISTORY TABLE */}
                <section className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 md:p-8 flex flex-col md:flex-row justify-between items-center gap-4 border-b border-gray-100 bg-gray-50/50">
                        <div>
                            <h2 className="text-xl md:text-2xl font-bold text-gray-900">My Job Match History</h2>
                            <p className="text-xs md:text-sm text-gray-500">View all the jobs that matched your profile and skills.</p>
                        </div>
                        <div className="flex gap-3 w-full md:w-auto">
                            <div className="relative flex-1 md:w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input type="text" placeholder="Search" className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-gray-200 text-sm md:text-base focus:outline-none focus:ring-1 focus:ring-green-500 bg-white" />
                            </div>
                            <button className="px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm md:text-base font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-2">
                                <Filter size={16} className="md:w-5 md:h-5" /> Filters
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[900px]">
                            <thead>
                                <tr className="text-left text-xs md:text-sm font-semibold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                                    <th className="px-8 py-6 w-[35%]">Recent Matches</th>
                                    <th className="px-6 py-6 w-[20%]">Status</th>
                                    <th className="px-6 py-6 w-[15%]">Last Searched</th>
                                    <th className="px-6 py-6 w-[20%]">Job Score</th>
                                    <th className="px-6 py-6 w-[10%]"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {loading ? (
                                    Array(5).fill(null).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            <td className="px-8 py-6"><div className="h-4 bg-gray-100 rounded w-1/2"></div></td>
                                            <td className="px-6 py-6"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                                            <td className="px-6 py-6"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                                            <td className="px-6 py-6"><div className="h-10 w-10 rounded-full bg-gray-100"></div></td>
                                            <td className="px-6 py-6"></td>
                                        </tr>
                                    ))
                                ) : (
                                    matches.map((match) => (
                                        <tr key={match.id} className="group hover:bg-green-50/30 transition-colors">
                                            <td className="px-8 py-6">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-lg bg-white border border-gray-100 p-2 flex items-center justify-center shrink-0">
                                                        <img src={match.logo} alt={match.company} className="w-full h-full object-contain" />
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-gray-900 md:text-lg group-hover:text-green-700 transition-colors">{match.role}</div>
                                                        <div className="text-xs md:text-sm text-gray-500">{match.company}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-6">
                                                <span className={`px-2 py-1 rounded text-[10px] md:text-xs font-bold uppercase tracking-wide
                                                    ${match.status === 'High Match' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                                                    {match.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-6 text-sm md:text-base text-gray-500 font-medium">
                                                {match.lastSearched}
                                            </td>
                                            <td className="px-6 py-6">
                                                <div className="flex items-center gap-3">
                                                    <ScoreGauge score={match.score} />
                                                    <span className="text-xs md:text-sm font-semibold text-gray-700">{match.scoreLabel}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-6 text-right">
                                                <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={() => handleDelete(match.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="p-4 border-t border-gray-100 text-xs md:text-sm text-gray-500 flex justify-between items-center bg-gray-50/50">
                        <span>Showing 1 of 10 Matches</span>
                        <div className="flex gap-2">
                            <button className="px-3 py-1 border border-gray-200 rounded bg-white hover:bg-gray-50 text-gray-600">Previous</button>
                            <button className="px-3 py-1 border border-gray-200 rounded bg-white hover:bg-gray-50 text-gray-600">Next</button>
                        </div>
                    </div>
                </section>

                {/* 3. HOW IT WORKS GUIDE */}
                <section className="bg-white rounded-3xl p-8 border border-gray-200 shadow-sm text-center">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-12 flex items-center justify-center gap-2">
                        Panda's Guide: How It Works 🐼
                    </h2>

                    <div className="relative flex flex-col md:flex-row justify-between items-center gap-8 md:gap-4 max-w-4xl mx-auto">

                        {/* Connecting Line (Desktop) */}
                        <div className="hidden md:block absolute top-[28%] left-[10%] right-[10%] h-0.5 border-t-2 border-dashed border-blue-200 z-0"></div>

                        {/* Step 1 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-16 h-16 rounded-full bg-green-50 border-4 border-white shadow-lg flex items-center justify-center mb-6">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/upload-file_1_dnli4s.png" alt="Upload" className="w-8 h-8 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">1. Upload Your Resume</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">Send us your resume (PDF or DOCX), and let our system do the magic safely! ✨</p>
                        </div>

                        {/* Step 2 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-20 h-20 rounded-full bg-teal-50 border-4 border-white shadow-lg flex items-center justify-center mb-4">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png" alt="AI Scan" className="w-10 h-10 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">2. AI-Powered Review</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">Our AI scans your resume for keywords, formatting, and content to give you an ATS score.</p>
                        </div>

                        {/* Step 3 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-16 h-16 rounded-full bg-green-50 border-4 border-white shadow-lg flex items-center justify-center mb-6">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356791/Adobe_Express_-_file_19_1_duznzg.png" alt="Results" className="w-8 h-8 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">3. Check Your Results</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">See your resume score and quick tips to improve it instantly! ✅</p>
                        </div>
                    </div>

                    <div className="mt-12">
                        <button
                            type="button"
                            onClick={() => navigate('/ats-check')}
                            className="bg-[#059669] hover:bg-[#047857] text-white px-8 py-3 rounded-lg font-bold md:text-lg shadow-lg shadow-green-500/30 transition-all flex items-center gap-2 mx-auto"
                        >
                            <PlayCircle size={18} fill="currentColor" stroke="none" className="text-white/20 md:w-5 md:h-5" />
                            Go to ATS Scanner
                        </button>
                    </div>
                </section>

            </main>
        </div>
    );
}
