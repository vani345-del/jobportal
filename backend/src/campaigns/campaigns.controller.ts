/**
 * Campaign Controller
 *
 * REST API controller for managing email campaigns.
 * Provides endpoints for:
 * - CRUD operations on campaigns
 * - Campaign actions (launch, schedule, pause, resume, cancel)
 * - Metrics and logs retrieval
 * - Audience estimation and location lookup
 * - SendGrid webhook processing
 *
 * All admin endpoints require authentication via ClerkAuthGuard
 * and authorization via RolesGuard with admin/super admin roles.
 *
 * @requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12
 */

import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CampaignFeatureGuard } from './guards/campaign-feature.guard';
import { User } from '../users/entities/user.entity';
import {
  CampaignService,
  CampaignAudienceService,
  CampaignMetricsService,
  CampaignTemplateService,
  SendGridSuppressionService,
} from './services';
import { CampaignWebhookProcessor } from './processors';
import type { SendGridWebhookEvent } from './services/campaign-metrics.service';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  ScheduleCampaignDto,
  ListCampaignsQueryDto,
  AudienceFilterDto,
  CampaignResponseDto,
  CampaignListItemDto,
  CampaignDetailDto,
  FailedDeliveryDto,
  AuditLogEntryDto,
  AudienceEstimateDto,
  LocationDto,
  PreviewCampaignDto,
  PreviewCampaignResponseDto,
} from './dto';
import {
  Campaign,
  FailureCategory,
  flattenLocationFilter,
  normalizeLocationFilter,
} from './entities';
import { PaginatedResponse } from './interfaces';

/**
 * Pagination query DTO for generic paginated endpoints
 */
class PaginationQueryDto {
  page?: number = 1;
  limit?: number = 10;
}

/**
 * Interface for authenticated request with user info
 */
interface AuthenticatedRequest {
  user?: {
    sub?: string;
    id?: string;
  };
}

@Controller('admin/campaigns')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin', 'super admin')
export class CampaignController {
  private readonly logger = new Logger(CampaignController.name);

