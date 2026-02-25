import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import type { RootState, AppDispatch } from '../../../store';
import { fetchJobs, setPage, setFilters, type JobFilters } from '../../../store/slices/jobsSlice';
import {
    ResumeBuilderWidget,
    CoverLetterWidget,
    FreshArticlesWidget,
    ConsultationWidget,
    InterviewQuestionsWidget
} from '../../../components/job-seeker/jobs/SidebarWidgets';
import {
    Search,
    ChevronDown,
    CircleCheck,
    ArrowRight,
    GraduationCap,
    Rocket,
    Briefcase,
    Building2
} from 'lucide-react';
import FiltersForm from '../../../components/jobs/FiltersForm';
import SmartEmptyState from '../../../components/jobs/SmartEmptyState';
import { ConfirmationPopup } from '../my-jobs/components/ConfirmationPopup';
import { SuccessToast } from '../my-jobs/components/SuccessToast';
import {
    createJobTracking,
    updateJobStatus,
    selectMyJobs
} from '../../../store/slices/myJobsSlice';
import { useAuth } from '@clerk/clerk-react';


const CATEGORIES = [
    { label: "University jobs", icon: <GraduationCap size={28} />, color: "bg-blue-50 text-blue-600" },
    { label: "Startup Jobs", icon: <Rocket size={28} />, color: "bg-teal-50 text-teal-600" },
    { label: "Contract jobs", icon: <Briefcase size={28} />, color: "bg-orange-50 text-orange-600" },
    { label: "Design Jobs", icon: <Building2 size={28} />, color: "bg-purple-50 text-purple-600" },
];

// Redesigned Filters Section (Role Card)
function EditFiltersButton() {
    const dispatch = useDispatch<AppDispatch>();
    const [open, setOpen] = useState(false);

    const handleSave = (newFilters: JobFilters) => {
        // Update Redux filters state
        dispatch(setFilters(newFilters));
        // Reset to page 1 when filters change
        dispatch(setPage(1));
        // Trigger fetchJobs with new filters
        dispatch(fetchJobs());
        // Close modal
        setOpen(false);
    };

    return (
        <>
            <button onClick={() => setOpen(true)} className="flex items-center gap-2 bg-[#059669] text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-[#047857] transition-all shadow-sm">
                <CircleCheck size={14} /> Edit Filters
            </button>
            <FiltersForm open={open} onClose={() => setOpen(false)} onSave={handleSave} />
        </>
    );
}

