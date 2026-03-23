import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@clerk/clerk-react";
import { MapPin, Bookmark } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { AppDispatch } from "../../../store";
import { saveJob, unsaveJob } from "../../../store/slices/jobsSlice";
import { fetchMyJobs, selectMyJobs, updateJobStatus } from "../../../store/slices/myJobsSlice";
import { normalizeLogoUrl } from "../../../lib/logoUrl";
import { encodeId } from '../../../utils/idEncoder';
import { useToast } from "../../../context/ToastContext";

interface CompactJobCardProps {
    job: any;
}

export default function CompactJobCard({ job }: CompactJobCardProps) {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const myJobs = useSelector(selectMyJobs);
    const { showToast } = useToast();

    // Determine if job is already saved
    const rawCompanyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || '')
        : (job.company || '');
    const jobApiId = job.api_job_id || job.apiJobId || '';
    const jobLink = job.job_link || job.jobLink || '';
    const jobTitle = job.role || job.job_title || job.jobTitle || '';

    const getTrackedJob = (jobsList = myJobs) => jobsList.find(j => {
        if (jobApiId && j.apiJobId && j.apiJobId === jobApiId) return true;
        if (jobLink && j.jobLink && j.jobLink === jobLink) return true;
        if (j.jobTitle === jobTitle && j.companyName === rawCompanyName) return true;
        return false;
    });

    const trackedJob = getTrackedJob();
    const isAlreadySaved = !!job.saved || !!trackedJob?.saved;

    const [isSaved, setIsSaved] = useState<boolean>(isAlreadySaved);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        setIsSaved(isAlreadySaved);
    }, [isAlreadySaved]);

    // Extract company info
    const companyName = typeof job.company === 'object'
        ? (job.company?.companyName || job.company?.company_name || job.company?.name || 'Company')
        : (job.company || 'Company');

    const companyLogo = normalizeLogoUrl(
        job.logo ||
        (typeof job.company === 'object' ? (job.company?.logoUrl || job.company?.logo_url) : '') ||
        job.companyLogoUrl ||
        job.company_logo_url ||
        ''
    ) || '';
    const companyInitial = companyName[0]?.toUpperCase() || 'C';

    const handleSaveToggle = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const numericId = Number(job._rawId || job.id);
        if (!numericId || isSaving) return;
        setIsSaving(true);
        const previousState = isSaved;
        setIsSaved(!isSaved);
        try {
            const token = await getToken();
            if (!token) {
                setIsSaved(previousState);
                showToast('Authentication required', 'error');
                return;
            }
            const tracked = getTrackedJob();
            if (previousState) {
                await dispatch(unsaveJob({ jobId: tracked?.id || numericId, token })).unwrap();
                showToast('Job removed from saved list', 'success');
            } else {
                if (tracked && !tracked.saved) {
                    await dispatch(updateJobStatus({
                        jobId: tracked.id,
                        status: 'saved',
                        token,
                    })).unwrap();
                    showToast('Job saved successfully', 'success');
                } else {
                    await dispatch(saveJob({ jobId: numericId, token })).unwrap();
                    showToast('Job saved successfully', 'success');
                }
            }
            dispatch(fetchMyJobs({ token }));
        } catch (_err) {
            setIsSaved(previousState);
            showToast('Failed to update saved status', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleViewDetails = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const jobId = job._rawId || job.id;
        if (jobId) {
            navigate(`/jobs/${encodeId(jobId)}`);
        }
    };

    return (
        <div
            className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-4 hover:shadow-md transition-all duration-300 cursor-pointer"
            onClick={handleViewDetails}
        >
            {/* Logo Container - Left Side (48x48px) */}
            <div className="w-12 h-12 bg-white flex items-center justify-center p-0.5 shrink-0">
                {companyLogo ? (
                    <img
                        src={companyLogo}
                        alt={companyName}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                            (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                        }}
                    />
                ) : null}
                <div className={`w-full h-full bg-[#EA4335] rounded-lg flex items-center justify-center text-white font-black text-lg italic shadow-inner ${companyLogo ? 'hidden' : ''}`}>
                    {companyInitial}
                </div>
            </div>

            {/* Info Container - Right Side */}
            <div className="flex-1 flex flex-col gap-2 min-w-0">
                {/* Job Title */}
                <h3 className="font-bold text-gray-900 text-base leading-tight truncate">
                    {job.role || job.job_title || "Untitled Role"}
                </h3>

                {/* Company Name */}
                <p className="text-gray-600 text-sm font-medium truncate">
                    {companyName}
                </p>

                {/* Location */}
                <div className="flex items-center gap-1.5 text-gray-500 text-xs">
                    <MapPin size={14} className="text-blue-500 shrink-0" />
                    <span className="truncate">
                        {typeof job.location === 'string' && job.location ? job.location : 'Remote'}
                    </span>
                </div>

                {/* Salary with bg-[#D4F6EC] background */}
                {job.salary && (
                    <div className="flex items-center">
                        <span className="bg-[#D4F6EC] text-gray-700 px-3 py-1 rounded-full text-xs font-semibold">
                            {job.salary}
                        </span>
                    </div>
                )}

                {/* Actions Row */}
                <div className="flex items-center gap-3 mt-1">
                    <button
                        onClick={handleSaveToggle}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 ${isSaved
                            ? 'bg-[#059669] text-white hover:bg-[#047857]'
                            : 'bg-blue-50 text-gray-700 hover:bg-blue-100'
                            }`}
                    >
                        <Bookmark size={14} className={isSaved ? 'fill-white' : ''} />
                    </button>
                    <button
                        onClick={handleViewDetails}
                        className="text-[#059669] text-xs font-bold hover:underline"
                    >
                        View Details
                    </button>
                </div>
            </div>
        </div>
    );
}
