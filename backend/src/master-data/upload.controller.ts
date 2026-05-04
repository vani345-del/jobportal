/**
 * Upload Controller
 *
 * REST API controller for bulk CSV/Excel upload operations.
 * Provides endpoints for:
 * - Template download
 * - File validation (dry-run)
 * - Batch insert confirmation
 * - Upload progress polling
 * - Error report download
 *
 * All endpoints require authentication via ClerkAuthGuard
 * and authorization via RolesGuard with SUPER_ADMIN or CONTENT_ADMIN roles.
 *
 * @requirements 8.1-8.8, 9.1-9.14, 10.1-10.15, 11.1-11.13
 */

import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Logger,
  HttpStatus,
  HttpCode,
  InternalServerErrorException,
  GoneException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { Multer } from 'multer';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UploadService, ParsedRow } from './services/upload.service';
import { TableName } from './services';
import { ConfirmInsertDto } from './dto';
import {
  ResponseEnvelope,
  ValidationResult,
  InsertResult,
  UploadStatusResponse,
} from './interfaces';

/**
 * Authenticated request interface with user info
 */
interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    [key: string]: any;
  };
}

/**
 * Multer file size limit: 5MB
 */
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes

/**
 * Multer configuration for file uploads
 */
const multerOptions = {
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (
    req: any,
    file: Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    // Accept only CSV and XLSX files
    const allowedMimeTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new BadRequestException({
          code: 'INVALID_FILE_FORMAT',
          message: 'Only .csv and .xlsx files are supported',
        }),
        false,
      );
    }
  },
};

@Controller('admin/master/:table/upload')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('super admin', 'content admin')
export class UploadController {
  private readonly logger = new Logger(UploadController.name);

  constructor(private readonly uploadService: UploadService) { }

  // ============================================================================
  // Upload Endpoints
  // ============================================================================