export default function JobPage() {
    const dispatch = useDispatch<AppDispatch>();

    // Connect to Redux state
    const jobs = useSelector((s: RootState) => s.jobs.jobs);
    const filters = useSelector((s: RootState) => s.jobs.filters);
    const pagination = useSelector((s: RootState) => s.jobs.pagination);
    const status = useSelector((s: RootState) => s.jobs.status);
    const error = useSelector((s: RootState) => s.jobs.error);
    const myJobs = useSelector(selectMyJobs);
    const { getToken } = useAuth();

    // Local state for UI interactions
    const [showApplicationConfirmation, setShowApplicationConfirmation] = useState(false);
    const [currentApplyingJob, setCurrentApplyingJob] = useState<any>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    // Fetch jobs on component mount
    useEffect(() => {
        dispatch(fetchJobs());
    }, [dispatch]);

    // Scroll to top when page changes
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [pagination.page]);

    // Pagination change handler
    const handlePageChange = (newPage: number) => {
        dispatch(setPage(newPage));
        dispatch(fetchJobs());
    };



    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        dispatch(fetchJobs());
    };

    const handleSearchChange = (value: string) => {
        dispatch(setFilters({ searchString: value }));
    };

    const handleCategoryClick = (label: string) => {
        // Map category label to search string for now
        // Usually categories might have their own IDs, but searchString is a good fallback
        dispatch(setFilters({ searchString: label, jobMode: [], locations: [] })); // Clear some other filters for breadth
        dispatch(setPage(1));
        dispatch(fetchJobs());
    };

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
    };

    // Handle Apply Now button click
    const handleApply = (job: any) => {
        if (!job || (!job.jobLink && !job.job_link)) return;

        const jobLink = job.jobLink || job.job_link;

        // Check if it's an internal job (easy_apply = true)
        if (job.easyApply || job.easy_apply) {
            handleInternalApplication(job);
        } else {
            // Third-party job - open link and show confirmation
            window.open(jobLink, '_blank', 'noopener,noreferrer');
            setCurrentApplyingJob(job);
            setShowApplicationConfirmation(true);
        }
    };

    // Handle internal job application
    const handleInternalApplication = async (job: any) => {
        try {
            const token = await getToken({ template: 'careerpanda' });
            if (!token) {
                setToast({ message: 'Authentication required', type: 'error' });
                return;
            }

            const jobTitle = job.jobTitle || job.job_title;
            const companyName = job.companyName || job.company?.companyName || job.company?.company_name;

            // Check if job is already tracked
            const trackedJob = myJobs.find(j =>
                j.jobTitle === jobTitle &&
                j.companyName === companyName
            );

            if (trackedJob) {
                // Update existing tracking to applied
                await dispatch(updateJobStatus({
                    jobId: trackedJob.id,
                    status: 'applied',
                    token
                })).unwrap();
            } else {
                // Create new tracking entry and mark as applied
                const newTracking = await dispatch(createJobTracking({ jobId: job.id, token })).unwrap();
                await dispatch(updateJobStatus({
                    jobId: newTracking.id,
                    status: 'applied',
                    token
                })).unwrap();
            }

            setToast({
                message: 'Your application has been submitted successfully. We wish you the best!',
                type: 'success'
            });
        } catch (error: any) {
            setToast({
                message: error || 'Failed to submit application',
                type: 'error'
            });
        }
    };

    // Handle third-party application confirmation
    const handleApplicationConfirmed = async () => {
        if (!currentApplyingJob) return;

        try {
            const token = await getToken({ template: 'careerpanda' });
            if (!token) {
                setToast({ message: 'Authentication required', type: 'error' });
                return;
            }

            const job = currentApplyingJob;
            const jobTitle = job.jobTitle || job.job_title;
            const companyName = job.companyName || job.company?.companyName || job.company?.company_name;

            // Check if job is already tracked
            const trackedJob = myJobs.find(j =>
                j.jobTitle === jobTitle &&
                j.companyName === companyName
            );

            if (trackedJob) {
                // Update existing tracking to applied
                await dispatch(updateJobStatus({
                    jobId: trackedJob.id,
                    status: 'applied',
                    token
                })).unwrap();
            } else {
                // Create new tracking entry and mark as applied
                const newTracking = await dispatch(createJobTracking({ jobId: job.id, token })).unwrap();
                await dispatch(updateJobStatus({
                    jobId: newTracking.id,
                    status: 'applied',
                    token
                })).unwrap();
            }

            setShowApplicationConfirmation(false);
            setCurrentApplyingJob(null);
            setToast({
                message: 'Your application has been submitted successfully. We wish you the best!',
                type: 'success'
            });
        } catch (error: any) {
            setShowApplicationConfirmation(false);
            setToast({
                message: error || 'Failed to update application status',
                type: 'error'
            });
        }
    };

    const mappedJobs: any[] = useMemo(() => {
        // Jobs are already in the correct format from backend (camelCase)
        // Just pass them through directly to JobCard
        return jobs || [];
    }, [jobs]);

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">

                {/* --- 1. Top Category Section --- */}
                <div className="bg-white rounded-[2rem] border border-gray-100 p-3 mb-10 shadow-sm">
                    <div className="flex flex-wrap items-center gap-4 justify-between">
                        {CATEGORIES.map((cat, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleCategoryClick(cat.label)}
                                className={`flex-1 min-w-[200px] flex items-center gap-3 px-4 py-3 rounded-[1.2rem] bg-[#FAFAFA] border transition-all group ${filters.searchString === cat.label ? 'border-[#059669] shadow-sm' : 'border-transparent hover:border-gray-200'}`}
                            >
                                <div className={`p-2 rounded-xl ${cat.color} bg-white shadow-sm group-hover:scale-110 transition-transform`}>
                                    {cat.icon}
                                </div>
                                <span className="text-[#111827] text-[20px] font-semibold leading-[27px] font-jakarta whitespace-nowrap">
                                    {cat.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                    {/* --- LEFT COLUMN: JOBS LIST (8/12) --- */}
                    <div className="lg:col-span-8 bg-[#FCFCFC] rounded-[2rem] border border-gray-100 overflow-hidden flex flex-col">

                        {/* Redesigned Filters Section (Role Card) */}
                        <div className="bg-[#FCFCFC] p-6 space-y-6 border-b border-[#AAA1A1]">
                            <div className="flex flex-col gap-6">
                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">JOB ROLES</p>
                                    <EditFiltersButton />
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    {["UI Designer", "UI UX Designer", "UX Designer", "Product Designer"].map((tag, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => { handleSearchChange(tag); dispatch(fetchJobs()); }}
                                            className={`px-5 py-2.5 rounded-xl text-xs font-bold border transition-all ${filters.searchString === tag ? 'bg-blue-50 text-blue-600 border-blue-500' : 'bg-gray-50 text-gray-500 border-gray-100 hover:border-gray-200'}`}
                                        >
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-col gap-5">
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">JOB TYPE</p>
                                <div className="flex flex-wrap gap-3">
                                    {['Full Time', 'Remote', 'Work From Office', 'Hybrid', 'Contract'].map((type, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => {
                                                const newModes = filters.jobMode.includes(type)
                                                    ? filters.jobMode.filter(m => m !== type)
                                                    : [...filters.jobMode, type];
                                                dispatch(setFilters({ jobMode: newModes }));
                                                dispatch(fetchJobs());
                                            }}
                                            className={`px-5 py-2.5 rounded-xl text-xs font-bold border transition-all ${filters.jobMode.includes(type) ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]' : 'bg-white text-gray-500 border-gray-100 hover:border-gray-200'}`}
                                        >
                                            {type}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Search Bar Group */}
                            <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4 pt-2">
                                <div className="relative flex-1 group">
                                    <input
                                        type="text"
                                        value={filters.searchString}
                                        onChange={(e) => handleSearchChange(e.target.value)}
                                        placeholder="Search job Titles..."
                                        className="w-full h-14 bg-white border border-gray-200 rounded-xl pl-12 pr-4 text-sm font-medium placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#059669]/10 focus:border-[#059669] transition-all"
                                    />
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={20} />
                                </div>
                                <button
                                    type="submit"
                                    className="h-14 px-8 bg-[#059669] text-white rounded-xl font-bold hover:bg-[#047857] transition-all shadow-md"
                                >
                                    Search
                                </button>
                                <button
                                    type="button"
                                    className="h-14 px-6 bg-[#F8FAFC] border border-gray-100 rounded-xl flex items-center justify-between gap-4 text-sm font-semibold text-gray-700 min-w-[200px] hover:bg-gray-100 transition-all font-jakarta"
                                >
                                    Recommended <ChevronDown size={18} className="text-gray-400" />
                                </button>
                            </form>
                        </div>

                        {/* Content Area within the #FCFCFC container */}
                        <div className="p-6 space-y-6">
                            {/* Results Count */}
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-gray-800 tracking-tight">
                                    Showing {((pagination.page - 1) * pagination.pageSize) + 1} - {Math.min(pagination.page * pagination.pageSize, pagination.total)} of {pagination.total} jobs
                                </span>
                            </div>

                            {/* Jobs List */}
                            <div className="space-y-6">
                                {/* Loading state */}
                                {status === 'loading' && (
                                    <div className="p-10 bg-white rounded-3xl border border-gray-100 text-center animate-pulse">Loading jobs…</div>
                                )}

                                {/* Error state */}
                                {status === 'failed' && (
                                    <div className="p-10 bg-red-50 rounded-3xl border border-red-100 text-center">
                                        <p className="text-red-700 font-bold mb-4">{error || 'Failed to load jobs'}</p>
                                        <button
                                            onClick={() => dispatch(fetchJobs())}
                                            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                                        >
                                            Retry
                                        </button>
                                    </div>
                                )}

                                {/* Empty state */}
                                {status !== 'loading' && mappedJobs.length === 0 && (
                                    <SmartEmptyState />
                                )}

                                {mappedJobs.slice(0, 6).map((job) => (
                                    <JobCard key={job.id} job={job} onApply={handleApply} onShowToast={showToast} />
                                ))}

                                {/* Banner Replacement */}
                                {mappedJobs.length >= 6 && (
                                    <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-sm transition-transform hover:scale-[1.005]">
                                        <img
                                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602929/Frame_1891_ck1vpj.png"
                                            alt="Career Panda"
                                            className="w-full h-auto object-cover"
                                        />
                                    </div>
                                )}

                                {mappedJobs.slice(6, 10).map((job) => (
                                    <JobCard key={job.id} job={job} onApply={handleApply} onShowToast={showToast} />
                                ))}
                            </div>

                            {/* Pagination */}
                            <div className="flex justify-center pt-6 gap-3">
                                {/* Previous button */}
                                {pagination.page > 1 && (
                                    <button
                                        onClick={() => handlePageChange(pagination.page - 1)}
                                        disabled={status === 'loading'}
                                        className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm rotate-180 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <ArrowRight size={18} />
                                    </button>
                                )}

                                {/* Page numbers */}
                                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => i + 1).map((pageNum) => (
                                    <button
                                        key={pageNum}
                                        onClick={() => handlePageChange(pageNum)}
                                        disabled={status === 'loading'}
                                        className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-[13px] transition-all disabled:opacity-50 disabled:cursor-not-allowed ${pageNum === pagination.page
                                            ? 'bg-[#059669] text-white shadow-xl shadow-green-200/40'
                                            : 'bg-white text-gray-500 hover:bg-gray-50 border border-gray-100'
                                            }`}
                                    >
                                        {pageNum}
                                    </button>
                                ))}

                                {/* Next button */}
                                {pagination.page < pagination.totalPages && (
                                    <button
                                        onClick={() => handlePageChange(pagination.page + 1)}
                                        disabled={status === 'loading'}
                                        className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <ArrowRight size={18} />
                                    </button>
                                )}
                            </div>
                        </div>

                    </div>

                    {/* --- RIGHT COLUMN: SIDEBAR (4/12) --- */}
                    <div className="hidden lg:block lg:col-span-4 space-y-8 pb-10">
                        <ResumeBuilderWidget />
                        <CoverLetterWidget />
                        <FreshArticlesWidget />
                        <ConsultationWidget />
                        <InterviewQuestionsWidget />
                    </div>

                </div>
            </div>

            {/* Application Confirmation Popup */}
            {showApplicationConfirmation && (
                <ConfirmationPopup
                    message="Please confirm that you have submitted your application on the company's website."
                    onConfirm={handleApplicationConfirmed}
                    onCancel={() => setShowApplicationConfirmation(false)}
                    type="application"
                />
            )}

            {/* Success/Error Toast */}
            {toast && (
                <SuccessToast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}
        </div>
    );
}
