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
      // Pass through successful responses
      return response;
    },
    (error: AxiosError) => {
      // Handle different error types
      if (error.response) {
        const status = error.response.status;

        switch (status) {
          case 401:
            // Unauthorized - redirect to login
            handleUnauthorized();
            break;

          case 403:
            // Forbidden - show access denied message
            handleForbidden();
            break;

          case 500:
          case 502:
          case 503:
          case 504:
            // Server errors - show generic error
            handleServerError(status);
            break;

          default:
            // Other errors - let the calling code handle them
            break;
        }
      } else if (error.code === 'ECONNABORTED') {
        // Timeout error
        handleTimeout();
      } else if (error.message === 'Network Error') {
        // Network error
        handleNetworkError();
      }

      return Promise.reject(error);
    }
  );
}

/**
 * Handle 401 Unauthorized errors
 * Redirects to login page
 */
function handleUnauthorized() {
  // Clear any stored auth tokens
  localStorage.removeItem('authToken');
  
  // Show toast notification
  toast.error('Your session has expired. Please log in again.');
  
  // Redirect to login after a short delay
  setTimeout(() => {
    window.location.href = '/login';
  }, 1500);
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
