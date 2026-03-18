import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { ChevronLeft, Download, Search, ChevronDown, Eye, Edit2, Trash2, FileText } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import {
    fetchUserResumes,
    deleteResume,
    selectResumes,
    selectResumesStatus,
} from '../../../store/slices/resume-builder/resumesSlice';
import type { Resume } from './api/resumeBuilderApi';
import type { AppDispatch } from '../../../store';

const formatDate = (s?: string) => {
    if (!s) return '';
    return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const getScoreColor = (score: number) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#F59E0B';
    return '#EF4444';
};

function ScoreRing({ score }: { score: number }) {
    const size = 52;
    const r = 20;
    const c = 2 * Math.PI * r;
    const off = c - (score / 100) * c;
    const color = getScoreColor(score);
    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={6} />
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="white" strokeWidth={6}
                    strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round" style={{ stroke: color }} />
            </svg>
            <span className="absolute text-[10px] font-extrabold text-white">{score}%</span>
        </div>
    );
}

function DeleteModal({ resumeName, onConfirm, onCancel, isDeleting }: {
    resumeName: string;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting: boolean;
}) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-red-100 rounded-full">
                        <Trash2 className="w-5 h-5 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Delete Resume</h3>
                </div>
                <p className="text-gray-600 mb-6">
                    Are you sure you want to delete{' '}
                    <span className="font-semibold">&ldquo;{resumeName}&rdquo;</span>? This action cannot be undone.
                </p>
                <div className="flex gap-3 justify-end">
                    <button
                        onClick={onCancel}
                        disabled={isDeleting}
                        className="px-5 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isDeleting}
                        className="px-5 py-2 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                    >
                        {isDeleting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Deleting...
                            </>
                        ) : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}

const SORTS = ['Most Recent', 'Highest Score', 'Oldest'];

