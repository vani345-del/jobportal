/**
 * UploadStep3Review Component
 * 
 * Third step of bulk upload wizard: Server validation and confirmation.
 * Displays server validation results, preview table, and insert button.
 * 
 * Task 18.4: Create UploadStep3Review component
 * Requirements: 10.1-10.15, 11.1-11.13
 */

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Download,
  Loader2,
  Clock,
} from 'lucide-react';
import { UploadErrorTable } from './UploadErrorTable';
import { UploadProgressBar } from './UploadProgressBar';
import type {
  TableConfig,
  ValidationResult,
  InsertResult,
} from '../../types/masterData';

interface UploadStep3ReviewProps {
  tableConfig: TableConfig;
  file: File;
  serverValidation: ValidationResult | null;
  isValidating: boolean;
  onValidate: () => void;
  onConfirm: () => void;
  onDownloadErrorReport: () => void;
  onBack: () => void;
  isInserting: boolean;
  insertProgress: number;
  sessionTimeRemaining: number | null;
}

/**
 * UploadStep3Review Component
 * 
 * Features:
 * - Server validation trigger
 * - Validation summary display
 * - Error table with download option
 * - Preview table (first 10 rows)
 * - Session expiration countdown
 * - Insert button with progress tracking
 * - Navigation buttons
 */
