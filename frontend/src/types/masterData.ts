/**
 * TypeScript types for Master Data Management feature
 * 
 * This file contains all type definitions for the admin master data tables feature,
 * matching the backend DTOs and interfaces from backend/src/master-data/interfaces/
 */

// ============================================================================
// Core Data Types
// ============================================================================

/**
 * Master data row interface
 * Represents a single row from any master data table
 * Matches backend MasterDataDto
 */
export interface MasterDataRow {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  degree_id?: number;
  degree_name?: string;
  industry_id?: number;
  industry_name?: string;
  category?: string;
  status: string;
  submitted_by?: number | null;
  submitted_by_name?: string;
  reference_link?: string | null;
  created_on: Date | string;
}

export interface MasterDataConfig {
  allowUserSuggestions: boolean;
}

/**
 * Table name type
 * Represents the master data tables
 */
export type TableName = 'degrees' | 'fields-of-study' | 'industries' | 'job-roles' | 'skills' | 'countries';

/**
 * Parent table type
 * Represents tables that can be parents (degrees, industries)
 */
export type ParentTable = 'degrees' | 'industries';

// ============================================================================
// Table Configuration Types
// ============================================================================

/**
 * Column configuration interface
 * Defines how a column should be displayed in the table
 */
export interface ColumnConfig {
  key: string;
  label: string;
  sortable: boolean;
  width?: string;
  formatter?: (value: any) => string;
}

/**
 * Table configuration interface
 * Defines the configuration for a master data table page
 */
export interface TableConfig {
  tableName: TableName;
  displayName: string;
  apiEndpoint: string;
  columns: ColumnConfig[];
  hasParent: boolean;
  parentTable?: ParentTable;
  parentLabel?: string;
  hasCategory: boolean;
  hasDescription: boolean;
  uploadEnabled: boolean;
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Generic response envelope for all API responses
 * Provides consistent structure across all endpoints
 * Matches backend ResponseEnvelope<T>
 */
export interface ResponseEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    field?: string;
  };
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Paginated response interface
 * Used for list endpoints with pagination
 * Matches backend PaginatedResponse<T>
 */
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * Bulk delete result interface
 * Returns counts and details of bulk delete operations
 * Matches backend BulkDeleteResult
 */
export interface BulkDeleteResult {
  deleted: number;
  failed: number;
  errors: Array<{
    id: number;
    reason: string;
  }>;
}

/**
 * Parent option interface
 * Used for dropdown selections (degrees, industries)
 * Matches backend ParentOption
 */
export interface ParentOption {
  id: number;
  name: string;
  slug: string;
}

// ============================================================================
// State Management Types
// ============================================================================

/**
 * Pagination state interface
 * Manages pagination state in the UI
 */
export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Filter state interface
 * Manages filter state in the UI
 */
export interface FilterState {
  search: string;
  sort: 'name' | 'id' | 'created_on';
  order: 'asc' | 'desc';
  degree_id?: number;
  industry_id?: number;
}

/**
 * Form errors interface
 * Manages validation errors in forms
 */
export interface FormErrors {
  name?: string;
  slug?: string;
  description?: string;
  degree_id?: string;
  industry_id?: string;
  category?: string;
}

/**
 * Master data form data interface
 * Represents form data for create/update operations
 */
export interface MasterDataFormData {
  name: string;
  slug: string;
  description?: string;
  degree_id?: number;
  industry_id?: number;
  category?: string;
}

// ============================================================================
// Bulk Upload Types
// ============================================================================

/**
 * Row error interface
 * Represents a validation error for a specific row and field
 * Matches backend RowError
 */
export interface RowError {
  row: number;
  field: string;
  value: string;
  error: string;
}

/**
 * Row warning interface
 * Represents a validation warning for a specific row and field
 * Matches backend RowWarning
 */
export interface RowWarning {
  row: number;
  field: string;
  value: string;
  warning: string;
}

/**
 * Preview row interface
 * Represents a validated row ready for insertion
 * Matches backend PreviewRow
 */
export interface PreviewRow {
  row: number;
  name: string;
  slug: string;
  description: string | null;
  degree_id?: number;
  industry_id?: number;
  category?: string;
}

/**
 * Validation result interface for bulk upload
 * Returns validation errors, warnings, and preview data
 * Matches backend ValidationResult
 */
export interface ValidationResult {
  totalRows: number;
  validRows: number;
  errorRows: RowError[];
  warningRows: RowWarning[];
  preview: PreviewRow[];
  sessionToken: string;
}

/**
 * Insert result interface
 * Returns counts and details of bulk insert operations
 * Matches backend InsertResult
 */
export interface InsertResult {
  inserted: number;
  failed: number;
  failedRows: Array<{
    row: number;
    error: string;
  }>;
}

/**
 * Upload status response interface
 * Used for polling upload progress
 * Matches backend UploadStatusResponse
 */
export interface UploadStatusResponse {
  status: 'validating' | 'inserting' | 'completed' | 'failed';
  progress: number;
  message: string;
}

/**
 * Validation summary interface
 * Summary of validation results for display
 */
export interface ValidationSummary {
  totalRows: number;
  validRows: number;
  errorRows: number;
  warningRows: number;
}

/**
 * Parsed row interface
 * Represents a row parsed from CSV/Excel file
 */
export interface ParsedRow {
  row: number;
  name?: string;
  slug?: string;
  description?: string;
  degree_name?: string;
  industry_name?: string;
  category?: string;
  [key: string]: any; // Allow additional columns
}

// ============================================================================
// Request Types
// ============================================================================

/**
 * List query parameters interface
 * Used for fetching paginated, filtered, and sorted data
 * Matches backend ListQueryDto
 */
export interface ListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: 'name' | 'id' | 'created_on';
  order?: 'asc' | 'desc';
  degree_id?: number;
  industry_id?: number;
}

/**
 * Create master data request interface
 * Used for creating new master data records
 * Matches backend CreateMasterDataDto
 */
export interface CreateMasterDataRequest {
  name: string;
  slug: string;
  description?: string;
  degree_id?: number;
  industry_id?: number;
  category?: string;
}

/**
 * Update master data request interface
 * Used for updating existing master data records
 * Matches backend UpdateMasterDataDto
 */
export interface UpdateMasterDataRequest {
  name?: string;
  slug?: string;
  description?: string;
  degree_id?: number;
  industry_id?: number;
  category?: string;
}

/**
 * Bulk delete request interface
 * Used for deleting multiple records
 * Matches backend BulkDeleteDto
 */
export interface BulkDeleteRequest {
  ids: number[];
}

/**
 * Confirm insert request interface
 * Used for confirming bulk upload insertion
 * Matches backend ConfirmInsertDto
 */
export interface ConfirmInsertRequest {
  sessionToken: string;
}

// ============================================================================
// Error Code Types
// ============================================================================

/**
 * Error code type
 * Represents specific error codes returned by the API
 */
export type ErrorCode =
  | 'DUPLICATE_SLUG'
  | 'FK_CONSTRAINT'
  | 'PARENT_NOT_FOUND'
  | 'FILE_TOO_LARGE'
  | 'SESSION_EXPIRED'
  | 'INVALID_FILE_FORMAT'
  | 'INVALID_TABLE'
  | 'RECORD_NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INTERNAL_ERROR';
