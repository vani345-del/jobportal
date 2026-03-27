import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    fetchUserCoverLetters,
    deleteCoverLetter,
    selectCoverLetters,
    selectCoverLettersStatus,
    selectCoverLettersError,
    type CoverLetter,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import { coverLettersApi } from './api/coverLettersApi';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { EmptyState } from './components/EmptyState';
import type { AppDispatch } from '../../../store';

const COLORS = ['#F97316', '#3B82F6', '#8B5CF6', '#10B981', '#EF4444', '#F59E0B', '#06B6D4'];

function getInitialColor(name: string) {
    const idx = name.charCodeAt(0) % COLORS.length;
    return COLORS[idx];
}

const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diff < 60) return 'Just now';
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins} minute${mins > 1 ? 's' : ''} ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
    const months = Math.floor(days / 30);
    return `${months} month${months > 1 ? 's' : ''} ago`;
};

type SortOption = 'newest' | 'oldest' | 'name_asc' | 'name_desc';

export const MyCoverLetters: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const coverLetters = useSelector(selectCoverLetters);
    const status = useSelector(selectCoverLettersStatus);
    const error = useSelector(selectCoverLettersError);

    const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<SortOption>('newest');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [downloadingId, setDownloadingId] = useState<number | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = await getToken();
                if (!token) { navigate('/sign-in'); return; }
                await dispatch(fetchUserCoverLetters(token)).unwrap();
            } catch { /* handled by redux */ }
        };
        fetchData();
    }, [dispatch, getToken, navigate]);

    const filtered = useMemo(() => {
        let list = [...coverLetters];
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            list = list.filter(cl =>
                (cl.job_title || '').toLowerCase().includes(q) ||
                (cl.company_name || '').toLowerCase().includes(q)
            );
        }
        switch (sortBy) {
            case 'newest': list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()); break;
            case 'oldest': list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()); break;
            case 'name_asc': list.sort((a, b) => (a.job_title || '').localeCompare(b.job_title || '')); break;
            case 'name_desc': list.sort((a, b) => (b.job_title || '').localeCompare(a.job_title || '')); break;
        }
        return list;
    }, [coverLetters, searchQuery, sortBy]);

    const handleEdit = (id: number) => navigate(`/cover-letters/editor/${id}`);

    const handleDelete = async (id: number) => {
        try {
            const token = await getToken();
            if (!token) { navigate('/sign-in'); return; }
            await dispatch(deleteCoverLetter({ id, token })).unwrap();
            setDeleteConfirm(null);
            setSuccessMessage('Cover letter deleted successfully');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch { /* handled */ }
    };

    const handleDownload = async (cl: CoverLetter) => {
        try {
            const token = await getToken();
            if (!token) return;
            setDownloadingId(cl.id);
            const response = await coverLettersApi.downloadPDF(cl.id, token);
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${cl.company_name || 'Cover_Letter'}_${cl.id}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch { /* handled */ } finally {
            setDownloadingId(null);
        }
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen bg-[#F3F1E4]">
                <DashboardNavbar />
                <div className="flex min-h-[calc(100vh-80px)] items-center justify-center">
                    <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />
            <div className="mx-auto max-w-6xl px-4 py-8">

                {/* Header */}
                <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">My Cover Letters</h1>
                    <button
                        onClick={() => navigate('/cover-letters')}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#059669] transition-colors shadow-sm"
                    >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        New Cover Letter
                    </button>
                </div>

                {/* Search + Filter bar */}
                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    {/* Search */}
                    <div className="relative flex-1">
                        <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Search by job title or company..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-4 text-sm text-gray-700 placeholder-gray-400 focus:border-[#10B981] focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                        />
                    </div>

                    {/* Sort */}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 focus:border-[#10B981] focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                    >
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="name_asc">Name A–Z</option>
                        <option value="name_desc">Name Z–A</option>
                    </select>

                    {/* View toggle */}
                    <div className="flex rounded-xl border border-gray-200 bg-white overflow-hidden">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2.5 transition-colors ${viewMode === 'grid' ? 'bg-[#10B981] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2.5 transition-colors ${viewMode === 'list' ? 'bg-[#10B981] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Notifications */}
                {successMessage && (
                    <div className="mb-4 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm font-medium text-green-800">{successMessage}</div>
                )}
                {status === 'failed' && (
                    <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">{error || 'Failed to load cover letters'}</div>
                )}

                {/* Empty */}
                {status === 'succeeded' && coverLetters.length === 0 && <EmptyState />}

                {/* No results from search */}
                {coverLetters.length > 0 && filtered.length === 0 && searchQuery.trim() && (
                    <div className="rounded-xl bg-white border border-gray-100 p-10 text-center text-sm text-gray-500">
                        No cover letters match "<span className="font-semibold">{searchQuery}</span>"
                    </div>
                )}

                {/* Cards */}
                {filtered.length > 0 && (
                    <div className={viewMode === 'grid'
                        ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
                        : 'flex flex-col gap-3'
                    }>
                        {filtered.map((cl) => {
                            const initial = (cl.company_name || cl.job_title || '?')[0].toUpperCase();
                            const color = getInitialColor(cl.company_name || cl.job_title || '?');
                            const templateLabel = cl.template_name || cl.status || '';

                            return (
                                <div key={cl.id} className={`rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow ${viewMode === 'list' ? 'flex flex-row items-center gap-4 px-4 py-3' : 'flex flex-col'}`}>
                                    {viewMode === 'list' ? (
                                        /* List row */
                                        <>
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white font-bold text-base" style={{ background: color }}>{initial}</div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-bold text-gray-900 text-sm truncate">{cl.job_title || 'Cover Letter'}</p>
                                                <p className="text-xs text-gray-500 truncate">{cl.company_name} · {formatDate(cl.created_at)}</p>
                                            </div>
                                            {templateLabel && <span className="hidden sm:inline shrink-0 rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">{templateLabel}</span>}
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button onClick={() => handleEdit(cl.id)} className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:border-[#10B981] hover:text-[#10B981] transition-colors flex items-center gap-1.5">
                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                                    Edit
                                                </button>
                                                <button onClick={() => handleDownload(cl)} disabled={downloadingId === cl.id} className="rounded-xl bg-[#10B981] px-3 py-2 text-xs font-bold text-white hover:bg-[#059669] transition-colors flex items-center gap-1.5 disabled:opacity-60">
                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                                    {downloadingId === cl.id ? '...' : 'PDF'}
                                                </button>
                                                {deleteConfirm === cl.id ? (
                                                    <div className="flex gap-1">
                                                        <button onClick={() => handleDelete(cl.id)} className="rounded-xl bg-red-500 px-2 py-2 text-xs font-bold text-white">Yes</button>
                                                        <button onClick={() => setDeleteConfirm(null)} className="rounded-xl border border-gray-200 px-2 py-2 text-xs font-bold text-gray-600">No</button>
                                                    </div>
                                                ) : (
                                                    <button onClick={() => setDeleteConfirm(cl.id)} className="rounded-xl border border-gray-200 p-2 text-gray-400 hover:border-red-300 hover:text-red-500 transition-colors">
                                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    ) : (
                                        /* Grid card */
                                        <>
                                            {/* Card header */}
                                            <div className="flex items-center gap-3 px-4 pt-4 pb-3">
                                                <div
                                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white font-bold text-base"
                                                    style={{ background: color }}
                                                >
                                                    {initial}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-bold text-gray-900 text-sm truncate">{cl.job_title || 'Cover Letter'}</p>
                                                    <p className="text-xs text-gray-500 truncate">{cl.company_name} · {formatDate(cl.created_at)}</p>
                                                </div>
                                                {templateLabel && (
                                                    <span className="shrink-0 rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                                                        {templateLabel}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Preview area */}
                                            <div
                                                className="mx-4 mb-3 flex items-center justify-center rounded-xl bg-[#F3F1E4] cursor-pointer"
                                                style={{ height: '160px' }}
                                                onClick={() => handleEdit(cl.id)}
                                            >
                                                <div className="flex items-center gap-2 text-gray-400 text-sm font-medium">
                                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    View Preview
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="px-4 pb-4 flex flex-col gap-2 mt-auto">
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleEdit(cl.id)}
                                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 hover:border-[#10B981] hover:text-[#10B981] transition-colors"
                                                    >
                                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                        </svg>
                                                        Edit now
                                                    </button>
                                                    {deleteConfirm === cl.id ? (
                                                        <div className="flex gap-1">
                                                            <button onClick={() => handleDelete(cl.id)} className="rounded-xl bg-red-500 px-3 py-2.5 text-xs font-bold text-white hover:bg-red-600 transition-colors">Yes</button>
                                                            <button onClick={() => setDeleteConfirm(null)} className="rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors">No</button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            onClick={() => setDeleteConfirm(cl.id)}
                                                            className="rounded-xl border border-gray-200 p-2.5 text-gray-400 hover:border-red-300 hover:text-red-500 transition-colors"
                                                        >
                                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                        </button>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => handleDownload(cl)}
                                                    disabled={downloadingId === cl.id}
                                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] py-2.5 text-sm font-bold text-white hover:bg-[#059669] transition-colors disabled:opacity-60"
                                                >
                                                    {downloadingId === cl.id ? (
                                                        <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                                                        </svg>
                                                    ) : (
                                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                                        </svg>
                                                    )}
                                                    {downloadingId === cl.id ? 'Downloading...' : 'Download'}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div >
    );
};
