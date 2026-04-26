/**
 * Formatting Utilities
 * 
 * This file contains utility functions for formatting data for display in the admin master tables.
 * 
 * Task 14.3: Create formatting utilities
 * Requirements: 2.8, 2.9, 17.1-17.12
 */

import { parseUtcTimestamp } from '../lib/dateTime';

/**
 * Format a date as "DD MMM YYYY, HH:mm UTC"
 * 
 * Examples:
 * - "2024-01-15T14:30:00Z" → "15 Jan 2024, 14:30 UTC"
 * - "2024-12-25T09:05:00Z" → "25 Dec 2024, 09:05 UTC"
 * - null → ""
 * - undefined → ""
 * - Invalid date → ""
 * 
 * @param value - Date value (Date object, ISO string, timestamp, etc.)
 * @param fallback - Fallback string if date is invalid (default: "")
 * @returns Formatted date string in UTC timezone
 */
export function formatDate(value: unknown, fallback: string = ''): string {
  const parsed = parseUtcTimestamp(value);
  
  if (!parsed) {
    return fallback;
  }

  // Format as "DD MMM YYYY, HH:mm UTC"
  return parsed.format('DD MMM YYYY, HH:mm') + ' UTC';
}

/**
 * Truncate text to a specified length with ellipsis
 * 
 * Examples:
 * - truncateText("Hello World", 5) → "Hello..."
 * - truncateText("Short", 10) → "Short"
 * - truncateText("", 10) → ""
 * - truncateText(null, 10) → ""
 * - truncateText("Exactly ten!", 10) → "Exactly te..."
 * 
 * @param text - Text to truncate
 * @param maxLength - Maximum length before truncation (default: 60)
 * @param ellipsis - Ellipsis string to append (default: "...")
 * @returns Truncated text with ellipsis if needed
 */
export function truncateText(
  text: string | null | undefined,
  maxLength: number = 60,
  ellipsis: string = '...'
): string {
  if (!text || typeof text !== 'string') {
    return '';
  }

  const trimmed = text.trim();
  
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return trimmed.slice(0, maxLength) + ellipsis;
}

/**
 * Format API error messages for user-friendly display
 * 
 * Handles various error formats:
 * - Axios errors with response data
 * - Error objects with message property
 * - String errors
 * - Unknown error types
 * 
 * Examples:
 * - { response: { data: { message: "Not found" } } } → "Not found"
 * - { response: { data: { error: { message: "Invalid" } } } } → "Invalid"
 * - { message: "Network error" } → "Network error"
 * - "Something went wrong" → "Something went wrong"
 * - null → "An unexpected error occurred"
 * 
 * @param error - Error object from API call
 * @param fallback - Fallback message for unknown errors
 * @returns User-friendly error message
 */
export function formatErrorMessage(
  error: unknown,
  fallback: string = 'An unexpected error occurred'
): string {
  // Handle null/undefined
  if (!error) {
    return fallback;
  }

  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  // Handle Error objects
  if (error instanceof Error) {
    return error.message || fallback;
  }

  // Handle axios error format
  if (typeof error === 'object' && error !== null) {
    const err = error as any;

    // Check for response.data.message (common API format)
    if (err.response?.data?.message) {
      return err.response.data.message;
    }

    // Check for response.data.error.message (nested error format)
    if (err.response?.data?.error?.message) {
      return err.response.data.error.message;
    }

    // Check for response.data.error (string error)
    if (typeof err.response?.data?.error === 'string') {
      return err.response.data.error;
    }

    // Check for message property
    if (err.message) {
      return err.message;
    }

    // Check for error property
    if (typeof err.error === 'string') {
      return err.error;
    }
  }

  return fallback;
}

/**
 * Format file size from bytes to human-readable format
 * 
 * Examples:
 * - formatFileSize(0) → "0 B"
 * - formatFileSize(1024) → "1.00 KB"
 * - formatFileSize(1536) → "1.50 KB"
 * - formatFileSize(1048576) → "1.00 MB"
 * - formatFileSize(5242880) → "5.00 MB"
 * - formatFileSize(1073741824) → "1.00 GB"
 * - formatFileSize(-1024) → "0 B"
 * - formatFileSize(null) → "0 B"
 * 
 * @param bytes - File size in bytes
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted file size string
 */
export function formatFileSize(
  bytes: number | null | undefined,
  decimals: number = 2
): string {
  // Handle invalid inputs
  if (!bytes || typeof bytes !== 'number' || bytes <= 0) {
    return '0 B';
  }

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  // Clamp to available size units
  const index = Math.min(i, sizes.length - 1);

  const value = bytes / Math.pow(k, index);
  
  return `${value.toFixed(decimals)} ${sizes[index]}`;
}

/**
 * Format duration from milliseconds to human-readable format
 * 
 * Examples:
 * - formatDuration(0) → "0ms"
 * - formatDuration(500) → "500ms"
 * - formatDuration(1000) → "1.00s"
 * - formatDuration(1500) → "1.50s"
 * - formatDuration(60000) → "1.00m"
 * - formatDuration(90000) → "1.50m"
 * - formatDuration(3600000) → "1.00h"
 * - formatDuration(null) → "0ms"
 * 
 * @param milliseconds - Duration in milliseconds
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted duration string
 */
export function formatDuration(
  milliseconds: number | null | undefined,
  decimals: number = 2
): string {
  // Handle invalid inputs
  if (!milliseconds || typeof milliseconds !== 'number' || milliseconds < 0) {
    return '0ms';
  }

  // Less than 1 second - show milliseconds
  if (milliseconds < 1000) {
    return `${Math.round(milliseconds)}ms`;
  }

  // Less than 1 minute - show seconds
  if (milliseconds < 60000) {
    const seconds = milliseconds / 1000;
    return `${seconds.toFixed(decimals)}s`;
  }

  // Less than 1 hour - show minutes
  if (milliseconds < 3600000) {
    const minutes = milliseconds / 60000;
    return `${minutes.toFixed(decimals)}m`;
  }

  // 1 hour or more - show hours
  const hours = milliseconds / 3600000;
  return `${hours.toFixed(decimals)}h`;
}

/**
 * Format utilities object
 * Provides a convenient namespace for all formatting operations
 */
export const formatUtils = {
  date: formatDate,
  truncate: truncateText,
  error: formatErrorMessage,
  fileSize: formatFileSize,
  duration: formatDuration,
};

export default formatUtils;
