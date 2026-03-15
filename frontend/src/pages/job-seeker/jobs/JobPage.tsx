import { useEffect, useMemo, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import { useNavigate } from 'react-router-dom';
import type { RootState, AppDispatch } from '../../../store';
import {
    fetchRecentJobs,
    searchJobsWithFilters,
    setFilters,
    clearFilters,
    selectJobsPagination,
    selectJobsStatus,
    selectFilters,
    selectFilteredJobRoles,
    fetchFilteredJobRoles,
    type JobFilters,
} from '../../../store/slices/jobsSlice';
import { fetchMyJobs } from '../../../store/slices/myJobsSlice';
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
    ArrowLeft,
    GraduationCap,
    Rocket,
    Briefcase,
    Building2
} from 'lucide-react';
import FiltersForm from '../../../components/jobs/FiltersForm';


const CATEGORIES = [
    { label: "University jobs", icon: <GraduationCap size={18} />, color: "bg-blue-50 text-blue-600" },
    { label: "Startup Jobs", icon: <Rocket size={18} />, color: "bg-teal-50 text-teal-600" },
    { label: "Contract jobs", icon: <Briefcase size={18} />, color: "bg-orange-50 text-orange-600" },
    { label: "Design Jobs", icon: <Building2 size={18} />, color: "bg-purple-50 text-purple-600" },
];

// We'll map raw backend rows into the `EntityJob` shape used by `JobCard`.
function formatSalary(min?: number, max?: number, currency?: string) {
    if (!min && !max) return 'Not disclosed';
    const fmt = (n: number) => `${currency || '$'}${Math.round(n).toLocaleString()}`;
    if (min && max) return `${fmt(min)} - ${fmt(max)}`;
    if (min) return `${fmt(min)}+`;
    return 'Not disclosed';
}

function EditFiltersButton({ onFiltersApplied }: { onFiltersApplied: (f: JobFilters) => void }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button onClick={() => setOpen(true)} className="text-[11px] font-extrabold text-[#059669] border border-[#059669] px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-green-50 transition-all shadow-sm">
                <CircleCheck size={12} /> Edit Filters
            </button>
            <FiltersForm open={open} onClose={() => setOpen(false)} onSave={onFiltersApplied} />
        </>
    );
}

function timeAgo(dateStr?: string | Date | number) {
    if (!dateStr) return '';
    let date = new Date(dateStr);
    
    // Safely parse numeric strings or timestamps
    if (typeof dateStr === 'string' && !isNaN(Number(dateStr))) {
        date = new Date(Number(dateStr));
    } else if (typeof dateStr === 'number') {
        date = new Date(dateStr);
    }
    
    if (isNaN(date.getTime())) return '';
    
    const diff = Math.max(0, Date.now() - date.getTime()); // Prevent negative diffs
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (isNaN(days)) return '';
    if (days <= 0) return 'Today';
    if (days === 1) return '1d ago';
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 4) return `${weeks}w ago`;
    return date.toLocaleDateString();
}


const JOB_MODES = ['Full Time', 'Remote', 'Work From Office', 'Hybrid', 'Contract'] as const;

