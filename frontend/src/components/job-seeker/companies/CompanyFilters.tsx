
import { Search } from 'lucide-react';


interface CompanyFiltersProps {
    searchQuery: string;
    onSearchChange: (value: string) => void;
    // Location and Job Title are currently placeholders or additional search params
    // For now, I'll keep them as UI elements that might feed into a general search or specific states if extended
    locationQuery?: string;
    onLocationChange?: (value: string) => void;
    jobTitleQuery?: string;
    onJobTitleChange?: (value: string) => void;

    selectedIndustry: string | null;
    onIndustryChange: (industry: string | null) => void;
    industries: string[];
}

export default function CompanyFilters({
    searchQuery,
    onSearchChange,
    locationQuery = '',
    onLocationChange,
    jobTitleQuery = '',
    onJobTitleChange,
    selectedIndustry,
    onIndustryChange,
    industries
}: CompanyFiltersProps) {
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

            {/* Company Location Input (Placeholder functionality for now) */}
            <div className="space-y-3">
                <label className="text-sm font-bold text-gray-700">Company Name</label>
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

            {/* Job Title Input (Placeholder functionality for now) */}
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
}
