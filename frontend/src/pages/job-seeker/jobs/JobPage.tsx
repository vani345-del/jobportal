import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import { useNavigate } from 'react-router-dom';
import type { RootState, AppDispatch } from '../../../store';
import { useSubscriptionUsage } from '../../../hooks/useSubscriptionUsage';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import {
    fetchRecentJobs,
    searchJobsWithFilters,
    setFilters,
    clearFilters,
    setPage,
    selectJobsPagination,
    selectJobsStatus,
    selectFilters,
    fetchFilteredJobRoles,
    selectFilteredJobRoles,
    type JobFilters,
} from '../../../store/slices/jobsSlice';
import { fetchMyJobs } from '../../../store/slices/myJobsSlice';
import { fetchCurrentPlan } from '../../../store/slices/billingSlice';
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
    ShieldCheck,
    Crown,
    Heart,
    Server
} from 'lucide-react';
import FiltersForm from '../../../components/jobs/FiltersForm';
import { normalizeLogoUrl } from '../../../lib/logoUrl';
import { encodeId } from '../../../utils/idEncoder';
import { useToast } from '../../../context/ToastContext';


const CATEGORIES = [
    { label: "University", classificationKey: "is_university_job", icon: <GraduationCap size={18} />, color: "bg-blue-50 text-blue-600" },
    { label: "H1B Sponsored", classificationKey: "is_h1b_sponsored", icon: <ShieldCheck size={18} />, color: "bg-teal-50 text-teal-600" },
    { label: "Prime Vendors", classificationKey: "is_prime_vendor", icon: <Crown size={18} />, color: "bg-amber-50 text-amber-600" },
    { label: "Startup", classificationKey: "is_startup_job", icon: <Heart size={18} />, color: "bg-rose-50 text-rose-600" },
    { label: "Data Centers", classificationKey: "is_datacenter_job", icon: <Server size={18} />, color: "bg-purple-50 text-purple-600" },
];





// We'll map raw backend rows into the `EntityJob` shape used by `JobCard`.
function formatSalary(min?: number, max?: number, currency?: string) {
    if (!min && !max) return 'Not disclosed';
    const fmt = (n: number) => `${currency || '$'}${Math.round(n).toLocaleString()}`;
    if (min && max) return `${fmt(min)} - ${fmt(max)}`;
    if (min) return `${fmt(min)}+`;
    return 'Not disclosed';
}

function EditFiltersButton({ onFiltersApplied, onUpgradeRequired }: { onFiltersApplied: (f: JobFilters) => void, onUpgradeRequired: () => void }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button onClick={() => setOpen(true)} className="text-[11px] font-extrabold text-white md:text-[#059669] bg-[#059669] md:bg-transparent border border-[#059669] px-3 md:px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-[#047857] md:hover:bg-green-50 transition-all shadow-sm">
                <CircleCheck size={12} /> Edit Filters
            </button>
            <FiltersForm open={open} onClose={() => setOpen(false)} onSave={onFiltersApplied} onUpgradeRequired={onUpgradeRequired} />
        </>
    );
}

