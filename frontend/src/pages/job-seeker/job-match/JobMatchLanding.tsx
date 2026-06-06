import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { Search, Filter, PlayCircle } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import { fetchJobMatchHistory } from '../../../store/slices/jobMatchSlice';
import { formatUtcToLocal } from '../../../lib/dateTime';

// ─── Helpers ──────────────────────────────────────────────────────────────────

// --- Score Gauge (from CareerHub) ---
function ScoreGauge({ score }: { score: number }) {
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    let color = "text-red-500";
    if (score >= 80) color = "text-green-500";
    else if (score >= 60) color = "text-orange-500";
    else if (score >= 40) color = "text-yellow-500";

    return (
        <div className="relative flex items-center justify-center w-12 h-12 shrink-0">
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

// ─── History Row ─────────────────────────────────────────────────────────────

// --- Helpers ---
const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    return formatUtcToLocal(iso, { format: 'MMM D, YYYY', fallback: '—' });
};

const getMatchBadge = (score: number): { label: string; className: string } => {
    if (score >= 80) return { label: 'High Match', className: 'bg-green-100 text-green-700' };
    if (score >= 65) return { label: 'Good Match', className: 'bg-orange-100 text-orange-700' };
    if (score >= 50) return { label: 'Average Match', className: 'bg-yellow-100 text-yellow-700' };
    return { label: 'Low Match', className: 'bg-red-100 text-red-700' };
};

const getScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 65) return 'Good';
    if (score >= 50) return 'Medium';
    return 'Low';
};

// (HistoryRow is now inlined in the main component for the card layout)

// ─── Page ─────────────────────────────────────────────────────────────────────

