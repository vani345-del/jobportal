import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Not, In, ILike } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  Campaign,
  CampaignStatus,
  CampaignStatusNumeric,
  normalizeLocationFilter,
} from '../entities';
import type { LocationFilter } from '../entities';
import { AuditLogEntryDto } from '../dto';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  ListCampaignsQueryDto,
  AudienceFilterDto,
} from '../dto';
import {
  CampaignMetrics,
  DashboardMetrics,
  ValidationResult,
  PaginatedResult,
} from '../interfaces';
import { CampaignAudienceService } from './campaign-audience.service';

/**
 * CampaignService
 *
 * Main service for managing email campaigns including:
 * - CRUD operations for campaigns
 * - Status transitions (launch, schedule, pause, resume, cancel)
 * - Metrics calculation
 * - Audit logging
 *
 * @requirements 2.1, 2.2, 2.3, 2.4, 2.5, 5.4, 5.7, 6.1, 6.6, 6.7, 8.1, 8.2, 8.3, 8.4,
 *               11.1, 11.3, 11.4, 11.5, 11.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7,
 *               14.8, 14.9, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 19.1, 19.2, 19.3
 */
@Injectable()
export class CampaignService {
  private readonly logger = new Logger(CampaignService.name);

  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,
    private readonly audienceService: CampaignAudienceService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dataSource: DataSource,
  ) {}

  // ============================================================================
  // CRUD Operations
  // ============================================================================

  /**
   * Create a new campaign
   *
   * @param dto - Campaign creation data
   * @param adminUserId - ID of the admin creating the campaign
   * @returns The created campaign
   *
   * @requirements 2.1, 2.2, 2.3, 2.4, 2.5, 14.1
   */
  async create(dto: CreateCampaignDto, adminUserId: number): Promise<Campaign> {
    // Validate name uniqueness among active campaigns
    await this.validateNameUniqueness(dto.name);

    // Create campaign with initial draft status
    const campaign = this.campaignRepo.create({
      name: dto.name,
      campaign_type: dto.campaignType,
      subject: dto.subject || null,
      body_content: dto.bodyContent || null,
      target_audience: dto.targetAudience || null,
      location_filter: this.buildLocationFilter(dto),
      status: CampaignStatusNumeric.DRAFT, // Use numeric value for bigint column
      created_by: adminUserId,
    });

    const savedCampaign = await this.campaignRepo.save(campaign);

    this.logger.log(
      `Campaign ${savedCampaign.id} created by admin ${adminUserId}`,
    );

    return savedCampaign;
  }

  /**
   * Update an existing campaign
   *
   * Only campaigns in draft or scheduled status can be updated.
   *
   * @param id - Campaign ID
   * @param dto - Update data
   * @param adminUserId - ID of the admin making the update
   * @returns The updated campaign
   *
   * @requirements 14.4
   */
  async update(
    id: number,
    dto: UpdateCampaignDto,
    adminUserId: number,
  ): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);

    // Validate status allows updates
    const currentStatus = this.getCampaignStatus(campaign);
    if (
      ![CampaignStatus.DRAFT, CampaignStatus.SCHEDULED].includes(currentStatus)
    ) {
      throw new BadRequestException(
        `Cannot update campaign in ${currentStatus} status. Only draft or scheduled campaigns can be updated.`,
      );
    }

    // If name is being changed, validate uniqueness
    if (dto.name && dto.name !== campaign.name) {
      await this.validateNameUniqueness(dto.name, id);
    }

    // Track changed fields for audit log
    const changedFields: string[] = [];

    // Apply updates
    if (dto.name !== undefined) {
      changedFields.push('name');
      campaign.name = dto.name;
    }
    if (dto.campaignType !== undefined) {
      changedFields.push('campaignType');
      campaign.campaign_type = dto.campaignType;
    }
    if (dto.subject !== undefined) {
      changedFields.push('subject');
      campaign.subject = dto.subject;
    }
    if (dto.bodyContent !== undefined) {
      changedFields.push('bodyContent');
      campaign.body_content = dto.bodyContent;
    }
    if (dto.targetAudience !== undefined) {
      changedFields.push('targetAudience');
      campaign.target_audience = dto.targetAudience;
    }
    if (
      dto.locationFilter !== undefined ||
      dto.cities !== undefined ||
      dto.states !== undefined ||
      dto.countries !== undefined
    ) {
      changedFields.push('locationFilter');
      campaign.location_filter = this.buildLocationFilter(
        dto,
        campaign.location_filter,
      );
    }

    const updatedCampaign = await this.campaignRepo.save(campaign);

    this.logger.log(
      `Campaign ${id} updated by admin ${adminUserId}: ${changedFields.join(', ')}`,
    );

    return updatedCampaign;
  }

  /**
   * Find a campaign by ID
   *
   * @param id - Campaign ID
   * @returns The campaign or null if not found
   *
   * @requirements 14.2
   */
  async findById(id: number): Promise<Campaign | null> {
    return this.campaignRepo.findOne({
      where: { id },
      relations: ['creator'],
    });
  }

  /**
   * Find all campaigns with pagination, filtering, and search
   *
   * @param query - Query parameters for pagination and filtering
   * @returns Paginated list of campaigns
   *
   * @requirements 1.1, 1.5, 1.6, 14.3
   */
  async findAll(
    query: ListCampaignsQueryDto,
  ): Promise<PaginatedResult<Campaign>> {
    const { page = 1, limit = 10, status, search } = query;
    const skip = (page - 1) * limit;

    // Build where conditions
    const where: Record<string, unknown> = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.name = ILike(`%${search}%`);
    }

    // Execute query with pagination
    const [data, total] = await this.campaignRepo.findAndCount({
      where,
      relations: ['creator'],
      order: { created_on: 'DESC' },
      skip,
      take: limit,
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ============================================================================
  // Status Transitions
  // ============================================================================

  /**
   * Launch a campaign immediately
   *
   * Transitions: draft → in_progress
   *
   * @param id - Campaign ID
   * @param adminUserId - ID of the admin launching the campaign
   * @returns The updated campaign
   *
   * @requirements 5.4, 8.1, 11.1, 14.5
   */
  async launch(id: number, adminUserId: number): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);
    const currentStatus = this.getCampaignStatus(campaign);

    // Validate current status
    if (currentStatus !== CampaignStatus.DRAFT) {
      throw new BadRequestException(
        `Cannot launch campaign in ${currentStatus} status. Only draft campaigns can be launched.`,
      );
    }

    // Validate campaign is ready for launch
    const validation = await this.validateCampaignForLaunch(campaign);
    if (!validation.isValid) {
      throw new BadRequestException(
        `Campaign cannot be launched: ${validation.errors.join(', ')}`,
      );
    }

    // Estimate recipient count (no longer populating a recipients table)
    const filter: AudienceFilterDto = {
      targetAudience: campaign.target_audience ?? undefined,
      ...this.locationFilterToAudienceFilter(campaign.location_filter),
    };
    const recipientCount = await this.audienceService.estimateReach(filter);
    if (recipientCount === 0) {
      throw new BadRequestException(
        'Campaign cannot be launched: No recipients match the targeting criteria.',
      );
    }

    // Update campaign status
    campaign.status = CampaignStatusNumeric.IN_PROGRESS;
    campaign.started_at = new Date();
    campaign.user_count = recipientCount;

    const updatedCampaign = await this.campaignRepo.save(campaign);

    // Emit event for processor to start
    this.eventEmitter.emit('campaign.launch', { campaignId: id });

    this.logger.log(
      `Campaign ${id} launched by admin ${adminUserId} with ${recipientCount} recipients`,
    );

    return updatedCampaign;
  }

  /**
   * Schedule a campaign for future execution
   *
   * Transitions: draft → scheduled
   *
   * @param id - Campaign ID
   * @param scheduledAt - When to execute the campaign
   * @param adminUserId - ID of the admin scheduling the campaign
   * @returns The updated campaign
   *
   * @requirements 6.1, 6.2, 6.4, 14.6
   */
  async schedule(
    id: number,
    scheduledAt: Date,
    adminUserId: number,
  ): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);
    const currentStatus = this.getCampaignStatus(campaign);

    // Validate current status
    if (currentStatus !== CampaignStatus.DRAFT) {
      throw new BadRequestException(
        `Cannot schedule campaign in ${currentStatus} status. Only draft campaigns can be scheduled.`,
      );
    }

    // Validate scheduled time is in the future
    if (scheduledAt <= new Date()) {
      throw new BadRequestException('Scheduled time must be in the future.');
    }

    // Validate campaign is ready for launch
    const validation = await this.validateCampaignForLaunch(campaign);
    if (!validation.isValid) {
      throw new BadRequestException(
        `Campaign cannot be scheduled: ${validation.errors.join(', ')}`,
      );
    }

    // Update campaign status
    campaign.status = CampaignStatusNumeric.SCHEDULED;
    campaign.scheduled_at = scheduledAt;

    const updatedCampaign = await this.campaignRepo.save(campaign);

    // Emit event for scheduler
    this.eventEmitter.emit('campaign.schedule', {
      campaignId: id,
      scheduledAt,
    });

    this.logger.log(
      `Campaign ${id} scheduled by admin ${adminUserId} for ${scheduledAt.toISOString()}`,
    );

    return updatedCampaign;
  }

  /**
   * Pause an in-progress campaign
   *
   * Transitions: in_progress → paused
   *
   * @param id - Campaign ID
   * @param adminUserId - ID of the admin pausing the campaign
   * @returns The updated campaign
   *
   * @requirements 11.3, 14.7
   */
  async pause(id: number, adminUserId: number): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);
    const currentStatus = this.getCampaignStatus(campaign);

    // Validate current status
    if (currentStatus !== CampaignStatus.IN_PROGRESS) {
      throw new BadRequestException(
        `Cannot pause campaign in ${currentStatus} status. Only in-progress campaigns can be paused.`,
      );
    }

    // Update campaign status
    campaign.status = CampaignStatusNumeric.PAUSED;
    campaign.paused_at = new Date();

    const updatedCampaign = await this.campaignRepo.save(campaign);

    // Emit event for processor to pause
    this.eventEmitter.emit('campaign.pause', { campaignId: id });

    this.logger.log(`Campaign ${id} paused by admin ${adminUserId}`);

    return updatedCampaign;
  }

  /**
   * Resume a paused campaign
   *
   * Transitions: paused → in_progress
   *
   * @param id - Campaign ID
   * @param adminUserId - ID of the admin resuming the campaign
   * @returns The updated campaign
   *
   * @requirements 11.4, 14.8
   */
  async resume(id: number, adminUserId: number): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);
    const currentStatus = this.getCampaignStatus(campaign);

    // Validate current status
    if (currentStatus !== CampaignStatus.PAUSED) {
      throw new BadRequestException(
        `Cannot resume campaign in ${currentStatus} status. Only paused campaigns can be resumed.`,
      );
    }

    // Update campaign status
    campaign.status = CampaignStatusNumeric.IN_PROGRESS;
    campaign.paused_at = null;

    const updatedCampaign = await this.campaignRepo.save(campaign);

    // Emit event for processor to resume
    this.eventEmitter.emit('campaign.resume', { campaignId: id });

    this.logger.log(`Campaign ${id} resumed by admin ${adminUserId}`);

    return updatedCampaign;
  }

  /**
   * Cancel a campaign
   *
   * Transitions: draft/scheduled/in_progress/paused → cancelled
   *
   * @param id - Campaign ID
   * @param adminUserId - ID of the admin cancelling the campaign
   * @returns The updated campaign
   *
   * @requirements 6.6, 6.7, 11.5, 11.6, 14.9
   */
  async cancel(id: number, adminUserId: number): Promise<Campaign> {
    const campaign = await this.findByIdOrFail(id);
    const currentStatus = this.getCampaignStatus(campaign);

    // Validate current status allows cancellation
    const cancellableStatuses = [
      CampaignStatus.DRAFT,
      CampaignStatus.SCHEDULED,
      CampaignStatus.IN_PROGRESS,
      CampaignStatus.PAUSED,
    ];

    if (!cancellableStatuses.includes(currentStatus)) {
      throw new BadRequestException(
        `Cannot cancel campaign in ${currentStatus} status. Only draft, scheduled, in-progress, or paused campaigns can be cancelled.`,
      );
    }

    // Update campaign status
    campaign.status = CampaignStatusNumeric.CANCELLED;
    campaign.cancelled_at = new Date();
    campaign.cancelled_by = adminUserId;

    const updatedCampaign = await this.campaignRepo.save(campaign);

    // Emit event for scheduler/processor to cancel
    this.eventEmitter.emit('campaign.cancel', { campaignId: id });
    if (currentStatus === CampaignStatus.SCHEDULED) {
      this.eventEmitter.emit('campaign.cancel_schedule', { campaignId: id });
    }

    this.logger.log(`Campaign ${id} cancelled by admin ${adminUserId}`);

    return updatedCampaign;
  }

  // ============================================================================
  // Validation
  // ============================================================================

  /**
   * Validate a campaign is ready for launch
   *
   * Checks:
   * - name is required (3-100 chars)
   * - campaignType is required
   * - subject is required (5-150 chars)
   * - bodyContent is required (non-empty)
   * - targetAudience is required
   * - At least one recipient must exist (estimate > 0)
   *
   * @param campaign - Campaign to validate
   * @returns Validation result with errors if any
   *
   * @requirements 5.7
   */
  async validateCampaignForLaunch(
    campaign: Campaign,
  ): Promise<ValidationResult> {
    const errors: string[] = [];

    // Validate name
    if (
      !campaign.name ||
      campaign.name.length < 3 ||
      campaign.name.length > 100
    ) {
      errors.push('Campaign name is required and must be 3-100 characters');
    }

    // Validate campaign type
    if (!campaign.campaign_type) {
      errors.push('Campaign type is required');
    }

    // Validate subject
    if (
      !campaign.subject ||
      campaign.subject.length < 5 ||
      campaign.subject.length > 150
    ) {
      errors.push('Subject is required and must be 5-150 characters');
    }

    // Validate body content
    if (!campaign.body_content || campaign.body_content.trim().length === 0) {
      errors.push('Body content is required and cannot be empty');
    }

    // Validate target audience
    if (!campaign.target_audience) {
      errors.push('Target audience is required');
    }

    // Estimate recipients
    if (campaign.target_audience) {
      const filter: AudienceFilterDto = {
        targetAudience: campaign.target_audience,
        ...this.locationFilterToAudienceFilter(campaign.location_filter),
      };
      const estimate = await this.audienceService.estimateReach(filter);
      if (estimate === 0) {
        errors.push('No recipients match the targeting criteria');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  // ============================================================================
  // Metrics
  // ============================================================================

  /**
   * Get metrics for a specific campaign
   *
   * Calculates:
   * - deliveryRate = (deliveredCount / sentCount) * 100
   * - failureRate = (failedCount / sentCount) * 100
   * - openRate = (openedCount / deliveredCount) * 100
   * - clickRate = (clickedCount / openedCount) * 100
   *
   * @param id - Campaign ID
   * @returns Campaign metrics
   *
   * @requirements 8.2, 8.3, 8.4
   */
  async getMetrics(id: number): Promise<CampaignMetrics> {
    const campaign = await this.findByIdOrFail(id);

    const sentCount = campaign.sent_count || 0;
    const deliveredCount = campaign.delivered_count || 0;
    const failedCount = campaign.failed_count || 0;
    const openedCount = campaign.opened_count || 0;
    const clickedCount = campaign.clicked_count || 0;

    // Calculate rates with proper handling of division by zero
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

    return {
      deliveryRate,
      failureRate,
      openRate,
      clickRate,
      sentCount,
      deliveredCount,
      failedCount,
      openedCount,
      clickedCount,
    };
  }

  /**
   * Get aggregated dashboard metrics
   *
   * Returns monthly aggregated metrics across all campaigns
   *
   * @returns Dashboard metrics
   *
   * @requirements 18.1, 18.2, 18.3, 18.4, 18.5, 18.6
   */
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    // Get date range for current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Count total campaigns
    const totalCampaigns = await this.campaignRepo.count();

    // Count active campaigns (filter in memory to avoid type issues)
    const allCampaigns = await this.campaignRepo.find();
    const activeCampaigns = allCampaigns.filter((c) => {
      return c.status === CampaignStatusNumeric.IN_PROGRESS;
    }).length;

    // Aggregate metrics from all campaigns this month
    const result = await this.campaignRepo
      .createQueryBuilder('campaign')
      .select('SUM(campaign.sent_count)', 'totalSent')
      .addSelect('SUM(campaign.delivered_count)', 'totalDelivered')
      .addSelect('SUM(campaign.failed_count)', 'totalFailed')
      .addSelect('SUM(campaign.opened_count)', 'totalOpened')
      .where('campaign.created_on >= :startOfMonth', { startOfMonth })
      .getRawOne();

    const totalSent = parseInt(result?.totalSent || '0', 10);
    const totalDelivered = parseInt(result?.totalDelivered || '0', 10);
    const totalFailed = parseInt(result?.totalFailed || '0', 10);
    const totalOpened = parseInt(result?.totalOpened || '0', 10);

    // Calculate average rates
    const averageDeliveryRate =
      totalSent > 0
        ? Math.round((totalDelivered / totalSent) * 10000) / 100
        : 0;

    const averageOpenRate =
      totalDelivered > 0
        ? Math.round((totalOpened / totalDelivered) * 10000) / 100
        : 0;

    return {
      totalCampaigns,
      activeCampaigns,
      totalSent,
      totalDelivered,
      totalFailed,
      averageDeliveryRate,
      averageOpenRate,
    };
  }

  // ============================================================================
  // Audit Timeline
  // ============================================================================

  /**
   * Get a derived audit timeline for a campaign.
   * Built from the campaigns table timestamps — no separate audit log table needed.
   *
   * @param id - Campaign ID
   * @returns Array of audit log entries derived from campaign timestamps
   *
   * @requirements 3.4, 3.5
   */
  async getAuditLog(id: number): Promise<AuditLogEntryDto[]> {
    const campaign = await this.findById(id);
    if (!campaign) {
      return [];
    }
    return this.buildAuditTimeline(campaign);
  }

  /**
   * Build an audit timeline from campaign table timestamps.
   * Derives events from: created_on, started_at, paused_at, cancelled_at, completed_at.
   */
  buildAuditTimeline(campaign: Campaign): AuditLogEntryDto[] {
    const events: AuditLogEntryDto[] = [];
    const adminId = Number(campaign.created_by || 0);
    const cancelledBy = Number(campaign.cancelled_by || adminId);

    if (campaign.created_on) {
      events.push({
        id: 0,
        campaignId: Number(campaign.id),
        adminUserId: adminId,
        action: 'created' as any,
        previousStatus: null,
        newStatus: CampaignStatus.DRAFT,
        details: { name: campaign.name },
        createdAt: new Date(campaign.created_on),
      });
    }

    if (campaign.started_at) {
      events.push({
        id: 0,
        campaignId: Number(campaign.id),
        adminUserId: adminId,
        action: 'launched' as any,
        previousStatus: CampaignStatus.DRAFT,
        newStatus: CampaignStatus.IN_PROGRESS,
        details: { recipientCount: campaign.user_count },
        createdAt: new Date(campaign.started_at),
      });
    }

    if (campaign.paused_at) {
      events.push({
        id: 0,
        campaignId: Number(campaign.id),
        adminUserId: cancelledBy,
        action: 'paused' as any,
        previousStatus: CampaignStatus.IN_PROGRESS,
        newStatus: CampaignStatus.PAUSED,
        details: null,
        createdAt: new Date(campaign.paused_at),
      });
    }

    if (campaign.cancelled_at) {
      events.push({
        id: 0,
        campaignId: Number(campaign.id),
        adminUserId: cancelledBy,
        action: 'cancelled' as any,
        previousStatus: null,
        newStatus: CampaignStatus.CANCELLED,
        details: null,
        createdAt: new Date(campaign.cancelled_at),
      });
    }

    if (campaign.completed_at) {
      events.push({
        id: 0,
        campaignId: Number(campaign.id),
        adminUserId: adminId,
        action: 'completed' as any,
        previousStatus: CampaignStatus.IN_PROGRESS,
        newStatus: CampaignStatus.COMPLETED,
        details: {
          sentCount: campaign.sent_count,
          deliveredCount: campaign.delivered_count,
        },
        createdAt: new Date(campaign.completed_at),
      });
    }

    return events.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Find a campaign by ID or throw NotFoundException
   */
  private async findByIdOrFail(id: number): Promise<Campaign> {
    const campaign = await this.findById(id);
    if (!campaign) {
      throw new NotFoundException(`Campaign with ID ${id} not found`);
    }
    return campaign;
  }

  /**
   * Validate campaign name uniqueness among active campaigns
   *
   * Active campaigns are those not in completed, failed, or cancelled status.
   * Note: The status column is bigint in the database, so we skip status filtering
   * and just check for name uniqueness across all campaigns.
   *
   * @param name - Campaign name to validate
   * @param excludeId - Campaign ID to exclude from check (for updates)
   */
  private async validateNameUniqueness(
    name: string,
    excludeId?: number,
  ): Promise<void> {
    // Simple name uniqueness check without status filtering
    // This is safer given the bigint status column type
    const queryBuilder = this.campaignRepo
      .createQueryBuilder('campaign')
      .where('LOWER(campaign.name) = LOWER(:name)', { name });

    if (excludeId) {
      queryBuilder.andWhere('campaign.id != :excludeId', { excludeId });
    }

    const existing = await queryBuilder.getOne();

    if (existing) {
      throw new ConflictException(
        `A campaign with the name "${name}" already exists.`,
      );
    }
  }

  /**
   * Get campaign status as CampaignStatus enum
   *
   * Converts numeric status values to CampaignStatus enum.
   * Note: PostgreSQL bigint columns return values as strings, so we need to
   * convert to number first for comparison.
   */
  private getCampaignStatus(campaign: Campaign): CampaignStatus {
    const status = campaign.status;

    // Handle null status
    if (status === null || status === undefined) {
      return CampaignStatus.DRAFT;
    }

    // Convert to number if it's a string (PostgreSQL bigint returns as string)
    const numericStatus =
      typeof status === 'string' ? parseInt(status, 10) : status;

    // Map numeric values to enum
    switch (numericStatus) {
      case CampaignStatusNumeric.DRAFT:
        return CampaignStatus.DRAFT;
      case CampaignStatusNumeric.SCHEDULED:
        return CampaignStatus.SCHEDULED;
      case CampaignStatusNumeric.IN_PROGRESS:
        return CampaignStatus.IN_PROGRESS;
      case CampaignStatusNumeric.PAUSED:
        return CampaignStatus.PAUSED;
      case CampaignStatusNumeric.COMPLETED:
        return CampaignStatus.COMPLETED;
      case CampaignStatusNumeric.FAILED:
        return CampaignStatus.FAILED;
      case CampaignStatusNumeric.CANCELLED:
        return CampaignStatus.CANCELLED;
      default:
        // Handle string enum values for backwards compatibility (e.g., 'draft')
        if (typeof status === 'string' && isNaN(numericStatus)) {
          return status;
        }
        return CampaignStatus.DRAFT;
    }
  }

  /**
   * Build the structured `LocationFilter` to persist on the campaign row.
   *
   * Inputs:
   *   - dto.cities / dto.states / dto.countries — new structured fields
   *   - dto.locationFilter — legacy free-form list (admin typed values
   *     before the city/state/country split). Persisted under
   *     `locations` so the audience service treats it the same way the
   *     old code did.
   *   - existing — when updating, fields that the DTO does NOT set are
   *     preserved from the previously-stored value so partial updates
   *     don't accidentally wipe state.
   *
   * Returns null when every field is empty so the row stores a tidy
   * `null` instead of `{}`.
   */
  private buildLocationFilter(
    dto: Pick<
      CreateCampaignDto,
      'cities' | 'states' | 'countries' | 'locationFilter'
    >,
    existing?: LocationFilter | string[] | null,
  ): LocationFilter | null {
    const prev = normalizeLocationFilter(existing);
    const dedupe = (arr: string[] | undefined): string[] | undefined => {
      if (!arr) return undefined;
      const seen = new Set<string>();
      const out: string[] = [];
      for (const v of arr) {
        const key = String(v || '').trim();
        if (!key) continue;
        const lower = key.toLowerCase();
        if (seen.has(lower)) continue;
        seen.add(lower);
        out.push(key);
      }
      return out.length > 0 ? out : undefined;
    };

    const merged: LocationFilter = {
      cities: dto.cities !== undefined ? dedupe(dto.cities) : prev.cities,
      states: dto.states !== undefined ? dedupe(dto.states) : prev.states,
      countries:
        dto.countries !== undefined ? dedupe(dto.countries) : prev.countries,
      locations:
        dto.locationFilter !== undefined
          ? dedupe(dto.locationFilter)
          : prev.locations,
    };

    const empty =
      !merged.cities?.length &&
      !merged.states?.length &&
      !merged.countries?.length &&
      !merged.locations?.length;

    return empty ? null : merged;
  }

  /**
   * Translate a stored `location_filter` (either the structured shape or
   * the legacy `string[]`) into the `AudienceFilterDto` shape so the
   * audience service can run its query without caring which form the
   * data came from.
   */
  private locationFilterToAudienceFilter(
    value: LocationFilter | string[] | null | undefined,
  ): Pick<AudienceFilterDto, 'cities' | 'states' | 'countries' | 'locations'> {
    const f = normalizeLocationFilter(value);
    return {
      cities: f.cities,
      states: f.states,
      countries: f.countries,
      locations: f.locations,
    };
  }
}
