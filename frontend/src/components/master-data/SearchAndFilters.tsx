/**
 * SearchAndFilters Component
 * 
 * Provides search input, parent filter dropdown, page size selector, and bulk actions.
 * Implements 300ms debounce for search input.
 * 
 * Task 15.2: Create SearchAndFilters component
 * Requirements: 3.1-3.6, 7.1-7.10
 */

import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, Trash2 } from 'lucide-react';
import type { ParentOption } from '../../types/masterData';

interface SearchAndFiltersProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  selectedCount: number;
  onBulkDelete: () => void;
  hasParentFilter?: boolean;
  parentOptions?: ParentOption[];
  parentValue?: number | null;
  onParentChange?: (parentId: number | null) => void;
  parentLabel?: string;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/**
 * SearchAndFilters Component
 */
export const SearchAndFilters: React.FC<SearchAndFiltersProps> = ({
  searchValue = '',
  onSearchChange,
  pageSize = 25,
  onPageSizeChange,
  selectedCount = 0,
  onBulkDelete,
  hasParentFilter = false,
  parentOptions = [],
  parentValue = null,
  onParentChange,
  parentLabel = 'Parent',
}) => {
  const [localSearchValue, setLocalSearchValue] = useState(searchValue || '');
  const [bulkActionsOpen, setBulkActionsOpen] = useState(false);
  const [parentFilterOpen, setParentFilterOpen] = useState(false);
  const [pageSizeOpen, setPageSizeOpen] = useState(false);
  
  const bulkActionsRef = useRef<HTMLDivElement>(null);
  const parentFilterRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearchChange(localSearchValue);
    }, 300);

    return () => clearTimeout(timer);
  }, [localSearchValue, onSearchChange]);

  // Sync external search value changes
  useEffect(() => {
    setLocalSearchValue(searchValue || '');
  }, [searchValue]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bulkActionsRef.current && !bulkActionsRef.current.contains(event.target as Node)) {
        setBulkActionsOpen(false);
      }
      if (parentFilterRef.current && !parentFilterRef.current.contains(event.target as Node)) {
        setParentFilterOpen(false);
      }
      if (pageSizeRef.current && !pageSizeRef.current.contains(event.target as Node)) {
        setPageSizeOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleParentSelect = (parentId: number | null) => {
    if (onParentChange) {
      onParentChange(parentId);
    }
    setParentFilterOpen(false);
  };

  const handlePageSizeSelect = (size: number) => {
    onPageSizeChange(size);
    setPageSizeOpen(false);
  };

  const handleBulkDeleteClick = () => {
    onBulkDelete();
    setBulkActionsOpen(false);
  };

  const getSelectedParentName = (): string => {
    if (!parentValue) return `All ${parentLabel}s`;
    const parent = parentOptions.find((p) => p.id === parentValue);
    return parent ? parent.name : `All ${parentLabel}s`;
  };

  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-4">
      {/* Search Input */}
      <div className="flex-1 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Search by name or slug..."
          value={localSearchValue}
          onChange={(e) => setLocalSearchValue(e.target.value)}
          className="w-full pl-10 pr-4 py-2 min-h-[44px] border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-[#059669] focus:border-[#059669] transition-colors"
        />
      </div>

      {/* Parent Filter Dropdown (conditional) */}
      {hasParentFilter && onParentChange && (
        <div className="relative" ref={parentFilterRef}>
          <button
            onClick={() => setParentFilterOpen(!parentFilterOpen)}
            className="flex items-center justify-between gap-2 px-4 py-2 min-h-[44px] border border-gray-200 rounded-lg text-sm bg-white hover:border-gray-300 transition-colors min-w-[180px]"
          >
            <span className="text-gray-700 truncate">{getSelectedParentName()}</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform ${
                parentFilterOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {parentFilterOpen && (
            <div className="absolute z-50 mt-2 w-full min-w-[200px] bg-white border border-gray-100 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 origin-top">
              <div className="max-h-60 overflow-y-auto py-1">
                {/* All option */}
                <div
                  onClick={() => handleParentSelect(null)}
                  className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                    parentValue === null
                      ? 'bg-green-50 text-[#059669] font-semibold'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  All {parentLabel}s
                </div>

                {/* Parent options */}
                {parentOptions.map((parent) => (
                  <div
                    key={parent.id}
                    onClick={() => handleParentSelect(parent.id)}
                    className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                      parentValue === parent.id
                        ? 'bg-green-50 text-[#059669] font-semibold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {parent.name}
                  </div>
                ))}

                {parentOptions.length === 0 && (
                  <div className="px-4 py-6 text-center text-gray-400 text-sm">
                    No {parentLabel.toLowerCase()}s available
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Page Size Selector */}
      <div className="relative" ref={pageSizeRef}>
        <button
          onClick={() => setPageSizeOpen(!pageSizeOpen)}
          className="flex items-center justify-between gap-2 px-4 py-2 min-h-[44px] border border-gray-200 rounded-lg text-sm bg-white hover:border-gray-300 transition-colors min-w-[120px]"
        >
          <span className="text-gray-700">{pageSize} per page</span>
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${
              pageSizeOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {pageSizeOpen && (
          <div className="absolute z-50 mt-2 w-full bg-white border border-gray-100 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 origin-top">
            <div className="py-1">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <div
                  key={size}
                  onClick={() => handlePageSizeSelect(size)}
                  className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                    pageSize === size
                      ? 'bg-green-50 text-[#059669] font-semibold'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {size} per page
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bulk Actions Dropdown */}
      <div className="relative" ref={bulkActionsRef}>
        <button
          onClick={() => setBulkActionsOpen(!bulkActionsOpen)}
          disabled={selectedCount === 0}
          className={`flex items-center justify-between gap-2 px-4 py-2 min-h-[44px] border rounded-lg text-sm transition-colors min-w-[140px] ${
            selectedCount === 0
              ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 cursor-pointer'
          }`}
        >
          <span>
            Bulk Actions {selectedCount > 0 && `(${selectedCount})`}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${
              bulkActionsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {bulkActionsOpen && selectedCount > 0 && (
          <div className="absolute z-50 mt-2 w-full bg-white border border-gray-100 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 origin-top">
            <div className="py-1">
              <div
                onClick={handleBulkDeleteClick}
                className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Selected</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchAndFilters;