export const JobMatchLanding: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { history, historyLoading } = useSelector((s: RootState) => s.jobMatch);
    const [search, setSearch] = useState('');

    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchJobMatchHistory({ token }));
        };
        void load();
    }, [getToken, dispatch]);

    const filtered = history.filter(item =>
        !search ||
        item.jobTitle?.toLowerCase().includes(search.toLowerCase()) ||
        item.companyName?.toLowerCase().includes(search.toLowerCase()),
    );

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-jakarta">
            <DashboardNavbar />
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6 md:space-y-8">

                {/* --- HERO BANNER (Refined) --- */}
                <div
                    className="rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-sm flex flex-col md:flex-row items-center justify-between"
                    style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #FFEBC7 100%)' }}
                >
                    {/* Decorative Lines (Top Left) */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773115173/Group_7_bfn99y.png"
                        alt=""
                        className="absolute top-0 left-0 w-24 md:w-40 opacity-60 pointer-events-none"
                    />

                    {/* Decorative Circles (Right Side) */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773115174/Group_8_hgaggc.png"
                        alt=""
                        className="absolute top-0 right-0 h-full w-auto opacity-80 pointer-events-none object-cover"
                    />

                    <div className="z-10 max-w-xl">
                        <h1 className="text-2xl md:text-4xl font-bold text-gray-900 mb-3">
                            AI Job Match Hub
                        </h1>
                        <p className="text-sm md:text-base text-gray-700 mb-6 leading-relaxed">
                            Ensure your resume gets noticed! Our ATS-Friendly Resume Evaluator scans your resume against industry-standard Applicant Tracking Systems.
                        </p>
                        <button
                            onClick={() => {
                                if (agentManaged?.isManagedByAgent) {
                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                    return;
                                }
                                navigate('/job-match/analyze');
                            }}
                            className={`${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-orange-500/20 shadow-lg'} px-6 py-2.5 rounded-xl font-bold text-sm md:text-base transition-all flex items-center gap-2`}
                        >
                            <PlayCircle size={18} fill="currentColor" stroke="none" className="text-white/20 md:w-5 md:h-5" /> 
                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'See Your Match!'}
                        </button>
                    </div>

                    <div className="z-10 mt-6 md:mt-0 md:w-1/3 flex justify-center md:justify-end">
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356792/Adobe_Express_-_file_20_1_is1wu3.png"
                            alt="Briefcase"
                            className="w-32 md:w-56 h-auto object-contain drop-shadow-lg"
                        />
                    </div>
                </div>

                {/* --- MATCH HISTORY SECTION (Card Layout) --- */}
                <section>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-6">
                        <div>
                            <h2 className="text-xl md:text-2xl font-bold text-gray-900">My Job Match History</h2>
                            <p className="text-sm text-gray-500 mt-1">View all the jobs that matched your profile and skills.</p>
                        </div>
                        <div className="flex gap-2 md:gap-3 w-full md:w-auto mt-2 md:mt-0">
                            <div className="relative flex-1 md:w-80">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    placeholder="Search"
                                    className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white shadow-sm"
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                />
                            </div>
                            <button className="px-3 md:px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-1.5 md:gap-2 shadow-sm shrink-0">
                                <Filter size={14} className="md:w-4 md:h-4" /> Filters
                            </button>
                        </div>
                    </div>

                    <div className="bg-transparent md:bg-white md:rounded-[2rem] md:p-8 md:shadow-sm md:border md:border-gray-100">
                        {/* Header for Desktop */}
                        <div className="hidden md:grid grid-cols-[2.5fr_1fr_1fr_1.5fr] px-4 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                            <span>Recent Matches</span>
                            <span className="text-center">Matches</span>
                            <span className="text-center">Last Searched</span>
                            <span className="text-center">Job Score</span>
                        </div>

                        <div className="space-y-4 md:space-y-4">
                            {historyLoading ? (
                                Array(5).fill(null).map((_, i) => (
                                    <div key={i} className="h-24 bg-gray-50 rounded-2xl animate-pulse" />
                                ))
                            ) : filtered.length === 0 ? (
                                <div className="py-20 text-center bg-white rounded-2xl">
                                    <div className="flex flex-col items-center justify-center">
                                        <span className="text-6xl mb-4">🤖</span>
                                        <h3 className="text-lg font-bold text-gray-900">No job matches yet</h3>
                                        <p className="text-sm text-gray-400 mt-1 mb-8">Start by analyzing a job match to see your history here.</p>
                                        <button
                                            onClick={() => {
                                                if (agentManaged?.isManagedByAgent) {
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                navigate('/job-match/analyze');
                                            }}
                                            className={`${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-[#059669] hover:bg-[#047857] text-white shadow-green-600/20 shadow-lg'} px-8 py-3 rounded-xl font-bold transition-all`}
                                        >
                                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : '✨ Start Your First Match'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                filtered.map(item => (
                                    <div
                                        key={item.id}
                                        onClick={() => navigate(`/job-match/results/${item.id}`)}
                                        className="group bg-white border border-gray-200 rounded-2xl p-4 md:p-4 flex flex-col md:grid md:grid-cols-[2.5fr_1fr_1fr_1.5fr] items-start md:items-center cursor-pointer hover:border-green-300 hover:shadow-md transition-all gap-4 shadow-sm md:shadow-none"
                                    >
                                        {/* Mobile top row: Logo, Title, Score Right */}
                                        <div className="flex w-full justify-between items-start md:items-center">
                                            <div className="flex items-center gap-3 md:gap-4 md:w-full">
                                                <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl border border-gray-100 p-1.5 md:p-2 flex items-center justify-center shrink-0 bg-white overflow-hidden">
                                                    {item.companyName ? (
                                                        <img
                                                            src={`https://logo.clearbit.com/${item.companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`}
                                                            onError={(e) => {
                                                                (e.target as HTMLImageElement).onerror = null;
                                                                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(item.companyName || 'C')}&background=random&color=fff&bold=true`;
                                                            }}
                                                            alt={item.companyName}
                                                            className="w-full h-full object-contain"
                                                        />
                                                    ) : (
                                                        <img
                                                            src={`https://ui-avatars.com/api/?name=C&background=random&color=fff&bold=true`}
                                                            alt="Company Logo"
                                                            className="w-full h-full object-contain"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="font-bold text-gray-900 text-[13px] md:text-base leading-tight md:leading-normal truncate group-hover:text-green-700 transition-colors">
                                                        {item.jobTitle || 'Untitled Job'}
                                                    </h4>
                                                    <p className="text-[11px] md:text-sm text-gray-500 truncate mt-0.5">{item.companyName || '—'}</p>
                                                </div>
                                            </div>

                                            {/* Mobile Score Gauge */}
                                            <div className="flex md:hidden items-center justify-center pl-2">
                                                <ScoreGauge score={item.matchScore ?? 0} />
                                                <span className="ml-1.5 text-xs font-bold text-gray-800 shrink-0">{getScoreLabel(item.matchScore ?? 0)}</span>
                                            </div>
                                        </div>

                                        {/* Mobile Info row: match label & date */}
                                        <div className="flex items-center gap-4 w-full md:hidden pt-2 border-t border-gray-50">
                                            <div className="flex items-center">
                                                {(() => { const b = getMatchBadge(item.matchScore ?? 0); return (
                                                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide ${b.className}`}>
                                                        {b.label}
                                                    </span>
                                                ); })()}
                                            </div>
                                            <div className="flex items-center text-[11px] text-gray-500 font-medium">
                                                {formatDate(item.createdOn)}
                                            </div>
                                        </div>


                                        {/* Desktop Only Data Columns */}
                                        <div className="hidden md:flex items-center justify-center py-2">
                                            {(() => { const b = getMatchBadge(item.matchScore ?? 0); return (
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${b.className}`}>
                                                    {b.label}
                                                </span>
                                            ); })()}
                                        </div>

                                        <div className="hidden md:flex items-center justify-center py-2 text-xs md:text-sm text-gray-500 font-medium">
                                            {formatDate(item.createdOn)}
                                        </div>

                                        <div className="hidden md:flex items-center justify-center gap-3 py-2">
                                            <ScoreGauge score={item.matchScore ?? 0} />
                                            <span className="text-xs md:text-sm font-bold text-gray-800">{getScoreLabel(item.matchScore ?? 0)}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="mt-8 flex items-center justify-between text-xs text-gray-400 border-t border-gray-50 pt-6">
                            <span>Showing {filtered.length} of {history.length} Matches</span>
                            <div className="flex gap-2">
                                <button className="px-4 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600 font-medium bg-white">Previous</button>
                                <button className="px-4 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600 font-medium bg-white">Next</button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* --- HOW IT WORKS GUIDE (Migrate from CareerHub) --- */}
                <section className="bg-white rounded-3xl p-8 border border-gray-200 shadow-sm text-center">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-12 flex items-center justify-center gap-2">
                        Panda's Guide: How It Works 🐼
                    </h2>

                    <div className="relative flex flex-col md:flex-row justify-between items-center gap-8 md:gap-4 max-w-4xl mx-auto">

                        {/* Connecting Line (Desktop) */}
                        <div className="hidden md:block absolute top-[28%] left-[10%] right-[10%] h-0.5 border-t-2 border-dashed border-green-200 z-0"></div>

                        {/* Step 1 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-20 h-20 rounded-full bg-[#059669] border-4 border-white shadow-lg flex items-center justify-center mb-6">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/upload-file_1_dnli4s.png" alt="Upload" className="w-10 h-10 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">1. Upload Your Resume</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">Send us your resume (PDF or DOCX), and let our system do the magic safely! ✨</p>
                        </div>

                        {/* Step 2 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-20 h-20 rounded-full bg-[#059669] border-4 border-white shadow-lg flex items-center justify-center mb-4">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png" alt="AI Scan" className="w-12 h-12 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">2. AI-Powered Review</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">Our AI scans your resume for keywords, formatting, and content to give you an ATS score.</p>
                        </div>

                        {/* Step 3 */}
                        <div className="relative z-10 flex flex-col items-center max-w-[240px]">
                            <div className="w-20 h-20 rounded-full bg-[#059669] border-4 border-white shadow-lg flex items-center justify-center mb-6">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770356791/Adobe_Express_-_file_19_1_duznzg.png" alt="Results" className="w-10 h-10 object-contain" />
                            </div>
                            <h3 className="font-bold text-gray-900 mb-2 md:text-lg">3. Check Your Results</h3>
                            <p className="text-xs md:text-sm text-gray-500 leading-relaxed">See your resume score and quick tips to improve it instantly! ✅</p>
                        </div>
                    </div>

                    <div className="mt-12">
                        <button
                            type="button"
                            onClick={() => {
                                if (agentManaged?.isManagedByAgent) {
                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                    return;
                                }
                                navigate('/job-match/analyze');
                            }}
                            className={`${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none opacity-50' : 'bg-[#059669] hover:bg-[#047857] text-white shadow-green-500/30 shadow-lg'} px-8 py-3 rounded-lg font-bold md:text-lg transition-all flex items-center gap-2 mx-auto`}
                        >
                            <PlayCircle size={18} fill="currentColor" stroke="none" className="text-white/20 md:w-5 md:h-5" />
                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'See Your Match!'}
                        </button>
                    </div>
                </section>

            </main>
        </div>
    );
};

export default JobMatchLanding;
