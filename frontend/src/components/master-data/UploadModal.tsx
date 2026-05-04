/**
 * UploadModal Component
 *
 * Container component for 3-step bulk upload wizard.
 * Manages wizard state and coordinates between steps.
 *
 * Task 18.1: Create UploadModal container component
 * Requirements: 8.1-8.8, 9.1-9.14, 10.1-10.15, 11.1-11.13
 */

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { UploadStep1Template } from './UploadStep1Template';
import { UploadStep2Validate } from './UploadStep2Validate';
import { UploadStep3Review } from './UploadStep3Review';
import { useUpload, type UploadStep } from '../../hooks/useUpload';
import { triggerDownload } from '../../services/masterDataUploadApi';
import type { TableName, TableConfig } from '../../types/masterData';
import type { ClientValidationResult } from '../../utils/fileParsingUtils';
import toast from 'react-hot-toast';
import { getApiErrorDetails } from '../../utils/apiError';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  table: TableName;
  tableConfig: TableConfig;
  onSuccess: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  table,
  tableConfig,
  onSuccess,
}) => {
  const upload = useUpload(table, tableConfig);
  const [insertProgress, setInsertProgress] = useState(0);

  // Reset wizard when modal closes
  useEffect(() => {
    if (!isOpen) {
      upload.reset();
      setInsertProgress(0);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleDownloadTemplate = () => {
    upload.downloadTemplateMutation.mutate();
  };

  const handleFileValidated = (file: File, validation: ClientValidationResult) => {
    // File and validation are already stored in the hook via parseAndValidateFile
  };

  const handleServerValidate = () => {
    if (!upload.state.file) {
      toast.error('No file selected');
      return;
    }
    upload.serverValidateMutation.mutate(upload.state.file);
  };

  const handleConfirmInsert = () => {
    upload.confirmInsertMutation.mutate(undefined, {
      onSuccess: (result) => {
        const message = result.failed > 0
          ? `${result.inserted} records inserted, ${result.failed} skipped`
          : `${result.inserted} records inserted successfully`;
        toast.success(message);
        onSuccess();
        onClose();
      },
      onError: (error) => {
        const details = getApiErrorDetails(error, 'Failed to insert records');
        toast.error(details.message);
      },
    });
  };

  const handleDownloadErrorReport = async () => {
    if (!upload.state.sessionToken) {
      toast.error('No session token available');
      return;
    }
    try {
      const { downloadErrorReport } = await import('../../services/masterDataUploadApi');
      const { getToken } = await import('@clerk/clerk-react');
      const token = await getToken();
      if (!token) {
        toast.error('Authentication required');
        return;
      }
      const blob = await downloadErrorReport(table, upload.state.sessionToken, token);
      triggerDownload(blob, `${table}-errors.csv`);
      toast.success('Error report downloaded');
    } catch (error) {
      toast.error('Failed to download error report');
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const stepClass = (step: number) =>
    `flex items-center justify-center w-8 h-8 rounded-full font-semibold text-sm transition-all duration-200 ${upload.state.currentStep >= step
      ? 'bg-[#059669] text-white'
      : 'bg-gray-200 text-gray-600'
    }`;

  const stepLabelClass = (step: number) =>
    `ml-2 text-sm font-medium transition-colors duration-200 ${upload.state.currentStep >= step ? 'text-gray-900' : 'text-gray-500'
    }`;

  const connectorClass = (step: number) =>
    `flex-1 h-0.5 mx-4 transition-colors duration-200 ${upload.state.currentStep >= step ? 'bg-[#059669]' : 'bg-gray-300'
    }`;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[10000] transition-opacity duration-300"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
      >
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-300">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <div>
              <h2 id="upload-modal-title" className="text-xl font-semibold text-gray-900">
                Bulk Upload {tableConfig.displayName}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Upload CSV or Excel file with up to 5,000 records
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Close modal"
              type="button"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Step Indicator */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between max-w-md mx-auto">
              {/* Step 1 */}
              <div className="flex items-center">
                <div className={stepClass(1)}>1</div>
                <span className={stepLabelClass(1)}>Template</span>
              </div>

              <div className={connectorClass(2)} />

              {/* Step 2 */}
              <div className="flex items-center">
                <div className={stepClass(2)}>2</div>
                <span className={stepLabelClass(2)}>Validate</span>
              </div>

              <div className={connectorClass(3)} />

              {/* Step 3 */}
              <div className="flex items-center">
                <div className={stepClass(3)}>3</div>
                <span className={stepLabelClass(3)}>Review</span>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {upload.state.currentStep === 1 && (
              <UploadStep1Template
                tableConfig={tableConfig}
                onDownloadTemplate={handleDownloadTemplate}
                onNext={() => upload.nextStep()}
                isDownloading={upload.downloadTemplateMutation.isPending}
              />
            )}

            {upload.state.currentStep === 2 && (
              <UploadStep2Validate
                tableConfig={tableConfig}
                onFileValidated={handleFileValidated}
                onBack={() => upload.previousStep()}
                onNext={() => upload.nextStep()}
                parseAndValidateFile={upload.parseAndValidateFile}
              />
            )}

            {upload.state.currentStep === 3 && (
              <UploadStep3Review
                tableConfig={tableConfig}
                file={upload.state.file!}
                serverValidation={upload.state.serverValidation}
                isValidating={upload.serverValidateMutation.isPending}
                onValidate={handleServerValidate}
                onConfirm={handleConfirmInsert}
                onDownloadErrorReport={handleDownloadErrorReport}
                onBack={() => upload.previousStep()}
                isInserting={upload.confirmInsertMutation.isPending}
                insertProgress={insertProgress}
                sessionTimeRemaining={upload.sessionTimeRemaining}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default UploadModal;