export const ResumeDirectory: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    const resumes = useSelector(selectResumes);
    const resumesStatus = useSelector(selectResumesStatus);

    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('Most Recent');
    const [sortOpen, setSortOpen] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState<Resume | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [hovered, setHovered] = useState<number | null>(null);

    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchUserResumes(token));
        };
        void load();
    }, [dispatch, getToken]);

    const handleDelete = async () => {
        if (!deleteConfirm) return;
        setIsDeleting(true);
        try {
            const token = await getToken();
            if (token) await dispatch(deleteResume({ id: deleteConfirm.id, token })).unwrap();
        } catch (e) {
            console.error(e);
        } finally {
            setIsDeleting(false);
            setDeleteConfirm(null);
        }
    };

    const filtered = [...resumes]
        .filter(r => !r.is_manual)
        .filter(r => {
            const q = search.toLowerCase();
            return !q || (r.headline || '').toLowerCase().includes(q) || (r.file_name || '').toLowerCase().includes(q);
        })
        .sort((a, b) => {
            if (sortBy === 'Highest Score') return (b.completeness_percent || 0) - (a.completeness_percent || 0);
            if (sortBy === 'Oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            return new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();
        });

    const loading = resumesStatus === 'loading';

    return (
        <div className="min-h-screen font-sans" style={{ backgroundColor: '#F3F1E4' }}>
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">

                {/* ── Back nav ── */}
                <button
                    onClick={() => navigate('/resume-builder')}
                    className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
                >
                    <ChevronLeft size={18} /> Back to Dashboard
                </button>

                {/* ── Page header ── */}
                <div>
                    <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-1">Resume Directory</h1>
                    <p className="text-sm text-gray-500">View and manage all your job-tailored resumes</p>
                </div>

                {/* ── Downloads tracker ── */}
                <div
                    className="rounded-2xl border-2 bg-white p-4 flex items-center gap-4"
                    style={{ borderColor: '#10B981' }}
                >
                    <div
                        className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: '#F3F1E4' }}
                    >
                        <Download size={20} className="text-emerald-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-900">Keep Track of Downloads</p>
                        <p className="text-sm font-semibold" style={{ color: '#10B981' }}>
                            📍 2 downloads left! Grab them before they&apos;re gone.
                        </p>
                    </div>
                </div>

                {/* ── Search + sort ── */}
                <div className="flex items-center gap-3">
                    <div className="relative flex-1 max-w-lg">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="search"
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-sm"
                        />
                    </div>
                    <div className="relative">
                        <button
                            onClick={() => setSortOpen(s => !s)}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
                        >
                            {sortBy} <ChevronDown size={14} />
                        </button>
                        {sortOpen && (
                            <div className="absolute right-0 top-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg z-20 min-w-[160px] py-1">
                                {SORTS.map(s => (
                                    <button
                                        key={s}
                                        onClick={() => { setSortBy(s); setSortOpen(false); }}
                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${sortBy === s ? 'font-bold text-emerald-600' : 'text-gray-700'}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Loading skeletons ── */}
                {loading && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array(3).fill(null).map((_, i) => (
                            <div key={i} className="bg-white rounded-2xl overflow-hidden animate-pulse">
                                <div className="h-52 bg-gray-200" />
                                <div className="p-4 space-y-2">
                                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                                    <div className="h-8 bg-gray-200 rounded" />
                                    <div className="h-10 bg-gray-200 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* ── Empty state ── */}
                {!loading && filtered.length === 0 && (
                    <div className="bg-white rounded-2xl p-16 text-center">
                        <FileText size={40} className="mx-auto text-gray-300 mb-3" />
                        <p className="text-gray-500 font-semibold">
                            {search ? 'No resumes match your search.' : 'No resumes yet.'}
                        </p>
                        {!search && (
                            <button
                                onClick={() => navigate('/resume-builder/templates')}
                                className="mt-4 px-5 py-2 rounded-xl text-sm font-bold text-white"
                                style={{ backgroundColor: '#059669' }}
                            >
                                Create Your First Resume
                            </button>
                        )}
                    </div>
                )}

                {/* ── Cards grid ── */}
                {!loading && filtered.length > 0 && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filtered.map(resume => {
                            const name = resume.headline || resume.file_name || 'Untitled Resume';
                            const atsScore = (resume as any).ats_score;
                            const score = atsScore != null ? atsScore : (resume.completeness_percent || 0);
                            const resumeStatus = (resume as any).status || 'draft';
                            const isHovered = hovered === resume.id;

                            return (
                                <div
                                    key={resume.id}
                                    className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow"
                                >
                                    {/* ── Preview area ── */}
                                    <div
                                        className="relative h-52 bg-gray-100 cursor-pointer"
                                        onMouseEnter={() => setHovered(resume.id)}
                                        onMouseLeave={() => setHovered(null)}
                                    >
                                        {/* Headline text top-left */}
                                        <div className="absolute top-3 left-3 right-16 z-10">
                                            <p className="text-xs text-gray-700 font-bold line-clamp-1 leading-snug">
                                                {name}
                                            </p>
                                            <p className="text-[9px] text-gray-400 font-medium">
                                                Updated {formatDate(resume.updated_at)}
                                            </p>
                                        </div>

                                        {/* Score ring top-right */}
                                        <div
                                            className="absolute top-2 right-2 z-20 rounded-full shadow-lg"
                                            style={{
                                                backgroundColor: getScoreColor(score),
                                                width: 52,
                                                height: 52,
                                            }}
                                        >
                                            <ScoreRing score={score} />
                                        </div>

                                        {/* Real resume mini-preview */}
                                        <div className="absolute inset-0 flex items-center justify-center" style={{ paddingTop: 36 }}>
                                            <div className="w-36 h-40 bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden flex flex-col">
                                                {/* Header band */}
                                                <div className="bg-gray-800 px-2 py-1.5 flex items-center gap-1.5 shrink-0">
                                                    <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                                                        <span className="text-[8px] font-bold text-white">
                                                            {((resume.user?.first_name?.[0] || '') + (resume.user?.last_name?.[0] || '')) || (name[0] || 'R')}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-col gap-0.5 min-w-0">
                                                        <span className="text-[7px] font-bold text-white truncate leading-none">
                                                            {resume.user?.first_name && resume.user?.last_name
                                                                ? `${resume.user.first_name} ${resume.user.last_name}`
                                                                : name.split(' ').slice(0, 2).join(' ')}
                                                        </span>
                                                        <span className="text-[6px] text-gray-400 truncate leading-none">
                                                            {resume.user?.email || 'resume@careerpanda.ai'}
                                                        </span>
                                                    </div>
                                                </div>
                                                {/* Body */}
                                                <div className="flex-1 px-2 py-1.5 flex flex-col gap-1 overflow-hidden">
                                                    {/* Headline */}
                                                    <p className="text-[6.5px] text-gray-700 font-semibold leading-tight line-clamp-2">{resume.headline || resume.file_name || 'Professional Resume'}</p>
                                                    <div className="w-full h-px bg-gray-200" />
                                                    {/* Experience section */}
                                                    {resume.experiences && resume.experiences.length > 0 && (
                                                        <div>
                                                            <p className="text-[5.5px] font-bold text-gray-500 uppercase tracking-wide mb-0.5">Experience</p>
                                                            {resume.experiences.slice(0, 2).map((exp: any, i: number) => (
                                                                <div key={i} className="bg-gray-800 rounded-sm px-1 py-0.5 mb-0.5">
                                                                    <span className="text-[5.5px] text-white truncate block">{exp.job_title || exp.title || 'Role'}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {/* Skills */}
                                                    {resume.profile_skills && resume.profile_skills.length > 0 && (
                                                        <div>
                                                            <p className="text-[5.5px] font-bold text-gray-500 uppercase tracking-wide mb-0.5">Skills</p>
                                                            <div className="flex flex-wrap gap-0.5">
                                                                {resume.profile_skills.slice(0, 4).map((sk: any, i: number) => (
                                                                    <span key={i} className="bg-gray-800 text-white text-[5px] px-1 py-0.5 rounded-sm">{sk.skill_name || sk.name || sk}</span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {/* Fallback lines if no data */}
                                                    {(!resume.experiences || resume.experiences.length === 0) && (!resume.profile_skills || resume.profile_skills.length === 0) && (
                                                        <div className="space-y-0.5 mt-0.5">
                                                            {[90, 70, 80, 60, 75].map((w, i) => (
                                                                <div key={i} className="h-1 bg-gray-200 rounded" style={{ width: `${w}%` }} />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Status badge */}
                                        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-10">
                                            {resumeStatus === 'completed' ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                                                    ● Completed
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                                                    ● Draft
                                                </span>
                                            )}
                                        </div>

                                        {/* View Details hover button */}
                                        <div
                                            className={`absolute bottom-3 inset-x-0 flex justify-center transition-all duration-200 ${isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}`}
                                        >
                                            <button
                                                onClick={() => navigate(`/resume-builder/editor/${resume.id}`)}
                                                className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 border-2 border-emerald-500 bg-white/95 rounded-full px-4 py-1.5 hover:bg-emerald-50 transition-colors shadow"
                                            >
                                                <Eye size={12} /> View Details
                                            </button>
                                        </div>
                                    </div>

                                    {/* ── Edit + Delete row ── */}
                                    <div className="px-3 pt-3 pb-2 border-t border-gray-100 flex items-center gap-2">
                                        <button
                                            onClick={() => navigate(`/resume-builder/editor/${resume.id}`)}
                                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                                        >
                                            <Edit2 size={13} /> Edit now
                                        </button>
                                        <button
                                            onClick={() => setDeleteConfirm(resume)}
                                            className="p-2 rounded-xl border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                                            title="Delete resume"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>

                                    {/* ── Download button ── */}
                                    <div className="px-3 pb-3">
                                        <button
                                            onClick={() => navigate(`/resume-builder/success/${resume.id}`)}
                                            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white transition-colors shadow-sm"
                                            style={{ backgroundColor: '#1a1a1a' }}
                                            onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#374151')}
                                            onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = '#1a1a1a')}
                                        >
                                            Download <Download size={14} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

            </main>

            {/* Delete confirmation modal */}
            {deleteConfirm && (
                <DeleteModal
                    resumeName={deleteConfirm.headline || deleteConfirm.file_name || 'Untitled Resume'}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteConfirm(null)}
                    isDeleting={isDeleting}
                />
            )}
        </div>
    );
};

export default ResumeDirectory;