export const UploadStep3Review: React.FC<UploadStep3ReviewProps> = ({
  tableConfig,
  file,
  serverValidation,
  isValidating,
  onValidate,
  onConfirm,
  onDownloadErrorReport,
  onBack,
  isInserting,
  insertProgress,
  sessionTimeRemaining,
}) => {
  // Trigger server validation on mount (only once)
  const validationTriggeredRef = React.useRef(false);

  useEffect(() => {
    if (!serverValidation && !isValidating && !validationTriggeredRef.current) {
      validationTriggeredRef.current = true;
      onValidate();
    }
  }, []); // Empty dependency array - only run once on mount

  const hasErrors = serverValidation?.errorRows && serverValidation.errorRows.length > 0;
  const hasWarnings = serverValidation?.warningRows && serverValidation.warningRows.length > 0;
  const canInsert = serverValidation && serverValidation.validRows > 0 && !isValidating && !isInserting;

  // Session expiration warning (less than 60 seconds)
  const isSessionExpiringSoon =
    sessionTimeRemaining !== null && sessionTimeRemaining < 60000;

  const formatTimeRemaining = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-[#059669]/10 rounded-full mb-4">
          <CheckCircle2 className="w-8 h-8 text-[#059669]" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Review & Confirm
        </h3>
        <p className="text-sm text-gray-600">
          Server validation and final review before insertion
        </p>
      </div>

      {/* Session Expiration Warning */}
      {isSessionExpiringSoon && sessionTimeRemaining !== null && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-yellow-900">
                Session Expiring Soon
              </h4>
              <p className="text-sm text-yellow-700 mt-1">
                Your upload session expires in{' '}
                <strong>{formatTimeRemaining(sessionTimeRemaining)}</strong>.
                Click "Insert" now or start over.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isValidating && (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-12 h-12 text-[#059669] animate-spin mb-4" />
          <p className="text-sm font-medium text-gray-700">
            Validating {file?.name || 'file'} with server...
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Checking slug uniqueness and resolving parent references
          </p>
          <p className="text-xs text-gray-400 mt-2">
            This may take up to 2 minutes for large files
          </p>
        </div>
      )}

      {/* Validation Summary */}
      {serverValidation && !isValidating && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-gray-900 mb-3">
              Server Validation Summary
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {serverValidation.totalRows}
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
                    {serverValidation.validRows}
                  </p>
                  <p className="text-xs text-gray-600">New Unique Rows</p>
                </div>
              </div>

              {serverValidation.errorRows && serverValidation.errorRows.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">
                      {serverValidation.errorRows.length}
                    </p>
                    <p className="text-xs text-gray-600">Invalid Rows</p>
                  </div>
                </div>
              )}

              {serverValidation.warningRows && serverValidation.warningRows.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-yellow-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-yellow-600">
                      {serverValidation.warningRows.length}
                    </p>
                    <p className="text-xs text-gray-600">Duplicate Rows (Will Skip)</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Server Errors */}
          {hasErrors && (
            <>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-red-900 mb-2">
                      Validation Errors ({serverValidation.errorRows.length})
                    </h4>
                    <p className="text-sm text-red-700">
                      Please fix the errors below before proceeding. Common issues include duplicate names,
                      duplicate slugs, or invalid parent references.
                    </p>
                  </div>
                </div>
              </div>
              <UploadErrorTable errors={serverValidation.errorRows} />
            </>
          )}

          {/* Warnings */}
          {hasWarnings && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-yellow-900 mb-2">
                    Warnings ({serverValidation.warningRows.length} rows will be skipped)
                  </h4>
                  <p className="text-sm text-yellow-700 mb-3">
                    These rows already exist in the database and will be skipped during insert.
                    Only new unique rows will be inserted.
                  </p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {serverValidation.warningRows.slice(0, 10).map((warning, index) => (
                      <p key={index} className="text-sm text-yellow-700">
                        Row {warning.row}: {warning.warning}
                      </p>
                    ))}
                    {serverValidation.warningRows.length > 10 && (
                      <p className="text-sm text-yellow-700 italic">
                        ...and {serverValidation.warningRows.length - 10} more warnings
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Preview Table */}
          {!hasErrors && serverValidation.preview && serverValidation.preview.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <h4 className="text-sm font-semibold text-gray-900">
                  Preview (First 10 Rows)
                </h4>
                <p className="text-xs text-gray-600 mt-1">
                  Showing resolved slugs and parent IDs
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                        Row
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                        Name
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                        Slug
                      </th>
                      {tableConfig.hasParent && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                          {tableConfig.parentLabel} ID
                        </th>
                      )}
                      {tableConfig.hasCategory && (
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
                          Category
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {serverValidation.preview.slice(0, 10).map((row) => (
                      <tr key={row.row} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-900 font-medium whitespace-nowrap">
                          {row.row}
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                          {row.slug}
                        </td>
                        {tableConfig.hasParent && (
                          <td className="px-4 py-3 text-gray-600">
                            {row.degree_id || row.industry_id}
                          </td>
                        )}
                        {tableConfig.hasCategory && (
                          <td className="px-4 py-3 text-gray-600">
                            {row.category || '-'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Success Message */}
          {!hasErrors && serverValidation.validRows > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-green-900">
                    Ready to Insert
                  </h4>
                  <p className="text-sm text-green-700 mt-1">
                    {hasWarnings ? (
                      <>
                        {serverValidation.validRows} new unique records will be inserted.
                        {serverValidation.warningRows.length} duplicate rows will be skipped.
                      </>
                    ) : (
                      <>
                        All {serverValidation.validRows} records passed validation and will be inserted.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* No Valid Rows Message */}
          {!hasErrors && serverValidation.validRows === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-yellow-900">
                    No New Records to Insert
                  </h4>
                  <p className="text-sm text-yellow-700 mt-1">
                    All rows in the file already exist in the database. No new records will be inserted.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Insert Progress */}
      {isInserting && (
        <UploadProgressBar
          progress={insertProgress}
          message="Inserting records in batches..."
        />
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <button
          onClick={onBack}
          disabled={isInserting}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Back
        </button>
        <button
          onClick={onConfirm}
          disabled={!canInsert}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#059669] text-white font-medium rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isInserting && <Loader2 className="w-4 h-4 animate-spin" />}
          {isInserting
            ? 'Inserting...'
            : serverValidation && serverValidation.validRows > 0
              ? `Insert ${serverValidation.validRows} New ${serverValidation.validRows === 1 ? 'Row' : 'Rows'}`
              : 'No Rows to Insert'}
        </button>
      </div>
    </div>
  );
};

export default UploadStep3Review;
