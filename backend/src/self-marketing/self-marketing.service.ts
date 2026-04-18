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
import { SelfMarketingApplication } from './entities/self-marketing-application.entity';
import { CreateSelfMarketingOrderDto } from './dto/create-self-marketing-order.dto';
import { AssignAgentDto } from './dto/assign-agent.dto';
import { CreateApplicationDto } from './dto/create-application.dto';
import { DEFAULT_AGENT_SCOPES, filterBlockedScopes, hasBlockedScope } from './scopes.constants';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { Transaction, TransactionType } from '../billing/entities/transaction.entity';
import { PaymentGatewayFactory } from '../subscriptions/payment-gateway.factory';

const SELF_MARKETING_PRICE_USD = 400;
const SELF_MARKETING_PRICE_CENTS = SELF_MARKETING_PRICE_USD * 100;

@Injectable()
export class SelfMarketingService {
  constructor(
    @InjectRepository(SelfMarketingRequest)
    private requestRepo: Repository<SelfMarketingRequest>,
    @InjectRepository(AgentProfile)
    private agentProfileRepo: Repository<AgentProfile>,
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
    @InjectRepository(SelfMarketingApplication)
    private applicationRepo: Repository<SelfMarketingApplication>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    @InjectRepository(Transaction)
    private transactionRepo: Repository<Transaction>,
    private paymentGatewayFactory: PaymentGatewayFactory,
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
      const vr = await provider.verifyPayment({ sessionId: dto.stripe_payment_id });
      verified = vr?.status === 'paid' || vr?.status === 'COMPLETED';
    } catch {
      throw new BadRequestException('Payment verification failed');
    }
    if (!verified) {
      throw new BadRequestException('Payment has not been completed');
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
      plan: dto.plan || 'self_marketing_400',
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
  // USER: Analytics (only when assignment active)
  // ─────────────────────────────────────────────────────────────────────────────
  async getAnalytics(userId: number) {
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

    // Pull real stats from cp.jobs (where agent activity is actually tracked)
    const [statsRow] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE applied = true)                                          AS total_applied,
         COUNT(*) FILTER (WHERE interviewed = true)                                      AS interviews,
         COUNT(*) FILTER (WHERE offered = true)                                          AS offers,
         COUNT(*) FILTER (WHERE viewed = true)                                           AS total_views,
         COUNT(*) FILTER (WHERE applied = true AND applied_date::date = CURRENT_DATE)    AS sent_today
       FROM cp.jobs
       WHERE user_id = $1`,
      [userId],
    );

    // Velocity: last 6 months grouped by month
    const velocityRows = await this.dataSource.query(
      `SELECT
         TO_CHAR(applied_date, 'Mon') AS month,
         DATE_TRUNC('month', applied_date) AS month_date,
         COUNT(*) AS applied,
         COUNT(*) FILTER (WHERE interviewed = true OR offered = true) AS replied
       FROM cp.jobs
       WHERE user_id = $1 AND applied = true AND applied_date IS NOT NULL
       GROUP BY TO_CHAR(applied_date, 'Mon'), DATE_TRUNC('month', applied_date)
       ORDER BY DATE_TRUNC('month', applied_date) DESC
       LIMIT 6`,
      [userId],
    );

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
      velocity: velocityRows
        .slice()
        .reverse()
        .map((r: any) => ({
          month: r.month,
          applied: parseInt(r.applied) || 0,
          replied: parseInt(r.replied) || 0,
        })),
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
  ) {
    // Whitelist status values to prevent injection
    const ALLOWED = ['applied', 'interview', 'interview_scheduled', 'offer', 'rejected', ''];
    const safeStatus = ALLOWED.includes(status ?? '') ? (status ?? '') : '';

    let statusFilter: string;
    if (safeStatus === 'applied') {
      statusFilter = 'AND j.applied = true AND (j.interviewed IS NOT TRUE) AND (j.offered IS NOT TRUE) AND (j.rejected IS NOT TRUE)';
    } else if (safeStatus === 'interview' || safeStatus === 'interview_scheduled') {
      statusFilter = 'AND j.interviewed = true';
    } else if (safeStatus === 'offer') {
      statusFilter = 'AND j.offered = true';
    } else if (safeStatus === 'rejected') {
      statusFilter = 'AND j.rejected = true';
    } else {
      statusFilter = 'AND (j.applied = true OR j.interviewed = true OR j.offered = true OR j.rejected = true)';
    }

    const offset = (page - 1) * limit;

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
       WHERE j.user_id = $1
       ${statusFilter}
       ORDER BY j.applied_date DESC NULLS LAST, j.created_on DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );

    const [countRow] = await this.dataSource.query(
      `SELECT COUNT(*) FROM cp.jobs j WHERE j.user_id = $1 ${statusFilter}`,
      [userId],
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
        acted_by_agent_id: j.acted_by_agent_id ? Number(j.acted_by_agent_id) : null,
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
  async getAdminQueue(
    statusFilter?: string,
    page = 1,
    limit = 15,
  ) {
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

    return {
      items: items.map((r) => this.mapRequestToAdminView(r)),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  private mapRequestToAdminView(r: SelfMarketingRequest) {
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

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Assign agent to user
  // ─────────────────────────────────────────────────────────────────────────────
  async assignAgent(adminId: number, dto: AssignAgentDto) {
    const smRequest = await this.requestRepo.findOne({
      where: { id: dto.request_id },
      relations: ['user'],
    });
    if (!smRequest) throw new NotFoundException('Self-marketing request not found');
    if (!['pending_assignment', 'assigned'].includes(smRequest.request_status)) {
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
      const agentRole = await this.roleRepo.findOne({ where: { name: 'agent' } });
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
    let scopes = dto.allowed_scopes?.length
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

    // Upsert agent profile (specialty)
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
    } else if (dto.specialty) {
      existingProfile.specialty = dto.specialty;
      await this.agentProfileRepo.save(existingProfile);
    }

    // Update request
    smRequest.assigned_agent = dto.agent_id;
    smRequest.assigned_by = adminId;
    smRequest.request_status = 'assigned';
    await this.requestRepo.save(smRequest);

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
  // ADMIN: Dashboard stats
  // ─────────────────────────────────────────────────────────────────────────────
  async getAdminStats() {
    const totalRequests = await this.requestRepo.count({
      where: { request_status: In(['pending_assignment', 'assigned', 'active']) },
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

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const appsToday = await this.applicationRepo.count({
      where: { applied_at: todayStart } as any,
    });

    return {
      global_workload_pct: totalRequests > 0 ? Math.min(99, Math.round((totalRequests / (activeAgents * 10 || 1)) * 100)) : 0,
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
        const appCount = await this.applicationRepo.count({
          where: { user_id: a.request?.user_id, request_id: a.request_id },
        });
        const todayApps = await this.applicationRepo
          .createQueryBuilder('app')
          .where('app.user_id = :uid', { uid: a.request?.user_id })
          .andWhere('app.request_id = :rid', { rid: a.request_id })
          .andWhere('DATE(app.applied_at) = CURRENT_DATE')
          .getCount();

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
  // AGENT: Add application on behalf of user (audit-trailed)
  // ─────────────────────────────────────────────────────────────────────────────
  async addApplicationForUser(
    userId: number,
    agentId: number,
    dto: CreateApplicationDto,
  ) {
    // Get the active request for this user
    const smRequest = await this.requestRepo.findOne({
      where: {
        user_id: userId,
        request_status: In(['assigned', 'active']),
      },
      order: { created_at: 'DESC' },
    });
    if (!smRequest) {
      throw new NotFoundException(
        'No active self-marketing request found for this user',
      );
    }

    const app = this.applicationRepo.create({
      request_id: smRequest.id,
      user_id: userId,
      acted_by_agent_id: agentId, // Always set — audit trail
      company: dto.company,
      role_title: dto.role_title,
      job_url: dto.job_url || null,
      application_status: (dto.application_status as any) || 'applied',
      notes: dto.notes || null,
    } as any);

    return this.applicationRepo.save(app);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AGENT: Get applications for an assigned user
  // ─────────────────────────────────────────────────────────────────────────────
  async getApplicationsForUser(userId: number, agentId: number, page = 1, limit = 15) {
    const [items, total] = await this.applicationRepo.findAndCount({
      where: { user_id: userId },
      order: { applied_at: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // ADMIN: Update application status
  // ─────────────────────────────────────────────────────────────────────────────
  async updateApplicationStatus(appId: number, status: string) {
    const app = await this.applicationRepo.findOne({ where: { id: appId } });
    if (!app) throw new NotFoundException('Application not found');
    app.application_status = status as any;
    return this.applicationRepo.save(app);
  }
}
