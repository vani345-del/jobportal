/**
 * ParentSelect Component
 * 
 * Searchable select dropdown for parent selection (degrees or industries).
 * Fetches parent options from API with 5-minute caching.
 * 
 * Task 16.2: Create ParentSelect component
 * Requirements: 4.4, 15.3
 */

import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, Check, X, Loader2 } from 'lucide-react';
import { useParentOptions } from '../../hooks/useMasterData';

interface ParentSelectProps {
  parentTable: 'degrees' | 'industries';
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  label: string;
  error?: string;
  required?: boolean;
}

/**
 * ParentSelect Component
 * 
 * Features:
 * - Searchable dropdown (filter by name)
 * - Loading state with spinner
 * - Error state display
 * - Clear button to unselect
 * - Keyboard navigation support
 * - Accessible (ARIA labels)
 * - 5-minute caching via useParentOptions hook
 */
export const ParentSelect: React.FC<ParentSelectProps> = ({
  parentTable,
  value,
  onChange,
  label,
  error,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch parent options with 5-minute caching
  const { data, isLoading, isError } = useParentOptions(parentTable);

  const options = data?.data?.data || [];

  // Filter options based on search query
  const filteredOptions = options.filter((option) =>
    option.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get selected option
  const selectedOption = options.find((option) => option.id === value);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
        setFocusedIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle option selection
  const handleSelect = (optionId: number) => {
    onChange(optionId);
    setIsOpen(false);
    setSearchQuery('');
    setFocusedIndex(-1);
  };

  // Handle clear selection
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(undefined);
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex((prev) =>
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && filteredOptions[focusedIndex]) {
          handleSelect(filteredOptions[focusedIndex].id);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSearchQuery('');
        setFocusedIndex(-1);
        break;
    }
  };

  return (
    <div className="relative" ref={wrapperRef}>
      {/* Label */}
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>

      {/* Select Button */}
      <div
        className={`
          flex items-center justify-between w-full border rounded-lg py-2.5 px-3 text-sm 
          bg-white cursor-pointer transition-all duration-200
          ${isOpen ? 'ring-1 ring-[#059669] border-[#059669]' : 'border-gray-300 hover:border-gray-400'}
          ${error ? 'border-red-500 ring-1 ring-red-500' : ''}
        `}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls="parent-select-listbox"
        aria-label={label}
        tabIndex={0}
      >
        <div className="flex items-center gap-2 truncate flex-1">
          {isLoading ? (
            <span className="text-gray-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading...
            </span>
          ) : selectedOption ? (
            <span className="text-gray-800 font-medium truncate">
              {selectedOption.name}
            </span>
          ) : (
            <span className="text-gray-400">Select {parentTable === 'degrees' ? 'degree' : 'industry'}</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Clear Button */}
          {selectedOption && !isLoading && (
            <button
              onClick={handleClear}
              className="p-1 hover:bg-gray-100 rounded transition-colors"
              aria-label="Clear selection"
              type="button"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          )}

          {/* Dropdown Icon */}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden animate-in fade-in zoom-in duration-200 origin-top"
          id="parent-select-listbox"
          role="listbox"
          aria-label={`${label} options`}
        >
          {/* Search Field */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                ref={inputRef}
                type="text"
                className="w-full bg-gray-50 border-none rounded-lg py-2 pl-9 pr-3 text-sm focus:ring-0 placeholder-gray-400"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setFocusedIndex(-1);
                }}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleKeyDown}
                aria-label="Search options"
              />
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto">
            {isLoading ? (
              <div className="px-4 py-6 text-center text-gray-400 text-sm flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading options...
              </div>
            ) : isError ? (
              <div className="px-4 py-6 text-center text-red-500 text-sm">
                Error loading options. Please try again.
              </div>
            ) : filteredOptions.length > 0 ? (
              <div className="py-1">
                {filteredOptions.map((option, index) => (
                  <div
                    key={option.id}
                    className={`
                      flex items-center justify-between px-4 py-2.5 text-sm cursor-pointer transition-colors
                      ${value === option.id ? 'bg-green-50 text-[#059669] font-semibold' : 'text-gray-700'}
                      ${focusedIndex === index ? 'bg-gray-100' : 'hover:bg-gray-50'}
                    `}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(option.id);
                    }}
                    role="option"
                    aria-selected={value === option.id}
                  >
                    <span className="truncate">{option.name}</span>
                    {value === option.id && <Check className="w-4 h-4 flex-shrink-0" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 py-6 text-center text-gray-400 text-sm">
                No options found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ParentSelect;
