/**
 * Master Data API Client
 * 
 * This file contains API client functions for master data CRUD operations.
 * All functions use axios for HTTP requests and include proper TypeScript types.
 * 
 * Task 12.1: Create API client functions for master data
 * Requirements: 2.1-2.9, 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10
 */

import api from '../config/axios';
import type {
  TableName,
  ParentTable,
  MasterDataRow,
  ParentOption,
  ResponseEnvelope,
  PaginatedResponse,
  BulkDeleteResult,
  ListQueryParams,
  CreateMasterDataRequest,
  UpdateMasterDataRequest,
  BulkDeleteRequest,
  MasterDataConfig,
  SuggestionApprovalRequest,
  ConfigUpdateRequest,
} from '../types/masterData';

/**
 * Fetch master data with pagination, search, sort, and filters
 * 
 * @param table - The table name (degrees, fields-of-study, industries, job-roles, skills)
 * @param params - Query parameters for pagination, search, sort, and filters
 * @param token - Authentication token from Clerk
 * @returns Paginated response with master data rows
 */
export async function fetchMasterData(
  table: TableName,
  params: ListQueryParams = {},
  token: string
): Promise<ResponseEnvelope<PaginatedResponse<MasterDataRow>>> {
  const response = await api.get(`/admin/master/${table}`, {
    params: {
      page: params.page || 1,
      limit: params.limit || 25,
      search: params.search || '',
      sort: params.sort || 'created_on',
      order: params.order || 'desc',
      ...(params.degree_id && { degree_id: params.degree_id }),
      ...(params.industry_id && { industry_id: params.industry_id }),
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
}

/**
 * Create a new master data record
 * 
 * @param table - The table name
 * @param data - The data for the new record
 * @param token - Authentication token from Clerk
 * @returns Response envelope with the created record
 */
export async function createMasterData(
  table: TableName,
  data: CreateMasterDataRequest,
  token: string
): Promise<ResponseEnvelope<MasterDataRow>> {
  const response = await api.post(`/admin/master/${table}`, data, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
}

/**
 * Update an existing master data record
 * 
 * @param table - The table name
 * @param id - The record ID to update
 * @param data - The updated data
 * @param token - Authentication token from Clerk
 * @returns Response envelope with the updated record
 */
export async function updateMasterData(
  table: TableName,
  id: number,
  data: UpdateMasterDataRequest,
  token: string
): Promise<ResponseEnvelope<MasterDataRow>> {
  const response = await api.put(`/admin/master/${table}/${id}`, data, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
}

/**
 * Delete a single master data record
 * 
 * @param table - The table name
 * @param id - The record ID to delete
 * @param token - Authentication token from Clerk
 * @returns Response envelope with void data
 */
export async function deleteMasterData(
  table: TableName,
  id: number,
  token: string
): Promise<ResponseEnvelope<void>> {
  const response = await api.delete(`/admin/master/${table}/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
}

/**
 * Delete multiple master data records in bulk
 * 
 * @param table - The table name
 * @param data - Object containing array of IDs to delete
 * @param token - Authentication token from Clerk
 * @returns Response envelope with bulk delete result
 */
export async function bulkDeleteMasterData(
  table: TableName,
  data: BulkDeleteRequest,
  token: string
): Promise<ResponseEnvelope<BulkDeleteResult>> {
  const ids = data.ids
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id));

  if (ids.length === 0) {
    throw new Error('No valid IDs provided for bulk delete');
  }

  const response = await api.post(`/admin/master/${table}/bulk`, { ids }, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
}

/**
 * Fetch parent options for dropdown selection
 * Used for fields-of-study (degrees) and job-roles (industries)
 * 
 * @param parentTable - The parent table name (degrees or industries)
 * @param token - Authentication token from Clerk
 * @returns Array of parent options with id, name, and slug
 */
export async function fetchParentOptions(
  parentTable: ParentTable,
  token: string
): Promise<ParentOption[]> {
  const response = await api.get(`/admin/master/${parentTable}`, {
    params: {
      page: 1,
      limit: 100, // Max limit enforced by backend validation
      sort: 'name',
      order: 'asc',
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // Extract data from response envelope
  const envelope = response.data as ResponseEnvelope<PaginatedResponse<MasterDataRow>>;
  
  if (!envelope.success || !envelope.data) {
    return [];
  }

  // Map to ParentOption format
  return envelope.data.data.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
  }));
}

// ============================================================================
// Suggestions & Config Operations
// ============================================================================

export async function fetchMasterDataConfig(
  table: TableName,
  token: string
): Promise<ResponseEnvelope<MasterDataConfig>> {
  const response = await api.get(`/admin/master/${table}/config`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

export async function fetchUserMasterDataConfig(
  table: TableName,
  token: string
): Promise<ResponseEnvelope<MasterDataConfig>> {
  const response = await api.get(`/user/master/${table}/config`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

export async function updateMasterDataConfig(
  table: TableName,
  data: ConfigUpdateRequest,
  token: string
): Promise<ResponseEnvelope<MasterDataConfig>> {
  const response = await api.put(`/admin/master/${table}/config`, data, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

export async function fetchPendingSuggestions(
  table: TableName,
  token: string
): Promise<ResponseEnvelope<MasterDataRow[]>> {
  const response = await api.get(`/admin/master/${table}/suggestions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

export async function approveSuggestion(
  table: TableName,
  id: number,
  data: SuggestionApprovalRequest,
  token: string
): Promise<ResponseEnvelope<MasterDataRow>> {
  const response = await api.put(`/admin/master/${table}/suggestions/${id}/approve`, data, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

export async function rejectSuggestion(
  table: TableName,
  id: number,
  token: string
): Promise<ResponseEnvelope<void>> {
  const response = await api.put(`/admin/master/${table}/suggestions/${id}/reject`, {}, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

/**
 * Master Data API object
 * Provides a convenient namespace for all master data operations
 */
export const masterDataApi = {
  fetch: fetchMasterData,
  create: createMasterData,
  update: updateMasterData,
  delete: deleteMasterData,
  bulkDelete: bulkDeleteMasterData,
  fetchParentOptions,
  fetchConfig: fetchMasterDataConfig,
  fetchUserConfig: fetchUserMasterDataConfig,
  updateConfig: updateMasterDataConfig,
  fetchPendingSuggestions,
  approveSuggestion,
  rejectSuggestion,
};

export default masterDataApi;