export default function JobPage() {
    const navigate = useNavigate();
    const [selectedJobModes, setSelectedJobModes] = useState<string[]>([]);

    const handleJobModeToggle = useCallback((mode: string) => {
        setSelectedJobModes(prev => {
            const next = prev.includes(mode) ? prev.filter(m => m !== mode) : [...prev, mode];
            return next;
        });
    }, []);

    // Handler for Create AI Resume button on job card
    const handleCreateAIResume = (job: any) => {
        if (!job) return;
        const params = new URLSearchParams({
            jobId: job._rawId?.toString() || job.id?.toString() || '',
            jobTitle: job.role || job.job_title || '',
            jobDescription: job.jobDescription || job.job_description || ''
        });
        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`);
    };
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const jobsState = useSelector((s: RootState) => s.jobs);
    const pagination = useSelector(selectJobsPagination);
    const status = useSelector(selectJobsStatus);
    const currentFilters = useSelector(selectFilters);
    const jobRolesMaster = useSelector(selectFilteredJobRoles);
    const [searchInput, setSearchInput] = useState(currentFilters.searchString || '');
    const [sortColumn, setSortColumn] = useState(currentFilters.sortColumn || 'post_date');
    const [sortOrder, setSortOrder] = useState(currentFilters.sortOrder || 'DESC');
    const hasActiveFilters = Object.keys(currentFilters).length > 0;

    // Fetch user's saved jobs so JobCard can show correct bookmark state
    const [authToken, setAuthToken] = useState<string | null>(null);
    useEffect(() => {
        (async () => {
            const token = await getToken();
            if (token) {
                setAuthToken(token);
                dispatch(fetchMyJobs({ token }));
            }
        })();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (hasActiveFilters) {
            dispatch(searchJobsWithFilters({ filters: currentFilters, page: pagination.page, pageSize: pagination.limit, token: authToken }));
            // Also fetch role names if we have industry filters
            if (currentFilters.industries && currentFilters.industries.length > 0) {
                dispatch(fetchFilteredJobRoles({ industryIds: currentFilters.industries }));
            }
        } else {
            dispatch(fetchRecentJobs({ limit: pagination.limit, offset: (pagination.page - 1) * pagination.limit, token: authToken }));
        }
    }, [dispatch, pagination.page, authToken, currentFilters.industries]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleFiltersApplied = useCallback((filters: JobFilters) => {
        // Merge top-level job mode selections into the filters from the form
        const mergedJobModes = [
            ...(filters.jobMode || []),
            ...selectedJobModes.filter(m => !(filters.jobMode || []).includes(m))
        ];
        const merged = { ...filters, ...(mergedJobModes.length ? { jobMode: mergedJobModes } : {}) };
        // Clear first so no stale values (like postedWithinDays) linger from a previous filter session
        dispatch(clearFilters());
        dispatch(setFilters(merged));
        dispatch(searchJobsWithFilters({ filters: { ...merged, sortColumn, sortOrder }, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, sortColumn, sortOrder, pagination.limit, authToken, selectedJobModes]);

    // Re-run search whenever top-level job mode selection changes
    useEffect(() => {
        if (authToken === null) return; // wait for auth
        const filters: JobFilters = {
            ...currentFilters,
            ...(selectedJobModes.length ? { jobMode: selectedJobModes } : { jobMode: undefined }),
            sortColumn,
            sortOrder,
        };
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [selectedJobModes]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSearch = useCallback(() => {
        const filters: JobFilters = { ...currentFilters, searchString: searchInput || undefined, sortColumn, sortOrder };
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, searchInput, currentFilters, sortColumn, sortOrder, pagination.limit, authToken]);

    const handlePageChange = useCallback((newPage: number) => {
        if (newPage < 1 || newPage > pagination.totalPages) return;
        const filters = { ...currentFilters, sortColumn, sortOrder };
        dispatch(searchJobsWithFilters({ filters, page: newPage, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, currentFilters, sortColumn, sortOrder, pagination, authToken]);

    const mappedJobs: any[] = useMemo(() => {
        return (jobsState.jobs || []).map((raw: any, index: number) => {
            const company = raw.company || {};
            const city = raw.city || '';
            const state = raw.state || '';
            const country = raw.country || '';
            const locationParts = [city, state, country].filter(Boolean);

            const salaryMin = raw.salaryMin ?? raw.salary_min;
            const salaryMax = raw.salaryMax ?? raw.salary_max;
            const currency = raw.salaryCurrency ?? raw.salary_currency;
            const salary = formatSalary(salaryMin, salaryMax, currency);

            const jobLevel = raw.jobLevel ?? raw.job_level;
            const jobWorkMode = raw.jobWorkMode ?? raw.job_work_mode;
            const jobTypeParts: string[] = [];
            if (jobLevel) jobTypeParts.push(jobLevel);
            if (jobWorkMode) jobTypeParts.push(jobWorkMode);

            const jobId = raw.id || raw.jobId;

            return {
                id: String(jobId || index),
                _rawId: jobId,
                role: raw.jobTitle || raw.job_title || raw.role || 'Role',
                company: company.companyName || company.company_name || raw.companyName || raw.company_name || 'Company',
                logo: company.logoUrl || company.logo_url || '',
                location: locationParts.join(', '),
                type: jobTypeParts.join(' • ') || '—',
                salary,
                experience: (raw.experienceYears ?? raw.experience_years)
                    ? `${raw.experienceYears ?? raw.experience_years} yrs`
                    : undefined,
                posted: timeAgo(raw.postDate || raw.post_date || raw.createdOn || raw.created_on),
                tags: raw.skills || [],
                featured: !!(company.featured),
                // Real data from SP
                matchScore: raw.matchScore != null ? Number(raw.matchScore) : (raw.match_score != null ? Number(raw.match_score) : null),
                matchBand: raw.matchBand ?? raw.match_band ?? null,
                saved: raw.saved ?? false,
                applied: raw.applied ?? false,
                liked: raw.liked ?? false,
                industry: raw.industry || company.companyIndustry || company.company_industry || '',
                jobDomain: raw.jobDomain || raw.job_domain || '',
                sponsorship: raw.sponsorship ?? null,
                workAuthorization: raw.workAuthorization ?? raw.work_authorization ?? '',
                jobLink: raw.jobLink || raw.job_link || '',
            };
        });
    }, [jobsState.jobs]);

    // Pagination helpers
    const startIdx = (pagination.page - 1) * pagination.limit + 1;
    const endIdx = Math.min(pagination.page * pagination.limit, pagination.total);

    // Generate page numbers
    const pageNumbers = useMemo(() => {
        const total = pagination.totalPages;
        const current = pagination.page;
        const pages: (number | '...')[] = [];
        if (total <= 5) {
            for (let i = 1; i <= total; i++) pages.push(i);
        } else {
            pages.push(1);
            if (current > 3) pages.push('...');
            const start = Math.max(2, current - 1);
            const end = Math.min(total - 1, current + 1);
            for (let i = start; i <= end; i++) pages.push(i);
            if (current < total - 2) pages.push('...');
            pages.push(total);
        }
        return pages;
    }, [pagination.page, pagination.totalPages]);


    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">

                {/* --- 1. Top Category Carousel --- */}
                <div className="flex justify-center mb-8">
                    <div className="flex items-center gap-2 px-4 py-3 overflow-x-auto no-scrollbar" style={{ background: '#FCFCFC', borderRadius: '16px' }}>
                        {CATEGORIES.map((cat, idx) => (
                            <button key={idx} className={`flex items-center gap-2 px-4 py-2.5 border border-transparent transition-all shadow-sm group whitespace-nowrap ${idx === 0 ? 'bg-white ring-2 ring-blue-400/20 shadow-blue-100/30' : 'bg-white hover:bg-gray-50'}`} style={{ borderRadius: '8px' }}>
                                <span className={`p-1.5 ${cat.color} group-hover:scale-110 transition-transform`} style={{ borderRadius: '6px' }}>{cat.icon}</span>
                                <span className="font-bold text-[#111827] text-sm tracking-tight">{cat.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                    {/* --- LEFT COLUMN: JOBS LIST (8/12) --- */}
                    <div className="lg:col-span-8 space-y-6">

                        {/* ── Unified Filter + Cards Section ── */}
                        <div className="rounded-3xl p-5 space-y-6" style={{ background: '#FCFCFC' }}>

                            {/* Unified Filters Section */}
                            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-8">
                                
                                {/* Job Roles Section */}
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em]">JOB ROLES</p>
                                        <EditFiltersButton onFiltersApplied={handleFiltersApplied} />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {currentFilters.jobRoles && currentFilters.jobRoles.length > 0 ? (
                                            currentFilters.jobRoles.map((roleId) => {
                                                const role = jobRolesMaster.find(r => r.id === roleId);
                                                return (
                                                    <span key={roleId} className="px-4 py-2 rounded-xl text-xs font-extrabold bg-gray-50 text-gray-600 border border-gray-200 shadow-sm whitespace-nowrap">
                                                        {role?.role_name || `Role ${roleId}`}
                                                    </span>
                                                );
                                            })
                                        ) : (
                                            <span className="text-xs font-bold text-gray-300 italic">No specific roles selected</span>
                                        )}
                                    </div>
                                </div>

                                {/* Job Mode Section */}
                                <div className="pt-4 border-t border-gray-50">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em] mb-4">JOB MODE</p>
                                    <div className="flex flex-wrap gap-3">
                                        {JOB_MODES.map((mode) => {
                                            const active = selectedJobModes.includes(mode);
                                            return (
                                                <button
                                                    key={mode}
                                                    onClick={() => handleJobModeToggle(mode)}
                                                    className={`px-5 py-2.5 rounded-xl text-sm font-extrabold border transition-all ${active
                                                            ? 'bg-[#059669] text-white border-[#059669] shadow-sm'
                                                            : 'bg-white text-gray-600 border-gray-200 hover:border-[#059669] hover:text-[#059669]'
                                                        }`}
                                                >
                                                    {mode}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Search Bar Group */}
                                <div className="flex flex-col md:flex-row gap-4 pt-2">
                                    <div className="relative flex-1 group">
                                        <input
                                            type="text"
                                            value={searchInput}
                                            onChange={(e) => setSearchInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                            placeholder="Search for jobs..."
                                            className="w-full h-12 bg-gray-50 border border-gray-100 rounded-xl pl-12 pr-4 text-sm font-extrabold placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#059669]/5 focus:bg-white transition-all transition-shadow shadow-sm"
                                        />
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                                    </div>
                                    <button
                                        onClick={handleSearch}
                                        className="h-12 px-8 bg-[#059669] text-white rounded-xl text-sm font-extrabold hover:bg-[#047857] transition-all shadow-md active:scale-95"
                                    >
                                        Search
                                    </button>
                                    <div className="relative">
                                        <select
                                            value={`${sortColumn}:${sortOrder}`}
                                            onChange={(e) => {
                                                const [col, ord] = e.target.value.split(':');
                                                setSortColumn(col);
                                                setSortOrder(ord);
                                                const filters = { ...currentFilters, searchString: searchInput || undefined, sortColumn: col, sortOrder: ord };
                                                dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
                                            }}
                                            className="h-12 px-6 pr-10 bg-white border border-gray-200 rounded-xl text-[13px] font-extrabold text-gray-800 appearance-none hover:bg-gray-50 transition-all shadow-sm focus:ring-4 focus:ring-[#059669]/5 focus:outline-none"
                                        >
                                            <option value="post_date:DESC">Newest First</option>
                                            <option value="post_date:ASC">Oldest First</option>
                                            <option value="salary_max:DESC">Highest Salary</option>
                                            <option value="salary_max:ASC">Lowest Salary</option>
                                            <option value="experience_years:ASC">Least Experience</option>
                                            <option value="experience_years:DESC">Most Experience</option>
                                        </select>
                                        <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>
                            </div>

                            {/* Results Count */}
                            <div className="flex items-center gap-2 ml-2">
                                {pagination.total > 0 ? (
                                    <span className="text-xl font-black text-gray-900 tracking-tight">
                                        {startIdx} - {endIdx} of {pagination.total.toLocaleString()} jobs
                                    </span>
                                ) : status !== 'loading' ? (
                                    <span className="text-xl font-black text-gray-400 tracking-tight">No jobs found</span>
                                ) : null}
                            </div>

                            {/* Jobs Grid */}
                            <div className="space-y-6">
                                {status === 'loading' && (
                                    <div className="p-10 bg-white rounded-[2rem] border border-gray-100 text-center animate-pulse">Loading jobs…</div>
                                )}

                                {status === 'failed' && (
                                    <div className="p-10 bg-red-50 rounded-[2rem] border border-red-100 text-red-700 font-bold">{jobsState.error || 'Failed to load jobs'}</div>
                                )}

                                {status !== 'loading' && mappedJobs.length === 0 && status !== 'failed' && (
                                    <div className="p-10 bg-white rounded-[2rem] border border-gray-100 text-center text-gray-400 font-bold">No jobs found</div>
                                )}

                                {mappedJobs.slice(0, 6).map((job) => (
                                    <Link key={job.id} to={`/jobs/${job._rawId || job.id}`} className="block hover:opacity-95 transition-opacity">
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} />
                                    </Link>
                                ))}

                                {/* Mid-list Banner */}
                                {mappedJobs.length >= 6 && (
                                    <div className="rounded-3xl overflow-hidden shadow-sm border border-gray-100">
                                        <img
                                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771602929/Frame_1891_ck1vpj.png"
                                            alt="Career Panda Suggestion"
                                            className="w-full h-auto object-cover"
                                        />
                                    </div>
                                )}

                                {mappedJobs.slice(6).map((job) => (
                                    <Link key={job.id} to={`/jobs/${job._rawId || job.id}`} className="block hover:opacity-95 transition-opacity">
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} />
                                    </Link>
                                ))}
                            </div>

                            {/* Pagination */}
                            {pagination.totalPages > 1 && (
                                <div className="flex justify-center pt-12 gap-3">
                                    <button
                                        onClick={() => handlePageChange(pagination.page - 1)}
                                        disabled={pagination.page <= 1}
                                        className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-40"
                                    >
                                        <ArrowLeft size={18} />
                                    </button>
                                    {pageNumbers.map((p, idx) =>
                                        p === '...' ? (
                                            <span key={`dots-${idx}`} className="w-12 h-12 flex items-center justify-center text-gray-400 font-black text-sm">…</span>
                                        ) : (
                                            <button
                                                key={p}
                                                onClick={() => handlePageChange(p as number)}
                                                className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-[13px] transition-all ${p === pagination.page
                                                    ? 'bg-[#059669] text-white shadow-xl shadow-green-200/50'
                                                    : 'bg-white text-gray-500 hover:bg-gray-50 border border-gray-100'
                                                    }`}
                                            >
                                                {p}
                                            </button>
                                        )
                                    )}
                                    <button
                                        onClick={() => handlePageChange(pagination.page + 1)}
                                        disabled={pagination.page >= pagination.totalPages}
                                        className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-40"
                                    >
                                        <ArrowRight size={18} />
                                    </button>
                                </div>
                            )}

                        </div> {/* end unified section */}

                    </div> {/* end left column */}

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
        </div>
    );
}

