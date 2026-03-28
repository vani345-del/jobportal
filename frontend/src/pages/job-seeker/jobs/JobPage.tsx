import { useEffect, useMemo, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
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
    fetchFilteredJobRoles,
    selectFilteredJobRoles,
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
import { normalizeLogoUrl } from '../../../lib/logoUrl';
import { encodeId } from '../../../utils/idEncoder';


const CATEGORIES = [
    { label: "University jobs", icon: <GraduationCap size={18} />, color: "bg-blue-50 text-blue-600" },
    { label: "Startup Jobs", icon: <Rocket size={18} />, color: "bg-teal-50 text-teal-600" },
    { label: "Contract jobs", icon: <Briefcase size={18} />, color: "bg-orange-50 text-orange-600" },
    { label: "Design Jobs", icon: <Building2 size={18} />, color: "bg-purple-50 text-purple-600" },
];

const JOB_MODE_OPTIONS = [
    { label: 'Remote', value: 'Remote' },
    { label: 'Hybrid', value: 'Hybrid' },
    { label: 'Onsite', value: 'Onsite' },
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

export default function JobPage() {
    const navigate = useNavigate();

    // Handler for Create AI Resume button on job card
    const handleCreateAIResume = (job: any) => {
        if (!job) return;
        const rawJobId = Number(job._rawId || job.id);

        const params = new URLSearchParams({
            jobId: encodeId(rawJobId)
        });
        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`);
    };
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const jobsState = useSelector((s: RootState) => s.jobs);
    const pagination = useSelector(selectJobsPagination);
    const status = useSelector(selectJobsStatus);
    const currentFilters = useSelector(selectFilters);
    const availableJobRoles = useSelector(selectFilteredJobRoles);
    const [searchInput, setSearchInput] = useState(currentFilters.searchString || '');
    const [sortColumn, setSortColumn] = useState(currentFilters.sortColumn || 'post_date');
    const [sortOrder, setSortOrder] = useState(currentFilters.sortOrder || 'DESC');
    const hasActiveFilters = Object.keys(currentFilters).length > 0;

    const roleNameById = useMemo(() => {
        const map = new Map<number, string>();
        for (const role of availableJobRoles || []) {
            map.set(role.id, role.role_name);
        }
        return map;
    }, [availableJobRoles]);

    const selectedRoleLabels = useMemo(() => {
        const labelsFromFilters = currentFilters.jobRoleLabels || [];
        if (labelsFromFilters.length > 0) {
            return labelsFromFilters;
        }
        return (currentFilters.jobRoles || []).map((roleId) => roleNameById.get(roleId) || `Role ${roleId}`);
    }, [currentFilters.jobRoleLabels, currentFilters.jobRoles, roleNameById]);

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
        if (currentFilters.jobRoles?.length) {
            dispatch(fetchFilteredJobRoles({
                industryIds: currentFilters.industries,
                companyIds: currentFilters.companies,
            }));
        }
    }, [dispatch, currentFilters.jobRoles, currentFilters.industries, currentFilters.companies]);

    // Initial load
    useEffect(() => {
        if (hasActiveFilters) {
            dispatch(searchJobsWithFilters({ filters: currentFilters, page: pagination.page, pageSize: pagination.limit, token: authToken }));
        } else {
            dispatch(fetchRecentJobs({ limit: pagination.limit, offset: (pagination.page - 1) * pagination.limit, token: authToken }));
        }
    }, [dispatch, pagination.page, authToken]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleFiltersApplied = useCallback((filters: JobFilters) => {
        if (Object.keys(filters).length === 0) {
            setSearchInput('');
            setSortColumn('post_date');
            setSortOrder('DESC');
            dispatch(clearFilters());
            dispatch(fetchRecentJobs({ limit: pagination.limit, offset: 0, token: authToken }));
            return;
        }

        const finalFilters: JobFilters = {
            ...filters,
            sortColumn,
            sortOrder,
            searchString: searchInput || undefined,
        };

        dispatch(setFilters(finalFilters));
        dispatch(searchJobsWithFilters({ filters: finalFilters, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, sortColumn, sortOrder, searchInput, pagination.limit, authToken]);

    const handleSearch = useCallback(() => {
        const filters: JobFilters = { ...currentFilters, searchString: searchInput || undefined, sortColumn, sortOrder };
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, searchInput, currentFilters, sortColumn, sortOrder, pagination.limit, authToken]);

    const handleJobModeClick = useCallback((mode: string) => {
        const isAlreadySelected = currentFilters.jobMode?.includes(mode);
        const nextJobMode = isAlreadySelected ? undefined : [mode];
        const filters: JobFilters = {
            ...currentFilters,
            jobMode: nextJobMode,
            searchString: searchInput || undefined,
            sortColumn,
            sortOrder,
        };

        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
    }, [dispatch, currentFilters, searchInput, sortColumn, sortOrder, pagination.limit, authToken]);

    const handleClearAllFilters = useCallback(() => {
        setSearchInput('');
        setSortColumn('post_date');
        setSortOrder('DESC');
        dispatch(clearFilters());
        dispatch(fetchRecentJobs({ limit: pagination.limit, offset: 0, token: authToken }));
    }, [dispatch, pagination.limit, authToken]);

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
                logo: normalizeLogoUrl(
                    company.logoUrl || company.logo_url || raw.companyLogoUrl || raw.company_logo_url || raw.logo || ''
                ) || '',
                location: locationParts.join(', '),
                type: jobTypeParts.join(' • ') || '—',
                salary,
                experience: (raw.experienceYears ?? raw.experience_years)
                    ? `${raw.experienceYears ?? raw.experience_years} yrs`
                    : undefined,
                // Keep the raw value so JobCard can format consistently.
                posted: raw.postDate || raw.post_date || raw.createdOn || raw.created_on,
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
                apiJobId: raw.apiJobId || raw.api_job_id || null,
                optimizedResumeId: raw.optimizedResumeId ?? raw.optimized_resume_id ?? null,
                coverLetterId: raw.coverLetterId ?? raw.cover_letter_id ?? null,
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
                <div className="flex items-center justify-center gap-4 mb-5 overflow-hidden">
                    <div className="flex gap-4 overflow-x-auto no-scrollbar justify-center pb-1">
                        {CATEGORIES.map((cat, idx) => (
                            <button key={idx} className={`flex items-center gap-3 px-6 py-3 rounded-none border border-transparent transition-all shadow-sm group ${idx === 0 ? 'bg-white ring-2 ring-blue-400/20 shadow-blue-100/30' : 'bg-white hover:bg-gray-50'}`}>
                                <span className={`p-2 rounded-none ${cat.color} group-hover:scale-110 transition-transform`}>{cat.icon}</span>
                                <span className="font-black text-[#111827] whitespace-nowrap text-base md:text-lg tracking-tight">{cat.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                    {/* --- LEFT COLUMN: JOBS LIST (8/12) --- */}
                    <div className="lg:col-span-8 space-y-6">

                        {/* ── Unified Filter + Cards Section ── */}
                        <div className="rounded-3xl p-5 space-y-6" style={{ background: '#FCFCFC' }}>

                            {/* Redesigned Filters Section */}
                            <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm space-y-3">
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em]">JOB FILTERS</p>
                                        <div className="flex items-center gap-2">
                                            {hasActiveFilters && (
                                                <button
                                                    onClick={handleClearAllFilters}
                                                    className="text-[11px] font-extrabold text-red-600 border border-red-300 px-3 py-1.5 rounded-xl hover:bg-red-50 transition-all"
                                                >
                                                    Clear Filters
                                                </button>
                                            )}
                                            <EditFiltersButton onFiltersApplied={handleFiltersApplied} />
                                        </div>
                                    </div>

                                    {selectedRoleLabels.length > 0 && (
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.25em] mb-1.5">JOB ROLES</p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedRoleLabels.map((label) => (
                                                    <span key={label} className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-gray-50 text-gray-500 border border-gray-200">
                                                        {label}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap gap-1.5">
                                        {JOB_MODE_OPTIONS.map((option) => {
                                            const active = currentFilters.jobMode?.includes(option.value);
                                            return (
                                                <button
                                                    key={option.value}
                                                    onClick={() => handleJobModeClick(option.value)}
                                                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all ${active
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    {option.label}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {hasActiveFilters && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {currentFilters.locations?.map((l) => (
                                                <span key={l} className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-gray-50 text-gray-500 border border-gray-200">{l}</span>
                                            ))}
                                            {currentFilters.jobLevels?.map((lv) => (
                                                <span key={lv} className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-gray-50 text-gray-500 border border-gray-200">{lv}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Search Bar Group */}
                                <div className="flex flex-col md:flex-row gap-3">
                                    <div className="relative flex-1 group">
                                        <input
                                            type="text"
                                            value={searchInput}
                                            onChange={(e) => setSearchInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                            placeholder="Search for jobs..."
                                            className="w-full h-11 bg-gray-50 border border-gray-100 rounded-xl pl-10 pr-4 text-sm font-extrabold placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#059669]/5 focus:bg-white transition-all"
                                        />
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                                    </div>
                                    <button
                                        onClick={handleSearch}
                                        className="h-11 px-6 bg-[#059669] text-white rounded-xl text-sm font-extrabold hover:bg-[#047857] transition-all shadow-sm"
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
                                                dispatch(setFilters(filters));
                                                dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token: authToken }));
                                            }}
                                            className="h-11 px-4 pr-9 bg-white border border-gray-200 rounded-xl text-[13px] font-extrabold text-gray-800 appearance-none hover:bg-gray-50 transition-all shadow-sm"
                                        >
                                            <option value="post_date:DESC">Newest First</option>
                                            <option value="post_date:ASC">Oldest First</option>
                                            <option value="salary_max:DESC">Highest Salary</option>
                                            <option value="salary_max:ASC">Lowest Salary</option>
                                            <option value="experience_years:ASC">Least Experience</option>
                                            <option value="experience_years:DESC">Most Experience</option>
                                        </select>
                                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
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
                                    <div
                                        key={job.id}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => {
                                            window.scrollTo(0, 0);
                                            navigate(`/jobs/${encodeId(job._rawId || job.id)}`);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                window.scrollTo(0, 0);
                                                navigate(`/jobs/${encodeId(job._rawId || job.id)}`);
                                            }
                                        }}
                                        className="block hover:opacity-95 transition-opacity cursor-pointer"
                                    >
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} />
                                    </div>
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
                                    <div
                                        key={job.id}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => {
                                            window.scrollTo(0, 0);
                                            navigate(`/jobs/${encodeId(job._rawId || job.id)}`);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                window.scrollTo(0, 0);
                                                navigate(`/jobs/${encodeId(job._rawId || job.id)}`);
                                            }
                                        }}
                                        className="block hover:opacity-95 transition-opacity cursor-pointer"
                                    >
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} />
                                    </div>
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

