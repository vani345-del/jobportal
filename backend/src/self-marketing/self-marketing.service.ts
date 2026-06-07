import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { SelfMarketingRequest } from './entities/self-marketing-request.entity';
import { AgentProfile } from './entities/agent-profile.entity';
import { AgentAssignment } from './entities/agent-assignment.entity';
import { CreateSelfMarketingOrderDto } from './dto/create-self-marketing-order.dto';
import { AssignAgentDto } from './dto/assign-agent.dto';
import {
  DEFAULT_AGENT_SCOPES,
  filterBlockedScopes,
  hasBlockedScope,
} from './scopes.constants';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import {
  Transaction,
  TransactionType,
} from '../billing/entities/transaction.entity';
import { PaymentGatewayFactory } from '../subscriptions/payment-gateway.factory';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';

const SELF_MARKETING_PRICE_USD = 225;
const SELF_MARKETING_PRICE_CENTS = SELF_MARKETING_PRICE_USD * 100;

@Injectable()
export class SelfMarketingService {
  private readonly allowedAnalyticsRanges = new Set([
    'all',
    'yesterday',
    'last_7_days',
    'custom',
  ]);

  constructor(
    @InjectRepository(SelfMarketingRequest)
    private requestRepo: Repository<SelfMarketingRequest>,
    @InjectRepository(AgentProfile)
    private agentProfileRepo: Repository<AgentProfile>,
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    @InjectRepository(Transaction)
    private transactionRepo: Repository<Transaction>,
    private paymentGatewayFactory: PaymentGatewayFactory,
    private readonly emailNotificationService: EmailNotificationService,
    private dataSource: DataSource,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Create payment order (returns redirect URL / client secret)
  // ─────────────────────────────────────────────────────────────────────────────
  async createPaymentOrder(userId: number, origin?: string) {
    // Prevent duplicate active requests
    const existing = await this.requestRepo.findOne({
      where: {
        user_id: userId,
        request_status: In(['pending_assignment', 'assigned', 'active']),
      },
    });
    if (existing) {
      throw new BadRequestException(
        'You already have an active Self-Marketing request. Contact support if you need to change it.',
      );
    }

    const userRecord = await this.userRepo.findOne({
      where: { id: userId },
      select: ['id', 'email'],
    });

    const provider = await this.paymentGatewayFactory.getActiveProvider();
    const result = await provider.createCheckoutSession(
      SELF_MARKETING_PRICE_USD,
      'USD',
      0, // planId not applicable; use 0 as sentinel
      origin || '',
      userRecord?.email,
    );

    return {
      provider: provider.getProviderName(),
      orderId: result.orderId,
      redirectUrl: result.redirectUrl,
      amount: SELF_MARKETING_PRICE_USD,
      currency: 'USD',
    };
  }

  private toUtcDateString(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private parseIsoDateInput(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) return null;
    return this.toUtcDateString(parsed) === value ? parsed : null;
  }

  private resolveAnalyticsDateRange(
    range = 'all',
    startDate?: string,
    endDate?: string,
  ): {
    range: 'all' | 'yesterday' | 'last_7_days' | 'custom';
    startDate: string | null;
    endDate: string | null;
    isFiltered: boolean;
  } {
    const normalizedRange = String(range || 'all').toLowerCase();
    if (!this.allowedAnalyticsRanges.has(normalizedRange)) {
      throw new BadRequestException('Invalid analytics range');
    }

    const now = new Date();
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    if (normalizedRange === 'all') {
      return {
        range: 'all',
        startDate: null,
        endDate: null,
        isFiltered: false,
      };
    }

    if (normalizedRange === 'yesterday') {
      const yesterday = new Date(todayUtc);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      const date = this.toUtcDateString(yesterday);
      return {
        range: 'yesterday',
        startDate: date,
        endDate: date,
        isFiltered: true,
      };
    }

    if (normalizedRange === 'last_7_days') {
      const start = new Date(todayUtc);
      start.setUTCDate(start.getUTCDate() - 6);
      return {
        range: 'last_7_days',
        startDate: this.toUtcDateString(start),
        endDate: this.toUtcDateString(todayUtc),
        isFiltered: true,
      };
    }

    if (!startDate || !endDate) {
      throw new BadRequestException(
        'startDate and endDate are required for custom range',
      );
    }

    const parsedStart = this.parseIsoDateInput(startDate);
    const parsedEnd = this.parseIsoDateInput(endDate);

    if (!parsedStart || !parsedEnd) {
      throw new BadRequestException('Dates must be in YYYY-MM-DD format');
    }

    if (parsedStart.getTime() > parsedEnd.getTime()) {
      throw new BadRequestException(
        'startDate must be less than or equal to endDate',
      );
    }

    return {
      range: 'custom',
      startDate,
      endDate,
      isFiltered: true,
    };
  }

  private computeServiceWindowMetrics(request: SelfMarketingRequest | null): {
    serviceMomentum: number;
    daysRemaining: number | null;
  } {
    if (!request) {
      return {
        serviceMomentum: 0,
        daysRemaining: null,
      };
    }

    const startSource =
      request.subscription_start_date ||
      request.payment_date ||
      request.created_at;
    if (!startSource) {
      return {
        serviceMomentum: 0,
        daysRemaining: null,
      };
    }

    const start = new Date(startSource).getTime();
    const end = request.subscription_end_date
      ? new Date(request.subscription_end_date).getTime()
      : start + 30 * 24 * 60 * 60 * 1000;

    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return {
        serviceMomentum: 0,
        daysRemaining: null,
      };
    }

    const now = Date.now();
    const totalMs = end - start;
    const elapsedMs = Math.max(0, now - start);

    return {
      serviceMomentum: Math.max(
        0,
        Math.min(100, Math.round((elapsedMs / totalMs) * 100)),
      ),
      daysRemaining: Math.max(
        0,
        Math.ceil((end - now) / (1000 * 60 * 60 * 24)),
      ),
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Verify payment + create request record
  // ─────────────────────────────────────────────────────────────────────────────
  async verifyPaymentAndCreateRequest(
    userId: number,
    dto: CreateSelfMarketingOrderDto,
  ) {
    // Security: never allow credential fields — DTO has no such fields
    const provider = await this.paymentGatewayFactory.getActiveProvider();
    let verified = false;
    try {
      const vr = await provider.verifyPayment({
        sessionId: dto.stripe_payment_id,
      });
      verified = vr?.status === 'paid' || vr?.status === 'COMPLETED';
    } catch {
      throw new BadRequestException('Payment verification failed');
    }
    if (!verified) {
      throw new BadRequestException('Payment has not been completed');
    }

    // Check for existing request to prevent duplicates
    const existingRequest = await this.requestRepo.findOne({
      where: { stripe_payment_id: dto.stripe_payment_id },
    });

    if (existingRequest) {
      return existingRequest;
    }

    // Insert Transaction
    const transaction = this.transactionRepo.create({
      payment_id: dto.stripe_payment_id,
      user_id: userId,
      transaction_type: TransactionType.DEBIT,
      service_type: 'self_marketing',
      payment_mode: 'stripe',
      payment_amount: SELF_MARKETING_PRICE_USD,
      currency: 'USD',
    });
    const savedTx = await this.transactionRepo.save(transaction);

    // Create SelfMarketingRequest
    const smRequest = this.requestRepo.create({
      user_id: userId,
      stripe_payment_id: dto.stripe_payment_id,
      plan: dto.plan || 'self_marketing_225',
      payment_amount: SELF_MARKETING_PRICE_USD,
      payment_status: 'completed',
      request_status: 'pending_assignment',
      transaction_id: savedTx.id,
      payment_date: new Date(),
      payment_method: 'stripe',
      resume_url: dto.resume_url || null,
      cover_letter: dto.cover_letter_url || null,
      linkedin: dto.linkedin || null,
      github: dto.github || null,
    } as any);

    const saved = await this.requestRepo.save(smRequest);
    return saved;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Get own latest request
  // ─────────────────────────────────────────────────────────────────────────────
  async getMyRequest(userId: number) {
    const req = await this.requestRepo.findOne({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
      relations: ['agentUser'],
    });

    if (!req) return null;

    // Resolve assignment for agent details
    let agentProfile: AgentProfile | null = null;
    if (req.assigned_agent) {
      agentProfile = await this.agentProfileRepo.findOne({
        where: { user_id: req.assigned_agent },
      });
    }

    return {
      id: req.id,
      request_status: req.request_status,
      payment_status: req.payment_status,
      plan: req.plan,
      payment_amount: req.payment_amount,
      payment_date: req.payment_date,
      subscription_start_date: req.subscription_start_date,
      subscription_end_date: req.subscription_end_date,
      resume_url: req.resume_url,
      linkedin: req.linkedin,
      github: req.github,
      created_at: req.created_at,
      agent: req.agentUser
        ? {
            id: req.agentUser.id,
            first_name: req.agentUser.first_name,
            last_name: req.agentUser.last_name,
            avatar: req.agentUser.avatar,
            specialty: agentProfile?.specialty || null,
          }
        : null,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Get delegation status
  // ─────────────────────────────────────────────────────────────────────────────
  async getDelegationStatus(userId: number) {
    const qb = this.assignmentRepo.createQueryBuilder('assignment')
      .select(['assignment.agent_id'])
      .innerJoin('assignment.request', 'request')
      .innerJoinAndSelect('assignment.agent', 'agent')
      .where("assignment.status = 'active'")
      .andWhere('(assignment.expires_at IS NULL OR assignment.expires_at > NOW())')
      .andWhere('request.user_id = :userId', { userId })
      .limit(1);

    const activeAssignment = await qb.getOne();

    if (!activeAssignment) {
      return { isManagedByAgent: false, agentId: null, agentName: null };
    }

    return {
      isManagedByAgent: true,
      agentId: activeAssignment.agent_id,
      agentName: activeAssignment.agent 
        ? `${activeAssignment.agent.first_name} ${activeAssignment.agent.last_name}`.trim()
        : null
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Analytics (only when assignment active)
  // ─────────────────────────────────────────────────────────────────────────────
  async getAnalytics(
    userId: number,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    const req = await this.requestRepo.findOne({
      where: {
        user_id: userId,
        request_status: In(['assigned', 'active']),
      },
      relations: ['agentUser'],
      order: { created_at: 'DESC' },
    });

    if (!req) {
      throw new ForbiddenException(
        'Analytics are only available after an agent has been assigned',
      );
    }

    const dateRange = this.resolveAnalyticsDateRange(range, startDate, endDate);
    const hasDateFilter = dateRange.isFiltered;

    const statsParams: Array<number | string> = [userId];
    let appliedRangeFilter = '';
    let viewedRangeFilter = '';
    let sentWindowCondition = 'j.applied_date::date = CURRENT_DATE';

    if (hasDateFilter) {
      statsParams.push(
        dateRange.startDate as string,
        dateRange.endDate as string,
      );
      appliedRangeFilter =
        ' AND j.applied_date::date BETWEEN $2::date AND $3::date';
      viewedRangeFilter =
        ' AND j.last_viewed_date::date BETWEEN $2::date AND $3::date';
      sentWindowCondition =
        'j.applied_date::date BETWEEN $2::date AND $3::date';
    }

    // Pull real stats from cp.jobs (where agent activity is actually tracked)
    const [statsRow] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE j.applied = true${appliedRangeFilter}) AS total_applied,
         COUNT(*) FILTER (WHERE j.interviewed = true${appliedRangeFilter}) AS interviews,
         COUNT(*) FILTER (WHERE j.offered = true${appliedRangeFilter}) AS offers,
         COUNT(*) FILTER (WHERE j.viewed = true${viewedRangeFilter}) AS total_views,
         COUNT(*) FILTER (WHERE j.applied = true AND ${sentWindowCondition}) AS sent_today
       FROM cp.jobs j
       WHERE j.user_id = $1`,
      statsParams,
    );

    const velocityRows = hasDateFilter
      ? await this.dataSource.query(
          `SELECT
             TO_CHAR(j.applied_date::date, 'Mon DD') AS period_label,
             j.applied_date::date AS period_date,
             COUNT(*) AS applied,
             COUNT(*) FILTER (WHERE j.interviewed = true OR j.offered = true) AS replied
           FROM cp.jobs j
           WHERE j.user_id = $1
             AND j.applied = true
             AND j.applied_date IS NOT NULL
             AND j.applied_date::date BETWEEN $2::date AND $3::date
           GROUP BY j.applied_date::date
           ORDER BY j.applied_date::date ASC`,
          [userId, dateRange.startDate as string, dateRange.endDate as string],
        )
      : await this.dataSource.query(
          `SELECT
             TO_CHAR(j.applied_date, 'Mon') AS period_label,
             DATE_TRUNC('month', j.applied_date) AS period_date,
             COUNT(*) AS applied,
             COUNT(*) FILTER (WHERE j.interviewed = true OR j.offered = true) AS replied
           FROM cp.jobs j
           WHERE j.user_id = $1
             AND j.applied = true
             AND j.applied_date IS NOT NULL
           GROUP BY TO_CHAR(j.applied_date, 'Mon'), DATE_TRUNC('month', j.applied_date)
           ORDER BY DATE_TRUNC('month', j.applied_date) DESC
           LIMIT 6`,
          [userId],
        );

    const normalizedVelocityRows = hasDateFilter
      ? velocityRows
      : velocityRows.slice().reverse();

    let resumesCreatedByAgent = 0;
    let coverLettersCreatedByAgent = 0;
    if (req.assigned_agent) {
      const generatedContentRows = hasDateFilter
        ? await this.dataSource.query(
            `SELECT
               (SELECT COUNT(*)
                FROM cp.resumes r
                WHERE r.user_id = $1
                  AND r.acted_by_agent_id = $2
                  AND r.created_on::date BETWEEN $3::date AND $4::date) AS resumes_created_by_agent,
               (SELECT COUNT(*)
                FROM cp.cover_letters cl
                WHERE cl.user_id = $1
                  AND cl.acted_by_agent_id = $2
                  AND cl.created_on::date BETWEEN $3::date AND $4::date) AS cover_letters_created_by_agent`,
            [
              userId,
              req.assigned_agent,
              dateRange.startDate,
              dateRange.endDate,
            ],
          )
        : await this.dataSource.query(
            `SELECT
               (SELECT COUNT(*)
                FROM cp.resumes r
                WHERE r.user_id = $1
                  AND r.acted_by_agent_id = $2) AS resumes_created_by_agent,
               (SELECT COUNT(*)
                FROM cp.cover_letters cl
                WHERE cl.user_id = $1
                  AND cl.acted_by_agent_id = $2) AS cover_letters_created_by_agent`,
            [userId, req.assigned_agent],
          );

      const [generatedCounts] = generatedContentRows;
      resumesCreatedByAgent =
        parseInt(generatedCounts?.resumes_created_by_agent) || 0;
      coverLettersCreatedByAgent =
        parseInt(generatedCounts?.cover_letters_created_by_agent) || 0;
    }

    // Top matches from job_match_results
    const topMatchRows = await this.dataSource.query(
      `SELECT
         jmr.job_score       AS match_score,
         COALESCE(j.company_name, jmr.job_title, 'Unknown') AS company_name,
         j.company_logo_url
       FROM cp.job_match_results jmr
       LEFT JOIN cp.jobs j ON j.id = jmr.job_id
       WHERE jmr.user_id = $1 AND jmr.status = 'complete' AND jmr.job_score IS NOT NULL
       ORDER BY jmr.job_score DESC
       LIMIT 7`,
      [userId],
    );

    let agentProfile: AgentProfile | null = null;
    if (req.assigned_agent) {
      agentProfile = await this.agentProfileRepo.findOne({
        where: { user_id: req.assigned_agent },
      });
    }

    // Service phase momentum
    let serviceMomentum = 0;
    let daysRemaining: number | null = null;
    if (req.subscription_start_date) {
      const start = new Date(req.subscription_start_date).getTime();
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      const end = start + THIRTY_DAYS_MS;
      const now = Date.now();
      serviceMomentum = Math.min(
        100,
        Math.round(((now - start) / THIRTY_DAYS_MS) * 100),
      );
      daysRemaining = Math.max(
        0,
        Math.ceil((end - now) / (1000 * 60 * 60 * 24)),
      );
    }

    return {
      total_applied: parseInt(statsRow.total_applied) || 0,
      interviews: parseInt(statsRow.interviews) || 0,
      offers: parseInt(statsRow.offers) || 0,
      total_views: parseInt(statsRow.total_views) || 0,
      sent_today: parseInt(statsRow.sent_today) || 0,
      velocity: normalizedVelocityRows.map((r: any) => ({
        month: r.period_label,
        applied: parseInt(r.applied) || 0,
        replied: parseInt(r.replied) || 0,
      })),
      resumes_created_by_agent: resumesCreatedByAgent,
      cover_letters_created_by_agent: coverLettersCreatedByAgent,
      top_matches: topMatchRows.map((r: any) => ({
        company_name: r.company_name,
        company_logo_url: r.company_logo_url || null,
        match_score: parseInt(r.match_score) || 0,
      })),
      agent: req.agentUser
        ? {
            id: req.agentUser.id,
            name: `${req.agentUser.first_name} ${req.agentUser.last_name}`.trim(),
            avatar: req.agentUser.avatar,
            specialty: agentProfile?.specialty || null,
            linkedin_url: req.agentUser.linkedin_url || null,
          }
        : null,
      service_momentum: serviceMomentum,
      days_remaining: daysRemaining,
      subscription_end_date: req.subscription_end_date,
      filters: {
        range: dateRange.range,
        start_date: dateRange.startDate,
        end_date: dateRange.endDate,
        is_filtered: hasDateFilter,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // USER: Get own applications (paginated) — pulled from cp.jobs
  // ─────────────────────────────────────────────────────────────────────────────
  async getMyApplications(
    userId: number,
    page = 1,
    limit = 15,
    status?: string,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    // Whitelist status values to prevent injection
    const ALLOWED = [
      'applied',
      'interview',
      'interview_scheduled',
      'offer',
      'rejected',
      '',
    ];
    const safeStatus = ALLOWED.includes(status ?? '') ? (status ?? '') : '';

    let statusFilter: string;
    if (safeStatus === 'applied') {
      statusFilter =
        'j.applied = true AND (j.interviewed IS NOT TRUE) AND (j.offered IS NOT TRUE) AND (j.rejected IS NOT TRUE)';
    } else if (
      safeStatus === 'interview' ||
      safeStatus === 'interview_scheduled'
    ) {
      statusFilter = 'j.interviewed = true';
    } else if (safeStatus === 'offer') {
      statusFilter = 'j.offered = true';
    } else if (safeStatus === 'rejected') {
      statusFilter = 'j.rejected = true';
    } else {
      statusFilter =
        '(j.applied = true OR j.interviewed = true OR j.offered = true OR j.rejected = true)';
    }

    const dateRange = this.resolveAnalyticsDateRange(range, startDate, endDate);
    const whereParts = ['j.user_id = $1', `(${statusFilter})`];
    const baseParams: Array<number | string> = [userId];
    let nextParam = 2;

    if (dateRange.isFiltered) {
      whereParts.push(
        `j.applied_date::date BETWEEN $${nextParam}::date AND $${nextParam + 1}::date`,
      );
      baseParams.push(
        dateRange.startDate as string,
        dateRange.endDate as string,
      );
      nextParam += 2;
    }

    const offset = (page - 1) * limit;
    const rowsParams = [...baseParams, limit, offset];

    const rows = await this.dataSource.query(
      `SELECT
         j.id,
         j.company_name,
         j.company_logo_url,
         j.job_title,
         j.city,
         j.country,
         j.job_link,
         j.applied_date,
         j.applied,
         j.interviewed,
         j.offered,
         j.rejected,
         j.acted_by_agent_id,
         j.job_level,
         j.role,
         jmr.job_score     AS match_score,
         jmr.match_label   AS match_label
       FROM cp.jobs j
       LEFT JOIN LATERAL (
         SELECT
           job_score,
           result_json->>'matchQualityLabel' AS match_label
         FROM cp.job_match_results
         WHERE job_id = j.id AND user_id = j.user_id AND status = 'complete'
         ORDER BY job_score DESC NULLS LAST
         LIMIT 1
       ) jmr ON true
       WHERE ${whereParts.join(' AND ')}
       ORDER BY j.applied_date DESC NULLS LAST, j.created_on DESC
       LIMIT $${nextParam} OFFSET $${nextParam + 1}`,
      rowsParams,
    );

    const [countRow] = await this.dataSource.query(
      `SELECT COUNT(*) FROM cp.jobs j WHERE ${whereParts.join(' AND ')}`,
      baseParams,
    );

    const total = parseInt(countRow.count) || 0;

    const mapStatus = (j: any): string => {
      if (j.offered) return 'offer';
      if (j.interviewed) return 'interview_scheduled';
      if (j.rejected) return 'rejected';
      return 'applied';
    };

    return {
      items: rows.map((j: any) => ({
        id: j.id,
        company: j.company_name,
        company_logo_url: j.company_logo_url || null,
        role_title: j.job_title,
        seniority: j.job_level || j.role || null,
        city: j.city || null,
        country: j.country || null,
        job_url: j.job_link || null,
        application_status: mapStatus(j),
        notes: null,
        acted_by_agent_id: j.acted_by_agent_id
          ? Number(j.acted_by_agent_id)
          : null,
        applied_at: j.applied_date || new Date().toISOString(),
        match_score: j.match_score ? parseInt(j.match_score) : null,
        match_label: j.match_label || null,
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Get pending/assigned queue
  // ─────────────────────────────────────────────────────────────────────────────
  async getAdminQueue(statusFilter?: string, page = 1, limit = 15) {
    const statuses = statusFilter
      ? [statusFilter]
      : ['pending_assignment', 'assigned'];

    const [items, total] = await this.requestRepo.findAndCount({
      where: { request_status: In(statuses) },
      relations: ['user', 'agentUser'],
      order: { created_at: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const requestIds = items.map((r) => r.id);
    const assignments = requestIds.length
      ? await this.assignmentRepo.find({
          where: { request_id: In(requestIds), status: 'active' },
          select: ['request_id', 'created_at'],
        })
      : [];
    const assignedAtByRequestId = new Map<number, Date>();
    for (const a of assignments) {
      assignedAtByRequestId.set(a.request_id, a.created_at);
    }

    return {
      items: items.map((r) =>
        this.mapRequestToAdminView(r, assignedAtByRequestId.get(r.id)),
      ),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  private mapRequestToAdminView(r: SelfMarketingRequest, assignedAt?: Date) {
    const elapsed = Date.now() - new Date(r.created_at).getTime();
    const elapsedMinutes = Math.floor(elapsed / 60000);

    return {
      id: r.id,
      request_status: r.request_status,
      payment_status: r.payment_status,
      plan: r.plan,
      payment_amount: r.payment_amount,
      payment_date: r.payment_date,
      elapsed_minutes: elapsedMinutes,
      created_at: r.created_at,
      assigned_at: assignedAt || null,
      user: r.user
        ? {
            id: r.user.id,
            first_name: r.user.first_name,
            last_name: r.user.last_name,
            email: r.user.email,
            avatar: r.user.avatar,
            current_position: r.user.current_position,
          }
        : null,
      assigned_agent: r.agentUser
        ? {
            id: r.agentUser.id,
            first_name: r.agentUser.first_name,
            last_name: r.agentUser.last_name,
            avatar: r.agentUser.avatar,
          }
        : null,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: List available agents with capacity
  // ─────────────────────────────────────────────────────────────────────────────
  async getAgentList(specialty?: string) {
    const agentRole = await this.roleRepo.findOne({ where: { name: 'agent' } });
    if (!agentRole) return [];

    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.role', 'role')
      .where('role.name = :roleName', { roleName: 'agent' });

    const agents = await qb.getMany();

    const result = await Promise.all(
      agents.map(async (agent) => {
        const profile = await this.agentProfileRepo.findOne({
          where: { user_id: agent.id },
        });

        if (specialty && profile?.specialty) {
          const sp = specialty.toLowerCase();
          if (!profile.specialty.toLowerCase().includes(sp)) return null;
        }

        const currentLoad = await this.assignmentRepo.count({
          where: { agent_id: agent.id, status: 'active' },
        });

        const maxCap = profile?.max_capacity ?? 10;
        return {
          id: agent.id,
          first_name: agent.first_name,
          last_name: agent.last_name,
          avatar: agent.avatar,
          specialty: profile?.specialty || null,
          is_available: profile?.is_available ?? true,
          current_load: currentLoad,
          max_capacity: maxCap,
          is_full: currentLoad >= maxCap,
        };
      }),
    );

    return result.filter(Boolean);
  }

  private async getActiveAssignmentForAgentUser(
    agentId: number,
    userId: number,
  ) {
    const assignment = await this.assignmentRepo.findOne({
      where: {
        agent_id: agentId,
        status: 'active',
        request: { user_id: userId },
      },
      relations: ['request'],
    });

    if (!assignment) {
      throw new NotFoundException(
        'No active assignment found for this agent and user',
      );
    }

    if (assignment.expires_at && assignment.expires_at < new Date()) {
      throw new ForbiddenException('Assignment has expired');
    }

    return assignment;
  }

  async getAdminAgentAssignedUsers(agentId: number) {
    const agent = await this.userRepo.findOne({
      where: { id: agentId },
      relations: ['role'],
    });

    if (!agent || agent.role?.name !== 'agent') {
      throw new NotFoundException('Agent not found');
    }

    return this.getAgentAssignedUsers(agentId);
  }

  async getAdminAgentUserProfile(agentId: number, userId: number) {
    await this.getActiveAssignmentForAgentUser(agentId, userId);
    return this.getSafeUserProfile(userId);
  }

  async getAdminAgentUserMetrics(
    agentId: number,
    userId: number,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    const assignment = await this.getActiveAssignmentForAgentUser(
      agentId,
      userId,
    );
    return this.getAgentUserMetrics(
      userId,
      agentId,
      assignment.id,
      range,
      startDate,
      endDate,
    );
  }

  async getAdminAgentUserApplications(
    agentId: number,
    userId: number,
    page = 1,
    limit = 15,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    await this.getActiveAssignmentForAgentUser(agentId, userId);
    return this.getApplicationsForUser(
      userId,
      agentId,
      page,
      limit,
      range,
      startDate,
      endDate,
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Assign agent to user
  // ─────────────────────────────────────────────────────────────────────────────
  async assignAgent(adminId: number, dto: AssignAgentDto) {
    const smRequest = await this.requestRepo.findOne({
      where: { id: dto.request_id },
      relations: ['user'],
    });
    if (!smRequest)
      throw new NotFoundException('Self-marketing request not found');
    if (
      !['pending_assignment', 'assigned'].includes(smRequest.request_status)
    ) {
      throw new BadRequestException(
        `Cannot assign agent to a request with status '${smRequest.request_status}'`,
      );
    }

    const agentUser = await this.userRepo.findOne({
      where: { id: dto.agent_id },
      relations: ['role'],
    });
    if (!agentUser) throw new NotFoundException('Agent user not found');

    // Auto-upgrade role to 'agent' if not already
    if (agentUser.role?.name !== 'agent') {
      const agentRole = await this.roleRepo.findOne({
        where: { name: 'agent' },
      });
      if (!agentRole) {
        throw new NotFoundException(
          "Role 'agent' does not exist. Run the DB migration first.",
        );
      }
      agentUser.role = agentRole;
      // role_id update via raw query to avoid TypeORM FK issues
      await this.userRepo.query(
        `UPDATE cp.users SET role_id = $1 WHERE id = $2`,
        [agentRole.id, agentUser.id],
      );
    }

    // Determine scopes — filter out any blocked scopes
    const scopes = dto.allowed_scopes?.length
      ? filterBlockedScopes(dto.allowed_scopes)
      : [...DEFAULT_AGENT_SCOPES];

    if (dto.allowed_scopes?.length && hasBlockedScope(dto.allowed_scopes)) {
      throw new BadRequestException(
        'Provided scopes contain blocked operations (payment, billing, referral, password, etc.)',
      );
    }

    // Revoke any existing active assignment for this request
    await this.assignmentRepo.update(
      { request_id: dto.request_id, status: 'active' },
      { status: 'revoked', updated_at: new Date() },
    );

    // Create new assignment
    const assignment = this.assignmentRepo.create({
      request_id: dto.request_id,
      agent_id: dto.agent_id,
      assigned_by_admin_id: adminId,
      allowed_scopes: scopes,
      status: 'active',
      expires_at: dto.expires_at ? new Date(dto.expires_at) : null,
    });
    const savedAssignment = await this.assignmentRepo.save(assignment);

    // Upsert agent profile (specialty) and ensure it's available
    const existingProfile = await this.agentProfileRepo.findOne({
      where: { user_id: dto.agent_id },
    });
    if (!existingProfile) {
      await this.agentProfileRepo.save(
        this.agentProfileRepo.create({
          user_id: dto.agent_id,
          specialty: dto.specialty || 'Career Agent',
          max_capacity: 10,
          is_available: true,
        }),
      );
    } else {
      // Profile exists, update specialty and reactivate
      if (dto.specialty) {
        existingProfile.specialty = dto.specialty;
      }
      existingProfile.is_available = true; // Reactivate when assigned
      await this.agentProfileRepo.save(existingProfile);
    }

    // Update request
    smRequest.assigned_agent = dto.agent_id;
    smRequest.assigned_by = adminId;
    smRequest.request_status = 'assigned';
    await this.requestRepo.save(smRequest);

    await this.emailNotificationService.sendToUserByTag({
      userId: dto.agent_id,
      customTag: EmailCustomTags.AGENT_NEW_JOBSEEKER_ASSIGNED,
      role: 'AGENT',
      variables: {
        jobseeker_name: [smRequest.user?.first_name, smRequest.user?.last_name]
          .filter(Boolean)
          .join(' ')
          .trim(),
        jobseeker_email: smRequest.user?.email || '',
      },
      eventName: 'agent_assignment_created',
      entityId: `${savedAssignment.id}`,
      featureFlagKey: 'EMAIL_FEATURE_SELF_MARKETING_ENABLED',
    });

    return {
      assignment: savedAssignment,
      request_status: 'assigned',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Revoke assignment
  // ─────────────────────────────────────────────────────────────────────────────
  async revokeAssignment(assignmentId: number, adminId: number) {
    const assignment = await this.assignmentRepo.findOne({
      where: { id: assignmentId },
      relations: ['request'],
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.status === 'revoked') {
      throw new BadRequestException('Assignment is already revoked');
    }

    assignment.status = 'revoked';
    await this.assignmentRepo.save(assignment);

    // Reset request back to pending
    if (assignment.request) {
      assignment.request.request_status = 'pending_assignment';
      assignment.request.assigned_agent = null;
      assignment.request.assigned_by = null;
      await this.requestRepo.save(assignment.request);
    }

    return { success: true };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Complete request
  // ─────────────────────────────────────────────────────────────────────────────
  async completeRequest(requestId: number, adminId: number) {
    const request = await this.requestRepo.findOne({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Request not found');
    }

    if (request.request_status === 'completed') {
      throw new BadRequestException('Request is already completed');
    }

    request.request_status = 'completed';
    request.subscription_end_date = new Date();
    await this.requestRepo.save(request);

    // Revoke any active assignments for this request
    await this.assignmentRepo.update(
      { request_id: requestId, status: 'active' },
      { status: 'completed', updated_at: new Date() }
    );

    return { success: true };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Dashboard stats
  // ─────────────────────────────────────────────────────────────────────────────
  async getAdminStats() {
    const totalRequests = await this.requestRepo.count({
      where: {
        request_status: In(['pending_assignment', 'assigned', 'active']),
      },
    });
    const pendingRequests = await this.requestRepo.count({
      where: { request_status: 'pending_assignment' },
    });
    const agentRole = await this.roleRepo.findOne({ where: { name: 'agent' } });
    const activeAgents = agentRole
      ? await this.userRepo.count({
          where: { role: { id: agentRole.id } },
          relations: ['role'],
        })
      : 0;

    const appsTodayResult = await this.dataSource.query(
      `SELECT COUNT(*)::int AS cnt FROM cp.jobs WHERE acted_by_agent_id IS NOT NULL AND DATE(created_on) = CURRENT_DATE`,
    );
    const appsToday = appsTodayResult[0]?.cnt ?? 0;

    return {
      global_workload_pct:
        totalRequests > 0
          ? Math.min(
              99,
              Math.round((totalRequests / (activeAgents * 10 || 1)) * 100),
            )
          : 0,
      active_agents: activeAgents,
      new_requests: pendingRequests,
      total_requests: totalRequests,
      sla_adherence_pct: 99.2, // Placeholder — connect real SLA logic as needed
      apps_today: appsToday,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AGENT: Get own assigned users
  // ─────────────────────────────────────────────────────────────────────────────
  async getAgentAssignedUsers(agentId: number) {
    const assignments = await this.assignmentRepo.find({
      where: { agent_id: agentId, status: 'active' },
      relations: ['request', 'request.user'],
      order: { created_at: 'DESC' },
    });

    return Promise.all(
      assignments.map(async (a) => {
        const uid = a.request?.user_id;
        const [countRes, todayRes] = await Promise.all([
          this.dataSource.query(
            `SELECT COUNT(*)::int AS cnt FROM cp.jobs WHERE user_id = $1 AND acted_by_agent_id IS NOT NULL AND applied = true`,
            [uid],
          ),
          this.dataSource.query(
            `SELECT COUNT(*)::int AS cnt FROM cp.jobs WHERE user_id = $1 AND acted_by_agent_id IS NOT NULL AND applied = true AND DATE(created_on) = CURRENT_DATE`,
            [uid],
          ),
        ]);
        const appCount = countRes[0]?.cnt ?? 0;
        const todayApps = todayRes[0]?.cnt ?? 0;

        const user = a.request?.user;
        return {
          assignment_id: a.id,
          request_id: a.request_id,
          user_id: a.request?.user_id,
          user_name: user
            ? `${user.first_name} ${user.last_name}`.trim()
            : 'Unknown',
          user_avatar: user?.avatar || null,
          plan: a.request?.plan || null,
          total_applications: appCount,
          apps_today: todayApps,
          assigned_at: a.created_at,
          scopes: a.allowed_scopes,
        };
      }),
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AGENT: Safe user profile (no PII)
  // ─────────────────────────────────────────────────────────────────────────────
  async getSafeUserProfile(userId: number) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // Return ONLY safe, non-sensitive fields
    return {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      current_position: user.current_position,
      current_company: user.current_company,
      location: user.location,
      avatar: user.avatar,
      linkedin_url: user.linkedin_url,
      github_url: user.github_url,
      website_url: user.website_url,
      // Excluded: email, contact_number, referral balance, billing data, clerk_user_id
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AGENT: Date-filtered metrics for a single assigned user
  // ─────────────────────────────────────────────────────────────────────────────
  async getAgentUserMetrics(
    userId: number,
    agentId: number,
    assignmentId: number,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    const assignment = await this.assignmentRepo.findOne({
      where: {
        id: assignmentId,
        agent_id: agentId,
        status: 'active',
        request: { user_id: userId },
      },
      relations: ['request'],
    });

    if (!assignment) {
      throw new ForbiddenException('No active assignment found for this user');
    }

    if (assignment.expires_at && assignment.expires_at < new Date()) {
      throw new ForbiddenException('Assignment has expired');
    }

    const dateRange = this.resolveAnalyticsDateRange(range, startDate, endDate);
    const hasDateFilter = dateRange.isFiltered;

    const jobParams: Array<number | string> = [userId, agentId];
    let jobsRangeFilter = '';

    if (hasDateFilter) {
      jobParams.push(
        dateRange.startDate as string,
        dateRange.endDate as string,
      );
      jobsRangeFilter =
        ' AND j.applied_date::date BETWEEN $3::date AND $4::date';
    }

    const [jobStats] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE j.applied = true${jobsRangeFilter}) AS applications,
         COUNT(*) FILTER (WHERE j.interviewed = true${jobsRangeFilter}) AS interviews,
         COUNT(*) FILTER (WHERE j.offered = true${jobsRangeFilter}) AS offers
       FROM cp.jobs j
       WHERE j.user_id = $1
         AND j.acted_by_agent_id = $2`,
      jobParams,
    );

    const [todayStats] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS applications_today
       FROM cp.jobs j
       WHERE j.user_id = $1
         AND j.acted_by_agent_id = $2
         AND j.applied = true
         AND j.applied_date::date = CURRENT_DATE`,
      [userId, agentId],
    );

    const [generatedContentStats] = hasDateFilter
      ? await this.dataSource.query(
          `SELECT
             (SELECT COUNT(*)
              FROM cp.resumes r
              WHERE r.user_id = $1
                AND r.acted_by_agent_id = $2
                AND r.created_on::date BETWEEN $3::date AND $4::date) AS resumes_created_by_agent,
             (SELECT COUNT(*)
              FROM cp.cover_letters cl
              WHERE cl.user_id = $1
                AND cl.acted_by_agent_id = $2
                AND cl.created_on::date BETWEEN $3::date AND $4::date) AS cover_letters_created_by_agent`,
          [userId, agentId, dateRange.startDate, dateRange.endDate],
        )
      : await this.dataSource.query(
          `SELECT
             (SELECT COUNT(*)
              FROM cp.resumes r
              WHERE r.user_id = $1
                AND r.acted_by_agent_id = $2) AS resumes_created_by_agent,
             (SELECT COUNT(*)
              FROM cp.cover_letters cl
              WHERE cl.user_id = $1
                AND cl.acted_by_agent_id = $2) AS cover_letters_created_by_agent`,
          [userId, agentId],
        );

    const velocityRows = hasDateFilter
      ? await this.dataSource.query(
          `SELECT
             TO_CHAR(j.applied_date::date, 'Mon DD') AS period_label,
             j.applied_date::date AS period_date,
             COUNT(*) FILTER (WHERE j.applied = true) AS applied,
             COUNT(*) FILTER (WHERE j.interviewed = true OR j.offered = true) AS replied
           FROM cp.jobs j
           WHERE j.user_id = $1
             AND j.acted_by_agent_id = $2
             AND j.applied = true
             AND j.applied_date IS NOT NULL
             AND j.applied_date::date BETWEEN $3::date AND $4::date
           GROUP BY j.applied_date::date
           ORDER BY j.applied_date::date ASC`,
          [
            userId,
            agentId,
            dateRange.startDate as string,
            dateRange.endDate as string,
          ],
        )
      : await this.dataSource.query(
          `SELECT
             TO_CHAR(j.applied_date, 'Mon') AS period_label,
             DATE_TRUNC('month', j.applied_date) AS period_date,
             COUNT(*) FILTER (WHERE j.applied = true) AS applied,
             COUNT(*) FILTER (WHERE j.interviewed = true OR j.offered = true) AS replied
           FROM cp.jobs j
           WHERE j.user_id = $1
             AND j.acted_by_agent_id = $2
             AND j.applied = true
             AND j.applied_date IS NOT NULL
           GROUP BY TO_CHAR(j.applied_date, 'Mon'), DATE_TRUNC('month', j.applied_date)
           ORDER BY DATE_TRUNC('month', j.applied_date) DESC
           LIMIT 6`,
          [userId, agentId],
        );

    const applicationsCount = parseInt(jobStats?.applications, 10) || 0;
    const interviewsCount = parseInt(jobStats?.interviews, 10) || 0;
    const offersCount = parseInt(jobStats?.offers, 10) || 0;
    const resumesCreatedByAgent =
      parseInt(generatedContentStats?.resumes_created_by_agent, 10) || 0;
    const coverLettersCreatedByAgent =
      parseInt(generatedContentStats?.cover_letters_created_by_agent, 10) || 0;
    const todayApplications = parseInt(todayStats?.applications_today, 10) || 0;

    const isSingleDayFilter =
      hasDateFilter &&
      dateRange.startDate !== null &&
      dateRange.endDate !== null &&
      dateRange.startDate === dateRange.endDate;

    const dailyTarget = 30;
    const dailyActual = isSingleDayFilter
      ? applicationsCount
      : todayApplications;
    const dailyRemaining = Math.max(0, dailyTarget - dailyActual);
    const dailyProgressPercent = Math.min(
      100,
      Math.round((dailyActual / dailyTarget) * 100),
    );

    const normalizedVelocityRows = hasDateFilter
      ? velocityRows
      : velocityRows.slice().reverse();

    const serviceWindow = this.computeServiceWindowMetrics(
      assignment.request || null,
    );

    return {
      user_id: userId,
      assignment_id: assignment.id,
      counts: {
        applications: applicationsCount,
        interviews: interviewsCount,
        offers: offersCount,
        resumes_created_by_agent: resumesCreatedByAgent,
        cover_letters_created_by_agent: coverLettersCreatedByAgent,
      },
      daily_target: {
        target: dailyTarget,
        actual: dailyActual,
        remaining: dailyRemaining,
        progress_percent: dailyProgressPercent,
      },
      velocity: normalizedVelocityRows.map((row: any) => ({
        month: row.period_label,
        applied: parseInt(row.applied, 10) || 0,
        replied: parseInt(row.replied, 10) || 0,
      })),
      service: {
        days_remaining: serviceWindow.daysRemaining,
        service_momentum: serviceWindow.serviceMomentum,
        subscription_end_date:
          assignment.request?.subscription_end_date || null,
      },
      filters: {
        range: dateRange.range,
        start_date: dateRange.startDate,
        end_date: dateRange.endDate,
        is_filtered: hasDateFilter,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AGENT: Get applications (from cp.jobs) for an assigned user
  // ─────────────────────────────────────────────────────────────────────────────
  async getApplicationsForUser(
    userId: number,
    agentId: number,
    page = 1,
    limit = 15,
    range = 'all',
    startDate?: string,
    endDate?: string,
  ) {
    const dateRange = this.resolveAnalyticsDateRange(range, startDate, endDate);
    const whereParts = [
      'j.user_id = $1',
      'j.acted_by_agent_id = $2',
      'j.applied = true',
    ];
    const baseParams: Array<number | string> = [userId, agentId];
    let nextParam = 3;

    if (dateRange.isFiltered) {
      whereParts.push(
        `j.applied_date::date BETWEEN $${nextParam}::date AND $${nextParam + 1}::date`,
      );
      baseParams.push(
        dateRange.startDate as string,
        dateRange.endDate as string,
      );
      nextParam += 2;
    }

    const offset = (page - 1) * limit;
    const rowsParams = [...baseParams, limit, offset];

    const [rows, countRes] = await Promise.all([
      this.dataSource.query(
        `SELECT id,
                company_name    AS company,
                job_title       AS role_title,
                job_link        AS job_url,
                CASE
                  WHEN offered      = true THEN 'offer'
                  WHEN rejected     = true THEN 'rejected'
                  WHEN interviewed  = true THEN 'interview_scheduled'
                  ELSE 'applied'
                END             AS application_status,
                NULL::text      AS notes,
                COALESCE(applied_date, created_on) AS created_at
         FROM cp.jobs j
         WHERE ${whereParts.join(' AND ')}
         ORDER BY j.applied_date DESC NULLS LAST, j.created_on DESC
         LIMIT $${nextParam} OFFSET $${nextParam + 1}`,
        rowsParams,
      ),
      this.dataSource.query(
        `SELECT COUNT(*)::int AS cnt FROM cp.jobs j WHERE ${whereParts.join(' AND ')}`,
        baseParams,
      ),
    ]);

    const total = countRes[0]?.cnt ?? 0;

    return {
      items: rows,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      filters: {
        range: dateRange.range,
        start_date: dateRange.startDate,
        end_date: dateRange.endDate,
        is_filtered: dateRange.isFiltered,
      },
    };
  }
}
