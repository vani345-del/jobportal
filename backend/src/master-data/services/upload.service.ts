import { Injectable, BadRequestException, Logger, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { randomUUID } from 'crypto';
import { TableName, MasterDataService } from './master-data.service';
import {
  RowError,
  RowWarning,
  PreviewRow,
  ValidationResult,
  InsertResult,
} from '../interfaces';
import {
  Degree,
  FieldOfStudy,
  Industry,
  JobRole,
  Skill,
} from '../entities';

/**
 * Parsed row interface from CSV/Excel
 */
export interface ParsedRow {
  name?: string;
  slug?: string;
  description?: string;
  degree_name?: string;
  industry_name?: string;
  category?: string;
}

/**
 * Validated row interface (after server validation)
 */
export interface ValidatedRow {
  row: number;
  name: string;
  slug: string;
  description: string | null;
  degree_id?: number;
  industry_id?: number;
  category?: string;
}

/**
 * Session data interface
 */
interface SessionData {
  validatedRows: ValidatedRow[];
  tableName: TableName;
  timestamp: Date;
  expiresAt: Date;
}

/**
 * UploadService
 *
 * Service for handling bulk CSV/Excel upload operations including:
 * - File parsing (CSV and Excel)
 * - Client-side validation (column headers, row data)
 * - Server-side validation (slug uniqueness, parent resolution)
 * - Session management for validated data
 * - Batch insert with transactions
 *
 * @requirements 9.6-9.14, 10.1-10.15, 11.1-11.13
 */
@Injectable()
export class UploadService implements OnModuleDestroy {
  private readonly logger = new Logger(UploadService.name);

  /**
   * In-memory session storage
   * Key: session token (UUID v4)
   * Value: session data with validated rows and expiration
   * 
   * Note: For production with multiple instances, replace with Redis
   */
  private readonly sessionStore = new Map<string, SessionData>();

  /**
   * Session TTL in seconds (10 minutes)
   */
  private readonly SESSION_TTL = 600;

  /**
   * Interval ID for session cleanup
   * Stored so it can be cleared on module destroy
   */
  private cleanupIntervalId?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Degree)
    private readonly degreeRepo: Repository<Degree>,
    @InjectRepository(FieldOfStudy)
    private readonly fieldOfStudyRepo: Repository<FieldOfStudy>,
    @InjectRepository(Industry)
    private readonly industryRepo: Repository<Industry>,
    @InjectRepository(JobRole)
    private readonly jobRoleRepo: Repository<JobRole>,
    @InjectRepository(Skill)
    private readonly skillRepo: Repository<Skill>,
    private readonly masterDataService: MasterDataService,
  ) {
    // Start cleanup interval for expired sessions (every 5 minutes)
    this.startSessionCleanup();
  }

  /**
   * Inject AuditLogService for logging bulk insert operations
   * Using setter injection to avoid circular dependency issues
   */
  private auditLogService?: any;

  /**
   * Get required columns for a table
   */
  private getRequiredColumns(table: TableName): string[] {
    const baseColumns = ['name'];

    if (table === 'fields-of-study') {
      return [...baseColumns, 'degree_name'];
    }

    if (table === 'job-roles') {
      return [...baseColumns, 'industry_name'];
    }

    return baseColumns;
  }

  /**
   * Get all expected columns for a table (required + optional)
   */
  private getExpectedColumns(table: TableName): string[] {
    if (table === 'skills') {
      // Skills table doesn't have description column
      return ['name', 'slug', 'category'];
    }

    const columns = ['name', 'slug', 'description'];

    if (table === 'fields-of-study') {
      columns.push('degree_name');
    } else if (table === 'job-roles') {
      columns.push('industry_name');
    }

    return columns;
  }

  /**
   * Validate column headers
   *
   * Checks that all required columns are present in the file.
   * Returns array of missing column names.
   *
   * @param headers - Array of column headers from file
   * @param table - Table name
   * @returns Array of missing required column names
   *
   * @requirements 9.6, 9.7
   */
  validateColumnHeaders(headers: string[], table: TableName): string[] {
    const requiredColumns = this.getRequiredColumns(table);
    const normalizedHeaders = headers.map((h) =>
      h.toLowerCase().trim(),
    );

    const missingColumns: string[] = [];

    for (const required of requiredColumns) {
      if (!normalizedHeaders.includes(required.toLowerCase())) {
        missingColumns.push(required);
      }
    }

    return missingColumns;
  }

  /**
   * Get unknown columns (columns not in expected list)
   *
   * @param headers - Array of column headers from file
   * @param table - Table name
   * @returns Array of unknown column names
   *
   * @requirements 9.8
   */
  getUnknownColumns(headers: string[], table: TableName): string[] {
    const expectedColumns = this.getExpectedColumns(table);
    const normalizedHeaders = headers.map((h) =>
      h.toLowerCase().trim(),
    );
    const normalizedExpected = expectedColumns.map((c) => c.toLowerCase());

    return headers.filter(
      (header, index) =>
        !normalizedExpected.includes(normalizedHeaders[index]),
    );
  }

  /**
   * Validate individual row data
   *
   * Performs client-side validation on a single row:
   * - Name is required and within length limits
   * - Slug format is valid (if provided)
   * - Description length is within limits
   *
   * @param row - Parsed row data
   * @param rowNumber - Row number (1-indexed)
   * @param table - Table name
   * @returns Array of validation errors for this row
   *
   * @requirements 9.9
   */
  validateRow(
    row: ParsedRow,
    rowNumber: number,
    table: TableName,
  ): RowError[] {
    const errors: RowError[] = [];

    // Validate name (required, 2-200 characters)
    if (!row.name || row.name.trim() === '') {
      errors.push({
        row: rowNumber,
        field: 'name',
        value: row.name || '',
        error: 'Name is required',
      });
    } else if (row.name.length < 2) {
      errors.push({
        row: rowNumber,
        field: 'name',
        value: row.name,
        error: 'Name must be at least 2 characters',
      });
    } else if (row.name.length > 200) {
      errors.push({
        row: rowNumber,
        field: 'name',
        value: row.name,
        error: 'Name exceeds 200 characters',
      });
    }

    // Slug format validation is handled server-side when needed

    // Validate description length (if provided)
    if (row.description && row.description.length > 500) {
      errors.push({
        row: rowNumber,
        field: 'description',
        value: row.description,
        error: 'Description exceeds 500 characters',
      });
    }

    // Validate parent field for child tables
    if (table === 'fields-of-study') {
      if (!row.degree_name || row.degree_name.trim() === '') {
        errors.push({
          row: rowNumber,
          field: 'degree_name',
          value: row.degree_name || '',
          error: 'Degree name is required',
        });
      }
    }

    if (table === 'job-roles') {
      if (!row.industry_name || row.industry_name.trim() === '') {
        errors.push({
          row: rowNumber,
          field: 'industry_name',
          value: row.industry_name || '',
          error: 'Industry name is required',
        });
      }
    }

    return errors;
  }

  /**
   * Detect duplicate slugs within the file
   *
   * Checks for duplicate slugs across all rows in the file.
   * Auto-generates slugs for empty slug fields before checking.
   *
   * @param rows - Array of parsed rows
   * @returns Array of errors for duplicate slugs
   *
   * @requirements 9.9
   */
  detectDuplicateSlugs(rows: ParsedRow[]): RowError[] {
    const errors: RowError[] = [];
    const slugMap = new Map<string, number[]>(); // slug -> array of row numbers

    // Build slug map
    rows.forEach((row, index) => {
      const rowNumber = index + 1;

      // Generate slug if not provided
      let slug = row.slug?.toLowerCase().trim();
      if (!slug && row.name) {
        slug = this.generateSlug(row.name);
      }

      if (slug) {
        if (!slugMap.has(slug)) {
          slugMap.set(slug, []);
        }
        slugMap.get(slug)!.push(rowNumber);
      }
    });

    // Find duplicates
    slugMap.forEach((rowNumbers, slug) => {
      if (rowNumbers.length > 1) {
        // Mark all occurrences after the first as errors
        for (let i = 1; i < rowNumbers.length; i++) {
          const rowNumber = rowNumbers[i];
          const row = rows[rowNumber - 1];

          errors.push({
            row: rowNumber,
            field: 'slug',
            value: slug,
            error: `Duplicate slug in file (first occurrence at row ${rowNumbers[0]})`,
          });
        }
      }
    });

    return errors;
  }

  /**
   * Generate slug from name
   *
   * Converts name to URL-safe slug format:
   * - Lowercase
   * - Spaces replaced with hyphens
   * - Only alphanumeric and hyphens
   * - No leading/trailing hyphens
   *
   * @param name - Name to generate slug from
   * @returns Generated slug
   *
   * @requirements 16.7
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Validate all rows in the file (client-side validation)
   *
   * Performs comprehensive client-side validation:
   * 1. Validates each row individually
   * 2. Returns all validation errors
   *
   * Note: Slug validation removed - system auto-generates slugs from names
   *
   * @param rows - Array of parsed rows
   * @param table - Table name
   * @returns Array of all validation errors
   *
   * @requirements 9.6-9.14
   */
  validateRows(rows: ParsedRow[], table: TableName): RowError[] {
    const errors: RowError[] = [];

    // Validate each row individually
    rows.forEach((row, index) => {
      const rowNumber = index + 1;
      const rowErrors = this.validateRow(row, rowNumber, table);
      errors.push(...rowErrors);
    });

    // Duplicate slug detection removed - system handles this automatically

    return errors;
  }

  /**
   * Validate file row count
   *
   * @param rowCount - Number of rows in file
   * @returns Error message if row count exceeds limit, null otherwise
   *
   * @requirements 9.10
   */
  validateRowCount(rowCount: number): string | null {
    const MAX_ROWS = 5000;

    if (rowCount > MAX_ROWS) {
      return `File has ${rowCount} rows. Maximum allowed per upload is ${MAX_ROWS}. Please split the file.`;
    }

    return null;
  }

  // ============================================================================
  // Server-Side Validation (Task 6.3)
  // ============================================================================

  /**
   * Get the appropriate repository for a table name
   */
  private getRepository(table: TableName): Repository<any> {
    switch (table) {
      case 'degrees':
        return this.degreeRepo;
      case 'fields-of-study':
        return this.fieldOfStudyRepo;
      case 'industries':
        return this.industryRepo;
      case 'job-roles':
        return this.jobRoleRepo;
      case 'skills':
        return this.skillRepo;
      default:
        throw new BadRequestException(`Invalid table name: ${table}`);
    }
  }

  /**
  * Server-side validation with database checks (OPTIMIZED for large uploads)
  *
  * Performs comprehensive server-side validation:
  * 1. Resolves parent names to IDs for child tables
  * 2. Detects duplicate names within the upload (errors)
  * 3. Detects name duplicates in the database (errors) - BATCH QUERY
  * 4. Uses provided slug or auto-generates from name
  * 5. Validates slug uniqueness (errors on duplicates) - BATCH QUERY
   *
   * @param table - Table name
   * @param rows - Array of parsed rows (already passed client validation)
   * @returns Validation result with errors, warnings, and preview
   *
   * @requirements 10.1-10.15
   */
  async validateRowsServer(
    table: TableName,
    rows: ParsedRow[],
  ): Promise<{
    errors: RowError[];
    warnings: RowWarning[];
    validatedRows: ValidatedRow[];
  }> {
    const errors: RowError[] = [];
    const warnings: RowWarning[] = [];
    const validatedRows: ValidatedRow[] = [];

    this.logger.log(`Starting server validation for ${rows.length} rows`);

    // OPTIMIZATION: Collect all names and slugs first for batch queries
    const allNames = new Set<string>();
    const allSlugs = new Set<string>();
    const rowDataMap = new Map<number, { name: string; slug: string; originalRow: ParsedRow }>();

    // First pass: generate slugs and collect data
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 1;

      if (!row.name || row.name.trim() === '') {
        continue;
      }

      const name = row.name.trim();
      let slug = row.slug?.toLowerCase().trim();
      if (!slug) {
        slug = this.generateSlug(name);
      }

      allNames.add(name.toLowerCase());
      allSlugs.add(slug);
      rowDataMap.set(rowNumber, { name, slug, originalRow: row });
    }

    this.logger.log(`Batch checking ${allNames.size} unique names and ${allSlugs.size} unique slugs`);

    // OPTIMIZATION: Batch query for existing names
    const repository = this.getRepository(table);
    const existingNames = new Set<string>();
    if (allNames.size > 0) {
      const existingRecords = await repository
        .createQueryBuilder('entity')
        .select('LOWER(entity.name)', 'name')
        .where('LOWER(entity.name) IN (:...names)', { names: Array.from(allNames) })
        .getRawMany();

      existingRecords.forEach(record => {
        existingNames.add(record.name.toLowerCase());
      });
      this.logger.log(`Found ${existingNames.size} existing names in database`);
    }

    // OPTIMIZATION: Batch query for existing slugs
    const existingSlugs = new Set<string>();
    if (allSlugs.size > 0) {
      const existingSlugRecords = await repository
        .createQueryBuilder('entity')
        .select('entity.slug', 'slug')
        .where('entity.slug IN (:...slugs)', { slugs: Array.from(allSlugs) })
        .getRawMany();

      existingSlugRecords.forEach(record => {
        existingSlugs.add(record.slug.toLowerCase());
      });
      this.logger.log(`Found ${existingSlugs.size} existing slugs in database`);
    }

    // OPTIMIZATION: Resolve all parent IDs at once for child tables
    const parentIdMap = new Map<string, number>();
    if (table === 'fields-of-study' || table === 'job-roles') {
      const parentNames = new Set<string>();
      rows.forEach(row => {
        const parentField = table === 'fields-of-study' ? 'degree_name' : 'industry_name';
        if (row[parentField]) {
          parentNames.add(row[parentField].trim().toLowerCase());
        }
      });

      if (parentNames.size > 0) {
        const parentTable = table === 'fields-of-study' ? 'degrees' : 'industries';
        const parentRepo = this.getRepository(parentTable as TableName);
        const parents = await parentRepo
          .createQueryBuilder('entity')
          .select(['entity.id', 'entity.name'])
          .where('LOWER(entity.name) IN (:...names)', { names: Array.from(parentNames) })
          .getMany();

        parents.forEach(parent => {
          parentIdMap.set(parent.name.toLowerCase(), parent.id);
        });
        this.logger.log(`Resolved ${parentIdMap.size} parent IDs`);
      }
    }

    // Second pass: validate each row using cached data
    const acceptedNames = new Map<string, number>();
    const acceptedSlugs = new Map<string, number>();

    for (const [rowNumber, data] of rowDataMap.entries()) {
      const { name, slug, originalRow } = data;
      let hasError = false;

      // 1. Resolve parent ID for child tables
      let parentId: number | null | undefined;
      if (table === 'fields-of-study' && originalRow.degree_name) {
        const parentKey = originalRow.degree_name.trim().toLowerCase();
        parentId = parentIdMap.get(parentKey);
        if (parentId === undefined) {
          errors.push({
            row: rowNumber,
            field: 'degree_name',
            value: originalRow.degree_name,
            error: `Degree '${originalRow.degree_name}' not found in system`,
          });
          hasError = true;
        }
      } else if (table === 'job-roles' && originalRow.industry_name) {
        const parentKey = originalRow.industry_name.trim().toLowerCase();
        parentId = parentIdMap.get(parentKey);
        if (parentId === undefined) {
          errors.push({
            row: rowNumber,
            field: 'industry_name',
            value: originalRow.industry_name,
            error: `Industry '${originalRow.industry_name}' not found in system`,
          });
          hasError = true;
        }
      }

      if (hasError) {
        continue;
      }

      const normalizedName = name.toLowerCase();

      // 2. Detect duplicate names within the upload (error)
      const existingNameRow = acceptedNames.get(normalizedName);
      if (existingNameRow) {
        errors.push({
          row: rowNumber,
          field: 'name',
          value: name,
          error: `Duplicate name in file (first occurrence at row ${existingNameRow})`,
        });
        continue;
      }
      acceptedNames.set(normalizedName, rowNumber);

      // 3. Check for name duplicates in database (warning, not error)
      if (existingNames.has(normalizedName)) {
        warnings.push({
          row: rowNumber,
          field: 'name',
          value: name,
          warning: 'Name already exists in system - will be skipped',
        });
        continue;
      }

      // 4. Slug is already generated in first pass

      if (!slug) {
        errors.push({
          row: rowNumber,
          field: 'slug',
          value: originalRow.slug || '',
          error: 'Slug could not be generated from name',
        });
        continue;
      }

      // 5. Detect duplicate slugs within the upload (error)
      const existingSlugRow = acceptedSlugs.get(slug);
      if (existingSlugRow) {
        errors.push({
          row: rowNumber,
          field: 'slug',
          value: slug,
          error: `Duplicate slug in file (first occurrence at row ${existingSlugRow})`,
        });
        continue;
      }
      acceptedSlugs.set(slug, rowNumber);

      // 6. Check slug uniqueness in database (warning, not error)
      if (existingSlugs.has(slug)) {
        warnings.push({
          row: rowNumber,
          field: 'slug',
          value: slug,
          warning: 'Slug already exists in system - will be skipped',
        });
        continue;
      }

      const validatedRow: ValidatedRow = {
        row: rowNumber,
        name: name,
        slug,
        description: table === 'skills' ? null : (originalRow.description?.trim() || null),
      };

      // Add parent ID for child tables
      if (table === 'fields-of-study' && parentId !== undefined && parentId !== null) {
        validatedRow.degree_id = parentId;
      } else if (table === 'job-roles' && parentId !== undefined && parentId !== null) {
        validatedRow.industry_id = parentId;
      }

      // Add category for skills table
      if (table === 'skills' && originalRow.category) {
        validatedRow.category = originalRow.category.trim();
      }

      validatedRows.push(validatedRow);
    }

    this.logger.log(`Validation complete: ${validatedRows.length} valid, ${errors.length} errors`);

    return { errors, warnings, validatedRows };
  }

  /**
   * Resolve parent name to ID
   *
   * Looks up parent record by name (case-insensitive) and returns its ID.
   *
   * @param parentTable - Parent table name ('degrees' or 'industries')
   * @param parentName - Parent name to resolve
   * @returns Parent ID or null if not found
   *
   * @requirements 10.5, 10.6
   */
  private async resolveParentId(
    parentTable: 'degrees' | 'industries',
    parentName: string,
  ): Promise<number | null> {
    return this.masterDataService.resolveParentId(parentTable, parentName);
  }

  /**
   * Check if a name already exists in the database
   *
   * Used to generate warnings for duplicate names (not errors).
   *
   * @param table - Table name
   * @param name - Name to check
   * @returns True if name exists, false otherwise
   *
   * @requirements 10.7
   */
  private async checkNameExists(
    table: TableName,
    name: string,
  ): Promise<boolean> {
    const repository = this.getRepository(table);

    const count = await repository.count({
      where: { name: ILike(name.trim()) },
    });

    return count > 0;
  }

  // ============================================================================
  // Session Management (Task 6.4)
  // ============================================================================

  /**
   * Generate cryptographically secure session token
   *
   * Uses Node.js crypto.randomUUID() to generate a UUID v4 token.
   *
   * @returns Session token (UUID v4)
   *
   * @requirements 10.15, 11.3
   */
  generateSessionToken(): string {
    return randomUUID();
  }

  /**
   * Store validated data in session cache
   *
   * Stores validated rows with a 10-minute TTL. The session can be retrieved
   * later using the session token for batch insert confirmation.
   *
   * @param sessionToken - Unique session identifier (UUID v4)
   * @param validatedRows - Array of validated rows ready for insertion
   * @param tableName - Table name for the upload
   *
   * @requirements 10.15, 11.3
   */
  async storeSession(
    sessionToken: string,
    validatedRows: ValidatedRow[],
    tableName: TableName,
  ): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.SESSION_TTL * 1000);

    const sessionData: SessionData = {
      validatedRows,
      tableName,
      timestamp: now,
      expiresAt,
    };

    this.sessionStore.set(sessionToken, sessionData);

    this.logger.log(
      `Session stored: ${sessionToken} (${validatedRows.length} rows, expires at ${expiresAt.toISOString()})`,
    );
  }

  /**
   * Retrieve validated data from session cache
   *
   * Retrieves validated rows using the session token. Returns null if the
   * session is expired or doesn't exist.
   *
   * @param sessionToken - Unique session identifier
   * @returns Validated rows or null if session expired/not found
   *
   * @requirements 11.2, 11.3
   */
  async getSession(sessionToken: string): Promise<ValidatedRow[] | null> {
    const sessionData = this.sessionStore.get(sessionToken);

    if (!sessionData) {
      this.logger.warn(`Session not found: ${sessionToken}`);
      return null;
    }

    // Check if session is expired
    const now = new Date();
    if (now > sessionData.expiresAt) {
      this.logger.warn(
        `Session expired: ${sessionToken} (expired at ${sessionData.expiresAt.toISOString()})`,
      );
      // Clean up expired session
      this.sessionStore.delete(sessionToken);
      return null;
    }

    this.logger.log(
      `Session retrieved: ${sessionToken} (${sessionData.validatedRows.length} rows)`,
    );

    return sessionData.validatedRows;
  }

  /**
   * Delete session data from cache
   *
   * Removes session data after successful batch insert or when explicitly
   * cleaning up.
   *
   * @param sessionToken - Unique session identifier
   *
   * @requirements 11.11
   */
  async deleteSession(sessionToken: string): Promise<void> {
    const deleted = this.sessionStore.delete(sessionToken);

    if (deleted) {
      this.logger.log(`Session deleted: ${sessionToken}`);
    } else {
      this.logger.warn(`Session not found for deletion: ${sessionToken}`);
    }
  }

  /**
   * Start automatic cleanup of expired sessions
   *
   * Runs every 5 minutes to remove expired sessions from memory.
   * This prevents memory leaks from abandoned upload sessions.
   *
   * @private
   */
  private startSessionCleanup(): void {
    const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes

    this.cleanupIntervalId = setInterval(() => {
      const now = new Date();
      let cleanedCount = 0;

      for (const [token, sessionData] of this.sessionStore.entries()) {
        if (now > sessionData.expiresAt) {
          this.sessionStore.delete(token);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        this.logger.log(`Cleaned up ${cleanedCount} expired sessions`);
      }
    }, CLEANUP_INTERVAL);

    this.logger.log('Session cleanup interval started (every 5 minutes)');
  }

  /**
   * Lifecycle hook: cleanup on module destroy
   *
   * Clears the session cleanup interval to prevent Jest from hanging
   * and to properly clean up resources when the module is destroyed.
   */
  onModuleDestroy(): void {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.logger.log('Session cleanup interval stopped');
    }
  }

  /**
   * Get session count (for monitoring/debugging)
   *
   * Returns the current number of active sessions in the store.
   *
   * @returns Number of active sessions
   */
  getSessionCount(): number {
    return this.sessionStore.size;
  }

  /**
   * Get session info (for monitoring/debugging)
   *
   * Returns information about a specific session without returning the data.
   *
   * @param sessionToken - Unique session identifier
   * @returns Session info or null if not found
   */
  getSessionInfo(sessionToken: string): {
    tableName: TableName;
    rowCount: number;
    timestamp: Date;
    expiresAt: Date;
    isExpired: boolean;
  } | null {
    const sessionData = this.sessionStore.get(sessionToken);

    if (!sessionData) {
      return null;
    }

    const now = new Date();
    const isExpired = now > sessionData.expiresAt;

    return {
      tableName: sessionData.tableName,
      rowCount: sessionData.validatedRows.length,
      timestamp: sessionData.timestamp,
      expiresAt: sessionData.expiresAt,
      isExpired,
    };
  }

  /**
   * Set audit log service (setter injection to avoid circular dependency)
   *
   * @param auditLogService - AuditLogService instance
   */
  setAuditLogService(auditLogService: any): void {
    this.auditLogService = auditLogService;
  }

  // ============================================================================
  // Template Generation (Task 6.6)
  // ============================================================================

  /**
   * Generate CSV template for bulk upload
   *
   * Generates a CSV template file with:
   * 1. Correct column headers for the table type
   * 2. For child tables, uses parent name column (degree_name, industry_name) not ID
   * 3. One example data row showing expected format
   * 4. Proper CSV escaping for special characters
   *
   * @param table - Table name
   * @returns CSV string with headers and example row
   *
   * @requirements 8.1-8.8
   */
  generateTemplate(table: TableName): string {
    const lines: string[] = [];

    // Define columns based on table type
    let columns: string[];
    let exampleRow: string[];

    switch (table) {
      case 'degrees':
        columns = ['name', 'slug', 'description'];
        exampleRow = [
          'Bachelor of Science',
          'bachelor-of-science',
          'Undergraduate degree in science fields',
        ];
        break;

      case 'fields-of-study':
        columns = ['name', 'slug', 'description', 'degree_name'];
        exampleRow = [
          'Computer Science',
          'computer-science',
          'Study of computation and information processing',
          'Bachelor of Science',
        ];
        break;

      case 'industries':
        columns = ['name', 'slug', 'description'];
        exampleRow = [
          'Technology',
          'technology',
          'Software, hardware, and IT services',
        ];
        break;

      case 'job-roles':
        columns = ['name', 'slug', 'description', 'industry_name'];
        exampleRow = [
          'Software Engineer',
          'software-engineer',
          'Designs and develops software applications',
          'Technology',
        ];
        break;

      case 'skills':
        columns = ['name', 'slug', 'category'];
        exampleRow = [
          'JavaScript',
          'javascript',
          'Programming Language',
        ];
        break;

      default:
        throw new BadRequestException(`Invalid table name: ${table}`);
    }

    // Add header row
    lines.push(this.escapeCsvRow(columns));

    // Add example row
    lines.push(this.escapeCsvRow(exampleRow));

    // Join with newlines and return
    return lines.join('\n');
  }

  /**
   * Escape a CSV row with proper quoting
   *
   * Escapes special characters in CSV format:
   * - Fields containing commas, quotes, or newlines are wrapped in double quotes
   * - Double quotes within fields are escaped as two double quotes
   *
   * @param fields - Array of field values
   * @returns CSV-formatted row string
   *
   * @private
   */
  private escapeCsvRow(fields: string[]): string {
    return fields
      .map((field) => {
        // If field contains comma, quote, or newline, wrap in quotes
        if (field.includes(',') || field.includes('"') || field.includes('\n')) {
          // Escape quotes by doubling them
          const escaped = field.replace(/"/g, '""');
          return `"${escaped}"`;
        }
        return field;
      })
      .join(',');
  }

  // ============================================================================
  // Batch Insert Logic (Task 6.5)
  // ============================================================================

  /**
   * Batch insert validated rows with transactional safety
   *
   * Inserts validated rows in batches with the following behavior:
   * 1. Splits rows into batches of configurable size (default 500)
   * 2. Each batch is inserted in a database transaction
   * 3. If a batch fails, rollback that batch and continue with next batch
   * 4. Returns summary with inserted count, failed count, and failed row details
   * 5. Creates audit log entry for the bulk insert operation
   *
   * @param table - Table name
   * @param rows - Array of validated rows ready for insertion
   * @param adminUserId - ID of admin performing the operation
   * @param batchSize - Number of rows per batch (default 500)
   * @returns Insert result with counts and failed row details
   *
   * @requirements 11.1-11.13
   */
  async batchInsert(
    table: TableName,
    rows: ValidatedRow[],
    adminUserId: number,
    batchSize: number = 500,
  ): Promise<InsertResult> {
    const repository = this.getRepository(table);
    const result: InsertResult = {
      inserted: 0,
      failed: 0,
      failedRows: [],
    };

    // Split rows into batches
    const batches: ValidatedRow[][] = [];
    for (let i = 0; i < rows.length; i += batchSize) {
      batches.push(rows.slice(i, i + batchSize));
    }

    this.logger.log(
      `Starting batch insert: ${rows.length} rows in ${batches.length} batches (batch size: ${batchSize})`,
    );

    // Process each batch
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      const batchNumber = batchIndex + 1;

      this.logger.log(
        `Processing batch ${batchNumber}/${batches.length} (${batch.length} rows)`,
      );

      const normalizedSlugs = batch.map((row) => row.slug.trim().toLowerCase());
      const normalizedNames = batch.map((row) => row.name.trim().toLowerCase());

      const existing = await repository
        .createQueryBuilder('entity')
        .select(['entity.slug', 'entity.name'])
        .where('entity.slug IN (:...slugs)', { slugs: normalizedSlugs })
        .orWhere('LOWER(entity.name) IN (:...names)', { names: normalizedNames })
        .getMany();

      const existingSlugSet = new Set(
        existing.map((row) => String(row.slug).trim().toLowerCase()),
      );
      const existingNameSet = new Set(
        existing.map((row) => String(row.name).trim().toLowerCase()),
      );

      const batchSlugSet = new Set<string>();
      const batchNameSet = new Set<string>();
      const uniqueRows: ValidatedRow[] = [];
      const batchFailures: Array<{ row: number; error: string }> = [];

      for (const row of batch) {
        const normalizedSlug = row.slug.trim().toLowerCase();
        const normalizedName = row.name.trim().toLowerCase();

        if (existingSlugSet.has(normalizedSlug)) {
          batchFailures.push({
            row: row.row,
            error: 'Slug already exists in system',
          });
          continue;
        }

        if (existingNameSet.has(normalizedName)) {
          batchFailures.push({
            row: row.row,
            error: 'Name already exists in system',
          });
          continue;
        }

        if (batchSlugSet.has(normalizedSlug)) {
          batchFailures.push({
            row: row.row,
            error: 'Duplicate slug in upload batch',
          });
          continue;
        }

        if (batchNameSet.has(normalizedName)) {
          batchFailures.push({
            row: row.row,
            error: 'Duplicate name in upload batch',
          });
          continue;
        }

        batchSlugSet.add(normalizedSlug);
        batchNameSet.add(normalizedName);
        uniqueRows.push(row);
      }

      if (batchFailures.length > 0) {
        result.failed += batchFailures.length;
        result.failedRows.push(...batchFailures);
      }

      if (uniqueRows.length === 0) {
        this.logger.warn(
          `Batch ${batchNumber} skipped (no unique rows after validation)`,
        );
        continue;
      }

      try {
        // Use transaction for each batch
        await repository.manager.transaction(async (transactionalEntityManager) => {
          const entities = uniqueRows.map((row) => {
            const entity: any = {
              name: row.name,
              slug: row.slug,
            };

            // Add description for tables that have it (not skills)
            if (table !== 'skills') {
              entity.description = row.description;
            }

            // Add parent ID for child tables
            if (table === 'fields-of-study' && row.degree_id !== undefined) {
              entity.degree_id = row.degree_id;
            } else if (table === 'job-roles' && row.industry_id !== undefined) {
              entity.industry_id = row.industry_id;
            }

            // Add category for skills table
            if (table === 'skills' && row.category !== undefined) {
              entity.category = row.category;
            }

            return entity;
          });

          // Insert all entities in this batch
          await transactionalEntityManager
            .createQueryBuilder()
            .insert()
            .into(repository.target)
            .values(entities)
            .execute();

          // If we reach here, the batch succeeded
          result.inserted += uniqueRows.length;
          this.logger.log(
            `Batch ${batchNumber} inserted successfully (${uniqueRows.length} rows)`,
          );
        });
      } catch (error) {
        // Batch failed - rollback is automatic, log and continue
        result.failed += uniqueRows.length;

        this.logger.error(
          `Batch ${batchNumber} failed: ${error.message}`,
          error.stack,
        );

        // Add failed rows to result
        uniqueRows.forEach((row) => {
          result.failedRows.push({
            row: row.row,
            error: error.message || 'Unknown error during batch insert',
          });
        });
      }
    }

    this.logger.log(
      `Batch insert completed: ${result.inserted} inserted, ${result.failed} failed`,
    );

    // Create audit log entry if audit log service is available
    if (this.auditLogService) {
      try {
        await this.auditLogService.logBulkInsert(
          adminUserId,
          table,
          result.inserted,
          result.failed,
          'batch-insert', // session token placeholder
        );
      } catch (error) {
        // Log error but don't fail the operation
        this.logger.error(
          `Failed to create audit log: ${error.message}`,
          error.stack,
        );
      }
    }

    return result;
  }
}
