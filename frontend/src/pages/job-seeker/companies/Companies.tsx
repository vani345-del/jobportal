import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
    Loader,
    ChevronRight,
    ChevronLeft,
    ArrowLeft,
    ArrowRight,
    Search,
    X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import {
    fetchCompanies,
    fetchFeaturedCompanies,
    fetchIndustries,
    setSearchQuery,
    setSelectedIndustry,
    setLocationQuery,
    setJobTitleQuery,
    setSelectedJobFunctions,
    clearAllFilters,
    setPage,
} from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from "../../../store";
import type { Company } from "../../../store/slices/companiesSlice";
import EntityCard from '../../../components/job-seeker/common/EntityCard';
import { API_ENDPOINTS, getApiUrl } from '../../../config/api';
import axios from 'axios';

// --- Internal Components ---

interface CompanyFiltersProps {
    searchQuery: string;
    onSearchChange: (value: string) => void;
    locationQuery: string;
    onLocationChange: (value: string) => void;
    jobTitleQuery: string;
    onJobTitleChange: (value: string) => void;
    selectedIndustry: string | null;
    onIndustryChange: (industry: string | null) => void;
    selectedJobFunctions: string[];
    onJobFunctionsChange: (fns: string[]) => void;
    onClearFilters: () => void;
    onFilterChange: (params: {
        searchQuery?: string;
        location?: string;
        jobTitle?: string;
        industry?: string | null;
        jobFunctions?: string[];
    }) => void;
}

function useTypeahead(endpoint: string) {
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const fetch = (q: string) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        if (q.length < 2) { setSuggestions([]); return; }
        timerRef.current = setTimeout(async () => {
            try {
                const res = await axios.get(`${getApiUrl(endpoint)}?q=${encodeURIComponent(q)}`);
                setSuggestions(res.data?.data || []);
            } catch { setSuggestions([]); }
        }, 300);
    };

    const clear = () => setSuggestions([]);
    return { suggestions, fetch, clear };
}

