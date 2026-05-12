/**
 * Error Context Utilities
 * 
 * This module provides utilities for storing, retrieving, and managing error context
 * in sessionStorage. Error context is used to preserve error information when navigating
 * to error pages, enabling debugging and providing context for error display.
 * 
 * The error context is stored in sessionStorage with the key 'error-context' and is
 * automatically cleared when users navigate away from error pages.
 */

import type { ErrorContext } from '../types/error.types';

/**
 * Storage key for error context in sessionStorage
 */
const ERROR_CONTEXT_KEY = 'error-context';

/**
 * Determines if the application is running in development mode
 */
const isDevelopment = import.meta.env.DEV;

/**
 * Store error context in sessionStorage
 * 
 * Serializes the error context object to JSON and stores it in sessionStorage.
 * This allows error information to persist across navigation to error pages.
 * 
 * **Validates: Requirements 4.7, 11.1, 11.2, 11.3, 11.4**
 * 
 * @param context - The error context to store
 * 
 * @example
 * ```typescript
 * setErrorContext({
 *   statusCode: 404,
 *   message: 'Not found',
 *   requestUrl: '/api/users/123',
 *   timestamp: Date.now()
 * });
 * ```
 */
export function setErrorContext(context: ErrorContext): void {
  try {
    const serialized = JSON.stringify(context);
    sessionStorage.setItem(ERROR_CONTEXT_KEY, serialized);
  } catch (error) {
    // Silently fail if sessionStorage is not available or quota exceeded
    if (isDevelopment) {
      console.error('Failed to store error context:', error);
    }
  }
}

/**
 * Retrieve error context from sessionStorage
 * 
 * Deserializes and returns the error context stored in sessionStorage.
 * Returns null if no context exists or if deserialization fails.
 * Validates the structure of the retrieved context to ensure data integrity.
 * 
 * **Validates: Requirements 4.7, 11.1, 11.2, 11.3, 11.4**
 * 
 * @returns The stored error context, or null if none exists
 * 
 * @example
 * ```typescript
 * const context = getErrorContext();
 * if (context) {
 *   console.log(`Error ${context.statusCode}: ${context.message}`);
 * }
 * ```
 */
export function getErrorContext(): ErrorContext | null {
  try {
    const serialized = sessionStorage.getItem(ERROR_CONTEXT_KEY);
    if (!serialized) {
      return null;
    }
    
    const context = JSON.parse(serialized) as ErrorContext;
    
    // Validate the structure to ensure data integrity
    if (
      typeof context.statusCode === 'number' &&
      typeof context.message === 'string' &&
      typeof context.requestUrl === 'string' &&
      typeof context.timestamp === 'number'
    ) {
      return context;
    }
    
    return null;
  } catch (error) {
    // Return null if sessionStorage is not available or JSON parsing fails
    if (isDevelopment) {
      console.error('Failed to retrieve error context:', error);
    }
    return null;
  }
}

/**
 * Clear error context from sessionStorage
 * 
 * Removes the error context from sessionStorage. This should be called when
 * users navigate away from error pages to prevent stale error information
 * from persisting.
 * 
 * **Validates: Requirements 4.7, 11.1, 11.2, 11.3, 11.4**
 * 
 * @example
 * ```typescript
 * // Clear error context before navigating away
 * clearErrorContext();
 * window.location.href = '/dashboard';
 * ```
 */
export function clearErrorContext(): void {
  try {
    sessionStorage.removeItem(ERROR_CONTEXT_KEY);
  } catch (error) {
    // Silently fail if sessionStorage is not available
    if (isDevelopment) {
      console.error('Failed to clear error context:', error);
    }
  }
}

/**
 * Log error context for debugging purposes
 * 
 * In development mode, logs the full error context to the console for debugging.
 * In production mode, this function does nothing to avoid exposing sensitive
 * error information in the browser console.
 * 
 * **Validates: Requirements 11.5, 11.6**
 * 
 * @param context - The error context to log
 * 
 * @example
 * ```typescript
 * const context = {
 *   statusCode: 500,
 *   message: 'Internal server error',
 *   requestUrl: '/api/data',
 *   timestamp: Date.now()
 * };
 * logError(context); // Only logs in development mode
 * ```
 */
export function logError(context: ErrorContext): void {
  if (isDevelopment) {
    console.error('Error Context:', context);
  }
}
