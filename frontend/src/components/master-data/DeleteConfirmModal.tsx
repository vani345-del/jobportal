/**
 * DeleteConfirmModal Component
 * 
 * Confirmation modal for single and bulk delete operations in master data tables.
 * Displays specific error messages for FK constraint violations.
 * 
 * Task 17.1: Create DeleteConfirmModal component
 * Requirements: 6.1-6.6, 7.6-7.10, 17.7
 * 
 * Features:
 * - Single delete mode: Shows record name
 * - Bulk delete mode: Shows count of selected records
 * - Red-colored delete button with loading state
 * - FK constraint error display
 * - Close on Escape key
 * - Accessible with ARIA labels
 */

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  mode: 'single' | 'bulk';
  recordName?: string;
  recordCount?: number;
  isLoading: boolean;
  error?: string;
}

const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  mode,
  recordName,
  recordCount,
  isLoading,
  error,
}) => {
  // Handle Escape key to close modal
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen && !isLoading) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  // Determine if error is FK constraint violation
  const isFKConstraintError = error?.toLowerCase().includes('referenced') || 
                               error?.toLowerCase().includes('foreign key') ||
                               error?.toLowerCase().includes('constraint');

  // Get confirmation message based on mode
  const getConfirmationMessage = () => {
    if (mode === 'single') {
      return (
        <>
          Are you sure you want to delete{' '}
          <span className="font-semibold text-gray-900">{recordName}</span>?
        </>
      );
    } else {
      return (
        <>
          Are you sure you want to delete{' '}
          <span className="font-semibold text-gray-900">{recordCount} {recordCount === 1 ? 'item' : 'items'}</span>?
        </>
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-description"
    >
      <div className="relative w-full max-w-md mx-4 bg-white rounded-lg shadow-xl animate-in fade-in zoom-in duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={isLoading}
          className="absolute top-4 right-4 p-1 min-w-[44px] min-h-[44px] rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        {/* Content */}
        <div className="p-6">
          {/* Warning Icon */}
          <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 rounded-full bg-red-100">
            <AlertTriangle className="text-red-600" size={24} aria-hidden="true" />
          </div>

          {/* Title */}
          <h3
            id="delete-modal-title"
            className="text-lg font-semibold text-gray-900 text-center mb-2"
          >
            Confirm Deletion
          </h3>

          {/* Confirmation Message */}
          <p
            id="delete-modal-description"
            className="text-sm text-gray-600 text-center mb-6"
          >
            {getConfirmationMessage()}
            {' '}This action cannot be undone.
          </p>

          {/* Error Display */}
          {error && (
            <div
              className="mb-4 p-3 rounded-md bg-red-50 border border-red-200"
              role="alert"
              aria-live="assertive"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="text-red-600 flex-shrink-0 mt-0.5" size={16} />
                <div className="flex-1">
                  <p className="text-sm font-medium text-red-800 mb-1">
                    {isFKConstraintError ? 'Cannot Delete Record' : 'Deletion Failed'}
                  </p>
                  <p className="text-sm text-red-700">
                    {isFKConstraintError
                      ? 'Cannot delete — this record is referenced by existing data. Please remove or update the dependent records first.'
                      : error}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 px-4 py-2 min-h-[44px] text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Cancel deletion"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isLoading}
              className="flex-1 px-4 py-2 min-h-[44px] text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label={`Confirm delete ${mode === 'single' ? recordName : `${recordCount} items`}`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Deleting...
                </span>
              ) : (
                'Delete'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmModal;
export { DeleteConfirmModal };
