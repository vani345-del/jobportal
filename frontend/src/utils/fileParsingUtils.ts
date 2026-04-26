/**
 * File Parsing Utilities
 * 
 * Reusable utilities for parsing and validating CSV/Excel files for bulk upload.
 * Extracted from useUpload hook for better separation of concerns and testability.
 * 
 * Task 14.2: Create CSV/Excel parsing utilities
 * Requirements: 9.2-9.14
 */

import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  ParsedRow,
  RowError,
  RowWarning,
  TableConfig,
} from '../types/masterData';

// ============================================================================
// Constants
// ============================================================================

/**
 * Maximum file size for uploads (5MB)
 */
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Maximum number of rows per upload
 */
export const MAX_ROWS = 5000;

/**
 * Supported file extensions
 */
export const VALID_EXTENSIONS = ['.csv', '.xlsx', '.xls'];

// ============================================================================
// File Validation
// ============================================================================

/**
 * Validate file size
 * 
 * @param file - The file to validate
 * @throws Error if file size exceeds limit
 * 
 * Requirement 9.2: Validate file size does not exceed 5MB
 */
export function validateFileSize(file: File): void {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('File size exceeds 5MB limit');
  }
}

/**
 * Validate file format
 * 
 * @param file - The file to validate
 * @returns The file extension
 * @throws Error if file format is not supported
 * 
 * Requirement 9.4: Validate file format is .csv or .xlsx
 */
export function validateFileFormat(file: File): string {
  const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
  
  if (!VALID_EXTENSIONS.includes(fileExtension)) {
    throw new Error('Only .csv and .xlsx files are supported');
  }
  
  return fileExtension;
}

// ============================================================================
// File Parsing
// ============================================================================

/**
 * Parse CSV file using papaparse
 * 
 * @param file - The CSV file to parse
 * @returns Promise resolving to array of parsed rows
 * 
 * Requirement 9.5: Parse CSV files using papaparse
 */
export function parseCSVFile(file: File): Promise<ParsedRow[]> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.toLowerCase().trim(),
      complete: (results) => {
        const rows = results.data.map((row: any, index: number) => ({
          row: index + 2, // +2 because row 1 is header, and we're 0-indexed
          ...row,
        }));
        resolve(rows as ParsedRow[]);
      },
      error: (error) => {
        reject(new Error(`Failed to parse CSV: ${error.message}`));
      },
    });
  });
}

/**
 * Parse Excel file using xlsx
 * 
 * @param file - The Excel file to parse
 * @returns Promise resolving to array of parsed rows
 * 
 * Requirement 9.5: Parse Excel files using xlsx
 */
export async function parseExcelFile(file: File): Promise<ParsedRow[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
  
  if (jsonData.length === 0) {
    throw new Error('Excel file is empty');
  }
  
  // Extract headers and rows
  const headers = (jsonData[0] as string[]).map(h => String(h).toLowerCase().trim());
  const dataRows = jsonData.slice(1) as any[][];
  
  const parsedRows = dataRows.map((row, index) => {
    const rowObj: ParsedRow = { row: index + 2 };
    headers.forEach((header, colIndex) => {
      rowObj[header] = row[colIndex] !== undefined ? String(row[colIndex]).trim() : '';
    });
    return rowObj;
  });
  
  return parsedRows;
}

/**
 * Parse file (auto-detects CSV or Excel format)
 * 
 * @param file - The file to parse
 * @returns Promise resolving to array of parsed rows
 * @throws Error if file format is not supported or parsing fails
 * 
 * Requirements: 9.2-9.5
 */
export async function parseFile(file: File): Promise<ParsedRow[]> {
  // Validate file size
  validateFileSize(file);
  
  // Validate and get file format
  const fileExtension = validateFileFormat(file);
  
  // Parse based on format
  if (fileExtension === '.csv') {
    return parseCSVFile(file);
  } else {
    return parseExcelFile(file);
  }
}

// ============================================================================
// Column Validation
// ============================================================================

/**
 * Validate required columns are present
 * 
 * @param headers - Array of column headers from the file
 * @param tableConfig - Table configuration
 * @returns Object with missing and unknown columns
 * 
 * Requirement 9.6: Validate all required column headers are present
 */
export function validateColumns(
  headers: string[],
  tableConfig: TableConfig
): { missingColumns: string[]; unknownColumns: string[] } {
  const normalizedHeaders = headers.map(h => h.toLowerCase().trim());
  
  // Required columns
  const requiredColumns = ['name'];
  
  // Optional columns
  const optionalColumns = ['slug', 'description'];
  
  // Add parent column for child tables
  if (tableConfig.hasParent) {
    if (tableConfig.parentTable === 'degrees') {
      requiredColumns.push('degree_name');
    } else if (tableConfig.parentTable === 'industries') {
      requiredColumns.push('industry_name');
    }
  }
  
  // Add category for skills table
  if (tableConfig.hasCategory) {
    optionalColumns.push('category');
  }
  
  const allValidColumns = [...requiredColumns, ...optionalColumns];
  
  // Check for missing required columns
  const missingColumns = requiredColumns.filter(
    col => !normalizedHeaders.includes(col.toLowerCase())
  );
  
  // Check for unknown columns
  const unknownColumns = normalizedHeaders.filter(
    header => !allValidColumns.some(col => col.toLowerCase() === header)
  );
  
  return { missingColumns, unknownColumns };
}

// ============================================================================
// Row Validation
// ============================================================================

