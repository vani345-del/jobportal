import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { FileText, TrendingUp, MoreVertical } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { atsApi, type AtsSummaryItem } from '../../../services/atsApi';
import { resumeBuilderApi, type Resume } from '../resume-builder/api/resumeBuilderApi';
import { useTemplateRenderer } from '../resume-builder/hooks/useTemplateRenderer';
import type { ResumeContent } from '../resume-builder/types';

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

const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 90 }) => {
    const strokeWidth = 4;
    const padding = 12;
    const innerSize = size - padding;
    const radius = (innerSize - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;
    const color = getScoreColor(score);

    return (
        <div className="relative flex items-center justify-center shrink-0 bg-white rounded-full p-1.5 shadow-sm" style={{ width: size, height: size }}>
            <svg width={innerSize} height={innerSize} viewBox={`0 0 ${innerSize} ${innerSize}`} className="-rotate-90 absolute inset-0 m-auto">
                <circle cx={innerSize / 2} cy={innerSize / 2} r={radius} stroke="#F3F4F6" strokeWidth={strokeWidth} fill="none" />
                <circle cx={innerSize / 2} cy={innerSize / 2} r={radius} stroke={color} strokeWidth={strokeWidth}
                    strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} fill="none" />
            </svg>
            <div className="flex flex-col items-center z-10 text-center">
                <span className="text-xl font-extrabold text-gray-900 leading-none">{score}<span className="text-[10px] text-gray-400 font-bold">/100</span></span>
                <span className="text-[8px] uppercase font-bold text-gray-500 tracking-wider mt-0.5">SCORE</span>
            </div>
        </div>
    );
};

// Perfectly scales a real HTML document to fit inside the small card width using an iframe
const AtsActualResumePreview: React.FC<{ resume?: Resume }> = ({ resume }) => {
    if (!resume) {
        return (
            <div className="w-full aspect-[1/1.414] bg-[#F2F1E8] flex items-center justify-center border-b border-[#E5E5E5] text-xs font-bold text-gray-400 uppercase tracking-widest text-center px-4">
                No Resume Data
            </div>
        );
    }

    if (!resume.template?.html_code) {
        // Fallback for uploaded resumes without a template (show parsed text)
        return (
            <div className="w-full h-[200px] bg-white border-b border-[#E5E5E5] p-3 text-[6px] leading-[9px] text-gray-600 overflow-hidden font-sans tracking-tight relative" style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                <div className="w-full text-center border-b border-gray-100 pb-1 mb-2">
                    <div className="text-[8px] font-serif font-bold text-gray-800 uppercase tracking-wide w-full">
                        {resume.user?.first_name || ''} {resume.user?.last_name || ''}
                    </div>
                </div>
                <div className="opacity-90 pb-6 whitespace-pre-wrap">
                    {resume.parsed_text || resume.about || 'No text extracted'}
                </div>
                <div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-white to-transparent pointer-events-none"></div>
            </div>
        );
    }

    const content: ResumeContent = {
        personal_info: {
            first_name: resume.user?.first_name || '',
            last_name: resume.user?.last_name || '',
            headline: resume.headline || '',
            phone: resume.user?.phone || '',
            email: resume.user?.email || '',
            linkedin: resume.user?.linkedin || '',
            github: resume.user?.github || '',
            website: resume.user?.website || '',
            address: resume.user?.address || '',
        },
        summary: resume.about || '',
        experiences: resume.experiences || [],
        educations: resume.educations || [],
        skills: resume.profile_skills || [],
        projects: resume.projects || [],
        certifications: resume.certifications || [],
        publications: resume.publications || [],
    };

    const { renderedHtml } = useTemplateRenderer(resume.template.html_code, content, 'Arial');

    // Add minimal CSS to normalize the scaling element inside the iframe body
    let finalHtml = renderedHtml;
    const fontOverrideStyles = `
        <style>
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                box-sizing: border-box !important;
                background: white !important;
                min-height: 100% !important;
                overflow-x: hidden !important; 
            }
        </style>
    `;
    if (finalHtml.includes('</head>')) {
        finalHtml = finalHtml.replace('</head>', `${fontOverrideStyles}</head>`);
    } else {
        finalHtml = fontOverrideStyles + finalHtml;
    }

    return (
        <div style={{ containerType: 'inline-size' }} className="w-full relative overflow-hidden bg-white border-b border-[#E5E5E5] h-[200px]">
            <div
                className="origin-top-left transition-opacity w-[794px]"
                style={{
                    height: '1123px', // Only render one page since it gets clipped anyway
                    transform: 'scale(calc(100cqw / 794))'
                }}
            >
                <iframe
                    srcDoc={finalHtml}
                    title="Resume Preview"
                    sandbox="allow-same-origin"
                    className="w-full h-full border-none pointer-events-none"
                    scrolling="no"
                    tabIndex={-1}
                />
            </div>
            {/* Fade at bottom to show it's clipped */}
            <div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-white to-transparent pointer-events-none mix-blend-multiply"></div>
        </div>
    );
};

