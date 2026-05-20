/**
 * Axios Interceptors for Global Error Handling
 * 
 * NOTE: Error page redirects are now handled in config/axios.ts on the `api` instance.
 * This file only sets up a default timeout on the global axios instance for any
 * code that uses `axios` directly (not the `api` instance).
 * 
 * The `api` instance (config/axios.ts) has its own 120s timeout and error page redirects.
 */

import axios, { AxiosError } from 'axios';

/**
 * Setup axios interceptors for global error handling
 * Should be called once during app initialization
 * 
 * NOTE: This does NOT redirect to error pages - that's handled by the api instance.
 * This only sets a fallback timeout for direct axios usage.
 */
export function setupAxiosInterceptors() {
  // Request interceptor - set timeout only for direct axios usage
  axios.interceptors.request.use(
    (config) => {
      // Set default timeout to 30 seconds for direct axios calls
      if (!config.timeout) {
        config.timeout = 30000;
      }
      return config;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    }
  );
}

/**
 * Check if an error is a specific HTTP status code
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
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    if (error.response?.data?.error?.message) {
      return error.response.data.error.message;
    }
    if (error.response?.statusText) {
      return error.response.statusText;
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

export default setupAxiosInterceptors;
