import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { RefreshCw, FileText, ChevronRight, TrendingUp, MoreVertical } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { atsApi, type AtsSummaryItem } from '../../../services/atsApi';

const formatDate = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const getScoreColor = (score: number) => {
    if (score >= 80) return '#059669'; // Emerald
    if (score >= 60) return '#D97706'; // Amber
    return '#DC2626'; // Red
};

const getScoreBgColor = (score: number) => {
    if (score >= 80) return '#D1FAE5'; // Light Emerald
    if (score >= 60) return '#FEF3C7'; // Light Amber
    return '#FEE2E2'; // Light Red
};

const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 110 }) => {
    const strokeWidth = 10;
    const radius = (size - strokeWidth * 2) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;
    const center = size / 2;
    const color = getScoreColor(score);

    return (
        <div className="relative flex items-center justify-center shrink-0 bg-white rounded-full p-2 shadow-sm" style={{ width: size, height: size }}>
            <svg width={size - 16} height={size - 16} viewBox={`0 0 ${size - 16} ${size - 16}`} className="-rotate-90 absolute inset-0 m-auto">
                <circle cx={(size - 16) / 2} cy={(size - 16) / 2} r={radius - 8} stroke="#F3F4F6" strokeWidth={strokeWidth} fill="none" />
                <circle cx={(size - 16) / 2} cy={(size - 16) / 2} r={radius - 8} stroke={color} strokeWidth={strokeWidth}
                    strokeLinecap="round" strokeDasharray={circumference - (16 * Math.PI)} strokeDashoffset={offset - (16 * Math.PI)} fill="none" />
            </svg>
            <div className="flex flex-col items-center z-10 text-center">
                <span className="text-2xl font-extrabold text-gray-900 leading-none">{score}<span className="text-sm text-gray-400 font-bold">/100</span></span>
                <span className="text-[9px] uppercase font-bold text-gray-500 tracking-wider mt-1">SCORE</span>
            </div>
        </div>
    );
};