export const AtsLandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [items, setItems] = useState<AtsSummaryItem[]>([]);
    const [resumesMap, setResumesMap] = useState<Record<number, Resume>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                setError(null);
                const token = await getToken();
                if (!token) return;

                const [atsRes, resumesRes] = await Promise.all([
                    atsApi.fetchSummaries(token),
                    resumeBuilderApi.fetchUserResumes(token).catch(() => ({ data: { data: [] } }))
                ]);

                setItems(atsRes.data.data || []);

                const fetchedResumes = resumesRes?.data?.data || [];
                // Fetch fully populated resume objects to get template relations and experiences
                const fullResumePromises = fetchedResumes.map((r: any) =>
                    resumeBuilderApi.fetchResume(r.id, token).catch(() => null)
                );
                const fullResumes = await Promise.all(fullResumePromises);

                const rMap: Record<number, Resume> = {};
                fullResumes.forEach(res => {
                    if (res?.data?.data) {
                        const r = res.data.data;
                        rMap[r.id] = r;
                    }
                });
                setResumesMap(rMap);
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
        <div className="min-h-screen bg-[#F6F5EE] font-['Plus_Jakarta_Sans',sans-serif]">
            <DashboardNavbar />
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
                {/* ── HERO SECTION ─────────────────────────────────────────────────────── */}
                <section
                    className="border border-[#CDE0FF] rounded-[2rem] p-5 md:p-8 relative shadow-sm overflow-hidden"
                    style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #DAEAFF 100%)' }}
                >
                    {/* Decorative Lines (Top Left) */}
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772103828/Group_4_tuicfu.png"
                        alt=""
                        className="absolute top-0 left-0 w-24 md:w-32 opacity-70 pointer-events-none"
                    />
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex-1 text-center md:text-left">
                            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight mb-2">
                                <span className="text-[#2563EB]">ATS-Friendly</span> Resume Evaluator
                            </h1>
                            <p className="text-sm text-gray-700 font-medium max-w-2xl mb-5 leading-relaxed mx-auto md:mx-0">
                                Ensure your resume gets noticed! Our ATS-Friendly Resume Evaluator scans your resume
                                against industry-standard Applicant Tracking Systems.
                            </p>
                            <button
                                onClick={handleCheckScore}
                                className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold transition-all shadow-md hover:shadow-lg sm:w-auto w-full text-sm"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z" /><path d="m14 7 3 3" /><path d="M5 6v4" /><path d="M19 14v4" /><path d="M10 2v2" /><path d="M7 8H3" /><path d="M21 16h-4" /><path d="M11 3H9" /></svg>
                                Check ATS Score
                            </button>
                        </div>
                        <div className="hidden md:block w-24 lg:w-28 shrink-0">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772602147/Adobe_Express_-_file_37_1_vlqe8s.png"
                                alt="ATS Evaluator Gauge"
                                className="w-full h-auto object-contain drop-shadow-xl"
                            />
                        </div>
                    </div>

                    <div className="relative z-20 mt-3 bg-[#F4EFE6] rounded-xl p-2 lg:p-3 flex flex-col md:flex-row items-center justify-between gap-3 border border-[#E8E3D8] shadow-sm">
                        <div className="flex items-center gap-4">
                            <ScoreRing score={latestItem?.score ?? 92} />
                            <div>
                                <h3 className="text-lg md:text-xl font-extrabold text-gray-900 leading-tight mb-2">
                                    Check Out How Your Current<br />Resume Ranked!
                                </h3>
                                {latestItem ? (
                                    <div className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm">
                                        <FileText className="text-red-500" size={16} />
                                        <span className="text-sm font-bold text-gray-700">{latestItem.resume_name}</span>
                                    </div>
                                ) : (
                                    <div className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm">
                                        <FileText className="text-gray-400" size={14} />
                                        <span className="text-xs text-gray-500">No resume analyzed yet</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 w-full md:w-auto mt-2 md:mt-0 items-center md:items-end">
                            <button
                                onClick={() => latestItem && handleViewReport(latestItem.resume_id)}
                                disabled={!latestItem}
                                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white px-5 py-2 rounded-lg font-bold transition-all shadow-sm hover:shadow-md text-sm"
                            >
                                <TrendingUp size={15} />
                                View Analysis
                            </button>
                            <button
                                onClick={handleCheckScore}
                                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-5 py-2 rounded-lg font-bold transition-colors shadow-sm text-sm"
                            >
                                Refresh score
                            </button>
                            {latestItem?.analyzed_on && (
                                <p className="text-xs font-medium text-gray-500 mt-1 uppercase tracking-wide">
                                    Last analyzed on {formatDate(latestItem.analyzed_on)}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* ── MY RESUME SCORES ─────────────────────────────────────────── */}
                <section>
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4">
                        <div>
                            <h2 className="text-2xl font-extrabold text-gray-900 mb-1">My Resume Scores</h2>
                            <p className="text-sm text-gray-600 font-medium">Choose a template to design a polished Cover Letter</p>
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
                        <div className="py-12 bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col items-center">
                            <FileText size={48} className="text-gray-300 mb-4" />
                            <p className="text-gray-500 font-bold text-lg mb-4">No ATS scans yet.</p>
                            <button onClick={handleCheckScore} className="bg-[#059669] hover:bg-[#047857] text-white font-bold py-2.5 px-6 rounded-xl transition-colors shadow-md">
                                Check ATS Score
                            </button>
                        </div>
                    )}

                    {!loading && !error && items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                            {items.map((item) => (
                                <div key={item.resume_id} className="bg-white rounded-2xl border border-[#E5E5E5] shadow-sm overflow-hidden flex flex-col group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer relative" onClick={() => handleViewReport(item.resume_id)}>

                                    {/* Actual Full-Rendered HTML Resume Miniature */}
                                    <AtsActualResumePreview resume={resumesMap[item.resume_id]} />

                                    {/* Hover Overlay */}
                                    <div className="absolute inset-0 bg-[#059669]/10 backdrop-blur-[1.5px] opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center pointer-events-none z-10">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleViewReport(item.resume_id);
                                            }}
                                            className="bg-[#059669] hover:bg-[#047857] text-white font-bold px-6 py-2.5 rounded-xl shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-all pointer-events-auto"
                                        >
                                            View Report
                                        </button>
                                    </div>

                                    {/* Footer */}
                                    <div className="p-3 bg-white z-20 relative">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="pr-2">
                                                <h3 className="font-extrabold text-gray-900 text-sm mb-0.5 truncate" title={item.resume_name}>{item.resume_name}</h3>
                                                <p className="text-[10px] text-gray-500 font-medium tracking-wide">Updated {formatDate(item.analyzed_on)}</p>
                                            </div>
                                            <button className="text-gray-400 hover:text-gray-900 transition-colors pointer-events-auto">
                                                <MoreVertical size={16} />
                                            </button>
                                        </div>
                                        <div>
                                            <span
                                                className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm border border-transparent"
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
                < section className="rounded-3xl overflow-hidden shadow-sm border border-gray-100 my-4" >
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602929/Frame_1891_ck1vpj.png"
                        alt="Premium Upgrade Banner"
                        className="w-full h-32 md:h-48 lg:h-56 object-cover hover:scale-[1.01] transition-transform duration-500 cursor-pointer object-center"
                    />
                </section >

                {/* ── HOW IT WORKS ────────────────────────────────────────────── */}
                < section className="bg-white rounded-2xl p-3 md:p-4 shadow-sm border border-gray-200 max-w-7xl mx-auto my-2 relative overflow-hidden" >
                    <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 text-center mb-4 flex items-center justify-center gap-2">
                        Panda's Guide: How It Works <span className="text-xl">🐼</span>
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
                            <div key={i} className="relative z-10 flex flex-col items-center text-center flex-1 w-full max-w-[240px]">
                                <div className="w-[64px] h-[64px] rounded-full flex items-center justify-center mb-4 bg-[#D1FAE5] shadow-sm border-4 border-white ring-1 ring-gray-100">
                                    <div className="w-[48px] h-[48px] rounded-full flex items-center justify-center bg-[#059669] shadow-inner">
                                        <img src={step.img} alt={step.title} className="w-6 h-6 object-contain" />
                                    </div>
                                </div>
                                <h3 className="text-sm font-extrabold text-gray-900 mb-0.5">{step.title}</h3>
                                <p className="text-xs text-gray-600 font-medium leading-relaxed max-w-[180px]">{step.desc}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-center mt-6">
                        <button
                            onClick={handleCheckScore}
                            className="inline-flex items-center gap-2 bg-[#059669] hover:bg-[#047857] text-white font-extrabold px-6 py-2.5 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 text-sm"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                            Check your Score!
                        </button>
                    </div>
                </section >
            </main >
        </div >
    );
};

export default AtsLandingPage;
