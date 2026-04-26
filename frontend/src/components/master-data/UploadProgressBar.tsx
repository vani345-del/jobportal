/**
 * UploadProgressBar Component
 * 
 * Progress indicator for bulk upload operations.
 * Shows progress percentage and status message during batch insertion.
 * 
 * Task 18.6: Create UploadProgressBar component
 * Requirements: 11.12
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

interface UploadProgressBarProps {
  progress: number; // 0-100
  message?: string;
}

/**
 * UploadProgressBar Component
 * 
 * Features:
 * - Animated progress bar with percentage
 * - Status message display
 * - Loading spinner
 * - Smooth transitions
 */
export const UploadProgressBar: React.FC<UploadProgressBarProps> = ({
  progress,
  message = 'Inserting records...',
}) => {
  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <div className="w-full space-y-3">
      {/* Progress bar */}
      <div className="relative w-full h-3 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-[#059669] transition-all duration-500 ease-out rounded-full"
          style={{ width: `${clampedProgress}%` }}
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {/* Animated shimmer effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
        </div>
      </div>

      {/* Status message and percentage */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-gray-700">
          <Loader2 className="w-4 h-4 animate-spin text-[#059669]" />
          <span>{message}</span>
        </div>
        <span className="font-medium text-gray-900">
          {clampedProgress.toFixed(0)}%
        </span>
      </div>
    </div>
  );
};

export default UploadProgressBar;
