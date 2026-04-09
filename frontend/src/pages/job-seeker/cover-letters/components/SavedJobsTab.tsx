import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MapPin, Briefcase, Calendar } from 'lucide-react';
import type { AppDispatch } from '../../../../store';
import {
    fetchMyJobs,
    selectMyJobs,
    selectMyJobsStatus,
} from '../../../../store/slices/myJobsSlice';
import type { JobWithDetails } from '../../../../store/slices/myJobsSlice';
import { formatUtcToLocal } from '../../../../lib/dateTime';

interface SavedJobsTabProps {
    onJobSelect: (job: JobWithDetails) => void;
    onJobDeselect: () => void;
    selectedJobId: number | null;
    isCheckingExisting: boolean;
}

const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    return formatUtcToLocal(iso, { format: 'MMM D, YYYY', fallback: '' });
};

const SavedJobCard: React.FC<{
    job: JobWithDetails;
    selected: boolean;
    onClick: () => void;
}> = ({ job, selected, onClick }) => (
    <div
        onClick={onClick}
        className={`relative cursor-pointer rounded-xl border-2 p-4 transition-all hover:shadow-md ${selected
            ? 'border-emerald-500 bg-emerald-50 shadow-md'
            : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
    >
        {selected && (
            <span className="absolute top-2 right-2">
                <CheckCircle2 size={18} className="text-emerald-500" />
            </span>
        )}
        <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-base">
                {job.companyLogoUrl ? (
                    <img src={job.companyLogoUrl} alt={job.companyName} className="w-8 h-8 rounded-md object-contain" />
                ) : (
                    <span>🏢</span>
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900 text-sm truncate">{job.jobTitle}</p>
                <p className="text-xs text-gray-500 truncate">{job.companyName}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                    {(job.city || job.state) && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                            <MapPin size={9} /> {[job.city, job.state].filter(Boolean).join(', ')}
                        </span>
                    )}
                    {job.jobMode && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                            <Briefcase size={9} /> {job.jobMode}
                        </span>
                    )}
                    {job.savedDate && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
                            <Calendar size={9} /> {formatDate(job.savedDate)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    </div>
);

export const SavedJobsTab: React.FC<SavedJobsTabProps> = ({
    onJobSelect,
    onJobDeselect,
    selectedJobId,
    isCheckingExisting,
}) => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();

    const allJobs = useSelector(selectMyJobs);
    const status = useSelector(selectMyJobsStatus);

    const savedJobs = allJobs.filter((job) => job.saved === true);
    const isLoading = status === 'loading';

    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (!token) return;
            dispatch(fetchMyJobs({ token }));
        };
        void load();
    }, [getToken, dispatch]);

    const handleCardClick = (job: JobWithDetails) => {
        if (isCheckingExisting) return;
        if (selectedJobId === job.id) {
            onJobDeselect();
        } else {
            onJobSelect(job);
        }
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
                    💼 Your Saved Jobs
                </h3>
            </div>

            {isLoading ? (
                <div className="flex items-center gap-2 py-8 justify-center text-gray-400">
                    <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    Loading saved jobs...
                </div>
            ) : savedJobs.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                    <p className="text-sm">No saved jobs found.</p>
                    <p className="text-xs mt-1">Save jobs from the Jobs page to access them here.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                    {savedJobs.map((job) => (
                        <SavedJobCard
                            key={job.id}
                            job={job}
                            selected={selectedJobId === job.id}
                            onClick={() => handleCardClick(job)}
                        />
                    ))}
                    <div
                        className="cursor-pointer rounded-xl border-2 border-dashed border-gray-200 p-4 flex items-center justify-center text-sm text-gray-400 hover:border-gray-300 transition-colors"
                        onClick={() => navigate('/jobs')}
                    >
                        Browse →
                    </div>
                </div>
            )}
        </div>
    );
};

export default SavedJobsTab;
