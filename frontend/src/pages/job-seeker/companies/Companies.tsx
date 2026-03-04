import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {

    Loader,
    ChevronRight,
    ChevronLeft,
    Search
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import {
    fetchCompanies,
    fetchFeaturedCompanies,
    fetchIndustries,
    fetchCompaniesByIndustry,
    setSearchQuery,
    setSelectedIndustry,

    setPage,
} from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from "../../../store";
import type { Company } from "../../../store/slices/companiesSlice";
import EntityCard from '../../../components/job-seeker/common/EntityCard';

// --- Internal Components ---

interface CompanyFiltersProps {
    searchQuery: string;
    onSearchChange: (value: string) => void;
    locationQuery?: string;
    onLocationChange?: (value: string) => void;
    jobTitleQuery?: string;
    onJobTitleChange?: (value: string) => void;
    selectedIndustry: string | null;
    onIndustryChange: (industry: string | null) => void;
    industries: string[];
}

const CompanyFilters = ({
    searchQuery,
    onSearchChange,
    locationQuery = '',
    onLocationChange,
    jobTitleQuery = '',
    onJobTitleChange,
    selectedIndustry,
    onIndustryChange,
    industries
}: CompanyFiltersProps) => {
    return (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 space-y-8 shadow-sm">
            {/* Header */}
            <div className="border-b border-gray-100 pb-4">
                <h3 className="text-xl font-bold text-gray-900">Filters</h3>
            </div>

            {/* Company Name Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Company Name</label>
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Search company name"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                </div>
            </div>

            {/* Company Location Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Location</label>
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Select Location"
                        value={locationQuery}
                        onChange={(e) => onLocationChange && onLocationChange(e.target.value)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                </div>
            </div>

            {/* Job Title Input */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Job Title</label>
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Enter job title"
                        value={jobTitleQuery}
                        onChange={(e) => onJobTitleChange && onJobTitleChange(e.target.value)}
                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all text-sm"
                    />
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                </div>
            </div>

            {/* Job Function (Industries) */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-gray-700">Job Function</label>
                    <span className="text-gray-400 text-xs">▼</span>
                </div>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {/* 'All' Option */}
                    <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${!selectedIndustry ? 'bg-[#059669] border-[#059669]' : 'border-gray-300 bg-white group-hover:border-[#059669]'}`}>
                            {!selectedIndustry && <span className="text-white text-xs">✓</span>}
                        </div>
                        <input
                            type="checkbox"
                            className="hidden"
                            checked={!selectedIndustry}
                            onChange={() => onIndustryChange(null)}
                        />
                        <span className={`text-sm ${!selectedIndustry ? 'text-gray-900 font-medium' : 'text-gray-600'}`}>All Functions</span>
                    </label>

                    {industries.map((industry) => (
                        <label key={industry} className="flex items-center gap-3 cursor-pointer group">
                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedIndustry === industry ? 'bg-[#059669] border-[#059669]' : 'border-gray-300 bg-white group-hover:border-[#059669]'}`}>
                                {selectedIndustry === industry && <span className="text-white text-xs">✓</span>}
                            </div>
                            <input
                                type="checkbox"
                                className="hidden"
                                checked={selectedIndustry === industry}
                                onChange={() => onIndustryChange(selectedIndustry === industry ? null : industry)}
                            />
                            <span className={`text-sm ${selectedIndustry === industry ? 'text-gray-900 font-medium' : 'text-gray-600'}`}>{industry}</span>
                        </label>
                    ))}
                </div>
            </div>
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
                        {companies.map((company) => (
                            <div
                                key={company.id}
                                className="shrink-0"
                                style={{
                                    width: `calc((100% - ${(itemsToShow - 1) * 24}px) / ${itemsToShow})`
                                }}
                            >
                                <EntityCard type="company" data={company} />
                            </div>
                        ))}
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
    const dispatch = useDispatch<AppDispatch>();
    const { profile } = useSelector((state: RootState) => state.user);
    const {
        companies,
        featuredCompanies,
        industries,
        pagination,
        status,
        error,
        searchQuery,
        selectedIndustry,
        sortBy,
    } = useSelector((state: RootState) => state.companies);

    console.log('Companies State Debug:', {
        companiesCount: companies.length,
        featuredCount: featuredCompanies.length,
        status,
        error,
        featuredCompanies, // Log actual array to check structure
        companies // Log actual array
    });

    const [locationQuery, setLocationQuery] = useState('');
    const [jobTitleQuery, setJobTitleQuery] = useState('');

    // Load featured companies and industries on mount
    useEffect(() => {
        dispatch(fetchFeaturedCompanies({ limit: 6, userId: profile?.id }));
        dispatch(fetchIndustries());
        dispatch(fetchCompanies({ page: 1, limit: 12, sortBy: 'recent', userId: profile?.id }));
    }, [dispatch, profile?.id]);

    // Handle search (from filters)
    const handleSearchChange = (value: string) => {
        dispatch(setSearchQuery(value));
        dispatch(setPage(1));
        dispatch(
            fetchCompanies({
                page: 1,
                limit: 12,
                searchQuery: value,
                industry: selectedIndustry || undefined,
                sortBy,
                userId: profile?.id,
            })
        );
    };

    // Handle industry filter
    const handleIndustryFilter = (industry: string | null) => {
        dispatch(setSelectedIndustry(industry));
        dispatch(setPage(1));

        if (industry) {
            dispatch(
                fetchCompaniesByIndustry({
                    industry,
                    page: 1,
                    limit: 12,
                    userId: profile?.id,
                })
            );
        } else {
            dispatch(
                fetchCompanies({
                    page: 1,
                    limit: 12,
                    searchQuery,
                    sortBy,
                    userId: profile?.id,
                })
            );
        }
    };

    // Handle pagination
    const handlePageChange = (newPage: number) => {
        dispatch(setPage(newPage));
        dispatch(
            fetchCompanies({
                page: newPage,
                limit: 12,
                searchQuery,
                industry: selectedIndustry || undefined,
                sortBy,
                userId: profile?.id,
            })
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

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
                            onLocationChange={setLocationQuery}
                            jobTitleQuery={jobTitleQuery}
                            onJobTitleChange={setJobTitleQuery}
                            selectedIndustry={selectedIndustry}
                            onIndustryChange={handleIndustryFilter}
                            industries={industries}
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
                                {companies.map((company, index) => (
                                    <React.Fragment key={company.id}>
                                        {/* Insert Banner after 6th item */}
                                        {index === 6 && (
                                            <div className="col-span-full py-4">
                                                <img
                                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771316585/Frame_1653_1_eisxf4.png"
                                                    alt="Career Panda Banner"
                                                    className="w-full h-auto rounded-2xl object-cover shadow-sm"
                                                />
                                            </div>
                                        )}
                                        <EntityCard type="company" data={company} />
                                    </React.Fragment>
                                ))}
                            </motion.div>
                        )}

                        {/* Empty State */}
                        {status !== 'loading' && companies.length === 0 && (
                            <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
                                <p className="text-gray-500">No companies found matching your criteria.</p>
                            </div>
                        )}

                        {/* Pagination */}
                        {pagination.pages > 1 && (
                            <div className="flex items-center justify-end gap-2 pt-4">
                                {Array.from({ length: Math.min(pagination.pages, 5) }, (_, i) => {
                                    const pageNum = i + 1;
                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => handlePageChange(pageNum)}
                                            className={`w-10 h-10 rounded-lg text-sm font-bold transition-all ${pagination.page === pageNum
                                                ? 'bg-[#059669] text-white'
                                                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                                                }`}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}

                                {pagination.pages > 5 && <span className="text-gray-400 px-2">...</span>}

                                <button
                                    onClick={() => handlePageChange(pagination.page + 1)}
                                    disabled={pagination.page === pagination.pages}
                                    className="w-10 h-10 rounded-lg bg-white border border-gray-200 text-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <ChevronRight size={18} />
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