const CompanyFilters = ({
    searchQuery,
    onSearchChange,
    locationQuery,
    onLocationChange,
    jobTitleQuery,
    onJobTitleChange,
    selectedIndustry,
    onIndustryChange,
    selectedJobFunctions,
    onJobFunctionsChange,
    onClearFilters,
    onFilterChange,
}: CompanyFiltersProps) => {
    const nameTa = useTypeahead(API_ENDPOINTS.companies.suggestNames);
    const locationTa = useTypeahead(API_ENDPOINTS.companies.suggestLocations);
    const titleTa = useTypeahead(API_ENDPOINTS.companies.suggestJobTitles);

    const [jobFunctions, setJobFunctions] = useState<string[]>([]);
    const [industries, setIndustries] = useState<string[]>([]);

    const nameRef = useRef<HTMLDivElement>(null);
    const locationRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLDivElement>(null);

    // Fetch job functions and industries on mount
    useEffect(() => {
        axios.get(getApiUrl(API_ENDPOINTS.companies.jobFunctions))
            .then(r => setJobFunctions(r.data?.data || []))
            .catch(() => { });
        axios.get(getApiUrl(API_ENDPOINTS.companies.filterIndustries))
            .then(r => setIndustries(r.data?.data || []))
            .catch(() => { });
    }, []);

    // Click-outside handlers
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (nameRef.current && !nameRef.current.contains(e.target as Node)) nameTa.clear();
            if (locationRef.current && !locationRef.current.contains(e.target as Node)) locationTa.clear();
            if (titleRef.current && !titleRef.current.contains(e.target as Node)) titleTa.clear();
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const SuggestionDropdown = ({ suggestions, onSelect }: { suggestions: any[]; onSelect: (s: any) => void }) => {
        if (!suggestions.length) return null;
        return (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
                {suggestions.map((s, idx) => {
                    // Extract the string value from the suggestion safely
                    const label = typeof s === 'string'
                        ? s
                        : (s.company_name || s.name || s.location || s.job_title || 'Unknown');

                    const key = typeof s === 'string' ? s : (s.id || idx);

                    return (
                        <button
                            key={`suggest-${key}-${idx}`}
                            type="button"
                            onMouseDown={(e) => { e.preventDefault(); onSelect(s); }}
                            className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
        );
    };

    const toggleJobFunction = (fn: string) => {
        const next = selectedJobFunctions.includes(fn)
            ? selectedJobFunctions.filter(f => f !== fn)
            : [...selectedJobFunctions, fn];
        onJobFunctionsChange(next);
        onFilterChange({ jobFunctions: next });
    };

    return (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-8 shadow-sm">
            {/* Header */}
            <div className="border-b border-gray-100 pb-4">
                <h3 className="text-xl font-bold text-gray-900">Filters</h3>
            </div>

            {/* Company Name Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Company Name</label>
                <div className="relative" ref={nameRef}>
                    <input
                        type="text"
                        placeholder="Search company name"
                        value={searchQuery}
                        onChange={(e) => {
                            onSearchChange(e.target.value);
                            nameTa.fetch(e.target.value);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                nameTa.clear();
                                onFilterChange({ searchQuery });
                            }
                        }}
                        onBlur={() => setTimeout(nameTa.clear, 150)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <button
                        type="button"
                        onClick={() => { nameTa.clear(); onFilterChange({ searchQuery }); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#059669]"
                    >
                        <Search className="w-4 h-4" />
                    </button>
                    <SuggestionDropdown suggestions={nameTa.suggestions} onSelect={(s) => {
                        const val = typeof s === 'string' ? s : (s.company_name || s.name || s.location || s.job_title || '');
                        onSearchChange(val);
                        nameTa.clear();
                        onFilterChange({ searchQuery: val });
                    }} />
                </div>
            </div>

            {/* Location Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Location</label>
                <div className="relative" ref={locationRef}>
                    <input
                        type="text"
                        placeholder="Select Location"
                        value={locationQuery}
                        onChange={(e) => {
                            onLocationChange(e.target.value);
                            locationTa.fetch(e.target.value);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                locationTa.clear();
                                onFilterChange({ location: locationQuery });
                            }
                        }}
                        onBlur={() => setTimeout(locationTa.clear, 150)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <button
                        type="button"
                        onClick={() => { locationTa.clear(); onFilterChange({ location: locationQuery }); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#059669]"
                    >
                        <Search className="w-4 h-4" />
                    </button>
                    <SuggestionDropdown suggestions={locationTa.suggestions} onSelect={(s) => {
                        const val = typeof s === 'string' ? s : (s.location || s.company_name || s.name || s.job_title || '');
                        onLocationChange(val);
                        locationTa.clear();
                        onFilterChange({ location: val });
                    }} />
                </div>
            </div>

            {/* Job Title Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Job Title</label>
                <div className="relative" ref={titleRef}>
                    <input
                        type="text"
                        placeholder="Enter job title"
                        value={jobTitleQuery}
                        onChange={(e) => {
                            onJobTitleChange(e.target.value);
                            titleTa.fetch(e.target.value);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                titleTa.clear();
                                onFilterChange({ jobTitle: jobTitleQuery });
                            }
                        }}
                        onBlur={() => setTimeout(titleTa.clear, 150)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <button
                        type="button"
                        onClick={() => { titleTa.clear(); onFilterChange({ jobTitle: jobTitleQuery }); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#059669]"
                    >
                        <Search className="w-4 h-4" />
                    </button>
                    <SuggestionDropdown suggestions={titleTa.suggestions} onSelect={(s) => {
                        const val = typeof s === 'string' ? s : (s.job_title || s.company_name || s.name || s.location || '');
                        onJobTitleChange(val);
                        titleTa.clear();
                        onFilterChange({ jobTitle: val });
                    }} />
                </div>
            </div>

            {/* Job Functions */}
            {jobFunctions.length > 0 && (
                <div className="space-y-4">
                    <label className="text-sm font-bold text-gray-700">Job Function</label>
                    <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                        {jobFunctions.map((fn) => (
                            <label key={fn} className="flex items-center gap-3 cursor-pointer group">
                                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedJobFunctions.includes(fn) ? 'bg-[#059669] border-[#059669]' : 'border-gray-300 bg-white group-hover:border-[#059669]'}`}>
                                    {selectedJobFunctions.includes(fn) && <span className="text-white text-xs">✓</span>}
                                </div>
                                <input type="checkbox" className="hidden" checked={selectedJobFunctions.includes(fn)} onChange={() => toggleJobFunction(fn)} />
                                <span className={`text-sm ${selectedJobFunctions.includes(fn) ? 'text-gray-900 font-medium' : 'text-gray-600'}`}>{fn}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Industry (single-select dropdown) */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Industry</label>
                <select
                    value={selectedIndustry || ''}
                    onChange={(e) => {
                        const val = e.target.value || null;
                        onIndustryChange(val);
                        onFilterChange({ industry: val });
                    }}
                    className="w-full py-3 px-4 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm bg-white"
                >
                    <option value="">All Industries</option>
                    {industries.map((ind) => {
                        const label = typeof ind === 'string' ? ind : (ind as any).name || String(ind);
                        const val = typeof ind === 'string' ? ind : String((ind as any).id || (ind as any).name || ind);
                        return (
                            <option key={val} value={val}>{label}</option>
                        );
                    })}
                </select>
            </div>

            {/* Clear Filters */}
            <button
                onClick={onClearFilters}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all"
            >
                <X size={14} /> Clear Filters
            </button>
        </div>
    );
};

interface FeaturedCarouselProps {
    companies: Company[];
}

const FeaturedCarousel: React.FC<FeaturedCarouselProps> = ({ companies }) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const [itemsToShow, setItemsToShow] = useState(3);

    // Responsive items count
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 768) {
                setItemsToShow(1);
            } else if (window.innerWidth < 1024) {
                setItemsToShow(2);
            } else {
                setItemsToShow(3);
            }
        };

        handleResize(); // Initial
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const nextSlide = () => {
        setActiveIndex((prev) => {
            const maxIndex = Math.max(0, companies.length - itemsToShow);
            return prev < maxIndex ? prev + 1 : prev;
        });
    };

    const prevSlide = () => {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
    };

    const maxIndex = Math.max(0, companies.length - itemsToShow);

    return (
        <div className="relative w-full">
            <div className="flex items-center">
                {/* Left Arrow */}
                {companies.length > itemsToShow && (
                    <button
                        onClick={prevSlide}
                        className={`absolute left-0 md:-left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#FEF08A] rounded-full shadow-lg border border-yellow-100 flex items-center justify-center hover:bg-[#FDE047] text-yellow-900 transition-all ${activeIndex === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                        disabled={activeIndex === 0}
                    >
                        <ChevronLeft size={20} />
                    </button>
                )}

                {/* Track Window */}
                <div className="overflow-hidden w-full px-1 py-4 -my-4">
                    <motion.div
                        className="flex gap-6"
                        animate={{
                            x: `calc(-${activeIndex} * ((100% - ${(itemsToShow - 1) * 24}px) / ${itemsToShow} + 24px))`
                        }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    >
                        {companies.map((company, index) => {
                            const safeKey = typeof company.id === 'string' || typeof company.id === 'number'
                                ? company.id
                                : index;

                            return (
                                <div
                                    key={`featured-${safeKey}-${index}`}
                                    className="shrink-0"
                                    style={{
                                        width: `calc((100% - ${(itemsToShow - 1) * 24}px) / ${itemsToShow})`
                                    }}
                                >
                                    <EntityCard type="company" data={company} />
                                </div>
                            );
                        })}
                    </motion.div>
                </div>

                {/* Right Arrow */}
                {companies.length > itemsToShow && (
                    <button
                        onClick={nextSlide}
                        className={`absolute right-0 md:-right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#FEF08A] rounded-full shadow-lg border border-yellow-100 flex items-center justify-center hover:bg-[#FDE047] text-yellow-900 transition-all ${activeIndex >= maxIndex ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                        disabled={activeIndex >= maxIndex}
                    >
                        <ChevronRight size={20} />
                    </button>
                )}
            </div>
        </div>
    );
};

const Companies = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const profileId = useSelector((state: RootState) => state.user.profile?.id);
    const profileRole = useSelector((state: RootState) => state.user.profile?.role);
    const delegatedUserId = useSelector((state: RootState) => state.delegation.userId);
    const {
        companies,
        featuredCompanies,
        pagination,
        status,
        error,
        searchQuery,
        selectedIndustry,
        selectedJobFunctions,
        locationQuery,
        jobTitleQuery,
        sortBy,
    } = useSelector((state: RootState) => state.companies);

    const hasRefetchedForProfile = useRef(false);
    const isDelegatedAgentSession = String(profileRole || '').toLowerCase() === 'agent' && Boolean(delegatedUserId);

    const handleConsultationBannerClick = () => {
        if (isDelegatedAgentSession) {
            return;
        }
        navigate('/consultation-booking');
    };

    // Load featured companies and industries on mount
    useEffect(() => {
        dispatch(fetchFeaturedCompanies({ limit: 6 }));
        dispatch(fetchIndustries());
        dispatch(fetchCompanies({ page: 1, limit: 12, sortBy: 'recent' }));
    }, [dispatch]);

    useEffect(() => {
        if (!profileId || hasRefetchedForProfile.current) return;
        if (status === 'loading') return;
        if (companies.length > 0) {
            hasRefetchedForProfile.current = true;
            return;
        }

        hasRefetchedForProfile.current = true;
        dispatch(fetchCompanies({
            page: pagination.page || 1,
            limit: pagination.limit || 12,
            searchQuery: searchQuery || undefined,
            industry: selectedIndustry || undefined,
            location: locationQuery || undefined,
            jobTitle: jobTitleQuery || undefined,
            jobDomains: selectedJobFunctions.length ? selectedJobFunctions : undefined,
            sortBy,
        }));
    }, [
        profileId,
        status,
        companies.length,
        pagination.page,
        pagination.limit,
        searchQuery,
        selectedIndustry,
        locationQuery,
        jobTitleQuery,
        selectedJobFunctions,
        sortBy,
        dispatch,
    ]);

    // Unified filter change handler
    const handleFilterChange = (params: {
        searchQuery?: string;
        location?: string;
        jobTitle?: string;
        industry?: string | null;
        jobFunctions?: string[];
    }) => {
        const sq = params.searchQuery !== undefined ? params.searchQuery : searchQuery;
        const ind = params.industry !== undefined ? params.industry : selectedIndustry;
        const loc = params.location !== undefined ? params.location : locationQuery;
        const jt = params.jobTitle !== undefined ? params.jobTitle : jobTitleQuery;
        const jf = params.jobFunctions !== undefined ? params.jobFunctions : selectedJobFunctions;
        dispatch(setPage(1));
        dispatch(fetchCompanies({
            page: 1,
            limit: 12,
            searchQuery: sq || undefined,
            industry: ind || undefined,
            location: loc || undefined,
            jobTitle: jt || undefined,
            jobDomains: jf.length ? jf : undefined,
            sortBy,
        }));
    };

    const handleSearchChange = (value: string) => {
        dispatch(setSearchQuery(value));
    };

    const handleIndustryFilter = (industry: string | null) => {
        dispatch(setSelectedIndustry(industry));
        handleFilterChange({ industry });
    };

    const handleClearFilters = () => {
        dispatch(clearAllFilters());
        dispatch(setPage(1));
        dispatch(fetchCompanies({ page: 1, limit: 12, sortBy }));
    };

    // Handle pagination
    const handlePageChange = (newPage: number) => {
        if (newPage < 1 || newPage > pagination.pages) return;
        dispatch(setPage(newPage));
        dispatch(fetchCompanies({
            page: newPage,
            limit: 12,
            searchQuery: searchQuery || undefined,
            industry: selectedIndustry || undefined,
            location: locationQuery || undefined,
            jobTitle: jobTitleQuery || undefined,
            jobDomains: selectedJobFunctions.length ? selectedJobFunctions : undefined,
            sortBy,
        }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const pageNumbers = useMemo(() => {
        const total = Math.max(1, pagination.pages);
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
    }, [pagination.page, pagination.pages]);

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1, delayChildren: 0.2 },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
    };

    return (
        <div className="min-h-screen bg-panda-beige font-[Inter,sans-serif]">
            <DashboardNavbar />

            <motion.main
                className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 md:py-12 space-y-10"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                {/* Header Title */}
                <motion.div className="space-y-2" variants={itemVariants}>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                        Featured Companies
                    </h1>
                </motion.div>

                {/* Featured Carousel */}
                {featuredCompanies.length > 0 && (
                    <motion.div variants={itemVariants} initial="hidden" animate="visible">
                        <FeaturedCarousel companies={featuredCompanies} />
                    </motion.div>
                )}

                <div className="flex flex-col lg:flex-row gap-8 items-start">
                    {/* LEFT SIDEBAR - FILTERS */}
                    <motion.aside className="w-full lg:w-[280px] shrink-0" variants={itemVariants}>
                        <CompanyFilters
                            searchQuery={searchQuery}
                            onSearchChange={handleSearchChange}
                            locationQuery={locationQuery}
                            onLocationChange={(v) => {
                                dispatch(setLocationQuery(v));
                            }}
                            jobTitleQuery={jobTitleQuery}
                            onJobTitleChange={(v) => {
                                dispatch(setJobTitleQuery(v));
                            }}
                            selectedIndustry={selectedIndustry}
                            onIndustryChange={handleIndustryFilter}
                            selectedJobFunctions={selectedJobFunctions}
                            onJobFunctionsChange={(fns) => dispatch(setSelectedJobFunctions(fns))}
                            onClearFilters={handleClearFilters}
                            onFilterChange={handleFilterChange}
                        />
                    </motion.aside>

                    {/* RIGHT CONTENT - GRID */}
                    <div className="flex-1 space-y-8">

                        {status === 'loading' && (
                            <div className="flex justify-center py-12">
                                <Loader className="w-8 h-8 text-[#059669] animate-spin" />
                            </div>
                        )}

                        {status === 'failed' && error && (
                            <div className="bg-red-50 text-red-600 p-4 rounded-lg">
                                Error: {error}
                            </div>
                        )}

                        {status !== 'loading' && companies.length > 0 && (
                            <motion.div
                                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                                variants={itemVariants}
                                initial="hidden"
                                animate="visible"
                            >
                                {companies.map((company, index) => {
                                    const safeKey = typeof company.id === 'string' || typeof company.id === 'number'
                                        ? company.id
                                        : index;

                                    return (
                                        <React.Fragment key={`company-${safeKey}-${index}`}>
                                            {index === 6 && !isDelegatedAgentSession && (
                                                <div className="col-span-full py-4">
                                                    <button
                                                        type="button"
                                                        onClick={handleConsultationBannerClick}
                                                        className="w-full rounded-2xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#059669]/40"
                                                        aria-label="Go to consultation booking"
                                                    >
                                                        <img
                                                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771316585/Frame_1653_1_eisxf4.png"
                                                            alt="Career Panda consultation banner"
                                                            className="w-full h-auto object-cover shadow-sm"
                                                        />
                                                    </button>
                                                </div>
                                            )}
                                            <EntityCard type="company" data={company} />
                                        </React.Fragment>
                                    );
                                })}
                            </motion.div>
                        )}

                        {/* Empty State */}
                        {status === 'succeeded' && companies.length === 0 && (
                            <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
                                <p className="text-gray-500">No companies found matching your criteria.</p>
                            </div>
                        )}

                        {/* Pagination */}
                        {pagination.total > 0 && (
                            <div className="flex justify-center pt-8 gap-3">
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
                                    disabled={pagination.page >= pagination.pages}
                                    className="w-12 h-12 rounded-xl bg-white border border-gray-100 flex items-center justify-center text-[#059669] hover:bg-gray-50 transition-all shadow-sm disabled:opacity-40"
                                >
                                    <ArrowRight size={18} />
                                </button>
                            </div>
                        )}

                    </div>
                </div>

            </motion.main>
        </div>
    );
};

export default Companies;