export default function JobPage() {
    const navigate = useNavigate();

    // Handler for Create AI Resume button on job card
    const handleCreateAIResume = (job: any) => {
        if (!job) return;
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        const rawJobId = Number(job._rawId || job.id);

        const params = new URLSearchParams({
            jobId: encodeId(rawJobId)
        });

        const jobTitle = job.role || job.job_title || job.title || '';
        
        const toText = (value: unknown): string => {
            if (typeof value === 'string') return value.trim();
            if (Array.isArray(value)) {
                return value
                    .map((item) => (typeof item === 'string' ? item.trim() : ''))
                    .filter(Boolean)
                    .join('\n');
            }
            return '';
        };
        const getCoverLetterJobDescription = (currentJob: any): string => {
            const directDescription =
                toText(currentJob?.jobDescription) ||
                toText(currentJob?.job_description) ||
                toText(currentJob?.description) ||
                toText(currentJob?.full_description) ||
                toText(currentJob?.summary) ||
                toText(currentJob?.overview);
            if (directDescription) return directDescription;
            const requirements = toText(currentJob?.requirements);
            const responsibilities = toText(currentJob?.responsibilities);
            return [requirements, responsibilities].filter(Boolean).join('\n\n').trim();
        };

        const jobDescription = getCoverLetterJobDescription(job);

        navigate(`/resume-builder/job-optimizer/input?${params.toString()}`, {
            state: {
                jobTitle: jobTitle,
                jobDescription: jobDescription
            }
        });
    };
    const dispatch = useDispatch<AppDispatch>();
    const { getToken, isLoaded } = useAuth();
    const profileRole = useSelector((s: RootState) => s.user.profile?.role);
    const delegatedUserId = useSelector((s: RootState) => s.delegation.userId);
    const jobsState = useSelector((s: RootState) => s.jobs);
    const pagination = useSelector(selectJobsPagination);
    const status = useSelector(selectJobsStatus);
    const currentFilters = useSelector(selectFilters);
    const availableJobRoles = useSelector(selectFilteredJobRoles);
    const [searchInput, setSearchInput] = useState(currentFilters.searchString || '');
    const [sortColumn, setSortColumn] = useState(currentFilters.sortColumn || 'post_date');
    const [sortOrder, setSortOrder] = useState(currentFilters.sortOrder || 'DESC');
    const { usage, checkLimit } = useSubscriptionUsage();
    
    // Better premium check relying on billing.currentPlan fetched below
    const currentPlan = useSelector((s: RootState) => s.billing?.currentPlan);
    const planName = currentPlan?.name || usage?.planName || 'Free';
    
    // Do not hardcode just the plan name, allow checking features dynamically
    const hasFilterFeature = Array.isArray(currentPlan?.features) && currentPlan.features.some((f: string) => 
        f.toLowerCase().includes('filter') || 
        f.toLowerCase().includes('12h') || 
        f.toLowerCase().includes('24h')
    );
    
    // Only show for Premium plan or if the feature is explicitly found
    const normalizedPlanName = (planName || 'free').toLowerCase();
    const isFree = normalizedPlanName === 'free';
    const isBasic = normalizedPlanName === 'basic';
    
    const hasAccessTo24h = hasFilterFeature || !isFree; // Basic and above
    const hasAccessTo12h = hasFilterFeature || (!isFree && !isBasic); // Premium and above
    
    const [upgradeModalType, setUpgradeModalType] = useState<'apply' | 'filters'>('apply');
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);

    const openUpgradeModal = useCallback((type: 'apply' | 'filters') => {
        setUpgradeModalType(type);
        setShowUpgradeModal(true);
    }, []);
    const { showToast } = useToast();
    const agentManaged = useSelector((s: RootState) => s.agentManaged);
    const hasActiveFilters = Object.keys(currentFilters).length > 0;
    const isDelegatedAgentSession =
        String(profileRole || '').toLowerCase() === 'agent' && Boolean(delegatedUserId);

    // Auth token (must be declared before inline filter callbacks that reference it)
    const [authToken, setAuthToken] = useState<string | null>(null);
    const authResolved = useRef(false);
    const initialLoadDone = useRef(false);

    // Inline dropdown filter state
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Local state for inline experience slider
    const [localExpMin, setLocalExpMin] = useState(currentFilters.experienceMin ?? 0);
    const [localExpMax, setLocalExpMax] = useState(currentFilters.experienceMax ?? 50);

    useEffect(() => {
        if (openDropdown === 'experience') {
            setLocalExpMin(currentFilters.experienceMin ?? 0);
            setLocalExpMax(currentFilters.experienceMax ?? 50);
        }
    }, [openDropdown, currentFilters.experienceMin, currentFilters.experienceMax]);

    const handleApplyExperience = () => {
        handleInlineExperience(localExpMin, localExpMax);
        setOpenDropdown(null);
    };

    const handleClearExperience = () => {
        handleInlineExperience(0, 50);
        setOpenDropdown(null);
    };

    const handleLocalExpMinChange = (val) => {
        setLocalExpMin(Math.min(val, localExpMax - 1));
    };

    const handleLocalExpMaxChange = (val) => {
        setLocalExpMax(Math.max(val, localExpMin + 1));
    };

    // Close dropdown on outside click
    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setOpenDropdown(null);
            }
        }
        if (openDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [openDropdown]);

    const toggleDropdown = useCallback((name: string) => {
        setOpenDropdown(prev => prev === name ? null : name);
    }, []);

    // Inline filter helpers (sync with Redux + trigger search)
    const applyInlineFilter = useCallback(async (patch: Partial<JobFilters>) => {
        const filters: JobFilters = {
            ...currentFilters,
            ...patch,
            searchString: searchInput || undefined,
            sortColumn,
            sortOrder,
        };
        const token = await getToken();
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token }));
    }, [dispatch, currentFilters, searchInput, sortColumn, sortOrder, pagination.limit, getToken]);

    const handleInlineJobMode = useCallback((mode: string) => {
        const current = currentFilters.jobMode || [];
        const next = current.includes(mode) ? current.filter(m => m !== mode) : [...current, mode];
        applyInlineFilter({ jobMode: next.length ? next : undefined });
    }, [currentFilters.jobMode, applyInlineFilter]);

    const handleInlineClassification = useCallback((cls: string) => {
        const current = currentFilters.classifications || [];
        const next = current.includes(cls) ? current.filter(c => c !== cls) : [...current, cls];
        applyInlineFilter({ classifications: next.length ? next : undefined });
    }, [currentFilters.classifications, applyInlineFilter]);

    const handleInlineJobLevel = useCallback((level: string) => {
        const current = currentFilters.jobLevels || [];
        const next = current.includes(level) ? current.filter(l => l !== level) : [...current, level];
        applyInlineFilter({ jobLevels: next.length ? next : undefined });
    }, [currentFilters.jobLevels, applyInlineFilter]);

    const handleInlinePostedWithin = useCallback((days: number | undefined, hours: number | undefined = undefined) => {
        console.log('[DEBUG] Date Posted filter selected:', days, 'hours:', hours);
        applyInlineFilter({ postedWithinDays: days, postedWithinHours: hours });
        setOpenDropdown(null);
    }, [applyInlineFilter]);

    const handleInlineExperience = useCallback((min: number, max: number) => {
        applyInlineFilter({
            experienceMin: min > 0 ? min : undefined,
            experienceMax: max < 50 ? max : undefined,
        });
    }, [applyInlineFilter]);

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
    useEffect(() => {
        if (!isLoaded) return;
        (async () => {
            const token = await getToken();
            authResolved.current = true;
            if (token) {
                setAuthToken(token);
                dispatch(fetchMyJobs({ token }));
                dispatch(fetchCurrentPlan(token) as any);
            } else {
                // Force re-render so the data-fetch effect sees authResolved=true
                setAuthToken(null);
            }
        })();
    }, [dispatch, getToken, isLoaded]);

    useEffect(() => {
        if (currentFilters.jobRoles?.length) {
            dispatch(fetchFilteredJobRoles({
                industryIds: currentFilters.industries,
                companyIds: currentFilters.companies,
            }));
        }
    }, [dispatch, currentFilters.jobRoles, currentFilters.industries, currentFilters.companies]);

    // Initial load — wait for auth resolution to avoid a double-fetch
    useEffect(() => {
        if (!authResolved.current) return; // auth not resolved yet, skip
        if (initialLoadDone.current) return; // already handled on this mount

        initialLoadDone.current = true;

        if (jobsState.jobs.length > 0) {
            // Jobs already loaded in Redux (e.g., user navigated back), skip mount fetch
            return;
        }

        if (hasActiveFilters) {
            dispatch(searchJobsWithFilters({ filters: currentFilters, page: pagination.page, pageSize: pagination.limit, token: authToken }));
        } else {
            dispatch(fetchRecentJobs({ limit: pagination.limit, offset: (pagination.page - 1) * pagination.limit, token: authToken }));
        }
    }, [dispatch, pagination.page, authToken]); // eslint-disable-line react-hooks/exhaustive-deps

    // Show toast on search/filter failure only when no jobs are visible
    // (if user already has cached jobs on screen, the error is less critical)
    useEffect(() => {
        if (status === 'failed' && jobsState.error && jobsState.jobs.length === 0) {
            showToast(
                jobsState.error === 'Failed to fetch jobs' || jobsState.error === 'Failed to search jobs'
                    || jobsState.error === 'Service temporarily unavailable. Please try again.'
                    ? 'Search timed out or failed. Please try again.'
                    : jobsState.error,
                'error'
            );
        }
    }, [status, jobsState.error, jobsState.jobs.length, showToast]);

    const handleFiltersApplied = useCallback(async (filters: JobFilters) => {
        const token = await getToken();
        if (Object.keys(filters).length === 0) {
            setSearchInput('');
            setSortColumn('post_date');
            setSortOrder('DESC');
            dispatch(clearFilters());
            dispatch(setPage(1));
            dispatch(fetchRecentJobs({ limit: pagination.limit, offset: 0, token }));
            return;
        }

        const finalFilters: JobFilters = {
            ...filters,
            sortColumn,
            sortOrder,
            searchString: searchInput || undefined,
        };

        dispatch(setFilters(finalFilters));
        dispatch(searchJobsWithFilters({ filters: finalFilters, page: 1, pageSize: pagination.limit, token }));
    }, [dispatch, sortColumn, sortOrder, searchInput, pagination.limit, getToken]);

    const handleSearch = useCallback(async () => {
        const filters: JobFilters = { ...currentFilters, searchString: searchInput || undefined, sortColumn, sortOrder };
        const token = await getToken();
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token }));
    }, [dispatch, searchInput, currentFilters, sortColumn, sortOrder, pagination.limit, getToken]);

    const handleCategoryClick = useCallback(async (classificationKey: string) => {
        const currentClassifications = currentFilters.classifications || [];
        const isAlreadySelected = currentClassifications.includes(classificationKey);
        
        // Get all top category keys to ensure we act as a radio button among them
        const topCategoryKeys = CATEGORIES.map(c => c.classificationKey);
        
        // Remove all top categories from the current selections, preserving other filters
        let nextClassifications = currentClassifications.filter(c => !topCategoryKeys.includes(c));
        
        // If it wasn't already selected, add it to the active classifications
        if (!isAlreadySelected) {
            nextClassifications.push(classificationKey);
        }

        const filters: JobFilters = {
            ...currentFilters,
            classifications: nextClassifications.length > 0 ? nextClassifications : undefined,
            searchString: searchInput || undefined,
            sortColumn,
            sortOrder,
        };

        const token = await getToken();
        dispatch(setFilters(filters));
        dispatch(searchJobsWithFilters({ filters, page: 1, pageSize: pagination.limit, token }));
    }, [dispatch, currentFilters, searchInput, sortColumn, sortOrder, pagination.limit, getToken]);

    const handleClearAllFilters = useCallback(async () => {
        setSearchInput('');
        setSortColumn('post_date');
        setSortOrder('DESC');
        dispatch(clearFilters());
        dispatch(setPage(1));
        const token = await getToken();
        dispatch(fetchRecentJobs({ limit: pagination.limit, offset: 0, token }));
    }, [dispatch, pagination.limit, getToken]);

    const handlePageChange = useCallback(async (newPage: number) => {
        if (newPage < 1 || newPage > pagination.totalPages) return;
        const filters = { ...currentFilters, sortColumn, sortOrder };
        const token = await getToken();
        dispatch(searchJobsWithFilters({ filters, page: newPage, pageSize: pagination.limit, token }));
    }, [dispatch, currentFilters, sortColumn, sortOrder, pagination, getToken]);

    const checkApplyLimit = useCallback(async () => {
        const limitCheck = await checkLimit('apply');
        if (!limitCheck.allowed) {
            if (String(limitCheck.message || '').toLowerCase().includes('authentication')) {
                showToast('Authentication required', 'error');
                return false;
            }
            openUpgradeModal('apply');
            return false;
        }
        return true;
    }, [checkLimit, showToast]);

    const mappedJobs: any[] = useMemo(() => {
        // Map the active postedWithinDays filter to a display label.
        // The SP already returns jobs for the correct time window,
        // so we use the filter value directly instead of recalculating from post_date.
        const postedLabel = (() => {
            if (currentFilters.postedWithinHours === 12) return 'Last 12h';
            if (currentFilters.postedWithinHours === 24) return 'Last 24h';
            const days = currentFilters.postedWithinDays;
            if (days === undefined || days === null) return undefined;
            if (days === 0) return 'Today';
            if (days === 1) return 'Yesterday';
            if (days === 7) return '1w ago';
            if (days === 14) return '2w ago';
            if (days === 21) return '3w ago';
            if (days === 28) return '4w ago';
            return undefined;
        })();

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
                // Use the filter-based label when a date filter is active;
                // fall back to raw date for JobCard to calculate when no filter.
                posted: raw.postDate || raw.post_date || raw.createdOn || raw.created_on,
                postedLabel,
                tag: raw.tag || null,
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
                is_h1b_sponsored: raw.is_h1b_sponsored || raw.isH1bSponsored || currentFilters.classifications?.includes('is_h1b_sponsored') || false,
                is_sponsored: raw.is_sponsored || raw.isSponsored || currentFilters.classifications?.includes('is_sponsored') || false,
                is_opt_cpt: raw.is_opt_cpt || raw.isOptCpt || currentFilters.classifications?.includes('is_opt_cpt') || false,
                is_tn_visa: raw.is_tn_visa || raw.isTnVisa || currentFilters.classifications?.includes('is_tn_visa') || false,
                is_e3_visa: raw.is_e3_visa || raw.isE3Visa || currentFilters.classifications?.includes('is_e3_visa') || false,
                is_j1_visa: raw.is_j1_visa || raw.isJ1Visa || currentFilters.classifications?.includes('is_j1_visa') || false,
                is_green_card: raw.is_green_card || raw.isGreenCard || currentFilters.classifications?.includes('is_green_card') || false,
            };
        });
    }, [jobsState.jobs, currentFilters.postedWithinDays]);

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
        } else if (current <= 2) {
            pages.push(1, 2, 3, '...', total);
        } else if (current >= total - 1) {
            pages.push(1, '...', total - 2, total - 1, total);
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

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 py-4 md:py-8">

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-8">

                    {/* --- LEFT COLUMN: CAROUSEL & JOBS LIST (9/12) --- */}
                    <div className="lg:col-span-9">
                        {/* --- 1. Top Category Carousel --- */}
                        <div className={`flex items-center mb-4 md:mb-5 overflow-hidden ${status === 'loading' ? 'opacity-60 pointer-events-none' : ''}`}>
                            <div className="flex gap-2 md:gap-3 overflow-x-auto no-scrollbar pb-1">
                                {CATEGORIES.map((cat, idx) => {
                                    const isSelected = currentFilters.classifications?.includes(cat.classificationKey);
                                    return (
                                        <button 
                                            key={idx} 
                                            onClick={() => handleCategoryClick(cat.classificationKey)}
                                            className={`flex-shrink-0 flex items-center gap-2 md:gap-3 px-4 md:px-6 py-2 md:py-3 rounded-xl md:rounded-none border border-transparent transition-all shadow-sm group ${isSelected ? 'bg-blue-50 ring-2 ring-blue-400/50 shadow-blue-100/50' : 'bg-white hover:bg-gray-50'}`}
                                        >
                                            <span className={`p-1.5 md:p-2 rounded-md md:rounded-none ${cat.color} group-hover:scale-110 transition-transform`}>{cat.icon}</span>
                                            <span className={`font-bold md:font-black whitespace-nowrap text-[13px] md:text-base lg:text-lg tracking-tight ${isSelected ? 'text-blue-700' : 'text-[#111827]'}`}>{cat.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-4 md:space-y-6">

                        {/* ── Unified Filter + Cards Section ── */}
                        <div className="rounded-none md:rounded-3xl p-0 md:p-5 space-y-4 md:space-y-6 md:bg-[#FCFCFC]">

                            {/* Redesigned Filters Section */}
                            <div className={`bg-white rounded-2xl md:rounded-3xl p-4 border border-[#D6DAE2] md:border-gray-100 shadow-sm space-y-3 ${status === 'loading' ? 'opacity-60 pointer-events-none' : ''}`}>
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm md:text-[10px] font-black text-[#1F2937] md:text-gray-400 uppercase tracking-[0.06em] md:tracking-[0.25em]">
                                            <span>JOB FILTERS</span>
                                        </p>
                                        <div className="flex items-center gap-2">
                                            {hasActiveFilters && (
                                                <button
                                                    onClick={handleClearAllFilters}
                                                    className="hidden md:inline-flex text-[11px] font-extrabold text-red-600 border border-red-300 px-3 py-1.5 rounded-xl hover:bg-red-50 transition-all"
                                                >
                                                    Clear Filters
                                                </button>
                                            )}
                                            <EditFiltersButton onFiltersApplied={handleFiltersApplied} onUpgradeRequired={() => openUpgradeModal('filters')} />
                                        </div>
                                    </div>

                                    <div className={selectedRoleLabels.length > 0 ? '' : 'hidden'}>
                                        <div className="flex flex-wrap gap-2 md:gap-1.5">
                                            {selectedRoleLabels.map((label) => (
                                                <span key={label} className="px-4 py-2 md:px-3 md:py-1.5 rounded-xl md:rounded-full text-[13px] md:text-xs font-semibold md:font-extrabold bg-[#E9EDF3] md:bg-gray-50 text-[#374151] md:text-gray-500 border border-[#D3D9E2] md:border-gray-200">
                                                    {label}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Inline Dropdown Filters */}
                                    <div className="flex flex-wrap gap-2" ref={dropdownRef}>
                                        {/* Job Mode Dropdown */}
                                        <div className="relative">
                                            <button
                                                onClick={() => toggleDropdown('jobMode')}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    currentFilters.jobMode?.length
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Job Mode{currentFilters.jobMode?.length ? ` (${currentFilters.jobMode.length})` : ''}
                                                <ChevronDown size={13} className={`transition-transform ${openDropdown === 'jobMode' ? 'rotate-180' : ''}`} />
                                            </button>
                                            {openDropdown === 'jobMode' && (
                                                <div className="absolute top-full left-0 mt-1.5 bg-white rounded-xl border border-gray-200 shadow-lg p-3 z-50 min-w-[170px]">
                                                    {['Remote', 'Hybrid', 'Onsite', 'Full Time', 'Part Time', 'Contract', 'Internship'].map(mode => (
                                                        <label key={mode} className="flex items-center gap-2.5 py-1.5 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input
                                                                type="checkbox"
                                                                checked={currentFilters.jobMode?.includes(mode) || false}
                                                                onChange={() => handleInlineJobMode(mode)}
                                                                className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]"
                                                            />
                                                            <span className="text-sm text-gray-700 font-medium">{mode}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Job Types Dropdown (Director/Entry/etc) */}
                                        <div className="relative">
                                            <button
                                                onClick={() => toggleDropdown('jobLevels')}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    currentFilters.jobLevels?.length
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Job Types{currentFilters.jobLevels?.length ? ` (${currentFilters.jobLevels.length})` : ''}
                                                <ChevronDown size={13} className={`transition-transform ${openDropdown === 'jobLevels' ? 'rotate-180' : ''}`} />
                                            </button>
                                            {openDropdown === 'jobLevels' && (
                                                <div className="absolute top-full left-0 mt-1.5 bg-white rounded-xl border border-gray-200 shadow-lg p-3 z-50 min-w-[160px]">
                                                    {['Director', 'Entry', 'Executive', 'Lead', 'Manager', 'Mid', 'Senior'].map(level => (
                                                        <label key={level} className="flex items-center gap-2.5 py-1.5 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input
                                                                type="checkbox"
                                                                checked={currentFilters.jobLevels?.includes(level) || false}
                                                                onChange={() => handleInlineJobLevel(level)}
                                                                className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]"
                                                            />
                                                            <span className="text-sm text-gray-700 font-medium">{level}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Classifications Dropdown */}
                                        <div className="relative">
                                            {(() => {
                                                const dropdownClassificationsCount = currentFilters.classifications?.length || 0;
                                                return (
                                                    <>
                                            <button
                                                onClick={() => toggleDropdown('classifications')}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    dropdownClassificationsCount > 0
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Classifications{dropdownClassificationsCount > 0 ? ` (${dropdownClassificationsCount})` : ''}
                                                <ChevronDown size={13} className={`transition-transform ${openDropdown === 'classifications' ? 'rotate-180' : ''}`} />
                                            </button>
                                            {openDropdown === 'classifications' && (
                                                <div className="absolute top-full mt-2 left-0 w-64 bg-white border shadow-xl rounded-xl p-3 z-50 animate-in fade-in slide-in-from-top-2 max-h-96 overflow-y-auto custom-scrollbar">
                                                    {(() => {
                                                        const CLASS_MAP: Record<string, string> = {
                                                            'H1B Sponsored': 'is_h1b_sponsored', 'Sponsored (any)': 'is_sponsored', 'OPT / CPT': 'is_opt_cpt', 'TN Visa': 'is_tn_visa', 'E-3 Visa': 'is_e3_visa', 'J-1 Visa': 'is_j1_visa', 'Green Card (PERM)': 'is_green_card',
                                                            'W-2': 'is_w2', 'C2C': 'is_c2c', 'Contract': 'is_contract_job', 'Contract-to-Hire': 'is_contract_to_hire', 'Freelance': 'is_freelance_job', 'Prime Vendor': 'is_prime_vendor', 'Staffing': 'is_staffing',
                                                            'Startup': 'is_startup_job', 'Non-Profit': 'is_non_profit_job', 'University': 'is_university_job', 'Government': 'is_government', 'Datacenter Jobs': 'is_datacenter_job',
                                                            'Security Clearance': 'is_security_clearance_required', 'Veterans Eligible': 'is_veterans_eligible'
                                                        };
                                                        return (
                                                            <>
                                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Visa / Sponsorship</p>
                                                    {['H1B Sponsored', 'Sponsored (any)', 'OPT / CPT', 'TN Visa', 'E-3 Visa', 'J-1 Visa', 'Green Card (PERM)'].map(cls => (
                                                        <label key={cls} className="flex items-center gap-2.5 py-1 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input type="checkbox" checked={currentFilters.classifications?.includes(CLASS_MAP[cls] || cls) || false} onChange={() => handleInlineClassification(CLASS_MAP[cls] || cls)} className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]" />
                                                            <span className="text-sm text-gray-700 font-medium">{cls}</span>
                                                        </label>
                                                    ))}
                                                    <div className="border-t my-2" />
                                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Work Arrangement</p>
                                                    {['W-2', 'C2C', 'Contract', 'Contract-to-Hire', 'Freelance', 'Prime Vendor', 'Staffing'].map(cls => (
                                                        <label key={cls} className="flex items-center gap-2.5 py-1 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input type="checkbox" checked={currentFilters.classifications?.includes(CLASS_MAP[cls] || cls) || false} onChange={() => handleInlineClassification(CLASS_MAP[cls] || cls)} className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]" />
                                                            <span className="text-sm text-gray-700 font-medium">{cls}</span>
                                                        </label>
                                                    ))}
                                                    <div className="border-t my-2" />
                                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Company / Sector</p>
                                                    {['Startup', 'Non-Profit', 'University', 'Government', 'Datacenter Jobs'].map(cls => (
                                                        <label key={cls} className="flex items-center gap-2.5 py-1 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input type="checkbox" checked={currentFilters.classifications?.includes(CLASS_MAP[cls] || cls) || false} onChange={() => handleInlineClassification(CLASS_MAP[cls] || cls)} className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]" />
                                                            <span className="text-sm text-gray-700 font-medium">{cls}</span>
                                                        </label>
                                                    ))}
                                                    <div className="border-t my-2" />
                                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Special Requirements</p>
                                                    {['Security Clearance', 'Veterans Eligible'].map(cls => (
                                                        <label key={cls} className="flex items-center gap-2.5 py-1 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-1">
                                                            <input type="checkbox" checked={currentFilters.classifications?.includes(CLASS_MAP[cls] || cls) || false} onChange={() => handleInlineClassification(CLASS_MAP[cls] || cls)} className="w-3.5 h-3.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]" />
                                                            <span className="text-sm text-gray-700 font-medium">{cls}</span>
                                                        </label>
                                                    ))}
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        {/* Experience Level Dropdown with Range Slider */}
                                        <div className="relative">
                                            <button
                                                onClick={() => toggleDropdown('experience')}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    currentFilters.experienceMin !== undefined || currentFilters.experienceMax !== undefined
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Experience{currentFilters.experienceMin !== undefined || currentFilters.experienceMax !== undefined
                                                    ? ` (${currentFilters.experienceMin ?? 0}-${currentFilters.experienceMax ?? 50}yr)`
                                                    : ''}
                                                <ChevronDown size={13} className={`transition-transform ${openDropdown === 'experience' ? 'rotate-180' : ''}`} />
                                            </button>
                                            {openDropdown === 'experience' && (
                                                <div className="absolute top-full left-0 mt-1.5 bg-white rounded-xl border border-gray-200 shadow-lg p-4 z-50 min-w-[280px]">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <label className="text-xs font-semibold text-gray-600">Experience Level</label>
                                                        <button 
                                                            onClick={() => {
                                                                handleInlineExperience(0, 50);
                                                                setOpenDropdown(null);
                                                            }} 
                                                            className="text-xs text-[#059669] flex items-center gap-1 hover:text-[#047857] transition-colors"
                                                        >
                                                            Clear
                                                        </button>
                                                    </div>
                                                    <div className="mt-2">
                                                        <p className="text-[11px] text-gray-400 mb-2">
                                                            {currentFilters.experienceMin ?? 0} - {currentFilters.experienceMax ?? 50} years
                                                        </p>
                                                        <div className="relative h-6 flex items-center">
                                                            <div className="absolute w-full h-1 bg-gray-100 rounded-full" />
                                                            <div
                                                                className="absolute h-1 bg-[#059669] rounded-full"
                                                                style={{
                                                                    left: `${((currentFilters.experienceMin ?? 0) / 50) * 100}%`,
                                                                    right: `${100 - ((currentFilters.experienceMax ?? 50) / 50) * 100}%`
                                                                }}
                                                            />
                                                            <input
                                                                type="range"
                                                                min="0"
                                                                max="50"
                                                                value={currentFilters.experienceMin ?? 0}
                                                                onChange={(e) => {
                                                                    const newMin = parseInt(e.target.value);
                                                                    const currentMax = currentFilters.experienceMax ?? 50;
                                                                    handleInlineExperience(newMin, Math.max(newMin, currentMax));
                                                                }}
                                                                className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow [&::-webkit-slider-thumb]:cursor-pointer"
                                                            />
                                                            <input
                                                                type="range"
                                                                min="0"
                                                                max="50"
                                                                value={currentFilters.experienceMax ?? 50}
                                                                onChange={(e) => {
                                                                    const newMax = parseInt(e.target.value);
                                                                    const currentMin = currentFilters.experienceMin ?? 0;
                                                                    handleInlineExperience(Math.min(currentMin, newMax), newMax);
                                                                }}
                                                                className="absolute w-full pointer-events-none appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#059669] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow [&::-webkit-slider-thumb]:cursor-pointer"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Premium Date Posted Shortcuts */}
                                        {!hasAccessTo12h ? (
                                            <button
                                                onClick={() => openUpgradeModal('filters')}
                                                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm bg-gradient-to-r from-[#FFF9E6] to-[#FFF1C2] border border-[#FBE38E] text-[#9D710E] hover:from-[#FFF1C2] hover:to-[#FFEA9E] hover:border-[#F5D466]"
                                            >
                                                Last 12h <Crown size={13} className="text-[#D99A1C] ml-0.5" fill="currentColor" />
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleInlinePostedWithin(undefined, currentFilters.postedWithinHours === 12 ? undefined : 12)}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    currentFilters.postedWithinHours === 12
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Last 12h
                                            </button>
                                        )}

                                        {!hasAccessTo24h ? (
                                            <button
                                                onClick={() => openUpgradeModal('filters')}
                                                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm bg-gradient-to-r from-[#FFF9E6] to-[#FFF1C2] border border-[#FBE38E] text-[#9D710E] hover:from-[#FFF1C2] hover:to-[#FFEA9E] hover:border-[#F5D466]"
                                            >
                                                Last 24h <Crown size={13} className="text-[#D99A1C] ml-0.5" fill="currentColor" />
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleInlinePostedWithin(undefined, currentFilters.postedWithinHours === 24 ? undefined : 24)}
                                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                                    currentFilters.postedWithinHours === 24
                                                        ? 'bg-[#ecfdf5] text-[#059669] border-[#059669]'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                                }`}
                                            >
                                                Last 24h
                                            </button>
                                        )}

                                    </div>




                                </div>

                                {/* Search Bar Group */}
                                <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3">
                                    <div className="relative flex-1 group w-full">
                                        <input
                                            type="text"
                                            value={searchInput}
                                            onChange={(e) => setSearchInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                            placeholder="Search job Titles..."
                                            className="w-full h-11 bg-[#F3F4F6] md:bg-gray-50 border border-[#C9CFD9] md:border-gray-100 rounded-xl pl-10 pr-3 md:pr-4 text-[13px] md:text-sm font-semibold md:font-extrabold placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#059669]/5 focus:bg-white transition-all"
                                        />
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                                    </div>
                                    <button
                                        onClick={handleSearch}
                                        className="hidden md:inline-flex h-11 items-center justify-center px-6 bg-[#059669] text-white rounded-xl text-sm font-extrabold leading-none hover:bg-[#047857] transition-all shadow-sm"
                                    >
                                        Search
                                    </button>
                                    <div className="relative w-full md:w-auto">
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
                                            className="w-full md:w-auto h-11 min-w-[132px] px-3 md:px-4 pr-8 md:pr-9 bg-[#F7F7F7] md:bg-white border border-[#C9CFD9] md:border-gray-200 rounded-xl text-[13px] font-medium md:font-extrabold text-gray-800 appearance-none hover:bg-gray-50 transition-all shadow-sm"
                                        >
                                            <option value="post_date:DESC">Recommended</option>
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
                            <div className="flex items-center gap-2 ml-2 md:mt-0 mt-2 mb-2 md:mb-0">
                                {status === 'loading' ? (
                                    <span className="text-[15px] md:text-xl font-black text-gray-400 tracking-tight">Updating results...</span>
                                ) : pagination.total > 0 ? (
                                    <span className="text-[15px] md:text-xl font-black text-gray-900 tracking-tight">
                                        {startIdx} - {endIdx} of {pagination.total.toLocaleString()} jobs
                                    </span>
                                ) : (
                                    <span className="text-[15px] md:text-xl font-black text-gray-400 tracking-tight">No jobs found</span>
                                )}
                            </div>

                            {/* Jobs Grid */}
                            <div className="space-y-4 md:space-y-6">
                                {status === 'loading' && (
                                    <div className="p-10 bg-white rounded-[2rem] border border-gray-100 flex flex-col items-center justify-center space-y-4">
                                        <div className="w-10 h-10 border-4 border-[#059669] border-t-transparent rounded-full animate-spin"></div>
                                        <p className="text-[#059669] font-bold animate-pulse">Fetching latest jobs...</p>
                                    </div>
                                )}

                                {status === 'failed' && mappedJobs.length === 0 && (
                                    <div className="p-6 bg-red-50 rounded-[2rem] border border-red-100 text-red-700 font-bold">{jobsState.error || 'Failed to load jobs'}</div>
                                )}

                                {status !== 'loading' && mappedJobs.length === 0 && status !== 'failed' && (
                                    <div className="p-6 bg-white rounded-[2rem] border border-gray-100 text-center text-gray-400 font-bold">No jobs found</div>
                                )}

                                {status !== 'loading' && mappedJobs.slice(0, 6).map((job) => (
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
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} checkApplyLimit={checkApplyLimit} />
                                    </div>
                                ))}

                                {/* Mid-list Banner */}
                                {status !== 'loading' && mappedJobs.length >= 6 && (
                                    <div className="hidden md:flex w-full justify-center my-6">
                                        <div className="w-full bg-[#F6FBF7] rounded-[2rem] border border-[#D1FAE5] shadow-sm relative overflow-hidden flex min-h-[140px] md:min-h-[160px] items-center">
                                            {/* Background Image */}
                                            <div className="absolute inset-0 z-0">
                                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773643673/Gemini_Generated_Image_1dzp3k1dzp3k1dzp_1_oeviks.png" alt="Background" className="w-full h-full object-cover opacity-90 object-bottom" />
                                            </div>

                                            {/* Content Container */}
                                            <div className="relative z-10 flex flex-row items-center w-full h-full px-6 md:px-10">
                                                {/* Content Left */}
                                                <div className="w-[65%] md:w-[60%] flex flex-col justify-center text-left py-4 md:py-8">
                                                    <h2 className="text-lg md:text-2xl lg:text-3xl font-serif font-bold text-gray-900 mb-3 md:mb-4 leading-tight">
                                                        <span className="text-[#00A36C]">Psst...</span> Panda Has a Smart<br className="hidden md:block" /> Suggestion Just for You 👀
                                                    </h2>
                                                    <div>
                                                        <button onClick={() => navigate('/pricing')} className="bg-[#00A36C] hover:bg-[#008f5d] text-white px-5 py-2 md:px-6 md:py-2.5 rounded-lg text-xs md:text-sm font-bold shadow-lg transition-colors flex items-center gap-2 w-max">
                                                            Upgrade Now <span className="text-sm">👑</span>
                                                        </button>
                                                    </div>
                                                </div>
                                                {/* Panda Right */}
                                                <div className="w-[35%] md:w-[40%] h-full flex items-end justify-center pt-2 md:pt-4">
                                                    <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355300/Adobe_Express_-_file_13_1_1_tjjjxr.png" alt="Panda" className="h-[120px] md:h-[180px] object-contain drop-shadow-xl" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {status !== 'loading' && mappedJobs.slice(6).map((job) => (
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
                                        <JobCard job={job} onCreateAIResume={handleCreateAIResume} checkApplyLimit={checkApplyLimit} />
                                    </div>
                                ))}
                            </div>

                            {/* Pagination */}
                            {status !== 'loading' && pagination.totalPages > 1 && (
                                <div className="flex justify-center pt-6 md:pt-12 gap-2 md:gap-3">
                                    <button
                                        onClick={() => handlePageChange(pagination.page - 1)}
                                        disabled={pagination.page <= 1}
                                        className="hidden md:flex w-12 h-12 rounded-xl bg-white border border-gray-100 items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-40"
                                    >
                                        <ArrowLeft size={18} />
                                    </button>
                                    {pageNumbers.map((p, idx) =>
                                        p === '...' ? (
                                            <span key={`dots-${idx}`} className="w-8 h-8 md:w-12 md:h-12 flex items-center justify-center text-gray-400 font-black text-sm">…</span>
                                        ) : (
                                            <button
                                                key={p}
                                                onClick={() => handlePageChange(p as number)}
                                                className={`w-8 h-8 md:w-12 md:h-12 rounded-lg md:rounded-xl flex items-center justify-center font-black text-[12px] md:text-[13px] transition-all ${p === pagination.page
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
                                        className="w-8 h-8 md:w-12 md:h-12 rounded-lg md:rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-40"
                                    >
                                        <ArrowRight size={14} className="md:w-[18px] md:h-[18px]" />
                                    </button>
                                </div>
                            )}

                        </div> {/* end unified section */}
                        </div> {/* end space-y */}
                    </div> {/* end left column */}

                    {/* --- RIGHT COLUMN: SIDEBAR (3/12) --- */}
                    <div className="hidden lg:block lg:col-span-3 space-y-8 pb-10">
                        <ResumeBuilderWidget />
                        <CoverLetterWidget />
                        {!isDelegatedAgentSession && <FreshArticlesWidget />}
                        {!isDelegatedAgentSession && <ConsultationWidget />}
                        <InterviewQuestionsWidget />
                    </div>

                </div>
            </div>
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message={upgradeModalType === 'filters' ? undefined : "You've reached your job application limit. Upgrade to apply to more jobs and unlock premium features!"}
                featureType={upgradeModalType}
                usageStats={usage}
            />
        </div>
    );
}

