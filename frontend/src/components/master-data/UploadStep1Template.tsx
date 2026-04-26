/**
 * UploadStep1Template Component
 * 
 * First step of bulk upload wizard: Template download and instructions.
 * Provides CSV template download and shows expected format.
 * 
 * Task 18.2: Create UploadStep1Template component
 * Requirements: 8.1-8.8
 */

import React from 'react';
import { Download, FileText, CheckCircle2 } from 'lucide-react';
import type { TableConfig } from '../../types/masterData';

interface UploadStep1TemplateProps {
  tableConfig: TableConfig;
  onDownloadTemplate: () => void;
  onNext: () => void;
  isDownloading: boolean;
}

/**
 * UploadStep1Template Component
 * 
 * Features:
 * - Download template button
 * - Instructions for CSV format
 * - Preview of expected columns
 * - Next button to proceed to upload
 */
export const UploadStep1Template: React.FC<UploadStep1TemplateProps> = ({
  tableConfig,
  onDownloadTemplate,
  onNext,
  isDownloading,
}) => {
  // Determine expected columns based on table config
  const getExpectedColumns = () => {
    const columns = ['name', 'slug (optional)', 'description (optional)'];
    
    if (tableConfig.hasParent) {
      if (tableConfig.parentTable === 'degrees') {
        columns.splice(1, 0, 'degree_name');
      } else if (tableConfig.parentTable === 'industries') {
        columns.splice(1, 0, 'industry_name');
      }
    }
    
    if (tableConfig.hasCategory) {
      columns.push('category (optional)');
    }
    
    return columns;
  };

  const expectedColumns = getExpectedColumns();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[#059669]/10 rounded-full mb-4">
          <FileText className="w-8 h-8 text-[#059669]" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Download Template
        </h3>
        <p className="text-sm text-gray-600">
          Start by downloading the CSV template for {tableConfig.displayName.toLowerCase()}
        </p>
      </div>

      {/* Download Button */}
      <div className="flex justify-center">
        <button
          onClick={onDownloadTemplate}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#059669] text-white font-medium rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-5 h-5" />
          {isDownloading ? 'Downloading...' : 'Download Template'}
        </button>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-semibold text-blue-900 mb-3">
          Instructions
        </h4>
        <ul className="space-y-2 text-sm text-blue-800">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
            <span>Download the template and open it in Excel or Google Sheets</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
            <span>Fill in your data following the example row provided</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
            <span>Save the file as CSV or keep it as XLSX</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-600" />
            <span>Maximum 5,000 rows per upload, file size limit 5MB</span>
          </li>
        </ul>
      </div>

      {/* Expected Columns */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">
          Expected Columns
        </h4>
        <div className="flex flex-wrap gap-2">
          {expectedColumns.map((column) => (
            <span
              key={column}
              className="inline-flex items-center px-3 py-1.5 bg-white border border-gray-300 rounded-md text-xs font-mono text-gray-700"
            >
              {column}
            </span>
          ))}
        </div>
        <div className="mt-3 space-y-1 text-xs text-gray-600">
          <p>
            <strong>name:</strong> Required, 2-100 characters
          </p>
          <p>
            <strong>slug:</strong> Optional, auto-generated if empty (lowercase, a-z, 0-9, hyphens only)
          </p>
          {tableConfig.hasDescription && (
            <p>
              <strong>description:</strong> Optional, max 500 characters
            </p>
          )}
          {tableConfig.hasParent && (
            <p>
              <strong>{tableConfig.parentTable === 'degrees' ? 'degree_name' : 'industry_name'}:</strong> Required, must match existing {tableConfig.parentLabel?.toLowerCase()}
            </p>
          )}
          {tableConfig.hasCategory && (
            <p>
              <strong>category:</strong> Optional, for grouping skills
            </p>
          )}
        </div>
      </div>

      {/* Next Button */}
      <div className="flex justify-end pt-4">
        <button
          onClick={onNext}
          className="px-6 py-2.5 bg-[#059669] text-white font-medium rounded-lg hover:bg-[#047857] transition-colors"
        >
          Next: Upload File
        </button>
      </div>
    </div>
  );
};

export default UploadStep1Template;
