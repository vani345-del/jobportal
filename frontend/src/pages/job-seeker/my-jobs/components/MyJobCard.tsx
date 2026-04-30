import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Briefcase, Calendar, ChevronRight } from 'lucide-react';
import type { JobWithDetails, TabType } from '../../../../store/slices/myJobsSlice';
import { ConfirmationPopup } from './ConfirmationPopup';
import { normalizeLogoUrl } from '../../../../lib/logoUrl';
import { encodeId } from '../../../../utils/idEncoder';
import { formatUtcToLocal } from '../../../../lib/dateTime';

interface MyJobCardProps {
    job: JobWithDetails;
    activeTab: TabType;
    onStatusChange: (jobId: number, newStatus: string) => void;
}

export const MyJobCard: React.FC<MyJobCardProps> = ({ job, activeTab, onStatusChange }) => {
    const navigate = useNavigate();
    const [showConfirmation, setShowConfirmation] = useState(false);

    const handleStatusChange = (newStatus: string) => {
        if (newStatus === 'rejected') {
            setShowConfirmation(true);
        } else {
            onStatusChange(job.id, newStatus);
        }
    };

    const handleConfirmReject = () => {
        onStatusChange(job.id, 'rejected');
        setShowConfirmation(false);
    };

    /* ── Status badges ────────────────────────────────────────── */
    const getStatusBadge = () => {
        const base = 'px-4 py-1.5 rounded-lg text-xs font-bold border';
        const badges: React.ReactNode[] = [];

        // Determine the highest status reached
        const highestStatus = job.offered ? 'offered'
            : job.rejected ? 'rejected'
                : job.interviewed ? 'interviewed'
                    : job.applied ? 'applied'
                        : job.saved ? 'saved'
                            : null;

        if (!highestStatus) return null;

        // Determine the tab's own stage
        const tabStage = activeTab === 'all' ? null : activeTab;

        // For the current tab, show the tab's stage label + the next stage label (if advanced)
        // For 'all' tab, show only the two most relevant: previous stage + current highest
        const statusOrder = ['saved', 'applied', 'interviewed', 'offered'] as const;
        const highestIndex = highestStatus === 'rejected'
            ? statusOrder.indexOf(tabStage as any || 'applied') // rejected shows alongside the tab stage
            : statusOrder.indexOf(highestStatus as any);

        if (tabStage) {
            // Show the tab's own stage badge
            const tabIndex = statusOrder.indexOf(tabStage as any);
            if (tabIndex >= 0 && tabIndex <= highestIndex) {
                // Only show tab stage if the highest status is beyond it
                const showTabStage = highestStatus !== tabStage;
                if (showTabStage) {
                    switch (tabStage) {
                        case 'saved':
                            badges.push(<span key="saved" className={`${base} bg-amber-50 text-amber-600 border-amber-200`}>Saved</span>);
                            break;
                        case 'applied':
                            badges.push(<span key="applied" className={`${base} bg-green-50 text-green-600 border-green-200`}>Applied</span>);
                            break;
                        case 'interviewed':
                            badges.push(<span key="interviewed" className={`${base} bg-blue-50 text-blue-600 border-blue-200`}>Interviewed</span>);
                            break;
                    }
                }
            }
        }

        // Show the highest status badge
        switch (highestStatus) {
            case 'saved':
                badges.push(<span key="saved" className={`${base} bg-amber-50 text-amber-600 border-amber-200`}>Saved</span>);
                break;
            case 'applied':
                badges.push(<span key="applied" className={`${base} bg-green-50 text-green-600 border-green-200`}>Applied</span>);
                break;
            case 'interviewed':
                badges.push(<span key="interviewed" className={`${base} bg-blue-50 text-blue-600 border-blue-200`}>Interviewed</span>);
                break;
            case 'offered':
                badges.push(<span key="offered" className={`${base} bg-purple-50 text-purple-600 border-purple-200`}>Offered</span>);
                break;
            case 'rejected':
                badges.push(<span key="rejected" className={`${base} bg-red-50 text-red-600 border-red-200`}>Rejected</span>);
                break;
        }

        return badges.length > 0 ? <div className="flex flex-wrap gap-1.5">{badges}</div> : null;
    };

    /* ── Action buttons ───────────────────────────────────────── */
    const getActionButtons = () => {
        const stop = (e: React.MouseEvent) => e.stopPropagation();
        switch (activeTab) {
            case 'saved':
                if (job.saved && !job.applied && !job.interviewed && !job.offered && !job.rejected) {
                    return (
                        <div className="flex gap-2 flex-wrap">
                            <button
                                onClick={(e) => { stop(e); handleStatusChange('applied'); }}
                                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-green-600 text-white rounded-full text-xs sm:text-sm font-semibold hover:bg-green-700 transition-colors"
                            >
                                ✓ Marked as Applied
                            </button>
                        </div>
                    );
                }
                return null;

            case 'applied':
                if (job.applied && !job.interviewed && !job.offered && !job.rejected) {
                    return (
                        <div className="flex gap-2 flex-wrap">
                            <button
                                onClick={(e) => { stop(e); handleStatusChange('interviewed'); }}
                                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-full text-xs sm:text-sm font-semibold hover:bg-blue-100 transition-colors"
                            >
                                Mark as Interview
                            </button>
                            <button
                                onClick={(e) => { stop(e); handleStatusChange('rejected'); }}
                                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-red-50 text-red-600 border border-red-200 rounded-full text-xs sm:text-sm font-semibold hover:bg-red-100 transition-colors"
                            >
                                ✗ Marked as Rejected
                            </button>
                        </div>
                    );
                }
                return null;

            case 'interviewed':
                if (job.interviewed && !job.offered && !job.rejected) {
                    return (
                        <div className="flex gap-2 flex-wrap">
                            <button
                                onClick={(e) => { stop(e); handleStatusChange('offered'); }}
                                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-green-600 text-white rounded-full text-xs sm:text-sm font-semibold hover:bg-green-700 transition-colors"
                            >
                                ✓ Mark as Offered
                            </button>
                            <button
                                onClick={(e) => { stop(e); handleStatusChange('rejected'); }}
                                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-red-50 text-red-600 border border-red-200 rounded-full text-xs sm:text-sm font-semibold hover:bg-red-100 transition-colors"
                            >
                                ✗ Marked as Rejected
                            </button>
                        </div>
                    );
                }
                return null;

            default:
                return null;
        }
    };

    /* ── Meta chips ────────────────────────────────────────────── */
    const location = [job.city, job.state].filter(Boolean).join(', ');
    const jobMode = job.jobMode || 'Full-Time';
    const savedDate = job.savedDate
        ? formatUtcToLocal(job.savedDate, { format: 'MMM D, YYYY', fallback: '' })
        : '';
    const safeLogo = normalizeLogoUrl(
        job.companyLogoUrl || (job as any).company_logo_url || (job as any).logo || (job as any).company?.logo_url || (job as any).company?.logoUrl || ''
    );

    return (
        <>
            <div
                className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-6 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/jobs/${encodeId(job.id)}`, { state: { trackedJob: job } })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(`/jobs/${encodeId(job.id)}`, { state: { trackedJob: job } }); }}
            >
                {/* Top row: Logo + Title + Status */}
                <div className="flex gap-3 sm:gap-5 items-start mb-3">
                    {/* Company Logo */}
                    <div className="flex-shrink-0">
                        {safeLogo ? (
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl border border-gray-100 bg-white overflow-hidden flex items-center justify-center p-1.5 sm:p-2">
                                <img
                                    src={safeLogo}
                                    alt={job.companyName}
                                    className="w-full h-full object-contain"
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(job.companyName)}&background=111827&color=fff`;
                                    }}
                                />
                            </div>
                        ) : (
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-gray-800 flex items-center justify-center text-white text-lg sm:text-xl font-bold">
                                {job.companyName?.charAt(0)?.toUpperCase() || 'C'}
                            </div>
                        )}
                    </div>

                    {/* Job Title + Company + Status */}
                    <div className="flex-1 min-w-0">
                        {/* Title row */}
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-xl font-bold text-gray-900 leading-tight truncate">
                                    {job.jobTitle}
                                </h3>
                                <p className="text-sm sm:text-base text-[#059669] font-bold mt-0.5 truncate">{job.companyName}</p>
                            </div>
                            {/* View Details — desktop only inline */}
                            <button
                                onClick={(e) => { e.stopPropagation(); navigate(`/jobs/${encodeId(job.id)}`, { state: { trackedJob: job } }); }}
                                className="hidden sm:flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 font-medium shrink-0"
                            >
                                View Details <ChevronRight size={14} />
                            </button>
                        </div>

                        {/* Status badges */}
                        <div className="mt-2">
                            {getStatusBadge()}
                        </div>
                    </div>
                </div>

                {/* Meta row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-gray-500 mb-3">
                    {location && (
                        <span className="flex items-center gap-1">
                            <MapPin size={13} className="text-gray-400 shrink-0" /> {location}
                        </span>
                    )}
                    <span className="flex items-center gap-1">
                        <Briefcase size={13} className="text-gray-400 shrink-0" /> {jobMode}
                    </span>
                    {savedDate && (
                        <span className="flex items-center gap-1">
                            <Calendar size={13} className="text-gray-400 shrink-0" /> {savedDate}
                        </span>
                    )}
                </div>

                {/* Action Buttons + View Details (mobile) */}
                <div className="flex flex-wrap items-center gap-2">
                    {getActionButtons()}
                    {/* View Details — mobile only */}
                    <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/jobs/${encodeId(job.id)}`, { state: { trackedJob: job } }); }}
                        className="sm:hidden flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 font-medium ml-auto"
                    >
                        View Details <ChevronRight size={13} />
                    </button>
                </div>
            </div>

            {/* Confirmation Popup */}
            {showConfirmation && (
                <ConfirmationPopup
                    message="Are you sure you want to mark this job as rejected?"
                    onConfirm={handleConfirmReject}
                    onCancel={() => setShowConfirmation(false)}
                    type="rejection"
                />
            )}
        </>
    );
};
