/**
 * Toast Notification Helpers
 * 
 * Utility functions for displaying toast notifications with consistent styling.
 * 
 * The toast system is configured in App.tsx with:
 * - Position: top-right
 * - Duration: 4000ms (4 seconds)
 * - Success: Green (#10B981)
 * - Error: Red (#EF4444)
 * - Warning: Yellow/Amber (#F59E0B)
 */

import toast from 'react-hot-toast';

/**
 * Display a success toast notification
 * @param message - The message to display
 * @param options - Optional toast options
 * 
 * @example
 * showSuccess('Record created successfully');
 */
export const showSuccess = (message: string, options?: Parameters<typeof toast.success>[1]) => {
  return toast.success(message, options);
};

/**
 * Display an error toast notification
 * @param message - The message to display
 * @param options - Optional toast options
 * 
 * @example
 * showError('Failed to delete record');
 */
export const showError = (message: string, options?: Parameters<typeof toast.error>[1]) => {
  return toast.error(message, options);
};

/**
 * Display a warning toast notification
 * 
 * Note: react-hot-toast doesn't have a built-in warning type,
 * so we use a custom toast with warning styling.
 * 
 * @param message - The message to display
 * @param options - Optional toast options
 * 
 * @example
 * showWarning('Some records failed to delete');
 */
export const showWarning = (message: string, options?: Parameters<typeof toast>[1]) => {
  return toast(message, {
    icon: '⚠️',
    style: {
      background: '#F59E0B',
      color: '#fff',
    },
    ...options,
  });
};

/**
 * Display a custom toast notification
 * @param message - The message to display
 * @param options - Toast options
 * 
 * @example
 * showCustom('Custom message', { icon: '🎉', duration: 5000 });
 */
export const showCustom = (message: string, options?: Parameters<typeof toast>[1]) => {
  return toast(message, options);
};
