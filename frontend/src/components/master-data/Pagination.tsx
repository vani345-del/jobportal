/**
 * Pagination Component
 * 
 * Provides page navigation with previous/next buttons and page numbers.
 * Displays current page, total pages, and total record count.
 * Shows ellipsis for large page counts (5-7 visible pages).
 * 
 * Task 15.3: Create Pagination component
 * Requirements: 2.4, 3.6
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * Generate array of page numbers to display with ellipsis
 * Shows max 7 pages: [1] ... [4] [5] [6] ... [10]
 */
const generatePageNumbers = (currentPage: number, totalPages: number): (number | 'ellipsis')[] => {
  if (totalPages <= 7) {
    // Show all pages if 7 or fewer
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis')[] = [];

  // Always show first page
  pages.push(1);

  if (currentPage <= 3) {
    // Near start: [1] [2] [3] [4] ... [10]
    pages.push(2, 3, 4);
    pages.push('ellipsis');
    pages.push(totalPages);
  } else if (currentPage >= totalPages - 2) {
    // Near end: [1] ... [7] [8] [9] [10]
    pages.push('ellipsis');
    pages.push(totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
  } else {
    // Middle: [1] ... [4] [5] [6] ... [10]
    pages.push('ellipsis');
    pages.push(currentPage - 1, currentPage, currentPage + 1);
    pages.push('ellipsis');
    pages.push(totalPages);
  }

  return pages;
};

/**
 * Pagination Component
 */
export const Pagination: React.FC<PaginationProps> = ({
  currentPage = 1,
  totalPages = 1,
  totalCount = 0,
  pageSize = 25,
  onPageChange,
  className = '',
}) => {
  // Calculate record range with safety checks
  const safeCurrentPage = Number(currentPage) || 1;
  const safeTotalCount = Number(totalCount) || 0;
  const safePageSize = Number(pageSize) || 25;
  
  const startRecord = safeTotalCount === 0 ? 0 : (safeCurrentPage - 1) * safePageSize + 1;
  const endRecord = Math.min(safeCurrentPage * safePageSize, safeTotalCount);

  // Generate page numbers
  const pageNumbers = generatePageNumbers(currentPage, totalPages);

  // Handlers
  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  const handlePageClick = (page: number) => {
    if (page !== currentPage) {
      onPageChange(page);
    }
  };

  // Don't render if no data
  if (totalCount === 0) {
    return null;
  }

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 px-2 ${className}`}>
      {/* Record count info */}
      <div className="text-sm text-gray-600">
        Showing <span className="font-semibold text-gray-900">{startRecord}</span> to{' '}
        <span className="font-semibold text-gray-900">{endRecord}</span> of{' '}
        <span className="font-semibold text-gray-900">{totalCount}</span> records
      </div>

      {/* Page navigation */}
      <div className="flex items-center gap-2">
        {/* Previous button */}
        <button
          onClick={handlePrevious}
          disabled={currentPage === 1}
          className={`flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border transition-colors ${
            currentPage === 1
              ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300'
          }`}
          title="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Page numbers */}
        <div className="flex items-center gap-1">
          {pageNumbers.map((page, index) => {
            if (page === 'ellipsis') {
              return (
                <span
                  key={`ellipsis-${index}`}
                  className="flex items-center justify-center min-w-[44px] min-h-[44px] text-gray-400"
                >
                  ...
                </span>
              );
            }

            const isActive = page === currentPage;

            return (
              <button
                key={page}
                onClick={() => handlePageClick(page)}
                className={`flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-[#059669] bg-[#059669] text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300'
                }`}
                title={`Page ${page}`}
              >
                {page}
              </button>
            );
          })}
        </div>

        {/* Next button */}
        <button
          onClick={handleNext}
          disabled={currentPage === totalPages}
          className={`flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border transition-colors ${
            currentPage === totalPages
              ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300'
          }`}
          title="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