/**
 * Validate a single row
 * 
 * @param row - The parsed row to validate
 * @param rowIndex - The row number (for error reporting)
 * @param tableConfig - Table configuration
 * @param slugsInFile - Set of slugs already seen in the file (for duplicate detection)
 * @returns Object with errors and warnings for the row
 * 
 * Requirements: 9.9-9.14
 */
export function validateRow(
  row: ParsedRow,
  rowIndex: number,
  tableConfig: TableConfig,
  slugsInFile: Set<string>
): { errors: RowError[]; warnings: RowWarning[] } {
  const errors: RowError[] = [];
  const warnings: RowWarning[] = [];
  
  // Validate name (required)
  if (!row.name || row.name.trim() === '') {
    errors.push({
      row: rowIndex,
      field: 'name',
      value: row.name || '',
      error: 'Name is required',
    });
  } else if (row.name.length > 200) {
    errors.push({
      row: rowIndex,
      field: 'name',
      value: row.name,
      error: 'Name exceeds 200 characters',
    });
  }
  
  // Validate slug (optional, but if provided must be valid format)
  if (row.slug && row.slug.trim() !== '') {
    const slugPattern = /^[a-z0-9-]+$/;
    if (!slugPattern.test(row.slug)) {
      errors.push({
        row: rowIndex,
        field: 'slug',
        value: row.slug,
        error: 'Slug must contain only lowercase letters, numbers, and hyphens',
      });
    }
    
    // Check for duplicate slugs within file
    if (slugsInFile.has(row.slug)) {
      errors.push({
        row: rowIndex,
        field: 'slug',
        value: row.slug,
        error: 'Duplicate slug within file',
      });
    } else {
      slugsInFile.add(row.slug);
    }
  }
  
  // Validate description (optional, max 500 chars)
  if (row.description && row.description.length > 500) {
    errors.push({
      row: rowIndex,
      field: 'description',
      value: row.description,
      error: 'Description exceeds 500 characters',
    });
  }
  
  // Validate parent field for child tables
  if (tableConfig.hasParent) {
    const parentField = tableConfig.parentTable === 'degrees' ? 'degree_name' : 'industry_name';
    const parentValue = row[parentField];
    
    if (!parentValue || parentValue.trim() === '') {
      errors.push({
        row: rowIndex,
        field: parentField,
        value: parentValue || '',
        error: `${tableConfig.parentLabel} is required`,
      });
    }
  }
  
  return { errors, warnings };
}

/**
 * Validate all rows in the file
 * 
 * @param rows - Array of parsed rows
 * @param tableConfig - Table configuration
 * @returns Object with all errors and warnings
 * 
 * Requirements: 9.9-9.14
 */
export function validateRows(
  rows: ParsedRow[],
  tableConfig: TableConfig
): { errors: RowError[]; warnings: RowWarning[] } {
  const errors: RowError[] = [];
  const warnings: RowWarning[] = [];
  const slugsInFile = new Set<string>();
  
  // Validate row count
  if (rows.length > MAX_ROWS) {
    throw new Error(
      `File has ${rows.length} rows. Maximum allowed per upload is 5,000. Please split the file.`
    );
  }
  
  // Validate each row
  rows.forEach((row) => {
    const validation = validateRow(row, row.row, tableConfig, slugsInFile);
    errors.push(...validation.errors);
    warnings.push(...validation.warnings);
  });
  
  return { errors, warnings };
}

// ============================================================================
// Client-Side Validation (Complete Flow)
// ============================================================================

/**
 * Client validation result interface
 */
export interface ClientValidationResult {
  errors: RowError[];
  warnings: RowWarning[];
  summary: {
    totalRows: number;
    validRows: number;
    errorRows: number;
    warningRows: number;
  };
}

/**
 * Perform complete client-side validation
 * 
 * This is the main function that orchestrates the entire client-side validation flow:
 * 1. Parse the file
 * 2. Validate columns
 * 3. Validate rows
 * 4. Generate summary
 * 
 * @param file - The file to validate
 * @param tableConfig - Table configuration
 * @returns Promise resolving to validation result
 * 
 * Requirements: 9.2-9.14
 */
export async function validateFileClientSide(
  file: File,
  tableConfig: TableConfig
): Promise<ClientValidationResult> {
  // Parse file
  const parsedRows = await parseFile(file);
  
  // Validate columns
  const headers = Object.keys(parsedRows[0] || {}).filter(key => key !== 'row');
  const { missingColumns, unknownColumns } = validateColumns(headers, tableConfig);
  
  if (missingColumns.length > 0) {
    throw new Error(
      `Missing required columns: ${missingColumns.join(', ')}`
    );
  }
  
  // Initialize warnings for unknown columns
  const warnings: RowWarning[] = [];
  if (unknownColumns.length > 0) {
    warnings.push({
      row: 1,
      field: 'columns',
      value: unknownColumns.join(', '),
      warning: `Unknown columns will be ignored: ${unknownColumns.join(', ')}`,
    });
  }
  
  // Validate rows
  const { errors, warnings: rowWarnings } = validateRows(parsedRows, tableConfig);
  warnings.push(...rowWarnings);
  
  // Calculate summary
  const errorRowNumbers = new Set(errors.map(e => e.row));
  const summary = {
    totalRows: parsedRows.length,
    validRows: parsedRows.length - errorRowNumbers.size,
    errorRows: errorRowNumbers.size,
    warningRows: warnings.length,
  };
  
  return { errors, warnings, summary };
}
