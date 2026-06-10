/**
 * Generic response envelope for all API responses
 * Provides consistent structure across all endpoints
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
 * Master data DTO for API responses
 * Includes all fields from master data tables
 */
export interface MasterDataDto {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  degree_id?: number;
  degree_name?: string;
  industry_id?: number;
  industry_name?: string;
  category?: string;
  status?: string;
  submitted_by?: number | null;
  submitted_by_name?: string;
  reference_link?: string | null;
  created_on: Date;
}

/**
 * Paginated response interface
 * Used for list endpoints with pagination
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
 * Validation result interface for bulk upload
 * Returns validation errors, warnings, and preview data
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
 * Row error interface
 * Represents a validation error for a specific row and field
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
 * Insert result interface
 * Returns counts and details of bulk insert operations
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
 */
export interface UploadStatusResponse {
  status: 'validating' | 'inserting' | 'completed' | 'failed';
  progress: number;
  message: string;
}

/**
 * Parent option interface
 * Used for dropdown selections (degrees, industries)
 */
export interface ParentOption {
  id: number;
  name: string;
  slug: string;
}
