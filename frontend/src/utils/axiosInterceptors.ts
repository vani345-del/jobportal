/**
 * Axios Interceptors for Global Error Handling
 * 
 * Configures axios interceptors for handling common HTTP errors:
 * - 401: Redirect to login
 * - 403: Show access denied message
 * - 5xx: Show generic error toast
 * - Network timeout: 15 seconds
 * 
 * Task 23.1: Implement global error handling (axios interceptors)
 * Requirements: 14.1-14.12
 */

import axios, { AxiosError } from 'axios';
import toast from 'react-hot-toast';

/**
 * Setup axios interceptors for global error handling
 * Should be called once during app initialization
 */
export function setupAxiosInterceptors() {
  // Request interceptor - set timeout
  axios.interceptors.request.use(
    (config) => {
      // Set default timeout to 15 seconds
      if (!config.timeout) {
        config.timeout = 15000;
      }
      return config;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor - handle errors
  axios.interceptors.response.use(
    (response) => {
      return response;
    },
    (error: AxiosError) => {
      if (error.response) {
        const status = error.response.status;

        switch (status) {
          case 401:
            // Silently handled by the api instance interceptor in axios.ts
            // Do NOT show a toast or redirect here — that causes duplicate toasts
            break;

          case 403:
            handleForbidden();
            break;

          case 500:
          case 502:
          case 503:
          case 504:
            handleServerError(status);
            break;

          default:
            break;
        }
      } else if (error.code === 'ECONNABORTED') {
        // Only show timeout toast for non-auth requests
        // Auth retries are handled silently in axios.ts
        const isAuthRequest = error.config?.headers?.Authorization;
        if (!isAuthRequest) {
          handleTimeout();
        }
      } else if (error.message === 'Network Error') {
        // Only show network error for non-auth requests
        const isAuthRequest = error.config?.headers?.Authorization;
        if (!isAuthRequest) {
          handleNetworkError();
        }
      }

      return Promise.reject(error);
    }
  );
}

/**
 * Handle 401 Unauthorized errors
 * NOTE: Actual handling is done silently in src/config/axios.ts interceptor.
 * This function is kept for backward compatibility but does nothing.
 */
function handleUnauthorized() {
  // Intentionally silent — token refresh + redirect is handled in axios.ts
}

/**
 * Handle 403 Forbidden errors
 * Shows access denied message
 */
function handleForbidden() {
  toast.error('Access denied. You do not have permission to perform this action.');
}

/**
 * Handle 5xx Server errors
 * Shows generic error message
 */
function handleServerError(status: number) {
  toast.error(
    `Server error (${status}). Please try again later or contact support if the problem persists.`
  );
}

/**
 * Handle timeout errors
 * Shows timeout message
 */
function handleTimeout() {
  toast.error('Request timed out. Please check your connection and try again.');
}

/**
 * Handle network errors
 * Shows network error message
 */
function handleNetworkError() {
  toast.error('Network error. Please check your internet connection and try again.');
}

/**
 * Check if an error is a specific HTTP status code
 * Useful for conditional error handling in components
 */
export function isHttpError(error: unknown, status: number): boolean {
  return (
    error instanceof AxiosError &&
    error.response?.status === status
  );
}

/**
 * Check if an error is a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof AxiosError &&
    error.code === 'ECONNABORTED'
  );
}

/**
 * Check if an error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  return (
    error instanceof AxiosError &&
    error.message === 'Network Error'
  );
}

/**
 * Extract error message from axios error
 * Returns a user-friendly error message
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    // Try to get error message from response
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    if (error.response?.data?.error?.message) {
      return error.response.data.error.message;
    }

    // Fallback to status text
    if (error.response?.statusText) {
      return error.response.statusText;
    }

    // Fallback to error message
    return error.message;
  }

  // Generic error
  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred';
}

export default setupAxiosInterceptors;