export const AtsLandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [items, setItems] = useState<AtsSummaryItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                setError(null);
                const token = await getToken();
                if (!token) return;
                const res = await atsApi.fetchSummaries(token);
                setItems(res.data.data || []);
            } catch (err: any) {
                setError(err.response?.data?.message || err.message || 'Failed to load summaries');
            } finally {
                setLoading(false);
            }
        };
        void load();
    }, [getToken]);

    const handleCheckScore = () => navigate('/ats-check/analyze');
    const handleViewReport = (resumeId: number) => navigate(`/ats-check/report/${resumeId}`);
    const latestItem = items[0];

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-['Outfit',sans-serif]">
            <DashboardNavbar />

            <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
                {/* ── HERO SECTION ─────────────────────────────────────────────────────── */}
                <section className="bg-gradient-to-b from-[#EBF4FF] to-[#DCEBFF] border border-[#CDE0FF] rounded-[2rem] p-8 md:p-10 relative shadow-sm overflow-hidden">
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                        <div className="flex-1 text-center md:text-left">
                            <h1 className="text-4xl md:text-[42px] font-extrabold text-gray-900 leading-tight mb-4">
                                <span className="text-[#2563EB]">ATS-Friendly</span> Resume Evaluator
                            </h1>
                            <p className="text-[15px] text-gray-700 font-medium max-w-lg mb-8 leading-relaxed mx-auto md:mx-0">
                                Ensure your resume gets noticed! Our ATS-Friendly Resume Evaluator scans your resume
                                against industry-standard Applicant Tracking Systems.
                            </p>
                            <button
                                onClick={handleCheckScore}
                                className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-md hover:shadow-lg sm:w-auto w-full"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z" /><path d="m14 7 3 3" /><path d="M5 6v4" /><path d="M19 14v4" /><path d="M10 2v2" /><path d="M7 8H3" /><path d="M21 16h-4" /><path d="M11 3H9" /></svg>
                                Check ATS Score
                            </button>
                        </div>
                        <div className="hidden md:block w-72 lg:w-80 shrink-0">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772602147/Adobe_Express_-_file_37_1_vlqe8s.png"
                                alt="ATS Evaluator Gauge"
                                className="w-full h-auto object-contain drop-shadow-xl"
                            />
                        </div>
                    </div>

                    {/* Scorecard inside hero */}
                    <div className="relative z-20 mt-10 bg-[#F4EFE6] rounded-[1.5rem] p-6 lg:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-[#E8E3D8] shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
                        <div className="flex items-center gap-6">
                            <ScoreRing score={latestItem?.score ?? 92} />
                            <div>
                                <h3 className="text-[22px] font-extrabold text-gray-900 leading-snug mb-3">
                                    Check Out How Your Current<br />Resume Ranked!
                                </h3>
                                {latestItem ? (
                                    <div className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm">
                                        <FileText className="text-red-500" size={16} />
                                        <span className="text-sm font-bold text-gray-700">{latestItem.resume_name}</span>
                                    </div>
                                ) : (
                                    <div className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm">
                                        <FileText className="text-gray-400" size={16} />
                                        <span className="text-sm text-gray-500">No resume analyzed yet</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 w-full md:w-auto mt-2 md:mt-0 items-center md:items-end">
                            <button
                                onClick={() => latestItem && handleViewReport(latestItem.resume_id)}
                                disabled={!latestItem}
                                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-md hover:shadow-lg"
                            >
                                <TrendingUp size={18} />
                                View Analysis
                            </button>
                            <button
                                onClick={handleCheckScore}
                                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-6 py-2.5 rounded-xl font-bold transition-colors shadow-sm"
                            >
                                Refresh score
                            </button>
                            {latestItem?.analyzed_on && (
                                <p className="text-[11px] font-medium text-gray-500 mt-1 uppercase tracking-wide">
                                    Last analyzed on {formatDate(latestItem.analyzed_on)}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* ── MY RESUME SCORES ─────────────────────────────────────────── */}
                <section>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                        <div>
                            <h2 className="text-2xl font-extrabold text-gray-900 mb-1">My Resume Scores</h2>
                            <p className="text-[15px] text-gray-600 font-medium">Choose a template to design a polished Cover Letter</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <svg className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    placeholder="Search"
                                    className="pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl font-medium text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-transparent min-w-[220px] shadow-sm"
                                />
                            </div>
                            <div className="relative">
                                <select className="appearance-none pl-4 pr-10 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#059669] shadow-sm cursor-pointer">
                                    <option>Most Recent</option>
                                    <option>Highest Score</option>
                                    <option>Lowest Score</option>
                                </select>
                                <svg className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {loading && <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-[#059669] border-t-transparent rounded-full animate-spin"></div></div>}
                    {error && !loading && <div className="py-6 text-sm text-red-600 font-bold bg-red-50 rounded-xl text-center border border-red-100">{error}</div>}

                    {!loading && !error && items.length === 0 && (
                        <div className="py-16 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col items-center">
                            <FileText size={48} className="text-gray-300 mb-4" />
                            <p className="text-gray-500 font-bold text-lg mb-4">No ATS scans yet.</p>
                            <button onClick={handleCheckScore} className="bg-[#059669] hover:bg-[#047857] text-white font-bold py-2.5 px-6 rounded-xl transition-colors shadow-md">
                                Check ATS Score
                            </button>
                        </div>
                    )}

                    {!loading && !error && items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {items.map((item) => (
                                <div key={item.resume_id} className="bg-[#FAF9F6] rounded-2xl border border-[#E5E5E5] overflow-hidden flex flex-col group hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
                                    {/* Preview Body */}
                                    <div className="h-64 bg-[#F2F1E8] relative flex items-center justify-center p-6 border-b border-[#E5E5E5]">
                                        <div className="bg-white w-full h-full border border-gray-200 rounded-lg shadow-sm p-4 relative overflow-hidden flex flex-col items-center">
                                            {/* Fake resume text lines */}
                                            <div className="w-1/2 h-2.5 bg-gray-300 rounded-full mb-4"></div>
                                            <div className="w-3/4 h-2 bg-gray-200 rounded-full mb-3"></div>
                                            <div className="w-full h-2 bg-gray-100 rounded-full mb-3"></div>
                                            <div className="w-5/6 h-2 bg-gray-200 rounded-full mb-8"></div>

                                            <div className="w-full h-2 bg-gray-200 rounded-full mb-3"></div>
                                            <div className="w-4/5 h-2 bg-gray-100 rounded-full mb-3"></div>
                                            <div className="w-full h-2 bg-gray-200 rounded-full"></div>
                                        </div>
                                        {/* Overlay button */}
                                        <div className="absolute inset-0 bg-[#059669]/10 backdrop-blur-[1px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-t-2xl">
                                            <button
                                                onClick={() => handleViewReport(item.resume_id)}
                                                className="bg-[#059669] hover:bg-[#047857] text-white font-bold px-6 py-2.5 rounded-xl shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-all"
                                            >
                                                View Report
                                            </button>
                                        </div>
                                    </div>
                                    {/* Footer */}
                                    <div className="p-5 bg-white">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="pr-2">
                                                <h3 className="font-extrabold text-gray-900 text-[15px] mb-1 truncate" title={item.resume_name}>{item.resume_name}</h3>
                                                <p className="text-xs text-gray-500 font-medium tracking-wide">Updated {formatDate(item.analyzed_on)}</p>
                                            </div>
                                            <button className="text-gray-400 hover:text-gray-900 transition-colors p-1">
                                                <MoreVertical size={20} />
                                            </button>
                                        </div>
                                        <div>
                                            <span
                                                className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm border border-transparent"
                                                style={{ backgroundColor: getScoreBgColor(item.score), color: getScoreColor(item.score), borderColor: getScoreBgColor(item.score) === '#D1FAE5' ? '#A7F3D0' : getScoreBgColor(item.score) === '#FEF3C7' ? '#FDE68A' : '#FECACA' }}
                                            >
                                                Resume Score: {item.score}%
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* ── PROMO BANNER ───────────────────────────────────────────────── */}
                <section className="rounded-[2.5rem] overflow-hidden shadow-sm border border-gray-100">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602929/Frame_1891_ck1vpj.png"
                        alt="Premium Upgrade Banner"
                        className="w-full h-auto object-cover hover:scale-[1.01] transition-transform duration-500 cursor-pointer"
                    />
                </section>

                {/* ── HOW IT WORKS ────────────────────────────────────────────── */}
                <section className="bg-white rounded-[2.5rem] p-10 md:p-14 shadow-sm border border-gray-200 max-w-5xl mx-auto my-12 relative overflow-hidden">
                    <h2 className="text-[28px] md:text-[32px] font-extrabold text-gray-900 text-center mb-16 flex items-center justify-center gap-3">
                        Panda's Guide: How It Works <span className="text-4xl text-[1.2em]">🐼</span>
                    </h2>

                    <div className="relative flex flex-col md:flex-row items-center justify-between gap-12 md:gap-4 px-2 md:px-8">
                        {/* Dashed connector line */}
                        <div className="hidden md:block absolute top-[2.25rem] left-[15%] right-[15%] border-t-[3px] border-dashed border-[#A7F3D0] z-0" />

                        {[
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/upload-file_1_dnli4s.png',
                                title: '1. Upload Your Resume',
                                desc: 'Send us your resume (PDF or DOCX), and let our system do the magic safely! ✨',
                            },
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png',
                                title: '2. AI-Powered Review',
                                desc: 'Our AI scans your resume for keywords, formatting, and content to give you an ATS score.',
                            },
                            {
                                img: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356791/Adobe_Express_-_file_19_1_duznzg.png',
                                title: '3. Check Your Results',
                                desc: 'See your resume score and quick tips to improve it instantly! ✅',
                            },
                        ].map((step, i) => (
                            <div key={i} className="relative z-10 flex flex-col items-center text-center flex-1 w-full max-w-[280px]">
                                <div className="w-[84px] h-[84px] rounded-full flex items-center justify-center mb-6 bg-[#D1FAE5] shadow-sm border-8 border-white ring-1 ring-gray-100">
                                    <div className="w-[60px] h-[60px] rounded-full flex items-center justify-center bg-[#059669] shadow-inner">
                                        <img src={step.img} alt={step.title} className="w-8 h-8 object-contain" />
                                    </div>
                                </div>
                                <h3 className="text-[19px] font-extrabold text-gray-900 mb-2">{step.title}</h3>
                                <p className="text-[14px] text-gray-600 font-medium leading-relaxed max-w-[240px]">{step.desc}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-center mt-14">
                        <button
                            onClick={handleCheckScore}
                            className="inline-flex items-center gap-2.5 bg-[#059669] hover:bg-[#047857] text-white font-extrabold px-10 py-3.5 rounded-xl shadow-[0_4px_14px_0_rgba(5,150,105,0.39)] hover:shadow-[0_6px_20px_rgba(5,150,105,0.23)] transition-all transform hover:-translate-y-1 text-[15px]"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                            Check your Score!
                        </button>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default AtsLandingPage;