  /**
   * Download CSV template for bulk upload
   *
   * GET /admin/master/:table/upload/template
   *
   * Generates and downloads a CSV template file with:
   * - Correct column headers for the table type
   * - One example data row
   * - For child tables, uses parent name column (not ID)
   *
   * @param table - Table name (degrees, fields-of-study, industries, job-roles, skills)
   * @param response - Express response object for file download
   *
   * @requirements 8.1-8.8
   */
  @Get('template')
  async downloadTemplate(
    @Param('table') table: string,
    @Res() response: Response,
  ): Promise<void> {
    try {
      this.validateTableName(table);

      const csvContent = this.uploadService.generateTemplate(table as TableName);

      // Set headers for CSV download
      response.setHeader('Content-Type', 'text/csv');
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="${table}-template.csv"`,
      );

      response.send(csvContent);
    } catch (error) {
      this.logger.error(`Error generating template: ${error.message}`, error.stack);
      throw this.handleError(error);
    }
  }

  /**
   * Validate uploaded file (dry-run)
   *
   * POST /admin/master/:table/upload/validate
   *
  * Performs server-side validation on uploaded file:
  * 1. Resolves parent names to IDs for child tables
  * 2. Detects duplicate names within the upload (errors)
  * 3. Detects name duplicates in the database (errors)
  * 4. Auto-generates slugs for empty slug fields
  * 5. Validates slug uniqueness against database (errors on duplicates)
  * 6. Stores validated data in session cache with 10-minute TTL
  * 7. Returns validation result with errors, warnings, preview, and session token
   *
   * @param table - Table name
   * @param file - Uploaded CSV or XLSX file
   * @returns Validation result with session token
   *
   * @requirements 9.1-9.14, 10.1-10.15
   */
  @Post('validate')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  async validateFile(
    @Param('table') table: string,
    @UploadedFile() file: Multer.File,
  ): Promise<ResponseEnvelope<ValidationResult>> {
    try {
      this.validateTableName(table);

      if (!file) {
        throw new BadRequestException({
          code: 'NO_FILE',
          message: 'No file uploaded',
        });
      }

      this.logger.log(
        `Validating upload: ${file.originalname} (${file.size} bytes, ${file.mimetype})`,
      );

      // Parse file based on MIME type
      const rows = await this.parseFile(file);

      this.logger.log(`Parsed ${rows.length} rows from file`);

      // Trim all string values in parsed rows to handle trailing spaces
      const trimmedRows = rows.map(row => {
        const trimmed: ParsedRow = {};
        for (const key in row) {
          if (row.hasOwnProperty(key)) {
            const value = row[key];
            trimmed[key] = typeof value === 'string' ? value.trim() : value;
          }
        }
        return trimmed;
      });

      // Log first few rows for debugging
      if (trimmedRows.length > 0) {
        const sampleRows = trimmedRows.slice(0, 5);
        sampleRows.forEach((row, idx) => {
          const slugInfo = row.slug
            ? `slug="${row.slug}" (chars: ${Array.from(row.slug).map(c => c.charCodeAt(0)).join(',')})`
            : 'slug=<empty>';
          this.logger.debug(
            `Row ${idx + 1}: name="${row.name}" ${slugInfo} category="${row.category || ''}"`,
          );
        });
      }

      // Validate row count
      const rowCountError = this.uploadService.validateRowCount(trimmedRows.length);
      if (rowCountError) {
        throw new BadRequestException({
          code: 'TOO_MANY_ROWS',
          message: rowCountError,
        });
      }

      // Perform server-side validation
      const { errors, warnings, validatedRows } =
        await this.uploadService.validateRowsServer(table as TableName, trimmedRows);

      this.logger.log(
        `Validation complete: ${validatedRows.length} valid, ${errors.length} errors, ${warnings.length} warnings`,
      );

      // Generate session token and store validated data
      const sessionToken = this.uploadService.generateSessionToken();
      await this.uploadService.storeSession(
        sessionToken,
        validatedRows,
        table as TableName,
      );

      // Prepare preview (first 10 valid rows)
      const preview = validatedRows.slice(0, 10).map((row) => ({
        row: row.row,
        name: row.name,
        slug: row.slug,
        description: row.description,
        ...(row.degree_id && { degree_id: row.degree_id }),
        ...(row.industry_id && { industry_id: row.industry_id }),
        ...(row.category && { category: row.category }),
      }));

      const result: ValidationResult = {
        totalRows: rows.length,
        validRows: validatedRows.length,
        errorRows: errors,
        warningRows: warnings,
        preview,
        sessionToken,
      };

      return {
        success: true,
        data: result,
        message: 'Validation complete',
      };
    } catch (error) {
      this.logger.error(`Error validating file: ${error.message}`, error.stack);
      throw this.handleError(error);
    }
  }

  /**
   * Confirm and insert validated data
   *
   * POST /admin/master/:table/upload/confirm
   *
   * Retrieves validated data from session cache and performs batch insert:
   * 1. Validates session token is not expired
   * 2. Retrieves validated rows from session
   * 3. Inserts records in batches of 500 rows per transaction
   * 4. Each batch uses a transaction (all-or-nothing per batch)
   * 5. Failed batches are logged but don't block other batches
   * 6. Creates audit log entry for bulk insert
   * 7. Deletes session data after completion
   *
   * @param table - Table name
   * @param dto - Confirmation data with session token
   * @param request - Authenticated request with user info
   * @returns Insert result with counts and failed row details
   *
   * @requirements 11.1-11.13
   */
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  async confirmInsert(
    @Param('table') table: string,
    @Body() dto: ConfirmInsertDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<InsertResult>> {
    try {
      this.validateTableName(table);

      this.logger.log(`Confirming insert for session: ${dto.sessionToken}`);

      // Retrieve validated data from session
      const validatedRows = await this.uploadService.getSession(dto.sessionToken);

      if (!validatedRows) {
        throw new GoneException({
          code: 'SESSION_EXPIRED',
          message: 'Upload session has expired. Please start over.',
        });
      }

      this.logger.log(`Retrieved ${validatedRows.length} rows from session`);

      // Get admin user ID
      const adminUserId = parseInt(request.user.userId, 10);

      // Perform batch insert
      const result = await this.uploadService.batchInsert(
        table as TableName,
        validatedRows,
        adminUserId,
        500, // batch size
      );

      // Delete session data
      await this.uploadService.deleteSession(dto.sessionToken);

      // Determine response message and status
      const message =
        result.failed === 0
          ? `${result.inserted} records inserted successfully`
          : `${result.inserted} inserted, ${result.failed} failed`;

      return {
        success: true,
        data: result,
        message,
      };
    } catch (error) {
      this.logger.error(`Error confirming insert: ${error.message}`, error.stack);
      throw this.handleError(error);
    }
  }

  /**
   * Get upload job status (for progress polling)
   *
   * GET /admin/master/:table/upload/status/:jobId
   *
   * Returns the current status and progress of an upload job.
   * This endpoint is used for polling during long-running uploads.
   *
   * Note: Currently returns session info. For production with async jobs,
   * this should query a job queue (e.g., Bull, BullMQ).
   *
   * @param table - Table name
   * @param jobId - Job ID or session token
   * @returns Upload status with progress percentage
   *
   * @requirements 11.12
   */
  @Get('status/:jobId')
  async getStatus(
    @Param('table') table: string,
    @Param('jobId') jobId: string,
  ): Promise<ResponseEnvelope<UploadStatusResponse>> {
    try {
      this.validateTableName(table);

      // Get session info
      const sessionInfo = this.uploadService.getSessionInfo(jobId);

      if (!sessionInfo) {
        throw new BadRequestException({
          code: 'JOB_NOT_FOUND',
          message: 'Upload job not found',
        });
      }

      // Determine status based on session state
      let status: UploadStatusResponse['status'];
      let progress: number;
      let message: string;

      if (sessionInfo.isExpired) {
        status = 'failed';
        progress = 0;
        message = 'Session expired';
      } else {
        // Session is still valid, assume validating
        status = 'validating';
        progress = 100; // Validation is complete if session exists
        message = 'Validation complete, ready for confirmation';
      }

      const response: UploadStatusResponse = {
        status,
        progress,
        message,
      };

      return {
        success: true,
        data: response,
      };
    } catch (error) {
      this.logger.error(`Error getting status: ${error.message}`, error.stack);
      throw this.handleError(error);
    }
  }

  /**
   * Download error report CSV
   *
   * GET /admin/master/:table/upload/error-report/:sessionToken
   *
   * Generates and downloads a CSV file containing all validation errors
   * from a previous upload validation. The CSV includes:
   * - Row number
   * - Field name
   * - Field value
   * - Error message
   *
   * @param table - Table name
   * @param sessionToken - Session token from validation step
   * @param response - Express response object for file download
   *
   * @requirements 10.11
   */
  @Get('error-report/:sessionToken')
  async downloadErrorReport(
    @Param('table') table: string,
    @Param('sessionToken') sessionToken: string,
    @Res() response: Response,
  ): Promise<void> {
    try {
      this.validateTableName(table);

      // Note: In a full implementation, error details would be stored
      // in the session or a separate cache. For now, we return a placeholder.
      // The frontend should store errors from the validation response.

      this.logger.warn(
        `Error report requested for session ${sessionToken}, but errors are not stored server-side`,
      );

      // Generate a simple CSV with headers
      const csvContent = 'row,field,value,error\n';

      response.setHeader('Content-Type', 'text/csv');
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="${table}-errors-${sessionToken.substring(0, 8)}.csv"`,
      );

      response.send(csvContent);
    } catch (error) {
      this.logger.error(
        `Error generating error report: ${error.message}`,
        error.stack,
      );
      throw this.handleError(error);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Parse uploaded file based on MIME type
   *
   * Supports CSV and XLSX formats. Uses appropriate parser for each format.
   *
   * @param file - Uploaded file
   * @returns Array of parsed rows
   * @private
   */
  private async parseFile(file: Multer.File): Promise<ParsedRow[]> {
    const Papa = require('papaparse');

    if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel') {
      // Parse CSV
      const csvContent = file.buffer.toString('utf-8');
      const parseResult = Papa.parse(csvContent, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (header: string) => header.toLowerCase().trim(),
      });

      if (parseResult.errors.length > 0) {
        this.logger.error('CSV parsing errors:', parseResult.errors);
        throw new BadRequestException({
          code: 'PARSE_ERROR',
          message: 'Failed to parse CSV file',
        });
      }

      return parseResult.data as ParsedRow[];
    } else if (
      file.mimetype ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      // Parse XLSX
      const XLSX = require('xlsx');
      const workbook = XLSX.read(file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, {
        raw: false,
        defval: '',
      });

      // Normalize headers to lowercase
      const normalizedData = jsonData.map((row: any) => {
        const normalizedRow: any = {};
        for (const key in row) {
          normalizedRow[key.toLowerCase().trim()] = row[key];
        }
        return normalizedRow;
      });

      return normalizedData as ParsedRow[];
    } else {
      throw new BadRequestException({
        code: 'INVALID_FILE_FORMAT',
        message: 'Only .csv and .xlsx files are supported',
      });
    }
  }

  /**
   * Validate table name parameter
   *
   * @param table - Table name to validate
   * @throws BadRequestException if table name is invalid
   * @private
   */
  private validateTableName(table: string): void {
    const validTables = [
      'degrees',
      'fields-of-study',
      'industries',
      'job-roles',
      'skills',
    ];

    if (!validTables.includes(table)) {
      throw new BadRequestException({
        code: 'INVALID_TABLE',
        message: `Invalid table name. Must be one of: ${validTables.join(', ')}`,
      });
    }
  }

  /**
   * Handle errors and transform to appropriate HTTP exceptions
   *
   * @param error - Error object
   * @returns Never (always throws)
   * @private
   *
   * @requirements 14.1-14.12
   */
  private handleError(error: any): never {
    // Re-throw known HTTP exceptions
    if (
      error instanceof BadRequestException ||
      error instanceof GoneException ||
      error instanceof InternalServerErrorException
    ) {
      throw error;
    }

    // Handle file size errors
    if (error.code === 'LIMIT_FILE_SIZE') {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: 'File size exceeds 5MB limit',
      });
    }

    // Generic error
    this.logger.error(`Unexpected error: ${error.message}`, error.stack);
    throw new InternalServerErrorException({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    });
  }
}
