/**
 * UploadErrorTable Component
 * 
 * Scrollable table displaying validation errors from bulk upload.
 * Shows row number, field name, value, and error message.
 * 
 * Task 18.5: Create UploadErrorTable component
 * Requirements: 9.12, 10.10
 */

import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { RowError } from '../../types/masterData';

interface UploadErrorTableProps {
  errors: RowError[];
  maxHeight?: string;
}

/**
 * UploadErrorTable Component
 * 
 * Features:
 * - Scrollable table with fixed header
 * - Row number, field, value, and error columns
 * - Alternating row colors for readability
 * - Empty state when no errors
 * - Responsive design
 */
export const UploadErrorTable: React.FC<UploadErrorTableProps> = ({
  errors,
  maxHeight = '400px',
}) => {
  if (errors.length === 0) {
    return null;
  }

  return (
    <div className="w-full border border-red-200 rounded-lg overflow-hidden bg-white">
      {/* Header */}
      <div className="bg-red-50 px-4 py-3 border-b border-red-200">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <h3 className="text-sm font-semibold text-red-900">
            Validation Errors ({errors.length})
          </h3>
        </div>
        <p className="text-xs text-red-700 mt-1">
          Please fix these errors and re-upload the file
        </p>
      </div>

      {/* Table */}
      <div
        className="overflow-auto"
        style={{ maxHeight }}
      >
        <table className="w-full text-sm">
          <thead className="bg-gray-50 sticky top-0 z-10">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                Row
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                Field
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                Value
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                Error
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {errors.map((error, index) => (
              <tr
                key={`${error.row}-${error.field}-${index}`}
                className="hover:bg-gray-50 transition-colors"
              >
                <td className="px-4 py-3 text-gray-900 font-medium whitespace-nowrap">
                  {error.row}
                </td>
                <td className="px-4 py-3 text-gray-700 font-mono text-xs whitespace-nowrap">
                  {error.field}
                </td>
                <td className="px-4 py-3 text-gray-600 max-w-xs truncate" title={error.value}>
                  {error.value || <span className="text-gray-400 italic">(empty)</span>}
                </td>
                <td className="px-4 py-3 text-red-600">
                  {error.error}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default UploadErrorTable;
