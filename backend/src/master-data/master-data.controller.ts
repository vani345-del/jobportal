/**
 * Master Data Controller
 *
 * REST API controller for managing master data tables.
 * Provides endpoints for:
 * - CRUD operations on all 5 master data tables
 * - Bulk delete operations
 * - Parent options retrieval for dropdowns
 *
 * All endpoints require authentication via ClerkAuthGuard
 * and authorization via RolesGuard with SUPER_ADMIN or CONTENT_ADMIN roles.
 *
 * @requirements 2.1-2.9, 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10, 12.1-12.7
 */

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { MasterDataService, TableName } from './services';
import {
  ListQueryDto,
  CreateMasterDataDto,
  UpdateMasterDataDto,
  BulkDeleteDto,
} from './dto';
import {
  ResponseEnvelope,
  MasterDataDto,
  PaginatedResponse,
  BulkDeleteResult,
  ParentOption,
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

@Controller('admin/master')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('super admin', 'content admin')
export class MasterDataController {
  private readonly logger = new Logger(MasterDataController.name);

  constructor(private readonly masterDataService: MasterDataService) {}

  // ============================================================================
  // CRUD Endpoints
  // ============================================================================

  /**
   * List master data records with pagination, search, sort, and filters
   *
   * GET /admin/master/:table
   *
   * @param table - Table name (degrees, fields-of-study, industries, job-roles, skills)
   * @param query - Query parameters for pagination, search, sort
   * @returns Paginated list of records
   *
   * @requirements 2.1-2.9, 3.1-3.6
   */
  @Get(':table')
  async findAll(
    @Param('table') table: string,
    @Query() query: ListQueryDto,
  ): Promise<ResponseEnvelope<PaginatedResponse<MasterDataDto>>> {
    try {
      this.validateTableName(table);

      const result = await this.masterDataService.findAll(
        table as TableName,
        query,
      );

      return {
        success: true,
        data: result,
        meta: result.meta,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get pending suggestions for a table
   *
   * GET /admin/master/:table/suggestions
   *
   * @param table - Table name
   * @returns List of pending suggestions
   */
  @Get(':table/suggestions')
  async findSuggestions(
    @Param('table') table: string,
  ): Promise<ResponseEnvelope<MasterDataDto[]>> {
    try {
      this.validateTableName(table);

      const records = await this.masterDataService.findPendingSuggestions(
        table as TableName,
      );

      return {
        success: true,
        data: records,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get configuration for a table
   */
  @Get(':table/config')
  async getConfig(
    @Param('table') table: string,
  ): Promise<ResponseEnvelope<{ allowUserSuggestions: boolean }>> {
    try {
      this.validateTableName(table);
      const config = await this.masterDataService.getConfig(table as TableName);
      return { success: true, data: config };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Update configuration for a table
   */
  @Put(':table/config')
  async updateConfig(
    @Param('table') table: string,
    @Body() dto: { allowUserSuggestions: boolean },
  ): Promise<ResponseEnvelope<{ allowUserSuggestions: boolean }>> {
    try {
      this.validateTableName(table);
      const config = await this.masterDataService.updateConfig(table as TableName, dto.allowUserSuggestions);
      return { success: true, data: config };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Approve a pending suggestion
   */
  @Put(':table/suggestions/:id/approve')
  async approveSuggestion(
    @Param('table') table: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: any,
  ): Promise<ResponseEnvelope<MasterDataDto>> {
    try {
      this.validateTableName(table);
      const record = await this.masterDataService.approveSuggestion(table as TableName, id, dto);
      return { success: true, data: record };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Reject a pending suggestion
   */
  @Put(':table/suggestions/:id/reject')
  async rejectSuggestion(
    @Param('table') table: string,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseEnvelope<void>> {
    try {
      this.validateTableName(table);
      await this.masterDataService.rejectSuggestion(table as TableName, id);
      return { success: true };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Get a single master data record by ID
   *
   * GET /admin/master/:table/:id
   *
   * @param table - Table name
   * @param id - Record ID
   * @returns The record
   *
   * @requirements 5.1-5.7
   */
  @Get(':table/:id')
  async findOne(
    @Param('table') table: string,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseEnvelope<MasterDataDto>> {
    try {
      this.validateTableName(table);

      const record = await this.masterDataService.findById(
        table as TableName,
        id,
      );

      if (!record) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Record not found',
        });
      }

      return {
        success: true,
        data: record,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Create a new master data record
   *
   * POST /admin/master/:table
   *
   * @param table - Table name
   * @param dto - Creation data
   * @param request - Authenticated request with user info
   * @returns The created record
   *
   * @requirements 4.1-4.13
   */
  @Post(':table')
  async create(
    @Param('table') table: string,
    @Body() dto: CreateMasterDataDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<MasterDataDto>> {
    try {
      this.validateTableName(table);

      const adminUserId = parseInt(request.user.userId, 10);

      const record = await this.masterDataService.create(
        table as TableName,
        dto,
        adminUserId,
      );

      return {
        success: true,
        data: record,
        message: 'Created successfully',
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Update an existing master data record
   *
   * PUT /admin/master/:table/:id
   *
   * @param table - Table name
   * @param id - Record ID
   * @param dto - Update data
   * @param request - Authenticated request with user info
   * @returns The updated record
   *
   * @requirements 5.1-5.7
   */
  @Put(':table/:id')
  async update(
    @Param('table') table: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMasterDataDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<MasterDataDto>> {
    try {
      this.validateTableName(table);

      const adminUserId = parseInt(request.user.userId, 10);

      const record = await this.masterDataService.update(
        table as TableName,
        id,
        dto,
        adminUserId,
      );

      return {
        success: true,
        data: record,
        message: 'Updated successfully',
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Bulk delete master data records
   *
   * POST /admin/master/:table/bulk
   *
   * @param table - Table name
   * @param dto - Bulk delete data with array of IDs
   * @param request - Authenticated request with user info
   * @returns Bulk delete result with counts
   *
   * @requirements 7.1-7.10
   */
  @Post(':table/bulk')
  @HttpCode(HttpStatus.OK)
  async bulkDelete(
    @Param('table') table: string,
    @Body() dto: BulkDeleteDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<BulkDeleteResult>> {
    try {
      this.validateTableName(table);

      const adminUserId = parseInt(request.user.userId, 10);

      const result = await this.masterDataService.bulkDelete(
        table as TableName,
        dto.ids,
        adminUserId,
      );

      const message =
        result.failed === 0
          ? `${result.deleted} records deleted successfully`
          : `${result.deleted} deleted, ${result.failed} failed`;

      return {
        success: true,
        data: result,
        message,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  /**
   * Delete a master data record
   *
   * DELETE /admin/master/:table/:id
   *
   * @param table - Table name
   * @param id - Record ID
   * @param request - Authenticated request with user info
   * @returns Success response
   *
   * @requirements 6.1-6.6
   */
  @Delete(':table/:id')
  @HttpCode(HttpStatus.OK)
  async delete(
    @Param('table') table: string,
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<ResponseEnvelope<void>> {
    try {
      this.validateTableName(table);

      const adminUserId = parseInt(request.user.userId, 10);

      await this.masterDataService.delete(table as TableName, id, adminUserId);

      return {
        success: true,
        message: 'Deleted successfully',
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ============================================================================
  // Helper Endpoints
  // ============================================================================

  /**
   * Get parent options for dropdowns
   *
   * GET /admin/master/parents/:parentTable
   *
   * @param parentTable - Parent table name ('degrees' or 'industries')
   * @returns Array of parent options
   *
   * @requirements 4.4, 15.3
   */
  @Get('parents/:parentTable')
  async getParentOptions(
    @Param('parentTable') parentTable: string,
  ): Promise<ResponseEnvelope<ParentOption[]>> {
    try {
      if (parentTable !== 'degrees' && parentTable !== 'industries') {
        throw new BadRequestException({
          code: 'INVALID_PARENT_TABLE',
          message: 'Parent table must be degrees or industries',
        });
      }

      const options =
        await this.masterDataService.getParentOptions(parentTable);

      return {
        success: true,
        data: options,
      };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Validate table name parameter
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
   * Handle errors and transform to response envelope
   *
   * @requirements 14.1-14.12
   */
  private handleError(error: any): never {
    this.logger.error(
      `Error in MasterDataController: ${error.message}`,
      error.stack,
    );

    // Handle known error types
    if (error instanceof BadRequestException) {
      throw error;
    }

    if (error instanceof NotFoundException) {
      throw error;
    }

    if (error instanceof ConflictException) {
      throw error;
    }

    // Handle PostgreSQL errors
    if (error.code) {
      switch (error.code) {
        case '23505': // unique_violation
          throw new BadRequestException({
            code: 'DUPLICATE_SLUG',
            message: 'A record with this slug already exists',
            field: 'slug',
          });

        case '23503': // foreign_key_violation
          throw new ConflictException({
            code: 'FK_CONSTRAINT',
            message:
              'Cannot delete — this record is referenced by existing data',
          });

        case '23502': // not_null_violation
          throw new BadRequestException({
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Required field is missing',
          });

        default:
          // Log full error but return generic message
          this.logger.error(`Database error: ${error.code}`, error);
          throw new InternalServerErrorException({
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred',
          });
      }
    }

    // Generic error
    throw new InternalServerErrorException({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    });
  }
}
