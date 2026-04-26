/**
 * UploadStep2Validate Component
 * 
 * Second step of bulk upload wizard: File upload and client-side validation.
 * Provides file dropzone, parses CSV/Excel, and validates data.
 * 
 * Task 18.3: Create UploadStep2Validate component
 * Requirements: 9.1-9.14
 */

import React, { useState, useCallback } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { UploadErrorTable } from './UploadErrorTable';
import type { TableConfig } from '../../types/masterData';
import type { ClientValidationResult } from '../../utils/fileParsingUtils';

interface UploadStep2ValidateProps {
  tableConfig: TableConfig;
  onFileValidated: (file: File, validation: ClientValidationResult) => void;
  onBack: () => void;
  onNext: () => void;
  parseAndValidateFile: (file: File) => Promise<ClientValidationResult>;
}

/**
 * UploadStep2Validate Component
 * 
 * Features:
 * - File dropzone with drag-and-drop
 * - File format and size validation
 * - Client-side CSV/Excel parsing
 * - Validation summary display
 * - Error table for validation errors
 * - Navigation buttons
 */
export const UploadStep2Validate: React.FC<UploadStep2ValidateProps> = ({
  tableConfig,
  onFileValidated,
  onBack,
  onNext,
  parseAndValidateFile,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ClientValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Handle file selection
  const handleFileSelect = useCallback(
    async (selectedFile: File) => {
      setError(null);
      setFile(selectedFile);
      setValidation(null);
      setIsValidating(true);

      try {
        const result = await parseAndValidateFile(selectedFile);
        setValidation(result);
        onFileValidated(selectedFile, result);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to parse file';
        setError(errorMessage);
        setFile(null);
      } finally {
        setIsValidating(false);
      }
    },
    [parseAndValidateFile, onFileValidated]
  );

  // Handle file input change
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  // Handle drag and drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const canProceed = validation && validation.errors.length === 0 && !isValidating;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[#059669]/10 rounded-full mb-4">
          <Upload className="w-8 h-8 text-[#059669]" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Upload File
        </h3>
        <p className="text-sm text-gray-600">
          Upload your CSV or Excel file for validation
        </p>
      </div>

      {/* File Dropzone */}
      <div
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200
          ${isDragging
            ? 'border-[#059669] bg-[#059669]/5'
            : 'border-gray-300 hover:border-gray-400'
          }
          ${file ? 'bg-gray-50' : 'bg-white'}
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={isValidating}
        />

        {isValidating ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-12 h-12 text-[#059669] animate-spin" />
            <p className="text-sm font-medium text-gray-700">
              Validating file...
            </p>
          </div>
        ) : file ? (
          <div className="flex flex-col items-center gap-3">
            <FileText className="w-12 h-12 text-[#059669]" />
            <div>
              <p className="text-sm font-medium text-gray-900">{file.name}</p>
              <p className="text-xs text-gray-500 mt-1">
                {(file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFile(null);
                setValidation(null);
                setError(null);
              }}
              className="text-sm text-[#059669] hover:text-[#047857] font-medium"
            >
              Choose different file
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Upload className="w-12 h-12 text-gray-400" />
            <div>
              <p className="text-sm font-medium text-gray-700">
                Drop your file here or click to browse
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Supports CSV and Excel files (max 5MB, 5000 rows)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-red-900">
                Validation Failed
              </h4>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Validation Summary */}
      {validation && !error && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">
            Validation Summary
          </h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {validation.summary.totalRows}
                </p>
                <p className="text-xs text-gray-600">Total Rows</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">
                  {validation.summary.validRows}
                </p>
                <p className="text-xs text-gray-600">Valid Rows</p>
              </div>
            </div>

            {validation.summary.errorRows > 0 && (
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-600">
                    {validation.summary.errorRows}
                  </p>
                  <p className="text-xs text-gray-600">Error Rows</p>
                </div>
              </div>
            )}

            {validation.summary.warningRows > 0 && (
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-yellow-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-yellow-600">
                    {validation.summary.warningRows}
                  </p>
                  <p className="text-xs text-gray-600">Warnings</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Error Table */}
      {validation && validation.errors.length > 0 && (
        <UploadErrorTable errors={validation.errors} />
      )}

      {/* Success Message */}
      {validation && validation.errors.length === 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-green-900">
                Client Validation Passed
              </h4>
              <p className="text-sm text-green-700 mt-1">
                All rows passed client-side validation. Click "Proceed to Review" to validate with the server.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <button
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!canProceed}
          className="px-6 py-2.5 bg-[#059669] text-white font-medium rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Proceed to Review
        </button>
      </div>
    </div>
  );
};

export default UploadStep2Validate;
