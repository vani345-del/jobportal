import React, { useState, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { Search, ArrowUpDown } from 'lucide-react';
import type { AppDispatch } from '../../../store';
import { setActiveTab, type TabType } from '../../../store/slices/myJobsSlice';
import { useMyJobs } from './hooks/useMyJobs';
import { useJobStatusUpdate } from './hooks/useJobStatusUpdate';
import { SummaryCards } from './components/SummaryCards';
import { TabSystem } from './components/TabSystem';
import { MyJobCard } from './components/MyJobCard';
import { SuccessToast } from './components/SuccessToast';

export const MyJobsPage: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const [activeTab, setActiveTabLocal] = useState<TabType>('all');
    const { jobs, summary, status } = useMyJobs(activeTab);
    const { updateStatus, isUpdating } = useJobStatusUpdate();
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [search, setSearch] = useState('');
    const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

    const displayedJobs = useMemo(() => {
        const q = search.toLowerCase().trim();
        let result = q
            ? jobs.filter(j =>
                j.jobTitle.toLowerCase().includes(q) ||
                j.companyName.toLowerCase().includes(q)
            )
            : jobs;
        return [...result].sort((a, b) => {
            const at = new Date(a.updatedOn).getTime();
            const bt = new Date(b.updatedOn).getTime();
            return sortDir === 'desc' ? bt - at : at - bt;
        });
    }, [jobs, search, sortDir]);

    const handleTabChange = (tab: TabType) => {
        setActiveTabLocal(tab);
        dispatch(setActiveTab(tab));
    };

    const handleStatusChange = async (jobId: number, newStatus: string) => {
        await updateStatus(jobId, newStatus, (message, type = 'success') => {
            setToast({ message, type: type as 'success' | 'error' });
        });
    };

    return (
        <div
            className="min-h-screen py-8 md:py-10"
            style={{ background: '#F3F1E4' }}
        >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-4">
                    <h1
                        className="text-gray-900 mb-1"
                        style={{
                            fontFamily: '"Plus Jakarta Sans", sans-serif',
                            fontWeight: 700,
                            fontSize: 'clamp(24px, 3.5vw, 36px)',
                            lineHeight: '1.2',
                            letterSpacing: '0px',
                        }}
                    >
                        My Job Tracker
                    </h1>
                    <p
                        className="text-gray-500"
                        style={{
                            fontFamily: '"Plus Jakarta Sans", sans-serif',
                            fontWeight: 400,
                            fontSize: 'clamp(13px, 1.5vw, 16px)',
                        }}
                    >
                        Keep all your job applications neatly tracked
                    </p>
                </div>

                {/* Summary Cards */}
                <SummaryCards summary={summary} />

                {/* Tab System */}
                <TabSystem activeTab={activeTab} onTabChange={handleTabChange} />

                {/* Search + Sort + Job List Container */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
                    {/* Search Bar Row */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
                        <div className="relative flex-grow">
                            <Search
                                size={18}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by job title or company"
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm
                                           focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400
                                           placeholder:text-gray-400"
                            />
                        </div>
                        <button
                            onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
                            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-500/30 shrink-0 transition-colors"
                            title={sortDir === 'desc' ? 'Newest first — click for oldest' : 'Oldest first — click for newest'}
                        >
                            <ArrowUpDown size={15} className="text-gray-500" />
                            {sortDir === 'desc' ? 'Newest first' : 'Oldest first'}
                        </button>
                    </div>

                    {/* Loading State */}
                    {status === 'loading' && (
                        <div className="text-center py-16">
                            <div className="inline-block animate-spin rounded-full h-10 w-10 border-[3px] border-gray-200 border-t-green-600"></div>
                            <p className="mt-4 text-sm text-gray-500">Loading jobs...</p>
                        </div>
                    )}

                    {/* Error State */}
                    {status === 'failed' && (
                        <div className="text-center py-16">
                            <p className="text-red-500 text-sm font-medium">
                                Failed to load jobs. Please try again.
                            </p>
                        </div>
                    )}

                    {/* Job Cards */}
                    {status === 'succeeded' && (
                        <>
                            {displayedJobs.length === 0 ? (
                                <div className="text-center py-16">
                                    <div className="text-5xl mb-3">📭</div>
                                    <p className="text-gray-500 text-sm">
                                        {search ? 'No jobs match your search.' : 'No jobs found in this section.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {displayedJobs.map((job) => (
                                        <MyJobCard
                                            key={job.id}
                                            job={job}
                                            activeTab={activeTab}
                                            onStatusChange={handleStatusChange}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Updating Overlay */}
            {isUpdating && (
                <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-40">
                    <div className="bg-white rounded-2xl p-6 shadow-xl flex flex-col items-center">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-[3px] border-gray-200 border-t-green-600"></div>
                        <p className="mt-3 text-sm text-gray-600">Updating...</p>
                    </div>
                </div>
            )}

            {/* Toast Notification */}
            {toast && (
                <SuccessToast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}
        </div>
    );
};
