/**
 * Master Data Upload API Client
 * 
 * This file contains API client functions for bulk upload operations.
 * Handles template download, file validation, insert confirmation, status polling, and error reports.
 * 
 * Task 12.2: Create API client functions for bulk upload
 * Requirements: 8.1-8.8, 9.1-9.14, 10.1-10.15, 11.1-11.13
 */

import api from '../config/axios';
import type {
  TableName,
  ValidationResult,
  InsertResult,
  UploadStatusResponse,
  ConfirmInsertRequest,
} from '../types/masterData';

/**
 * Download CSV template for bulk upload
 * 
 * @param table - The table name
 * @param token - Authentication token from Clerk
 * @returns Blob containing the CSV template file
 */
export async function downloadTemplate(
  table: TableName,
  token: string
): Promise<Blob> {
  const response = await api.get(`/admin/master/${table}/upload/template`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    responseType: 'blob',
  });
  return response.data;
}

/**
 * Validate uploaded file (dry-run validation)
 * Performs server-side validation without inserting data
 * 
 * @param table - The table name
 * @param file - The file to validate (CSV or XLSX)
 * @param token - Authentication token from Clerk
 * @returns Validation result with errors, warnings, preview, and session token
 */
export async function validateUpload(
  table: TableName,
  file: File,
  token: string
): Promise<ValidationResult> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post(
    `/admin/master/${table}/upload/validate`,
    formData,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data',
      },
    }
  );
  
  // Backend returns ResponseEnvelope<ValidationResult>
  // Extract the data property
  return response.data.data || response.data;
}

/**
 * Confirm and insert validated data
 * Uses session token from validation step to insert data in batches
 * 
 * @param table - The table name
 * @param data - Object containing the session token
 * @param token - Authentication token from Clerk
 * @returns Insert result with counts of inserted and failed rows
 */
export async function confirmInsert(
  table: TableName,
  data: ConfirmInsertRequest,
  token: string
): Promise<InsertResult> {
  const response = await api.post(
    `/admin/master/${table}/upload/confirm`,
    data,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  
  // Backend returns ResponseEnvelope<InsertResult>
  // Extract the data property
  return response.data.data || response.data;
}

/**
 * Get upload job status (for progress polling)
 * Used for large uploads to track insertion progress
 * 
 * @param table - The table name
 * @param jobId - The job ID returned from confirm insert
 * @param token - Authentication token from Clerk
 * @returns Upload status with progress percentage and message
 */
export async function getUploadStatus(
  table: TableName,
  jobId: string,
  token: string
): Promise<UploadStatusResponse> {
  const response = await api.get(
    `/admin/master/${table}/upload/status/${jobId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
}

/**
 * Download error report CSV
 * Generates a CSV file containing all rows that failed validation
 * 
 * @param table - The table name
 * @param sessionToken - The session token from validation step
 * @param token - Authentication token from Clerk
 * @returns Blob containing the error report CSV file
 */
export async function downloadErrorReport(
  table: TableName,
  sessionToken: string,
  token: string
): Promise<Blob> {
  const response = await api.get(
    `/admin/master/${table}/upload/error-report/${sessionToken}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      responseType: 'blob',
    }
  );
  return response.data;
}

/**
 * Helper function to trigger file download in browser
 * 
 * @param blob - The blob data to download
 * @param filename - The filename for the downloaded file
 */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

/**
 * Master Data Upload API object
 * Provides a convenient namespace for all upload operations
 */
export const masterDataUploadApi = {
  downloadTemplate,
  validateUpload,
  confirmInsert,
  getUploadStatus,
  downloadErrorReport,
  triggerDownload,
};

export default masterDataUploadApi;
