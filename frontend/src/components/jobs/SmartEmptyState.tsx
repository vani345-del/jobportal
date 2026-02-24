import { FilterX, XCircle, RefreshCw } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { clearAllFilters, clearFilterCategory, fetchJobs, selectFilters } from '../../store/slices/jobsSlice';
import type { AppDispatch } from '../../store';
import type { JobFilters } from '../../store/slices/jobsSlice';

export default function SmartEmptyState() {
    const dispatch = useDispatch<AppDispatch>();
    const filters = useSelector(selectFilters);

    const hasActiveFilters =
        filters.jobMode.length > 0 ||
        filters.locations.length > 0 ||
        filters.salaryMin !== null ||
        filters.skills.length > 0 ||
        filters.industries.length > 0 ||
        filters.companies.length > 0 ||
        filters.jobRoles.length > 0 ||
        filters.experienceMin !== 0 ||
        filters.postedWithinDays !== null;

    const handleClearAll = () => {
        dispatch(clearAllFilters());
        dispatch(fetchJobs());
    };

    const handleClearFilter = (key: keyof JobFilters) => {
        dispatch(clearFilterCategory(key));
        dispatch(fetchJobs());
    };

    return (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-[2rem] border border-dashed border-gray-200 text-center">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-6">
                <FilterX size={40} className="text-gray-300" />
            </div>

            <h3 className="text-2xl font-bold text-gray-900 mb-2">No matching jobs found</h3>
            <p className="text-gray-500 max-w-md mb-8">
                We couldn't find any jobs matching your current filters. Try relaxing some criteria to see more results.
            </p>

            {hasActiveFilters && (
                <div className="space-y-6 w-full max-w-lg">
                    <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 text-left">
                        <h4 className="text-sm font-bold text-blue-800 mb-3 flex items-center gap-2">
                            <RefreshCw size={14} /> Recommended Actions:
                        </h4>
                        <ul className="space-y-2">
                            {filters.salaryMin && filters.salaryMin > 100000 && (
                                <li className="text-sm text-blue-700 flex items-center gap-2">
                                    • Try lowering your <span className="font-bold">minimum salary</span> requirement.
                                </li>
                            )}
                            {filters.postedWithinDays && filters.postedWithinDays <= 7 && (
                                <li className="text-sm text-blue-700 flex items-center gap-2">
                                    • Expand your search to <span className="font-bold">anytime</span> instead of past week.
                                </li>
                            )}
                            {filters.skills.length > 3 && (
                                <li className="text-sm text-blue-700 flex items-center gap-2">
                                    • Try removing some <span className="font-bold">skills</span> to broaden the search.
                                </li>
                            )}
                            {filters.locations.length > 0 && (
                                <li className="text-sm text-blue-700 flex items-center gap-2">
                                    • Try searching in <span className="font-bold">more locations</span> or removing location limits.
                                </li>
                            )}
                            <li className="text-sm text-blue-700 flex items-center gap-2">
                                • Double check for any <span className="font-bold">conflicting filters</span> (e.g., Entry Level + high salary).
                            </li>
                        </ul>
                    </div>

                    <div className="flex flex-wrap justify-center gap-4">
                        <button
                            onClick={handleClearAll}
                            className="px-8 py-3 bg-[#059669] text-white rounded-xl font-bold hover:bg-[#047857] transition-all flex items-center gap-2 shadow-lg shadow-green-200"
                        >
                            <XCircle size={18} /> Clear All Filters
                        </button>
                    </div>
                </div>
            )}

            {!hasActiveFilters && (
                <button
                    onClick={() => dispatch(fetchJobs())}
                    className="px-8 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-black transition-all"
                >
                    Refresh Search
                </button>
            )}
        </div>
    );
}