  constructor(
    private readonly campaignService: CampaignService,
    private readonly audienceService: CampaignAudienceService,
    private readonly metricsService: CampaignMetricsService,
    private readonly templateService: CampaignTemplateService,
    private readonly webhookProcessor: CampaignWebhookProcessor,
    private readonly suppressionService: SendGridSuppressionService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // ============================================================================
  // Audience Endpoints (must be before :id routes to avoid conflicts)
  // ============================================================================

  /**
   * Get audience estimate based on targeting criteria
   *
   * GET /admin/campaigns/audience-estimate
   *
   * Accepts the unified `AudienceFilterDto` shape (cities[], states[],
   * countries[], plus the legacy `locations[]`). Each field OR-combines
   * its own values; the fields AND together. Returns the live count
   * along with a per-value breakdown so the admin UI can show how each
   * selected filter contributes to the audience.
   *
   * @param query - Audience filter criteria
   * @returns Estimated reach and breakdown
   *
   * @requirements 14.11
   */
  @Get('audience-estimate')
  async getAudienceEstimate(
    @Query() query: AudienceFilterDto,
  ): Promise<AudienceEstimateDto> {
    this.logger.debug(
      `[audience-estimate] cities=${JSON.stringify(query.cities ?? [])} states=${JSON.stringify(query.states ?? [])} countries=${JSON.stringify(query.countries ?? [])} target=${query.targetAudience ?? ''}`,
    );
    const estimatedReach = await this.audienceService.estimateReach(query);

    // Flatten all selected location values across the four fields so the
    // detail card on the form can show one consolidated chip list while
    // still telling the admin where each value came from.
    const flattenedLocations: string[] = [
      ...(query.cities ?? []),
      ...(query.states ?? []),
      ...(query.countries ?? []),
      ...(query.locations ?? []),
    ];

    const result: AudienceEstimateDto = {
      estimatedReach,
      targetAudience: query.targetAudience,
      locations: flattenedLocations.length > 0 ? flattenedLocations : undefined,
    };

    // Per-field breakdown so the UI can render "Hyderabad: 12 users"
    // chips. We compute counts for each selected value individually.
    const breakdown: { location: string; count: number }[] = [];

    const collect = async (
      field: 'city' | 'state' | 'country',
      values: string[] | undefined,
    ) => {
      if (!values || values.length === 0) return;
      const lookup = await this.audienceService.getLocationField(field);
      const map = new Map(
        lookup.map((l) => [l.location.toLowerCase(), l.userCount]),
      );
      for (const v of values) {
        breakdown.push({
          location: v,
          count: map.get(v.toLowerCase()) ?? 0,
        });
      }
    };

    await Promise.all([
      collect('city', query.cities),
      collect('state', query.states),
      collect('country', query.countries),
    ]);

    if (query.locations && query.locations.length > 0) {
      const lookup = await this.audienceService.getLocations();
      const map = new Map(
        lookup.map((l) => [l.location.toLowerCase(), l.userCount]),
      );
      for (const v of query.locations) {
        breakdown.push({
          location: v,
          count: map.get(v.toLowerCase()) ?? 0,
        });
      }
    }

    if (breakdown.length > 0) {
      result.locationBreakdown = breakdown;
    }

    return result;
  }

  /**
   * Get available locations for audience targeting.
   *
   * GET /admin/campaigns/locations
   *
   * The optional `field` query parameter narrows the lookup to a single
   * column on the users table:
   *   - `?field=city`     -> distinct cities
   *   - `?field=state`    -> distinct states
   *   - `?field=country`  -> distinct countries
   *
   * Without `field`, falls back to the legacy union of `city` + the old
   * `location` column so existing clients continue to work.
   *
   * `search` is a case-insensitive substring filter; results are capped
   * at 200 entries and ordered by user count desc.
   *
   * @returns List of values with user counts
   * @requirements 16.1, 16.6
   */
  @Get('locations')
  async getLocations(
    @Query('search') search?: string,
    @Query('field') field?: 'city' | 'state' | 'country' | 'location',
  ): Promise<LocationDto[]> {
    const locations =
      field && field !== 'location'
        ? await this.audienceService.getLocationField(field, search)
        : await this.audienceService.getLocations(search);

    return locations.map((loc) => ({
      location: loc.location,
      userCount: loc.userCount,
    }));
  }

  /**
   * Preview campaign email template with sample data
   *
   * POST /admin/campaigns/preview
   *
   * @param dto - Preview request with optional sample data
   * @returns Rendered email preview
   *
   * @requirements 15.6
   */
  @Post('preview')
  async previewCampaign(
    @Body() dto: PreviewCampaignDto,
  ): Promise<PreviewCampaignResponseDto> {
    const result = await this.templateService.renderPreview({
      subject: dto.subject,
      body: dto.bodyContent,
      name: dto.sampleName,
      first_name: dto.sampleFirstName,
      last_name: dto.sampleLastName,
      email: dto.sampleEmail,
    });

    return {
      html: result.html,
      subject: result.subject,
      plainText: result.plainText,
    };
  }

  /**
   * Preview a specific campaign's email
   *
   * GET /admin/campaigns/:id/preview
   *
   * @param id - Campaign ID
   * @param dto - Optional sample data for preview
   * @returns Rendered email preview for the campaign
   *
   * @requirements 15.6
   */
  @Get(':id/preview')
  async previewCampaignById(
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: PreviewCampaignDto,
  ): Promise<PreviewCampaignResponseDto> {
    const campaign = await this.campaignService.findById(id);
    if (!campaign) {
      throw new BadRequestException(`Campaign with ID ${id} not found`);
    }

    const result = await this.templateService.renderCampaignPreview(
      id,
      campaign.subject || '',
      campaign.body_content || '',
      {
        name: dto.sampleName,
        first_name: dto.sampleFirstName,
        last_name: dto.sampleLastName,
        email: dto.sampleEmail,
      },
    );

    return {
      html: result.html,
      subject: result.subject,
      plainText: result.plainText,
    };
  }

  // ============================================================================
  // CRUD Endpoints
  // ============================================================================

  /**
   * List all campaigns with pagination, filtering, and search
   *
   * GET /admin/campaigns
   *
   * @param query - Pagination and filter parameters
   * @returns Paginated list of campaigns
   *
   * @requirements 14.1, 14.3
   */
  @Get()
  async listCampaigns(
    @Query() query: ListCampaignsQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PaginatedResponse<CampaignListItemDto>> {
    // Task 8: prevent stale browser/proxy caching of campaign state.
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const result = await this.campaignService.findAll(query);

    // Transform campaigns to list item DTOs with computed metrics
    const data: CampaignListItemDto[] = result.data.map((campaign) =>
      this.toCampaignListItemDto(campaign),
    );

    return {
      data,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    };
  }

  /**
   * Create a new campaign
   *
   * POST /admin/campaigns
   *
   * @param dto - Campaign creation data
   * @param request - Authenticated request with user info
   * @returns Created campaign
   *
   * @requirements 14.2
   */
  @Post()
  @UseGuards(CampaignFeatureGuard)
  async createCampaign(
    @Body() dto: CreateCampaignDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.create(dto, adminUserId);

    this.logger.log(`Campaign ${campaign.id} created by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  /**
   * Get campaign details by ID
   *
   * GET /admin/campaigns/:id
   *
   * @param id - Campaign ID
   * @returns Campaign details with metrics
   *
   * @requirements 14.3
   */
  @Get(':id')
  async getCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CampaignDetailDto> {
    // Task 8: prevent stale browser/proxy caching of campaign state.
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const campaign = await this.campaignService.findById(id);
    if (!campaign) {
      throw new BadRequestException(`Campaign with ID ${id} not found`);
    }

    return this.toCampaignDetailDto(campaign);
  }

  /**
   * Update an existing campaign
   *
   * PATCH /admin/campaigns/:id
   *
   * @param id - Campaign ID
   * @param dto - Update data
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.4
   */
  @Patch(':id')
  @UseGuards(CampaignFeatureGuard)
  async updateCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCampaignDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.update(id, dto, adminUserId);

    this.logger.log(`Campaign ${id} updated by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  // ============================================================================
  // Action Endpoints
  // ============================================================================

  /**
   * Launch a campaign immediately
   *
   * POST /admin/campaigns/:id/launch
   *
   * @param id - Campaign ID
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.5
   */
  @Post(':id/launch')
  @UseGuards(CampaignFeatureGuard)
  async launchCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.launch(id, adminUserId);

    this.logger.log(`Campaign ${id} launched by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  /**
   * Schedule a campaign for future execution
   *
   * POST /admin/campaigns/:id/schedule
   *
   * @param id - Campaign ID
   * @param dto - Schedule data with scheduledAt date
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.6
   */
  @Post(':id/schedule')
  @UseGuards(CampaignFeatureGuard)
  async scheduleCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ScheduleCampaignDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const scheduledAt = new Date(dto.scheduledAt);

    const campaign = await this.campaignService.schedule(
      id,
      scheduledAt,
      adminUserId,
    );

    this.logger.log(
      `Campaign ${id} scheduled by admin ${adminUserId} for ${scheduledAt.toISOString()}`,
    );

    return this.toCampaignResponseDto(campaign);
  }

  /**
   * Pause an in-progress campaign
   *
   * POST /admin/campaigns/:id/pause
   *
   * @param id - Campaign ID
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.7
   */
  @Post(':id/pause')
  @UseGuards(CampaignFeatureGuard)
  async pauseCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.pause(id, adminUserId);

    this.logger.log(`Campaign ${id} paused by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  /**
   * Resume a paused campaign
   *
   * POST /admin/campaigns/:id/resume
   *
   * @param id - Campaign ID
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.8
   */
  @Post(':id/resume')
  @UseGuards(CampaignFeatureGuard)
  async resumeCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.resume(id, adminUserId);

    this.logger.log(`Campaign ${id} resumed by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  /**
   * Cancel a campaign
   *
   * POST /admin/campaigns/:id/cancel
   *
   * @param id - Campaign ID
   * @param request - Authenticated request with user info
   * @returns Updated campaign
   *
   * @requirements 14.9
   */
  @Post(':id/cancel')
  @UseGuards(CampaignFeatureGuard)
  async cancelCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<CampaignResponseDto> {
    const adminUserId = await this.resolveAdminUserId(request);
    const campaign = await this.campaignService.cancel(id, adminUserId);

    this.logger.log(`Campaign ${id} cancelled by admin ${adminUserId}`);

    return this.toCampaignResponseDto(campaign);
  }

  // ============================================================================
  // Metrics and Logs Endpoints
  // ============================================================================

  /**
   * Get failed deliveries for a campaign with pagination
   *
   * GET /admin/campaigns/:id/failed-deliveries
   * Data is sourced from SendGrid Suppression APIs (no local table).
   *
   * @param id - Campaign ID
   * @param query - Pagination parameters
   * @returns Paginated list of failed deliveries
   *
   * @requirements 10.5, 14.10
   */
  @Get(':id/failed-deliveries')
  async getFailedDeliveries(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<FailedDeliveryDto>> {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 10, 100);

    // Verify campaign exists
    const campaign = await this.campaignService.findById(id);
    if (!campaign) {
      throw new BadRequestException(`Campaign with ID ${id} not found`);
    }

    // Fetch from SendGrid Suppression APIs
    const allFailures = await this.suppressionService.getFailuresForCampaign(
      id,
      campaign.started_at,
      campaign.completed_at,
    );

    // Apply pagination
    const skip = (page - 1) * limit;
    const data = allFailures.slice(skip, skip + limit);
    const total = allFailures.length;

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Export failed deliveries for a campaign as CSV
   *
   * GET /admin/campaigns/:id/failed-deliveries/export
   * Data is sourced from SendGrid Suppression APIs (no local table).
   *
   * @param id - Campaign ID
   * @param response - Express response for streaming CSV
   *
   * @requirements 10.5
   */
  @Get(':id/failed-deliveries/export')
  async exportFailedDeliveries(
    @Param('id', ParseIntPipe) id: number,
    @Res() response: Response,
  ): Promise<void> {
    // Verify campaign exists
    const campaign = await this.campaignService.findById(id);
    if (!campaign) {
      throw new BadRequestException(`Campaign with ID ${id} not found`);
    }

    // Fetch all failures from SendGrid
    const failedDeliveries =
      await this.suppressionService.getFailuresForCampaign(
        id,
        campaign.started_at,
        campaign.completed_at,
      );

    // Build CSV content
    const csvHeaders = [
      'Recipient Email',
      'Failure Reason',
      'Failure Category',
      'Error Code',
      'Created At',
    ];

    const csvRows = failedDeliveries.map((fd) => [
      this.escapeCsvField(fd.recipientEmail),
      this.escapeCsvField(fd.failureReason),
      fd.failureCategory,
      fd.errorCode || '',
      fd.createdAt.toISOString(),
    ]);

    const csvContent = [
      csvHeaders.join(','),
      ...csvRows.map((row) => row.join(',')),
    ].join('\n');

    // Set response headers for CSV download
    const filename = `campaign-${id}-failed-deliveries-${new Date().toISOString().split('T')[0]}.csv`;
    response.setHeader('Content-Type', 'text/csv');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    response.send(csvContent);
  }

  /**
   * Get audit log for a campaign with pagination
   *
   * GET /admin/campaigns/:id/audit-log
   *
   * @param id - Campaign ID
   * @param query - Pagination parameters
   * @returns Paginated list of audit log entries
   *
   * @requirements 19.6
   */
  @Get(':id/audit-log')
  async getAuditLog(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedResponse<AuditLogEntryDto>> {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 10, 100);

    // Verify campaign exists
    const campaign = await this.campaignService.findById(id);
    if (!campaign) {
      throw new BadRequestException(`Campaign with ID ${id} not found`);
    }

    // Build timeline from campaign timestamps (no audit log table)
    const allLogs = await this.campaignService.getAuditLog(id);

    // Apply pagination
    const skip = (page - 1) * limit;
    const data = allLogs.slice(skip, skip + limit);
    const total = allLogs.length;

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Resolve admin user ID from authenticated request
   */
  private async resolveAdminUserId(
    request: AuthenticatedRequest,
  ): Promise<number> {
    const clerkUserId = String(
      request?.user?.sub || request?.user?.id || '',
    ).trim();

    if (!clerkUserId) {
      throw new BadRequestException(
        'Unable to identify authenticated admin user.',
      );
    }

    const user = await this.userRepo.findOne({
      where: { clerk_user_id: clerkUserId },
    });

    if (!user) {
      throw new BadRequestException(
        'Authenticated admin user was not found in database.',
      );
    }

    return Number(user.id);
  }

  /**
   * Transform Campaign entity to CampaignResponseDto
   */
  private toCampaignResponseDto(campaign: Campaign): CampaignResponseDto {
    const flat = flattenLocationFilter(campaign.location_filter);
    const structured = normalizeLocationFilter(campaign.location_filter);
    return {
      id: Number(campaign.id),
      name: campaign.name,
      campaignType: campaign.campaign_type,
      subject: campaign.subject,
      bodyContent: campaign.body_content,
      targetAudience: campaign.target_audience,
      locationFilter: flat.length > 0 ? flat : null,
      locationFilters:
        flat.length > 0
          ? {
              cities: structured.cities ?? [],
              states: structured.states ?? [],
              countries: structured.countries ?? [],
              locations: structured.locations ?? [],
            }
          : null,
      status: this.normalizeStatus(campaign.status) as any,
      scheduledAt: campaign.scheduled_at,
      startedAt: campaign.started_at,
      completedAt: campaign.completed_at,
      pausedAt: campaign.paused_at,
      cancelledAt: campaign.cancelled_at,
      cancelledBy: campaign.cancelled_by ? Number(campaign.cancelled_by) : null,
      sentCount: campaign.sent_count || 0,
      deliveredCount: campaign.delivered_count || 0,
      failedCount: campaign.failed_count || 0,
      openedCount: campaign.opened_count || 0,
      clickedCount: campaign.clicked_count || 0,
      userCount: campaign.user_count || null,
      createdBy: Number(campaign.created_by),
      createdOn: campaign.created_on,
      updatedOn: campaign.updated_on || null,
    };
  }

  /**
   * Convert numeric or string status to CampaignStatus string enum value
   */
  private normalizeStatus(status: any): string {
    const num = Number(status);
    switch (num) {
      case 1:
        return 'draft';
      case 2:
        return 'scheduled';
      case 3:
        return 'in_progress';
      case 4:
        return 'paused';
      case 5:
        return 'completed';
      case 6:
        return 'failed';
      case 7:
        return 'cancelled';
      default:
        // Already a string status
        if (typeof status === 'string' && isNaN(num)) return status;
        return 'draft';
    }
  }

  /**
   * Transform Campaign entity to CampaignListItemDto with computed metrics
   */
  private toCampaignListItemDto(campaign: Campaign): CampaignListItemDto {
    const sentCount = campaign.sent_count || 0;
    const deliveredCount = campaign.delivered_count || 0;
    const failedCount = campaign.failed_count || 0;
    const openedCount = campaign.opened_count || 0;

    // Calculate rates
    const deliveryRate =
      sentCount > 0
        ? Math.round((deliveredCount / sentCount) * 10000) / 100
        : 0;
    const failureRate =
      sentCount > 0 ? Math.round((failedCount / sentCount) * 10000) / 100 : 0;
    const openRate =
      deliveredCount > 0
        ? Math.round((openedCount / deliveredCount) * 10000) / 100
        : 0;

    return {
      id: Number(campaign.id),
      name: campaign.name,
      campaignType: campaign.campaign_type,
      status: this.normalizeStatus(campaign.status) as any,
      scheduledAt: campaign.scheduled_at,
      userCount: campaign.user_count || null,
      sentCount,
      deliveredCount,
      failedCount,
      openedCount,
      clickedCount: campaign.clicked_count || 0,
      createdBy: Number(campaign.created_by),
      createdOn: campaign.created_on,
      deliveryRate,
      failureRate,
      openRate,
    };
  }

  /**
   * Transform Campaign entity to CampaignDetailDto with full metrics
   */
  private toCampaignDetailDto(campaign: Campaign): CampaignDetailDto {
    const sentCount = campaign.sent_count || 0;
    const deliveredCount = campaign.delivered_count || 0;
    const failedCount = campaign.failed_count || 0;
    const openedCount = campaign.opened_count || 0;
    const clickedCount = campaign.clicked_count || 0;

    // Calculate rates
    const deliveryRate =
      sentCount > 0
        ? Math.round((deliveredCount / sentCount) * 10000) / 100
        : 0;
    const failureRate =
      sentCount > 0 ? Math.round((failedCount / sentCount) * 10000) / 100 : 0;
    const openRate =
      deliveredCount > 0
        ? Math.round((openedCount / deliveredCount) * 10000) / 100
        : 0;
    const clickRate =
      openedCount > 0
        ? Math.round((clickedCount / openedCount) * 10000) / 100
        : 0;

    const flat = flattenLocationFilter(campaign.location_filter);
    const structured = normalizeLocationFilter(campaign.location_filter);

    const dto: CampaignDetailDto = {
      id: Number(campaign.id),
      name: campaign.name,
      campaignType: campaign.campaign_type,
      subject: campaign.subject,
      bodyContent: campaign.body_content,
      targetAudience: campaign.target_audience,
      locationFilter: flat.length > 0 ? flat : null,
      locationFilters:
        flat.length > 0
          ? {
              cities: structured.cities ?? [],
              states: structured.states ?? [],
              countries: structured.countries ?? [],
              locations: structured.locations ?? [],
            }
          : null,
      status: this.normalizeStatus(campaign.status) as any,
      scheduledAt: campaign.scheduled_at,
      startedAt: campaign.started_at,
      completedAt: campaign.completed_at,
      pausedAt: campaign.paused_at,
      cancelledAt: campaign.cancelled_at,
      cancelledBy: campaign.cancelled_by ? Number(campaign.cancelled_by) : null,
      sentCount,
      deliveredCount,
      failedCount,
      openedCount,
      clickedCount,
      userCount: campaign.user_count || null,
      createdBy: Number(campaign.created_by),
      createdOn: campaign.created_on,
      updatedOn: campaign.updated_on || null,
      deliveryRate,
      failureRate,
      openRate,
      clickRate,
    };

    // Add creator info if available
    if (campaign.creator) {
      dto.creatorName =
        `${campaign.creator.first_name || ''} ${campaign.creator.last_name || ''}`.trim() ||
        undefined;
      dto.creatorEmail = campaign.creator.email || undefined;
    }

    // Add canceller info if available
    if (campaign.canceller) {
      dto.cancellerName =
        `${campaign.canceller.first_name || ''} ${campaign.canceller.last_name || ''}`.trim() ||
        undefined;
      dto.cancellerEmail = campaign.canceller.email || undefined;
    }

    return dto;
  }

  /**
   * Escape a field for CSV output
   */
  private escapeCsvField(field: string): string {
    if (!field) return '';
    // If field contains comma, newline, or quote, wrap in quotes and escape quotes
    if (field.includes(',') || field.includes('\n') || field.includes('"')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  }
}
