import {
  Controller,
  Delete,
  Get,
  ParseIntPipe,
  Patch,
  Post,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  ProfileRequest,
  ProfileRequestStatus,
  ProfileType,
  profileTypeToRoleName,
} from '../users/entities/profile-request.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';
import { CreateConsultationServiceDto } from './dto/create-consultation-service.dto';
import { UpdateConsultationServiceDto } from './dto/update-consultation-service.dto';
import { CreateSubscriptionPlanDto } from './dto/create-subscription-plan.dto';
import { UpdateConsultationBenefitsDto } from './dto/update-consultation-benefits.dto';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';
import { ConsultationStatus } from '../consultation/entities/user-consultation.entity';
import { NotificationService } from '../notifications/notification.service';
import { NotificationTypeId } from '../notifications/entities/notification.entity';

type ConsultantCommissionType = 'service' | 'consultant_profile';

type SqlExecutor = {
  query: (query: string, parameters?: any[]) => Promise<any[]>;
};

type CommissionHistoryColumns = {
  historyId: string | null;
  consultantId: string | null;
  updatedByAdminId: string | null;
  previousPercentage: string | null;
  newPercentage: string | null;
  previousType: string | null;
  newType: string | null;
  changedOn: string | null;
};

@Controller('admin')
@UseGuards(ClerkAuthGuard, RolesGuard)
export class AdminController {
  private readonly clerkClient;
  private consultantProfileCommissionColumnsReady: boolean | null = null;
  private consultantCommissionHistoryColumnsCache: Set<string> | null = null;

  constructor(
    @InjectRepository(ProfileRequest)
    private profileRequestRepo: Repository<ProfileRequest>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    private readonly emailNotificationService: EmailNotificationService,
    private readonly notificationService: NotificationService,
    private configService: ConfigService,
    private dataSource: DataSource,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  private normalizeCommissionType(
    value: unknown,
  ): ConsultantCommissionType | null {
    const normalized = String(value || '')
      .trim()
      .toLowerCase();
    if (normalized === 'service') {
      return 'service';
    }
    if (normalized === 'consultant_profile') {
      return 'consultant_profile';
    }

    return null;
  }

  private normalizeCommissionPercentage(value: unknown): number | null {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      return null;
    }

    return Number(parsed.toFixed(2));
  }

  private parseDbBoolean(value: unknown): boolean | null {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['true', 't', '1', 'yes', 'y'].includes(normalized)) return true;
      if (['false', 'f', '0', 'no', 'n'].includes(normalized)) return false;
    }

    return null;
  }

  private async hasConsultantProfileCommissionColumns(
    executor: SqlExecutor,
  ): Promise<boolean> {
    if (this.consultantProfileCommissionColumnsReady !== null) {
      return this.consultantProfileCommissionColumnsReady;
    }

    const rows = await executor.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'cp'
        AND table_name = 'consultant_profiles'
        AND column_name IN ('commission_type', 'consultant_profile_commission_percentage')
      `,
    );

    const columns = new Set(
      rows.map((row) =>
        String(row?.column_name || '')
          .trim()
          .toLowerCase(),
      ),
    );

    this.consultantProfileCommissionColumnsReady =
      columns.has('commission_type') &&
      columns.has('consultant_profile_commission_percentage');

    return this.consultantProfileCommissionColumnsReady;
  }

  private async assertConsultantProfileCommissionColumns(
    executor: SqlExecutor,
  ): Promise<void> {
    const hasColumns =
      await this.hasConsultantProfileCommissionColumns(executor);
    if (!hasColumns) {
      throw new BadRequestException(
        'Consultant commission configuration columns are missing. Run the latest backend migrations.',
      );
    }
  }

  private async getConsultantCommissionHistoryColumns(
    executor: SqlExecutor,
  ): Promise<Set<string>> {
    if (this.consultantCommissionHistoryColumnsCache) {
      return this.consultantCommissionHistoryColumnsCache;
    }

    const rows = await executor.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'cp'
        AND table_name = 'consultant_commission_history'
      `,
    );

    this.consultantCommissionHistoryColumnsCache = new Set(
      rows
        .map((row) =>
          String(row?.column_name || '')
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    );

    return this.consultantCommissionHistoryColumnsCache;
  }

  private pickHistoryColumn(
    columns: Set<string>,
    candidates: string[],
  ): string | null {
    for (const candidate of candidates) {
      if (columns.has(candidate)) {
        return candidate;
      }
    }

    return null;
  }

  private quoteIdentifier(identifier: string): string {
    if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
      throw new BadRequestException(
        `Unsafe SQL identifier detected: ${identifier}`,
      );
    }

    return `"${identifier}"`;
  }

  private resolveHistoryColumns(
    columns: Set<string>,
  ): CommissionHistoryColumns {
    return {
      historyId: this.pickHistoryColumn(columns, ['id']),
      consultantId: this.pickHistoryColumn(columns, [
        'consultant_id',
        'consultant_user_id',
        'user_id',
      ]),
      updatedByAdminId: this.pickHistoryColumn(columns, [
        'updated_by',
        'updated_by_admin_id',
        'changed_by',
        'changed_by_user_id',
        'admin_user_id',
      ]),
      previousPercentage: this.pickHistoryColumn(columns, [
        'prev_percentage',
        'previous_percentage',
        'previous_commission_percentage',
        'old_percentage',
        'old_commission_percentage',
      ]),
      newPercentage: this.pickHistoryColumn(columns, [
        'new_percentage',
        'new_commission_percentage',
        'current_percentage',
      ]),
      previousType: this.pickHistoryColumn(columns, [
        'previous_commission_type',
        'previous_type',
        'old_commission_type',
        'old_type',
      ]),
      newType: this.pickHistoryColumn(columns, [
        'new_commission_type',
        'new_type',
        'current_commission_type',
      ]),
      changedOn: this.pickHistoryColumn(columns, [
        'created_on',
        'created_at',
        'changed_on',
        'updated_on',
        'updated_at',
      ]),
    };
  }

  private resolveEffectiveCommission(
    commissionType: ConsultantCommissionType,
    consultantProfileCommissionPercentage: number | null,
    serviceCommissionPercentage: number,
  ): number {
    const fallback = Number.isFinite(serviceCommissionPercentage)
      ? Number(serviceCommissionPercentage.toFixed(2))
      : 0;

    if (commissionType === 'consultant_profile') {
      return consultantProfileCommissionPercentage ?? 20;
    }

    return fallback;
  }

  private async resolveAdminUserIdFromRequest(
    executor: SqlExecutor,
    request: any,
  ): Promise<number> {
    const clerkUserId = String(
      request?.user?.sub || request?.user?.id || '',
    ).trim();
    if (!clerkUserId) {
      throw new BadRequestException(
        'Unable to identify authenticated admin user.',
      );
    }

    const rows = await executor.query(
      `SELECT id FROM cp.users WHERE clerk_user_id = $1 LIMIT 1`,
      [clerkUserId],
    );

    if (!rows.length) {
      throw new NotFoundException(
        'Authenticated admin user was not found in cp.users.',
      );
    }

    return Number(rows[0].id);
  }

  private async resolveServiceCommissionForProfile(
    executor: SqlExecutor,
    consultantProfileId: number,
  ): Promise<number> {
    if (!Number.isFinite(consultantProfileId) || consultantProfileId <= 0) {
      return 0;
    }

    const rows = await executor.query(
      `
      SELECT
        COALESCE(ms.default_commision_percentage, cs.commision_percentage, 0) AS commission_percentage
      FROM cp.consultant_service cs
      LEFT JOIN md.consultation_services ms ON ms.id = cs.service_id
      WHERE cs.consultant_id = $1
      ORDER BY cs.is_active DESC, cs.updated_on DESC NULLS LAST, cs.id DESC
      LIMIT 1
      `,
      [consultantProfileId],
    );

    const normalized = this.normalizeCommissionPercentage(
      rows[0]?.commission_percentage,
    );

    return normalized ?? 0;
  }

  private async insertCommissionHistory(
    executor: SqlExecutor,
    payload: {
      consultantUserId: number;
      updatedByAdminId: number;
      previousPercentage: number;
      newPercentage: number;
      previousType: ConsultantCommissionType;
      newType: ConsultantCommissionType;
    },
  ): Promise<void> {
    const columns = await this.getConsultantCommissionHistoryColumns(executor);
    if (!columns.size) {
      throw new BadRequestException(
        'cp.consultant_commission_history table is missing or inaccessible.',
      );
    }

    const mapping = this.resolveHistoryColumns(columns);
    if (
      !mapping.consultantId ||
      !mapping.updatedByAdminId ||
      !mapping.previousPercentage ||
      !mapping.newPercentage
    ) {
      throw new BadRequestException(
        'cp.consultant_commission_history does not expose required audit columns.',
      );
    }

    const insertColumns: string[] = [
      mapping.consultantId,
      mapping.updatedByAdminId,
      mapping.previousPercentage,
      mapping.newPercentage,
    ];
    const insertValues: any[] = [
      payload.consultantUserId,
      payload.updatedByAdminId,
      payload.previousPercentage,
      payload.newPercentage,
    ];

    if (mapping.previousType) {
      insertColumns.push(mapping.previousType);
      insertValues.push(payload.previousType);
    }

    if (mapping.newType) {
      insertColumns.push(mapping.newType);
      insertValues.push(payload.newType);
    }

    if (mapping.changedOn) {
      insertColumns.push(mapping.changedOn);
      insertValues.push(new Date().toISOString());
    }

    const sql = `
      INSERT INTO cp.consultant_commission_history (
        ${insertColumns.map((column) => this.quoteIdentifier(column)).join(', ')}
      )
      VALUES (${insertValues.map((_, index) => `$${index + 1}`).join(', ')})
    `;

    await executor.query(sql, insertValues);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ALL USERS  (tab=all)
  // ─────────────────────────────────────────────────────────────────────────

  @Get('all-users')
  @Roles('admin', 'super admin')
  async getAllUsers(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
    @Query('role') roleFilter = '',
    @Query('location') locationFilter = '',
  ) {
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
    const offset = (pageNum - 1) * pageSize;
    const searchText = (search || '').trim();
    const searchLike = `%${searchText}%`;
    const roleName = (roleFilter || '').trim().toLowerCase();
    const locationText = (locationFilter || '').trim().toLowerCase();

    const baseWhere = `
      WHERE (
        $1 = '' OR
        COALESCE(u.first_name, '') ILIKE $2 OR
        COALESCE(u.last_name, '') ILIKE $2 OR
        COALESCE(u.email, '') ILIKE $2
      )
      ${roleName ? `AND LOWER(COALESCE(r.name, '')) = $5` : ''}
      ${locationText ? `AND (LOWER(COALESCE(u.city, '')) ILIKE $${roleName ? 6 : 5} OR LOWER(COALESCE(u.location, '')) ILIKE $${roleName ? 6 : 5})` : ''}
    `;

    const baseParams: any[] = [searchText, searchLike];
    // $3 = pageSize, $4 = offset always added at query level
    // $5 = role filter (optional), $6 = location filter (optional)
    const filterParams: any[] = [];
    if (roleName) filterParams.push(roleName);
    if (locationText) filterParams.push(`%${locationText}%`);

    const countRows = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS total
      FROM cp.users u
      LEFT JOIN md.roles r ON r.id = u.role_id
      ${baseWhere}
      `,
      [...baseParams, ...filterParams],
    );
    const total = Number(countRows?.[0]?.total || 0);

    const rows = await this.dataSource.query(
      `
      SELECT
        u.id,
        u.first_name,
        u.last_name,
        u.email,
        u.avatar,
        u.city,
        u.state,
        u.country,
        u.location,
        u.onboarding_completed,
        u.is_active,
        u.current_company_start_date,
        u.created_at,
        r.name AS role_name,
        (
          SELECT wat.name
          FROM cp.user_work_authorizations uwa
          JOIN md.work_authorization_types wat ON wat.id = uwa.wa_type_id
          WHERE uwa.user_id = u.id AND uwa.is_active = true
          ORDER BY uwa.created_on DESC
          LIMIT 1
        ) AS visa_status,
        (
          SELECT COUNT(*)::int
          FROM cp.referrals ref
          WHERE ref.referrer_id = u.id
        ) AS referral_count
      FROM cp.users u
      LEFT JOIN md.roles r ON r.id = u.role_id
      ${baseWhere}
      ORDER BY u.created_at DESC NULLS LAST
      LIMIT $3 OFFSET $4
      `,
      [...baseParams, pageSize, offset, ...filterParams],
    );

    const data = rows.map((row: any) => {
      // Calculate experience years from current_company_start_date
      let experienceYears: number | null = null;
      if (row.current_company_start_date) {
        try {
          const start = new Date(row.current_company_start_date);
          if (!isNaN(start.getTime())) {
            const diffMs = Date.now() - start.getTime();
            experienceYears = Math.floor(
              diffMs / (1000 * 60 * 60 * 24 * 365.25),
            );
          }
        } catch {
          /* ignore */
        }
      }

      const locationDisplay =
        [row.city, row.state, row.country].filter(Boolean).join(', ') ||
        row.location ||
        null;

      return {
        id: Number(row.id),
        first_name: row.first_name || '',
        last_name: row.last_name || '',
        email: row.email || '',
        avatar: row.avatar || null,
        role: row.role_name || 'user',
        location: locationDisplay,
        visa_status: row.visa_status || null,
        referral_count: Number(row.referral_count || 0),
        experience_years: experienceYears,
        status:
          row.is_active === false
            ? 'Inactive'
            : row.onboarding_completed
              ? 'Active'
              : 'Pending',
        is_active: row.is_active !== false,
        created_at: row.created_at,
      };
    });

    return {
      data,
      meta: {
        total,
        page: pageNum,
        limit: pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  @Get('user-stats')
  @Roles('admin', 'super admin')
  async getUserStats(@Query('tab') tab = 'all') {
    if (tab === 'consultation') {
      // Consultation-specific stats
      const rows = await this.dataSource.query(
        `
        SELECT
          (SELECT COUNT(*)::int FROM cp.users u JOIN md.roles r ON r.id = u.role_id WHERE r.name = 'consultant') AS active_consultants,
          (SELECT COALESCE(SUM(t.payment_amount), 0)::float FROM cp.transactions t WHERE t.service_type = 'consultation') AS total_revenue,
          (SELECT COUNT(*)::int FROM cp.user_consultations WHERE status = $1) AS completed_sessions,
          (
            SELECT COUNT(*)::int FROM cp.user_consultations
            WHERE created_on >= date_trunc('month', NOW()) - interval '1 month'
              AND created_on < date_trunc('month', NOW())
          ) AS sessions_last_month,
          (
            SELECT COUNT(*)::int FROM cp.user_consultations
            WHERE created_on >= date_trunc('month', NOW())
          ) AS sessions_this_month
      `,
        [ConsultationStatus.COMPLETED],
      );
      const s = rows[0] || {};
      const sessLast = Number(s.sessions_last_month || 1);
      const sessThis = Number(s.sessions_this_month || 0);
      const sessionTrend =
        sessLast > 0
          ? `+ ${(((sessThis - sessLast) / sessLast) * 100).toFixed(1)}%`
          : null;

      return [
        {
          title: 'Total Revenue',
          value: `$${Number(s.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          trend: null,
        },
        {
          title: 'Completed Sessions',
          value: String(Number(s.completed_sessions || 0)),
          trend: sessionTrend,
        },
        {
          title: 'Active Consultants',
          value: String(Number(s.active_consultants || 0)),
          trend: null,
        },
        { title: 'Client Satisfaction', value: '94.8%', trend: null },
      ];
    }

    // Default: All Users tab stats — pulled from cp.jobs tracking table
    const jobRows = await this.dataSource
      .query(
        `
      SELECT
        COUNT(*) FILTER (WHERE applied = true)::int     AS total_applied,
        COUNT(*) FILTER (WHERE interviewed = true)::int AS interviewed,
        COUNT(*) FILTER (WHERE offered = true)::int     AS offer_made,
        COUNT(*) FILTER (WHERE rejected = true)::int    AS rejected,
        COUNT(*) FILTER (
          WHERE applied = true
            AND applied_date >= date_trunc('month', NOW()) - interval '1 month'
            AND applied_date <  date_trunc('month', NOW())
        )::int AS applied_last_month,
        COUNT(*) FILTER (
          WHERE applied = true
            AND applied_date >= date_trunc('month', NOW())
        )::int AS applied_this_month
      FROM cp.jobs
    `,
      )
      .catch(() => [{}]);

    const jb = jobRows[0] || {};
    const appliedThis = Number(jb.applied_this_month || 0);
    const appliedLast = Number(jb.applied_last_month || 0);
    let appliedTrend: string | null = null;
    if (appliedLast > 0) {
      appliedTrend = `${appliedThis >= appliedLast ? '+' : '-'} ${Math.abs(((appliedThis - appliedLast) / appliedLast) * 100).toFixed(1)}%`;
    }

    return [
      {
        title: 'Job Applied',
        value: String(Number(jb.total_applied || 0)),
        trend: appliedTrend,
      },
      {
        title: 'Interviewed',
        value: String(Number(jb.interviewed || 0)),
        trend: null,
      },
      {
        title: 'Offer Made',
        value: String(Number(jb.offer_made || 0)),
        trend: null,
      },
      {
        title: 'Rejected People',
        value: String(Number(jb.rejected || 0)),
        trend: null,
        isNegative: true,
      },
    ];
  }

  @Patch('users/:id/assign-agent')
  @Roles('admin', 'super admin')
  async assignAgentRole(@Param('id', ParseIntPipe) userId: number) {
    // 1. Find or create the 'agent' role
    let agentRole = await this.roleRepo.findOne({ where: { name: 'agent' } });
    if (!agentRole) {
      agentRole = this.roleRepo.create({
        name: 'agent',
        description: 'CareerPanda agent — assists job seekers',
      });
      agentRole = await this.roleRepo.save(agentRole);
    }

    // 2. Update user: set role_id + is_agent flag
    const updated = await this.dataSource.query<{ id: number }[]>(
      `UPDATE cp.users
          SET role_id = $1, is_agent = TRUE
        WHERE id = $2
       RETURNING id`,
      [agentRole.id, userId],
    );
    if (!updated.length) throw new NotFoundException('User not found');

    // 3. Upsert agent profile (create if new, touch updated_at if existing)
    await this.dataSource.query(
      `INSERT INTO cp.agent_profiles (user_id, is_available, max_capacity, created_at, updated_at)
       VALUES ($1, TRUE, 10, now(), now())
       ON CONFLICT (user_id) DO UPDATE SET updated_at = now()`,
      [userId],
    );

    return { success: true, message: 'User promoted to agent', role: 'agent' };
  }

  @Patch('users/:id/assign-role')
  @Roles('admin', 'super admin')
  async assignRole(
    @Param('id', ParseIntPipe) userId: number,
    @Body('role') roleName: string,
  ) {
    const ALLOWED_ROLES = [
      'author',
      'recruiter',
      'consultant',
      'agent',
      'job seeker',
    ];
    const normalized = (roleName || '').trim().toLowerCase();

    if (!ALLOWED_ROLES.includes(normalized)) {
      throw new BadRequestException(
        `Role "${roleName}" is not assignable. Allowed: ${ALLOWED_ROLES.join(', ')}`,
      );
    }

    // "job seeker" is the default role — always use role_id = 1 to avoid creating duplicates
    let role: any;
    if (normalized === 'job seeker') {
      role = await this.roleRepo.findOne({ where: { id: 1 } });
      if (!role) {
        // Fallback: find by name
        role = await this.roleRepo.findOne({ where: { name: 'job seeker' } });
      }
      if (!role) {
        throw new BadRequestException(
          'Default "job seeker" role (id=1) not found in database',
        );
      }
    } else {
      // Find or create the role
      role = await this.roleRepo.findOne({ where: { name: normalized } });
      if (!role) {
        role = this.roleRepo.create({
          name: normalized,
          description: `${normalized} role`,
        });
        role = await this.roleRepo.save(role);
      }
    }

    await this.dataSource.transaction(async (manager) => {
      // Check which optional flag columns exist on cp.users
      const flagCols = await manager.query<{ column_name: string }[]>(
        `SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'cp' AND table_name = 'users'
            AND column_name IN ('is_consultant', 'is_agent')`,
      );
      const hasIsConsultant = flagCols.some(
        (r) => r.column_name === 'is_consultant',
      );
      const hasIsAgent = flagCols.some((r) => r.column_name === 'is_agent');

      // Build the SET clause dynamically so we only touch columns that exist
      const setClauses: string[] = [
        `role_id = $1`,
        `onboarding_completed = TRUE`,
      ];
      const params: any[] = [role.id];

      if (hasIsAgent) {
        params.push(normalized === 'agent'); // $2
        setClauses.push(`is_agent = $${params.length}`);
      }
      if (hasIsConsultant) {
        params.push(normalized === 'consultant'); // $3 or $2
        setClauses.push(`is_consultant = $${params.length}`);
      }

      params.push(userId); // last param = WHERE id
      const updated = await manager.query<{ id: number }[]>(
        `UPDATE cp.users SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING id`,
        params,
      );
      if (!updated.length) throw new NotFoundException('User not found');

      // ── Consultant: create profile row if not exists, or reactivate if exists ──
      if (normalized === 'consultant') {
        // First, try to insert a new profile
        const insertResult = await manager.query(
          `INSERT INTO cp.consultant_profiles (
              consultant_id, about_me, carrer_journey, journey_through_resume,
              is_available, rating, created_on, updated_on
           )
           SELECT $1, NULL, NULL, FALSE, TRUE, 0, NOW(), NOW()
           WHERE NOT EXISTS (
             SELECT 1 FROM cp.consultant_profiles WHERE consultant_id = $1
           )
           RETURNING id`,
          [userId],
        );

        // If profile already exists, reactivate it
        if (insertResult.length === 0) {
          await manager.query(
            `UPDATE cp.consultant_profiles 
             SET is_available = TRUE, updated_on = NOW()
             WHERE consultant_id = $1`,
            [userId],
          );
        }
      }

      // ── Agent: upsert agent profile and ensure it's available ────────
      if (normalized === 'agent') {
        await manager.query(
          `INSERT INTO cp.agent_profiles (user_id, is_available, max_capacity, created_at, updated_at)
           VALUES ($1, TRUE, 10, now(), now())
           ON CONFLICT (user_id) DO UPDATE SET is_available = TRUE, updated_at = now()`,
          [userId],
        );
      }

      // ── Leaving consultant role: disable the consultant profile ───────
      // We don't delete it (preserves history) but mark it unavailable
      if (normalized !== 'consultant') {
        await manager.query(
          `UPDATE cp.consultant_profiles SET is_available = FALSE, updated_on = NOW()
            WHERE consultant_id = $1`,
          [userId],
        );
      }

      // ── Leaving agent role: mark agent profile unavailable ────────────
      if (normalized !== 'agent') {
        await manager.query(
          `UPDATE cp.agent_profiles SET is_available = FALSE, updated_at = now()
            WHERE user_id = $1`,
          [userId],
        );
      }
    });

    return {
      success: true,
      message: `User role updated to ${normalized}`,
      role: normalized,
    };
  }

  @Patch('users/:id/toggle-status')
  @Roles('admin', 'super admin')
  async toggleUserStatus(
    @Param('id', ParseIntPipe) userId: number,
    @Body('is_active') isActive: boolean,
  ) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException('is_active must be a boolean');
    }

    // Prevent deactivating admin/super admin users
    const userRows = await this.dataSource.query<
      { id: number; role_name: string }[]
    >(
      `SELECT u.id, r.name AS role_name FROM cp.users u LEFT JOIN md.roles r ON r.id = u.role_id WHERE u.id = $1`,
      [userId],
    );
    if (!userRows.length) throw new NotFoundException('User not found');

    const userRole = (userRows[0].role_name || '').toLowerCase();
    if (['admin', 'super admin'].includes(userRole)) {
      throw new BadRequestException('Cannot deactivate admin users');
    }

    await this.dataSource.query(
      `UPDATE cp.users SET is_active = $1 WHERE id = $2`,
      [isActive, userId],
    );

    return {
      success: true,
      message: isActive ? 'User activated' : 'User deactivated',
      is_active: isActive,
    };
  }

  @Get('consultant-profiles-all')
  @Roles('admin', 'super admin')
  async getAllConsultantProfiles(
    @Query('search') search = '',
  ) {
    const searchText = (search || '').trim();
    const searchLike = `%${searchText}%`;

    const rows = await this.dataSource.query(
      `
      SELECT
        cp.id AS profile_id,
        u.id,
        u.first_name,
        u.last_name,
        u.email,
        u.avatar,
        u.current_position,
        COALESCE(cp.rating, 0)::float AS rating,
        COALESCE(cp.is_top_consultant, false) AS is_top_consultant,
        cp.is_available
      FROM cp.consultant_profiles cp
      JOIN cp.users u ON u.id = cp.consultant_id
      WHERE cp.is_available = true
        AND EXISTS (
          SELECT 1 FROM cp.consultant_service cs
          WHERE cs.consultant_id = cp.id
        )
        AND (
          $1 = '' OR
          COALESCE(u.first_name, '') ILIKE $2 OR
          COALESCE(u.last_name, '') ILIKE $2 OR
          COALESCE(u.email, '') ILIKE $2
        )
      ORDER BY u.first_name ASC, u.last_name ASC
      LIMIT 500
      `,
      [searchText, searchLike],
    );

    return rows.map((row: any) => ({
      id: Number(row.id),
      profile_id: Number(row.profile_id),
      first_name: row.first_name,
      last_name: row.last_name,
      email: row.email,
      avatar: row.avatar,
      current_position: row.current_position,
      rating: Number(row.rating || 0),
      is_top_consultant: this.parseDbBoolean(row.is_top_consultant) ?? false,
      is_available: this.parseDbBoolean(row.is_available) ?? false,
      services: [],
      applicationStatus: null,
      created_at: '',
    }));
  }

  @Get('consultant-data')
  @Roles('admin', 'super admin')
  async getConsultantData(
    @Query('page') page = '1',
    @Query('limit') limit = '8',
    @Query('search') search = '',
  ) {
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(limit) || 8));
    const offset = (pageNum - 1) * pageSize;
    const searchText = (search || '').trim();
    const searchLike = `%${searchText}%`;

    let total = 0;
    try {
      const countRows = await this.dataSource.query(
        `
        WITH latest_app AS (
          SELECT DISTINCT ON (a.user_id)
            a.user_id,
            a.status,
            a.created_at
          FROM cp.profile_requests a
          WHERE a.profile_type = 1
          ORDER BY a.user_id, a.created_at DESC
        )
        SELECT COUNT(*)::int AS total
        FROM cp.users u
        LEFT JOIN md.roles r ON r.id = u.role_id
        LEFT JOIN latest_app la ON la.user_id = u.id
        WHERE (
            r.name = 'consultant'
            AND la.status::text = 'APPROVED'
          )
          AND (
            $1 = '' OR
            COALESCE(u.first_name, '') ILIKE $2 OR
            COALESCE(u.last_name, '') ILIKE $2 OR
            COALESCE(u.email, '') ILIKE $2
          )
        `,
        [searchText, searchLike],
      );

      total = Number(countRows?.[0]?.total || 0);
    } catch {
      // Fallback when consultation profile tables are not available yet.
      const countRows = await this.dataSource.query(
        `
        WITH latest_app AS (
          SELECT DISTINCT ON (a.user_id)
            a.user_id,
            a.status,
            a.created_at
          FROM cp.profile_requests a
          WHERE a.profile_type = 1
          ORDER BY a.user_id, a.created_at DESC
        )
        SELECT COUNT(*)::int AS total
        FROM cp.users u
        LEFT JOIN md.roles r ON r.id = u.role_id
        LEFT JOIN latest_app la ON la.user_id = u.id
        WHERE r.name = 'consultant'
          AND la.status::text = 'APPROVED'
          AND (
            $1 = '' OR
            COALESCE(u.first_name, '') ILIKE $2 OR
            COALESCE(u.last_name, '') ILIKE $2 OR
            COALESCE(u.email, '') ILIKE $2
          )
        `,
        [searchText, searchLike],
      );

      total = Number(countRows?.[0]?.total || 0);
    }

    let rows: any[] = [];
    try {
      rows = await this.dataSource.query(
        `
        WITH latest_app AS (
          SELECT DISTINCT ON (a.user_id)
            a.user_id,
            a.status,
            a.created_at
          FROM cp.profile_requests a
          WHERE a.profile_type = 1
          ORDER BY a.user_id, a.created_at DESC
        )
        SELECT
          u.id,
          u.first_name,
          u.last_name,
          u.email,
          u.avatar,
          u.current_position,
          COALESCE(cp.rating, 0)::float AS rating,
          COALESCE(cp.is_top_consultant, false) AS is_top_consultant,
          COALESCE(
            jsonb_agg(
              DISTINCT jsonb_build_object(
                'category', sc.category,
                'service', ms.service
              )
            ) FILTER (WHERE cs.id IS NOT NULL),
            '[]'::jsonb
          ) AS services,
          la.status::text AS application_status,
          COALESCE(la.created_at, u.created_at) AS created_at
        FROM cp.users u
        LEFT JOIN md.roles r ON r.id = u.role_id
        LEFT JOIN latest_app la ON la.user_id = u.id
        LEFT JOIN cp.consultant_profiles cp ON cp.consultant_id = u.id
        LEFT JOIN cp.consultant_service cs ON cs.consultant_id = cp.id AND cs.is_active = true
        LEFT JOIN md.consultation_services ms ON ms.id = cs.service_id
        LEFT JOIN md.service_categories sc ON sc.id = cs.category_id
        WHERE r.name = 'consultant'
          AND la.status::text = 'APPROVED'
          AND (
            $1 = '' OR
            COALESCE(u.first_name, '') ILIKE $2 OR
            COALESCE(u.last_name, '') ILIKE $2 OR
            COALESCE(u.email, '') ILIKE $2
          )
        GROUP BY
          u.id,
          u.first_name,
          u.last_name,
          u.email,
          u.avatar,
          u.current_position,
          cp.rating,
          cp.is_top_consultant,
          la.status,
          la.created_at
        ORDER BY COALESCE(la.created_at, u.created_at) DESC
        LIMIT $3 OFFSET $4
        `,
        [searchText, searchLike, pageSize, offset],
      );
    } catch {
      // Fallback when consultation profile tables are not available yet.
      rows = await this.dataSource.query(
        `
        WITH latest_app AS (
          SELECT DISTINCT ON (a.user_id)
            a.user_id,
            a.status,
            a.created_at
          FROM cp.profile_requests a
          WHERE a.profile_type = 1
          ORDER BY a.user_id, a.created_at DESC
        )
        SELECT
          u.id,
          u.first_name,
          u.last_name,
          u.email,
          u.avatar,
          u.current_position,
          0::float AS rating,
          false AS is_top_consultant,
          '[]'::jsonb AS services,
          la.status::text AS application_status,
          COALESCE(la.created_at, u.created_at) AS created_at
        FROM cp.users u
        LEFT JOIN md.roles r ON r.id = u.role_id
        LEFT JOIN latest_app la ON la.user_id = u.id
        WHERE r.name = 'consultant'
          AND la.status::text = 'APPROVED'
          AND (
            $1 = '' OR
            COALESCE(u.first_name, '') ILIKE $2 OR
            COALESCE(u.last_name, '') ILIKE $2 OR
            COALESCE(u.email, '') ILIKE $2
          )
        ORDER BY COALESCE(la.created_at, u.created_at) DESC
        LIMIT $3 OFFSET $4
        `,
        [searchText, searchLike, pageSize, offset],
      );
    }

    const data = rows.map((row) => {
      const services = Array.isArray(row.services)
        ? row.services
        : typeof row.services === 'string'
          ? JSON.parse(row.services)
          : [];

      return {
        id: Number(row.id),
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        avatar: row.avatar,
        current_position: row.current_position,
        rating: Number(row.rating || 0),
        is_top_consultant: this.parseDbBoolean(row.is_top_consultant) ?? false,
        services,
        applicationStatus: row.application_status || null,
        created_at: row.created_at,
      };
    });

    return {
      data,
      meta: {
        total,
        page: pageNum,
        limit: pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  @Patch('consultants/:id/top-consultant')
  @Roles('admin', 'super admin')
  async toggleTopConsultant(
    @Param('id', ParseIntPipe) id: number,
    @Body('is_top_consultant') isTopConsultant: boolean,
  ) {
    if (typeof isTopConsultant !== 'boolean') {
      throw new BadRequestException('is_top_consultant must be a boolean');
    }

    const result = await this.dataSource.query(
      `UPDATE "cp"."consultant_profiles" SET "is_top_consultant" = $1 WHERE "consultant_id" = $2 RETURNING "is_top_consultant"`,
      [isTopConsultant, id],
    );

    if (!result.length) {
      throw new NotFoundException('Consultant profile not found');
    }

    return {
      success: true,
      is_top_consultant: result[0].is_top_consultant,
    };
  }

  @Patch('consultants/:id/commission')
  @Roles('admin', 'super admin')
  async updateConsultantCommission(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      commissionType?: string;
      consultantProfileCommissionPercentage?: number;
      commissionPct?: number;
    },
    @Req() request: any,
  ) {
    const hasLegacyCommissionPct =
      body?.commissionPct !== undefined &&
      body?.commissionPct !== null &&
      String(body?.commissionPct).trim() !== '';
    const hasCustomCommissionPct =
      body?.consultantProfileCommissionPercentage !== undefined &&
      body?.consultantProfileCommissionPercentage !== null &&
      String(body?.consultantProfileCommissionPercentage).trim() !== '';

    const parsedCommissionType = this.normalizeCommissionType(
      body?.commissionType,
    );
    if (body?.commissionType !== undefined && !parsedCommissionType) {
      throw new BadRequestException(
        'commissionType must be either service or consultant_profile.',
      );
    }

    const commissionType: ConsultantCommissionType | null =
      parsedCommissionType ||
      (hasLegacyCommissionPct || hasCustomCommissionPct
        ? 'consultant_profile'
        : null);

    if (!commissionType) {
      throw new BadRequestException(
        'commissionType must be either service or consultant_profile.',
      );
    }

    const rawCustomCommissionPercentage = hasCustomCommissionPct
      ? body?.consultantProfileCommissionPercentage
      : hasLegacyCommissionPct
        ? body?.commissionPct
        : null;

    const normalizedCustomCommissionPercentage =
      rawCustomCommissionPercentage === null
        ? null
        : this.normalizeCommissionPercentage(rawCustomCommissionPercentage);

    const hasCustomCommissionInput = rawCustomCommissionPercentage !== null;
    if (
      commissionType === 'consultant_profile' &&
      hasCustomCommissionInput &&
      normalizedCustomCommissionPercentage === null
    ) {
      throw new BadRequestException(
        'consultantProfileCommissionPercentage must be a number between 0 and 100 when commissionType is consultant_profile.',
      );
    }

    const consultantProfileCommissionPercentage =
      commissionType === 'consultant_profile'
        ? (normalizedCustomCommissionPercentage ?? 20)
        : null;

    return this.dataSource.transaction(async (manager) => {
      await this.assertConsultantProfileCommissionColumns(manager);

      const consultantRows = await manager.query(
        `SELECT id FROM cp.users WHERE id = $1 LIMIT 1`,
        [id],
      );
      if (!consultantRows.length) {
        throw new NotFoundException('Consultant user not found');
      }

      const adminUserId = await this.resolveAdminUserIdFromRequest(
        manager,
        request,
      );

      const existingProfileRows = await manager.query(
        `
        SELECT
          id,
          consultant_id,
          commission_type,
          consultant_profile_commission_percentage
        FROM cp.consultant_profiles
        WHERE consultant_id = $1
        LIMIT 1
        FOR UPDATE
        `,
        [id],
      );

      let profileId = 0;
      let previousCommissionType: ConsultantCommissionType = 'service';
      let previousCustomCommissionPercentage: number | null = null;
      let updatedRows: any[] = [];

      if (existingProfileRows.length) {
        const existing = existingProfileRows[0];
        profileId = Number(existing.id);

        previousCommissionType =
          this.normalizeCommissionType(existing.commission_type) || 'service';

        previousCustomCommissionPercentage = this.normalizeCommissionPercentage(
          existing.consultant_profile_commission_percentage,
        );

        updatedRows = await manager.query(
          `
          UPDATE cp.consultant_profiles
          SET
            commission_type = $2,
            consultant_profile_commission_percentage = $3,
            updated_on = NOW()
          WHERE id = $1
          RETURNING id, consultant_id, commission_type, consultant_profile_commission_percentage
          `,
          [profileId, commissionType, consultantProfileCommissionPercentage],
        );
      } else {
        updatedRows = await manager.query(
          `
          INSERT INTO cp.consultant_profiles (
            consultant_id,
            about_me,
            carrer_journey,
            journey_through_resume,
            is_available,
            rating,
            commission_type,
            consultant_profile_commission_percentage,
            created_on,
            updated_on
          )
          VALUES ($1, NULL, NULL, FALSE, TRUE, 0, $2, $3, NOW(), NOW())
          RETURNING id, consultant_id, commission_type, consultant_profile_commission_percentage
          `,
          [id, commissionType, consultantProfileCommissionPercentage],
        );

        profileId = Number(updatedRows[0].id);
      }

      const updated = updatedRows[0];
      const nextCommissionType =
        this.normalizeCommissionType(updated?.commission_type) ||
        commissionType;

      // Prefer the validated input value over the RETURNING result to compute the
      // commission amounts. If RETURNING is unexpectedly empty/null, falling back to
      // `?? 20` would silently corrupt history records.
      const nextResolvedCommissionPercentage =
        nextCommissionType === 'consultant_profile'
          ? (consultantProfileCommissionPercentage ?? 20)
          : null;

      // Also read RETURNING for the API response (may be null if UPDATE matched 0 rows).
      const nextCustomCommissionPercentageFromDb =
        this.normalizeCommissionPercentage(
          updated?.consultant_profile_commission_percentage,
        );
      // Prefer the DB-returned value for the response; fall back to the input value.
      const nextCustomCommissionPercentage =
        nextCustomCommissionPercentageFromDb ??
        nextResolvedCommissionPercentage;

      const serviceCommissionPercentage =
        await this.resolveServiceCommissionForProfile(manager, profileId);

      // Store the ACTUAL configured percentages in history, not a resolved effective value
      // that can fall back to the hardcoded 20% default when the RETURNING is unexpectedly null.
      const previousHistoryPercentage =
        previousCommissionType === 'consultant_profile'
          ? (previousCustomCommissionPercentage ?? 20)
          : serviceCommissionPercentage;

      const nextHistoryPercentage =
        nextCommissionType === 'consultant_profile'
          ? (consultantProfileCommissionPercentage ?? 20)
          : serviceCommissionPercentage;

      const previousEffectiveCommissionPercentage =
        this.resolveEffectiveCommission(
          previousCommissionType,
          previousCustomCommissionPercentage,
          serviceCommissionPercentage,
        );
      const nextEffectiveCommissionPercentage = this.resolveEffectiveCommission(
        nextCommissionType,
        nextCustomCommissionPercentage,
        serviceCommissionPercentage,
      );

      await this.insertCommissionHistory(manager, {
        consultantUserId: id,
        updatedByAdminId: adminUserId,
        previousPercentage: previousHistoryPercentage,
        newPercentage: nextHistoryPercentage,
        previousType: previousCommissionType,
        newType: nextCommissionType,
      });

      return {
        id: Number(updated?.id || profileId),
        consultant_id: Number(updated?.consultant_id || id),
        commission_type: nextCommissionType,
        consultant_profile_commission_percentage:
          nextCustomCommissionPercentage,
        service_commission_percentage: serviceCommissionPercentage,
        effective_commission_percentage: nextEffectiveCommissionPercentage,
        commission_percentage: nextEffectiveCommissionPercentage,
      };
    });
  }

  @Get('consultants/:id/commission-history')
  @Roles('admin', 'super admin')
  async getConsultantCommissionHistory(
    @Param('id', ParseIntPipe) id: number,
    @Query('limit') limit = '20',
  ) {
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const consultantRows = await this.dataSource.query(
      `SELECT id FROM cp.users WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (!consultantRows.length) {
      throw new NotFoundException('Consultant user not found');
    }

    const historyColumns = await this.getConsultantCommissionHistoryColumns(
      this.dataSource,
    );
    if (!historyColumns.size) {
      return [];
    }

    const mapping = this.resolveHistoryColumns(historyColumns);
    if (
      !mapping.consultantId ||
      !mapping.updatedByAdminId ||
      !mapping.previousPercentage ||
      !mapping.newPercentage
    ) {
      return [];
    }

    const historyIdExpr = mapping.historyId
      ? `h.${this.quoteIdentifier(mapping.historyId)} AS history_id`
      : `NULL::text AS history_id`;

    const previousTypeExpr = mapping.previousType
      ? `h.${this.quoteIdentifier(mapping.previousType)} AS previous_commission_type`
      : `'service'::text AS previous_commission_type`;

    const newTypeExpr = mapping.newType
      ? `h.${this.quoteIdentifier(mapping.newType)} AS new_commission_type`
      : `'service'::text AS new_commission_type`;

    const changedOnExpr = mapping.changedOn
      ? `h.${this.quoteIdentifier(mapping.changedOn)} AS changed_on`
      : `NULL::timestamptz AS changed_on`;

    const orderByExpr = mapping.changedOn
      ? `h.${this.quoteIdentifier(mapping.changedOn)} DESC NULLS LAST`
      : mapping.historyId
        ? `h.${this.quoteIdentifier(mapping.historyId)} DESC`
        : `h.${this.quoteIdentifier(mapping.newPercentage)} DESC`;

    const rows = await this.dataSource.query(
      `
      SELECT
        ${historyIdExpr},
        h.${this.quoteIdentifier(mapping.previousPercentage)} AS previous_percentage,
        h.${this.quoteIdentifier(mapping.newPercentage)} AS new_percentage,
        ${previousTypeExpr},
        ${newTypeExpr},
        ${changedOnExpr},
        h.${this.quoteIdentifier(mapping.updatedByAdminId)} AS changed_by_id,
        admin.first_name AS changed_by_first_name,
        admin.last_name AS changed_by_last_name,
        admin.email AS changed_by_email
      FROM cp.consultant_commission_history h
      LEFT JOIN cp.users admin
        ON admin.id = h.${this.quoteIdentifier(mapping.updatedByAdminId)}
      WHERE h.${this.quoteIdentifier(mapping.consultantId)} = $1
      ORDER BY ${orderByExpr}
      LIMIT $2
      `,
      [id, pageSize],
    );

    return rows.map((row, index) => {
      const previousPercentage =
        this.normalizeCommissionPercentage(row?.previous_percentage) ?? 0;
      const newPercentage =
        this.normalizeCommissionPercentage(row?.new_percentage) ?? 0;

      const previousCommissionType =
        this.normalizeCommissionType(row?.previous_commission_type) ||
        'service';
      const newCommissionType =
        this.normalizeCommissionType(row?.new_commission_type) || 'service';

      const changedByName =
        `${row?.changed_by_first_name || ''} ${
          row?.changed_by_last_name || ''
        }`.trim() || String(row?.changed_by_email || 'Admin');

      return {
        id: String(row?.history_id || `${index + 1}`),
        previous_percentage: previousPercentage,
        new_percentage: newPercentage,
        previous_commission_type: previousCommissionType,
        new_commission_type: newCommissionType,
        changed_on: row?.changed_on || null,
        changed_by: {
          id: Number(row?.changed_by_id || 0) || null,
          name: changedByName,
        },
      };
    });
  }

  @Patch('consultants/:id/availability')
  @Roles('admin', 'super admin')
  async updateConsultantAvailability(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { isAvailable: boolean },
  ) {
    if (typeof body?.isAvailable !== 'boolean') {
      throw new BadRequestException('isAvailable must be a boolean');
    }

    const userRows = await this.dataSource.query(
      `SELECT id FROM cp.users WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (!userRows.length) {
      throw new NotFoundException('Consultant user not found');
    }

    const profileRows = await this.dataSource.query(
      `SELECT id FROM cp.consultant_profiles WHERE consultant_id = $1 LIMIT 1`,
      [id],
    );

    let updatedRows: any[] = [];

    if (profileRows.length) {
      updatedRows = await this.dataSource.query(
        `
        UPDATE cp.consultant_profiles
        SET is_available = $2, updated_on = NOW()
        WHERE consultant_id = $1
        RETURNING id, consultant_id, is_available
        `,
        [id, body.isAvailable],
      );
    } else {
      updatedRows = await this.dataSource.query(
        `
        INSERT INTO cp.consultant_profiles (
          consultant_id,
          about_me,
          carrer_journey,
          journey_through_resume,
          is_available,
          rating,
          created_on,
          updated_on
        )
        VALUES ($1, NULL, NULL, false, $2, 0, NOW(), NOW())
        RETURNING id, consultant_id, is_available
        `,
        [id, body.isAvailable],
      );
    }

    return {
      id: Number(updatedRows[0].id),
      consultant_id: Number(updatedRows[0].consultant_id),
      is_available:
        this.parseDbBoolean(updatedRows[0].is_available) ?? body.isAvailable,
    };
  }

  @Get('consultation-services')
  @Roles('admin', 'super admin')
  async listConsultationServices(@Query('search') search = '') {
    const searchText = (search || '').trim();
    const searchLike = `%${searchText}%`;

    const rows = await this.dataSource.query(
      `
      SELECT
        s.id,
        s.category_id,
        s.service,
        s.description,
        s.default_price,
        s.default_duration_minutes,
        s.default_buffer_time,
        s.default_commision_percentage,
        s.is_popular,
        s.status,
        s.icon,
        s.image,
        s.created_on,
        c.category,
        c.category_type
      FROM md.consultation_services s
      LEFT JOIN md.service_categories c ON c.id = s.category_id
      WHERE (
        $1 = '' OR
        COALESCE(s.service, '') ILIKE $2 OR
        COALESCE(c.category, '') ILIKE $2
      )
      ORDER BY s.created_on DESC NULLS LAST, s.id DESC
      `,
      [searchText, searchLike],
    );

    return rows.map((row) => ({
      id: Number(row.id),
      category_id: Number(row.category_id),
      service: row.service,
      description: row.description,
      default_price: Number(row.default_price || 0),
      default_duration_minutes: Number(row.default_duration_minutes || 0),
      default_buffer_time: Number(row.default_buffer_time || 0),
      default_commision_percentage: Number(
        row.default_commision_percentage || 0,
      ),
      is_popular: Boolean(row.is_popular),
      status: Boolean(row.status),
      icon: row.icon,
      image: row.image,
      created_on: row.created_on,
      category: {
        id: Number(row.category_id),
        category: row.category,
        category_type: row.category_type,
      },
    }));
  }

  @Post('consultation-services')
  @Roles('admin', 'super admin')
  async createConsultationService(@Body() dto: CreateConsultationServiceDto) {
    const categoryRows = await this.dataSource.query(
      `SELECT id FROM md.service_categories WHERE id = $1 LIMIT 1`,
      [dto.category_id],
    );
    if (!categoryRows.length) {
      throw new BadRequestException('Invalid category_id');
    }

    const inserted = await this.dataSource.query(
      `
      INSERT INTO md.consultation_services (
        category_id,
        service,
        description,
        default_price,
        default_duration_minutes,
        default_buffer_time,
        default_commision_percentage,
        is_popular,
        status,
        icon,
        image,
        created_on
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW()
      )
      RETURNING
        id,
        category_id,
        service,
        description,
        default_price,
        default_duration_minutes,
        default_buffer_time,
        default_commision_percentage,
        is_popular,
        status,
        icon,
        image,
        created_on
      `,
      [
        dto.category_id,
        dto.service,
        dto.description ?? null,
        dto.default_price ?? 0,
        dto.default_duration_minutes ?? 50,
        dto.default_buffer_time ?? 10,
        dto.default_commision_percentage,
        dto.is_popular ?? false,
        dto.status ?? true,
        dto.icon ?? null,
        dto.image ?? null,
      ],
    );

    return inserted[0];
  }

  @Get('consultation-services/:id')
  @Roles('admin', 'super admin')
  async getConsultationServiceById(@Param('id', ParseIntPipe) id: number) {
    const rows = await this.dataSource.query(
      `
      SELECT
        s.id,
        s.category_id,
        s.service,
        s.description,
        s.default_price,
        s.default_duration_minutes,
        s.default_buffer_time,
        s.default_commision_percentage,
        s.is_popular,
        s.status,
        s.icon,
        s.image,
        s.created_on,
        c.category,
        c.category_type
      FROM md.consultation_services s
      LEFT JOIN md.service_categories c ON c.id = s.category_id
      WHERE s.id = $1
      LIMIT 1
      `,
      [id],
    );

    if (!rows.length) {
      throw new NotFoundException('Service not found');
    }

    const row = rows[0];
    return {
      id: Number(row.id),
      category_id: Number(row.category_id),
      service: row.service,
      description: row.description,
      default_price: Number(row.default_price || 0),
      default_duration_minutes: Number(row.default_duration_minutes || 0),
      default_buffer_time: Number(row.default_buffer_time || 0),
      default_commision_percentage: Number(
        row.default_commision_percentage || 0,
      ),
      is_popular: Boolean(row.is_popular),
      status: Boolean(row.status),
      icon: row.icon,
      image: row.image,
      created_on: row.created_on,
      category: {
        id: Number(row.category_id),
        category: row.category,
        category_type: row.category_type,
      },
    };
  }

  @Patch('consultation-services/:id')
  @Roles('admin', 'super admin')
  async updateConsultationService(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultationServiceDto,
  ) {
    const existingRows = await this.dataSource.query(
      `
      SELECT
        id,
        category_id,
        service,
        description,
        default_price,
        default_duration_minutes,
        default_buffer_time,
        default_commision_percentage,
        is_popular,
        status,
        icon,
        image
      FROM md.consultation_services
      WHERE id = $1
      LIMIT 1
      `,
      [id],
    );

    if (!existingRows.length) {
      throw new NotFoundException('Service not found');
    }

    const existing = existingRows[0];
    const nextCategoryId = dto.category_id ?? Number(existing.category_id);

    if (dto.category_id !== undefined) {
      const categoryRows = await this.dataSource.query(
        `SELECT id FROM md.service_categories WHERE id = $1 LIMIT 1`,
        [dto.category_id],
      );
      if (!categoryRows.length) {
        throw new BadRequestException('Invalid category_id');
      }
    }

    const nextService = dto.service ?? existing.service;
    const nextDescription =
      dto.description !== undefined ? dto.description : existing.description;
    const nextDefaultPrice =
      dto.default_price ?? Number(existing.default_price || 0);
    const nextDefaultDuration =
      dto.default_duration_minutes ??
      Number(existing.default_duration_minutes || 0);
    const nextDefaultBuffer =
      dto.default_buffer_time ?? Number(existing.default_buffer_time || 0);
    const nextCommission =
      dto.default_commision_percentage ??
      Number(existing.default_commision_percentage || 0);
    const nextIsPopular = dto.is_popular ?? Boolean(existing.is_popular);
    const nextStatus = dto.status ?? Boolean(existing.status);
    const nextIcon = dto.icon !== undefined ? dto.icon || null : existing.icon;
    const nextImage =
      dto.image !== undefined ? dto.image || null : existing.image;

    const updatedRows = await this.dataSource.query(
      `
      UPDATE md.consultation_services
      SET
        category_id = $2,
        service = $3,
        description = $4,
        default_price = $5,
        default_duration_minutes = $6,
        default_buffer_time = $7,
        default_commision_percentage = $8,
        is_popular = $9,
        status = $10,
        icon = $11,
        image = $12
      WHERE id = $1
      RETURNING
        id,
        category_id,
        service,
        description,
        default_price,
        default_duration_minutes,
        default_buffer_time,
        default_commision_percentage,
        is_popular,
        status,
        icon,
        image,
        created_on
      `,
      [
        id,
        nextCategoryId,
        nextService,
        nextDescription,
        nextDefaultPrice,
        nextDefaultDuration,
        nextDefaultBuffer,
        nextCommission,
        nextIsPopular,
        nextStatus,
        nextIcon,
        nextImage,
      ],
    );

    const row = updatedRows[0];
    return {
      id: Number(row.id),
      category_id: Number(row.category_id),
      service: row.service,
      description: row.description,
      default_price: Number(row.default_price || 0),
      default_duration_minutes: Number(row.default_duration_minutes || 0),
      default_buffer_time: Number(row.default_buffer_time || 0),
      default_commision_percentage: Number(
        row.default_commision_percentage || 0,
      ),
      is_popular: Boolean(row.is_popular),
      status: Boolean(row.status),
      icon: row.icon,
      image: row.image,
      created_on: row.created_on,
    };
  }

  @Delete('consultation-services/:id')
  @Roles('admin', 'super admin')
  async deleteConsultationService(@Param('id', ParseIntPipe) id: number) {
    const existingRows = await this.dataSource.query(
      `SELECT id, service FROM md.consultation_services WHERE id = $1 LIMIT 1`,
      [id],
    );

    if (!existingRows.length) {
      throw new NotFoundException('Service not found');
    }

    let enrolledCount = 0;
    try {
      const enrolledRows = await this.dataSource.query(
        `SELECT COUNT(*)::int AS total FROM cp.consultant_service WHERE service_id = $1`,
        [id],
      );
      enrolledCount = Number(enrolledRows?.[0]?.total || 0);
    } catch {
      enrolledCount = 0;
    }

    if (enrolledCount > 0) {
      throw new BadRequestException(
        'Cannot delete this service because consultants are currently enrolled.',
      );
    }

    let bookedCount = 0;
    try {
      const bookedRows = await this.dataSource.query(
        `SELECT COUNT(*)::int AS total FROM cp.user_consultations WHERE service_id = $1`,
        [id],
      );
      bookedCount = Number(bookedRows?.[0]?.total || 0);
    } catch {
      bookedCount = 0;
    }

    if (bookedCount > 0) {
      throw new BadRequestException(
        'Cannot delete this service because it has booked consultation history.',
      );
    }

    await this.dataSource.query(
      `DELETE FROM md.consultation_services WHERE id = $1`,
      [id],
    );

    return { success: true, id };
  }

  @Get('service-categories')
  @Roles('admin', 'super admin')
  async listServiceCategories(@Query('categoryType') categoryType = '') {
    const rows = await this.dataSource.query(
      `
      SELECT
        id,
        category,
        description,
        category_type,
        icon,
        image,
        created_on
      FROM md.service_categories
      WHERE ($1 = '' OR COALESCE(category_type, '') = $1)
      ORDER BY created_on DESC NULLS LAST, id DESC
      `,
      [categoryType],
    );

    return rows.map((row) => ({
      ...row,
      id: Number(row.id),
    }));
  }

  @Post('service-categories')
  @Roles('admin', 'super admin')
  async createServiceCategory(@Body() dto: CreateServiceCategoryDto) {
    const inserted = await this.dataSource.query(
      `
      INSERT INTO md.service_categories (
        category,
        description,
        category_type,
        icon,
        image,
        created_on
      )
      VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING
        id,
        category,
        description,
        category_type,
        icon,
        image,
        created_on
      `,
      [
        dto.category,
        dto.description ?? null,
        dto.category_type ?? 'consultation',
        dto.icon ?? null,
        dto.image ?? null,
      ],
    );

    return inserted[0];
  }

  @Get('consultant-applications')
  @Roles('admin', 'super admin')
  async getApplications(@Query('status') status?: string) {
    const where: any = {};
    if (status) {
      const normalized = String(status).toUpperCase();
      if (
        Object.values(ProfileRequestStatus).includes(
          normalized as ProfileRequestStatus,
        )
      ) {
        where.status = normalized as ProfileRequestStatus;
      }
    }

    const apps = await this.profileRequestRepo.find({
      where,
      relations: ['user'],
      order: { created_at: 'DESC' },
    });

    return apps.map((app) => ({
      id: app.id,
      status: app.status,
      profile_type: Number(app.profile_type),
      resume: app.resume,
      working_company: app.working_company,
      current_role_name: app.current_role_name,
      previous_works: app.previous_works,
      experience: app.experience,
      credentials: app.current_role_name,
      linkedin_url: app.linkedin_url,
      portfolio_url: app.portfolio_url,
      admin_remarks: app.admin_remarks,
      admin_notes: app.admin_remarks,
      created_at: app.created_at,
      updated_at: app.updated_at,
      user: app.user
        ? {
            id: app.user.id,
            first_name: app.user.first_name,
            last_name: app.user.last_name,
            email: app.user.email,
            avatar: app.user.avatar,
            linkedin_url: app.user.linkedin_url,
            current_position: app.user.current_position,
            current_company: app.user.current_company,
          }
        : null,
    }));
  }

  @Patch('consultant-applications/:id/approve')
  @Roles('admin', 'super admin')
  async approveApplication(@Param('id') id: string) {
    const app = await this.profileRequestRepo.findOne({
      where: { id: Number(id) },
      relations: ['user'],
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }

    const roleName = profileTypeToRoleName(app.profile_type);

    const targetRole = await this.roleRepo.findOne({
      where: { name: roleName },
    });
    if (!targetRole) {
      throw new NotFoundException(`${roleName} role not found in md.roles`);
    }

    const targetUserId = Number(app.user?.id ?? app.user_id);
    if (!Number.isFinite(targetUserId)) {
      throw new BadRequestException(
        'Unable to resolve consultant application user id',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      // Update application status
      app.status = ProfileRequestStatus.APPROVED;
      await manager.getRepository(ProfileRequest).save(app);

      // Always update role/onboarding through repository first.
      const userUpdateResult = await manager.getRepository(User).update(
        { id: targetUserId },
        {
          role_id: targetRole.id,
          onboarding_completed: true,
        },
      );

      if (!userUpdateResult.affected) {
        throw new NotFoundException(
          `User not found for profile request: ${targetUserId}`,
        );
      }

      // Keep existing consultant side effects when approving consultant profile requests.
      if (Number(app.profile_type) === ProfileType.CONSULTANT) {
        const consultantFlagColumnRows = await manager.query(
          `
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = 'cp'
            AND table_name = 'users'
            AND column_name = 'is_consultant'
          `,
        );
        const hasIsConsultantColumn = consultantFlagColumnRows.length > 0;

        if (hasIsConsultantColumn) {
          await manager.query(
            `
            UPDATE cp.users
            SET is_consultant = TRUE
            WHERE id = $1
            `,
            [targetUserId],
          );
        }

        // Ensure consultant profile exists so consultant dashboard/features work immediately after approval.
        // Note: is_available is set to TRUE so the account is enabled by default after approval.
        // Admin can disable the account later if needed.
        const insertResult = await manager.query(
          `
          INSERT INTO cp.consultant_profiles (
            consultant_id,
            about_me,
            carrer_journey,
            journey_through_resume,
            is_available,
            rating,
            created_on,
            updated_on
          )
          SELECT
            $1,
            $2,
            NULL,
            FALSE,
            TRUE,
            0,
            NOW(),
            NOW()
          WHERE NOT EXISTS (
            SELECT 1
            FROM cp.consultant_profiles
            WHERE consultant_id = $1
          )
          RETURNING id
          `,
          [targetUserId, app.experience ?? app.resume ?? null],
        );

        // If profile already exists, reactivate it
        if (insertResult.length === 0) {
          await manager.query(
            `UPDATE cp.consultant_profiles 
             SET is_available = TRUE, 
                 about_me = COALESCE($2, about_me),
                 updated_on = NOW()
             WHERE consultant_id = $1`,
            [targetUserId, app.experience ?? app.resume ?? null],
          );
        }
      }
    });

    if (Number(app.profile_type) === ProfileType.AUTHOR) {
      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: targetUserId,
          customTag: EmailCustomTags.AUTHOR_REQUEST_APPROVED,
          role: 'AUTHOR',
          eventName: 'author_request_approved',
          entityId: `${app.id}`,
          featureFlagKey: 'EMAIL_FEATURE_PROFILE_REQUESTS_ENABLED',
        });
      } catch {
        // Non-blocking: approval should succeed even if email enqueue fails.
      }
    }

    // Send email and in-app notification for consultant profile approval
    if (Number(app.profile_type) === ProfileType.CONSULTANT) {
      try {
        // Send email notification
        await this.emailNotificationService.sendToUserByTag({
          userId: targetUserId,
          customTag: EmailCustomTags.CONSULTANT_REQUEST_APPROVED,
          role: 'CONSULTANT',
          variables: {
            consultant_name: app.user?.first_name || 'Consultant',
          },
          eventName: 'consultant_request_approved',
          entityId: `${app.id}`,
          featureFlagKey: 'EMAIL_FEATURE_PROFILE_REQUESTS_ENABLED',
        });
      } catch {
        // Non-blocking: approval should succeed even if email enqueue fails.
      }

      try {
        // Send in-app notification
        await this.notificationService.createForUser({
          userId: targetUserId,
          senderId: targetUserId, // System notification
          type: NotificationTypeId.CONSULTANT_PROFILE_APPROVED,
          subject: 'Consultant Profile Approved',
          message:
            'Congratulations! Your consultant profile has been approved. You can now start offering consultation services on CareerPanda.',
        });
      } catch {
        // Non-blocking: approval should succeed even if notification fails.
      }
    }

    return { success: true, applicationId: app.id };
  }

  @Patch('consultant-applications/:id/reject')
  @Roles('admin', 'super admin')
  async rejectApplication(
    @Param('id') id: string,
    @Body() body: { adminRemarks?: string; adminNotes?: string },
  ) {
    const app = await this.profileRequestRepo.findOne({
      where: { id: Number(id) },
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }

    app.status = ProfileRequestStatus.REJECTED;
    const note = body.adminNotes ?? body.adminRemarks ?? null;
    app.admin_remarks = note;
    await this.profileRequestRepo.save(app);

    return { success: true, applicationId: app.id };
  }

  @Patch('consultant-applications/:id/notes')
  @Roles('admin', 'super admin')
  async updateNotes(
    @Param('id') id: string,
    @Body() body: { adminRemarks?: string; adminNotes?: string },
  ) {
    const app = await this.profileRequestRepo.findOne({
      where: { id: Number(id) },
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }

    const nextNote = body.adminNotes ?? body.adminRemarks;
    if (nextNote === undefined) {
      throw new BadRequestException('adminNotes or adminRemarks is required');
    }

    app.admin_remarks = nextNote;
    await this.profileRequestRepo.save(app);

    return { success: true, applicationId: app.id };
  }

  @Post('invite-consultant')
  @Roles('admin', 'super admin')
  async inviteConsultant(
    @Body()
    body: {
      fullName: string;
      email: string;
      commissionPct: number;
      paymentFrequency: string;
      currency: string;
    },
  ) {
    const { fullName, email } = body;

    if (!email || !fullName) {
      throw new BadRequestException('fullName and email are required');
    }

    // Build the redirect URL the consultant lands on after accepting the invite.
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const encodedEmail = encodeURIComponent(email);
    const encodedName = encodeURIComponent(fullName);
    const redirectUrl = `${frontendUrl}/signup/consultant?email=${encodedEmail}&name=${encodedName}`;

    try {
      // Revoke any existing pending invitations for this email so re-inviting works
      try {
        const existingInvitations =
          await this.clerkClient.invitations.getInvitationList({
            status: 'pending',
          });
        const invList: any[] = Array.isArray(existingInvitations)
          ? existingInvitations
          : (existingInvitations?.data ?? []);
        const duplicates = invList.filter(
          (inv: any) => inv.emailAddress?.toLowerCase() === email.toLowerCase(),
        );
        console.log(
          `[AdminController] Found ${duplicates.length} existing pending invitation(s) for ${email} — revoking`,
        );
        for (const inv of duplicates) {
          await this.clerkClient.invitations.revokeInvitation(inv.id);
          console.log(`[AdminController] Revoked invitation ${inv.id}`);
        }
      } catch (revokeErr) {
        console.warn(
          '[AdminController] Could not revoke existing invitations:',
          revokeErr,
        );
      }

      // Create Clerk invitation — in DEV mode Clerk does NOT send real emails.
      // The invite link below is what you copy and share manually during development.
      const invitation = await this.clerkClient.invitations.createInvitation({
        emailAddress: email,
        redirectUrl,
        ignoreExisting: true,
        publicMetadata: {
          role: 'consultant',
          invitedBy: 'admin',
          commissionPct: body.commissionPct,
          paymentFrequency: body.paymentFrequency,
          currency: body.currency,
          fullName,
        },
      });

      console.log(`[AdminController] Invitation created:`, {
        id: invitation.id,
        email: invitation.emailAddress,
        status: invitation.status,
      });

      // NOTE: In Clerk DEV mode emails are NOT sent to real inboxes.
      // Share this link manually with the consultant.
      // In production with a real domain Clerk will email it automatically.
      const inviteLink = `${frontendUrl}/signup/consultant?invite_token=${invitation.id}&email=${encodedEmail}&name=${encodedName}`;

      return {
        success: true,
        inviteLink,
        invitationId: invitation.id,
        devNote:
          'In development mode Clerk does not send real emails. Share the inviteLink manually.',
      };
    } catch (err: any) {
      const msg =
        err?.errors?.[0]?.longMessage ||
        err?.message ||
        'Failed to create invitation';
      throw new BadRequestException(msg);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SUBSCRIPTION PLAN MANAGEMENT
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Get all subscription plans with consultation benefits
   * Task 9.4: Include consultation benefit fields in response
   */
  @Get('subscriptions')
  @Roles('admin', 'super admin')
  async getAllSubscriptionPlans() {
    const rows = await this.dataSource.query(
      `
      SELECT
        s.id,
        s.name,
        s.price,
        s.duration_days,
        s.is_trial,
        s.trial_duration_days,
        s.is_addon,
        s.max_resumes_download,
        s.max_cover_letters_download,
        s.max_jobs_apply,
        s.max_jobs_tailor,
        s.max_ats_checks,
        s.max_job_match,
        s.max_resumes_build,
        s.max_free_consult,
        s.consult_category_ids,
        s.consult_service_ids,
        s.max_discount_consult,
        s.created_at
      FROM md.subscriptions s
      ORDER BY s.created_at DESC
      `,
    );

    // Resolve category and service names for each plan
    const plansWithDetails = await Promise.all(
      rows.map(async (row) => {
        // Resolve category names
        let consultCategoryDetails = [];
        if (row.consult_category_ids && row.consult_category_ids.length > 0) {
          const categoryRows = await this.dataSource.query(
            `
            SELECT id, category
            FROM md.service_categories
            WHERE id = ANY($1)
            `,
            [row.consult_category_ids],
          );

          consultCategoryDetails = categoryRows.map((cr: any) => ({
            id: Number(cr.id),
            name: cr.category,
          }));
        }

        // Resolve service names
        let consultServiceDetails = [];
        if (row.consult_service_ids) {
          // Parse comma-separated service IDs
          const serviceIds = row.consult_service_ids
            .split(',')
            .map((id: string) => parseInt(id.trim()))
            .filter((id: number) => !isNaN(id));

          if (serviceIds.length > 0) {
            const serviceRows = await this.dataSource.query(
              `
              SELECT
                cs.id,
                cs.service,
                sc.category
              FROM md.consultation_services cs
              LEFT JOIN md.service_categories sc ON sc.id = cs.category_id
              WHERE cs.id = ANY($1)
              `,
              [serviceIds],
            );

            consultServiceDetails = serviceRows.map((sr: any) => ({
              id: Number(sr.id),
              name: sr.service,
              category: sr.category,
            }));
          }
        }

        return {
          id: Number(row.id),
          name: row.name,
          price: Number(row.price),
          duration_days: Number(row.duration_days),
          is_trial: Boolean(row.is_trial),
          trial_duration_days: Number(row.trial_duration_days || 0),
          is_addon: Boolean(row.is_addon),
          max_resumes_download: Number(row.max_resumes_download || 0),
          max_cover_letters_download: Number(
            row.max_cover_letters_download || 0,
          ),
          max_jobs_apply: Number(row.max_jobs_apply || 0),
          max_jobs_tailor: Number(row.max_jobs_tailor || 0),
          max_ats_checks: Number(row.max_ats_checks || 0),
          max_job_match: Number(row.max_job_match || 0),
          max_resumes_build: Number(row.max_resumes_build || 0),
          max_free_consultant: Number(row.max_free_consult || 0),
          consultant_category_ids: row.consult_category_ids || null,
          consultant_category_details: consultCategoryDetails,
          consult_services_ids: row.consult_service_ids || null,
          consult_service_details: consultServiceDetails,
          max_discount: Number(row.max_discount_consult || 0),
          created_at: row.created_at,
        };
      }),
    );

    return plansWithDetails;
  }

  /**
   * Get single subscription plan by ID with consultation benefits
   * Task 9.4: Include consultation benefit fields in response
   */
  @Get('subscriptions/:id')
  @Roles('admin', 'super admin')
  async getSubscriptionPlanById(@Param('id', ParseIntPipe) id: number) {
    const rows = await this.dataSource.query(
      `
      SELECT
        s.id,
        s.name,
        s.description,
        s.price,
        s.duration_days,
        s.is_trial,
        s.trial_duration_days,
        s.is_addon,
        s.max_resumes_download,
        s.max_cover_letters_download,
        s.max_jobs_apply,
        s.max_jobs_tailor,
        s.max_ats_checks,
        s.max_job_match,
        s.max_resumes_build,
        s.max_free_consult,
        s.consult_category_ids,
        s.consult_service_ids,
        s.max_discount_consult,
        s.features,
        s.created_at
      FROM md.subscriptions s
      WHERE s.id = $1
      LIMIT 1
      `,
      [id],
    );

    if (!rows.length) {
      throw new NotFoundException('Subscription plan not found');
    }

    const row = rows[0];

    // Resolve category names
    let consultCategoryDetails = [];
    if (row.consult_category_ids && row.consult_category_ids.length > 0) {
      const categoryRows = await this.dataSource.query(
        `
        SELECT id, category
        FROM md.service_categories
        WHERE id = ANY($1)
        `,
        [row.consult_category_ids],
      );

      consultCategoryDetails = categoryRows.map((cr: any) => ({
        id: Number(cr.id),
        name: cr.category,
      }));
    }

    // Resolve service names
    let consultServiceDetails = [];
    if (row.consult_service_ids) {
      // Parse comma-separated service IDs
      const serviceIds = row.consult_service_ids
        .split(',')
        .map((id: string) => parseInt(id.trim()))
        .filter((id: number) => !isNaN(id));

      if (serviceIds.length > 0) {
        const serviceRows = await this.dataSource.query(
          `
          SELECT
            cs.id,
            cs.service,
            sc.category
          FROM md.consultation_services cs
          LEFT JOIN md.service_categories sc ON sc.id = cs.category_id
          WHERE cs.id = ANY($1)
          `,
          [serviceIds],
        );

        consultServiceDetails = serviceRows.map((sr: any) => ({
          id: Number(sr.id),
          name: sr.service,
          category: sr.category,
        }));
      }
    }

    // Parse consult_service_ids from comma-separated string to array of numbers
    let parsedServiceIds: number[] = [];
    if (row.consult_service_ids) {
      parsedServiceIds = row.consult_service_ids
        .split(',')
        .map((id: string) => parseInt(id.trim()))
        .filter((id: number) => !isNaN(id));
    }

    return {
      id: Number(row.id),
      name: row.name,
      description: row.description || '',
      price: Number(row.price),
      duration: Number(row.duration_days),
      is_trial: Boolean(row.is_trial),
      trial_duration_days: Number(row.trial_duration_days || 0),
      is_addon: Boolean(row.is_addon),
      max_resumes_download: Number(row.max_resumes_download || 0),
      max_cover_letters_download: Number(row.max_cover_letters_download || 0),
      max_jobs_apply: Number(row.max_jobs_apply || 0),
      max_jobs_tailor: Number(row.max_jobs_tailor || 0),
      max_ats_checks: Number(row.max_ats_checks || 0),
      max_job_match: Number(row.max_job_match || 0),
      max_resumes_build: Number(row.max_resumes_build || 0),
      max_free_consultant: Number(row.max_free_consult || 0),
      consultant_category_id:
        row.consult_category_ids && row.consult_category_ids.length > 0
          ? Number(row.consult_category_ids[0])
          : null,
      consultant_category_details: consultCategoryDetails,
      consult_services_ids: parsedServiceIds,
      consult_service_details: consultServiceDetails,
      max_discount: Number(row.max_discount_consult || 0),
      features: row.features || [],
      created_at: row.created_at,
    };
  }

  /**
   * Create new subscription plan with consultation benefits
   * Task 9.1: Validate consultation benefit configuration
   * Task 9.2: Accept consultation benefit fields in request body
   */
  @Post('subscriptions')
  @Roles('admin', 'super admin')
  async createSubscriptionPlan(@Body() dto: any) {
    // Task 9.1: Validate consultation benefit configuration
    await this.validateConsultationBenefits(
      dto.max_discount,
      dto.consultant_category_id,
      dto.consult_services_ids,
    );

    const inserted = await this.dataSource.query(
      `
      INSERT INTO md.subscriptions (
        name,
        price,
        duration_days,
        is_trial,
        trial_duration_days,
        is_addon,
        max_resumes_download,
        max_cover_letters_download,
        max_jobs_apply,
        max_jobs_tailor,
        max_ats_checks,
        max_job_match,
        max_resumes_build,
        max_free_consult,
        consultant_category_id,
        consult_services_ids,
        max_discount,
        created_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW()
      )
      RETURNING
        id,
        name,
        price,
        duration_days,
        is_trial,
        trial_duration_days,
        is_addon,
        max_resumes_download,
        max_cover_letters_download,
        max_jobs_apply,
        max_jobs_tailor,
        max_ats_checks,
        max_job_match,
        max_resumes_build,
        max_free_consult,
        consultant_category_id,
        consult_services_ids,
        max_discount,
        created_at
      `,
      [
        dto.name,
        dto.price,
        dto.duration_days,
        dto.is_trial ?? false,
        dto.trial_duration_days ?? 0,
        dto.is_addon ?? false,
        dto.max_resumes_download ?? 0,
        dto.max_cover_letters_download ?? 0,
        dto.max_jobs_apply ?? 0,
        dto.max_jobs_tailor ?? 0,
        dto.max_ats_checks ?? 0,
        dto.max_job_match ?? 0,
        dto.max_resumes_build ?? 0,
        dto.max_free_consultant ?? 0,
        dto.consultant_category_id ?? null,
        dto.consult_services_ids ?? null,
        dto.max_discount ?? 0,
      ],
    );

    const row = inserted[0];

    // Resolve category and service names for response
    let consultantCategoryName = null;
    if (row.consultant_category_id) {
      const categoryRows = await this.dataSource.query(
        `SELECT category FROM md.service_categories WHERE id = $1 LIMIT 1`,
        [row.consultant_category_id],
      );
      consultantCategoryName = categoryRows[0]?.category || null;
    }

    let consultServiceNames = [];
    if (row.consult_services_ids && row.consult_services_ids.length > 0) {
      const serviceRows = await this.dataSource.query(
        `SELECT service FROM md.consultation_services WHERE id = ANY($1)`,
        [row.consult_services_ids],
      );
      consultServiceNames = serviceRows.map((sr: any) => sr.service);
    }

    return {
      id: Number(row.id),
      name: row.name,
      price: Number(row.price),
      duration_days: Number(row.duration_days),
      is_trial: Boolean(row.is_trial),
      trial_duration_days: Number(row.trial_duration_days || 0),
      is_addon: Boolean(row.is_addon),
      max_free_consultant: Number(row.max_free_consult || 0),
      consultant_category_id: row.consultant_category_id
        ? Number(row.consultant_category_id)
        : null,
      consultant_category_name: consultantCategoryName,
      consult_services_ids: row.consult_services_ids || null,
      consult_service_names: consultServiceNames,
      max_discount: Number(row.max_discount || 0),
      created_at: row.created_at,
    };
  }

  /**
   * Update subscription plan consultation benefits
   * Task 9.3: Accept consultation benefit updates
   */
  @Patch('subscriptions/:id/consultation-benefits')
  @Roles('admin', 'super admin')
  async updateSubscriptionConsultationBenefits(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: any,
  ) {
    // Check if plan exists
    const existingRows = await this.dataSource.query(
      `SELECT id FROM md.subscriptions WHERE id = $1 LIMIT 1`,
      [id],
    );

    if (!existingRows.length) {
      throw new NotFoundException('Subscription plan not found');
    }

    // Task 9.1: Validate consultation benefit configuration
    await this.validateConsultationBenefits(
      dto.max_discount,
      dto.consultant_category_id,
      dto.consult_services_ids,
    );

    const updatedRows = await this.dataSource.query(
      `
      UPDATE md.subscriptions
      SET
        max_free_consult = COALESCE($2, max_free_consult),
        consultant_category_id = CASE WHEN $3::text = 'null' THEN NULL ELSE COALESCE($3, consultant_category_id) END,
        consult_services_ids = CASE WHEN $4::text = 'null' THEN NULL ELSE COALESCE($4, consult_services_ids) END,
        max_discount = COALESCE($5, max_discount)
      WHERE id = $1
      RETURNING
        id,
        name,
        max_free_consultant,
        consultant_category_id,
        consult_services_ids,
        max_discount
      `,
      [
        id,
        dto.max_free_consultant,
        dto.consultant_category_id,
        dto.consult_services_ids,
        dto.max_discount,
      ],
    );

    const row = updatedRows[0];
    return {
      id: Number(row.id),
      name: row.name,
      max_free_consultant: Number(row.max_free_consult || 0),
      consultant_category_id: row.consultant_category_id
        ? Number(row.consultant_category_id)
        : null,
      consult_services_ids: row.consult_services_ids || null,
      max_discount: Number(row.max_discount || 0),
      updated_at: new Date().toISOString(),
    };
  }

  /**
   * Update full subscription plan (including consultation benefits)
   * Task 9.3: Accept consultation benefit updates
   */
  @Patch('subscriptions/:id')
  @Roles('admin', 'super admin')
  async updateSubscriptionPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: any,
  ) {
    // Check if plan exists
    const existingRows = await this.dataSource.query(
      `SELECT * FROM md.subscriptions WHERE id = $1 LIMIT 1`,
      [id],
    );

    if (!existingRows.length) {
      throw new NotFoundException('Subscription plan not found');
    }

    const existing = existingRows[0];

    // Task 9.1: Validate consultation benefit configuration if provided
    if (
      dto.max_discount !== undefined ||
      dto.consultant_category_id !== undefined ||
      dto.consult_services_ids !== undefined
    ) {
      // Parse existing consult_service_ids from comma-separated string to array
      let existingServiceIds: number[] | null = null;
      if (existing.consult_service_ids) {
        existingServiceIds = existing.consult_service_ids
          .split(',')
          .map((id: string) => parseInt(id.trim()))
          .filter((id: number) => !isNaN(id));
      }

      await this.validateConsultationBenefits(
        dto.max_discount ?? existing.max_discount_consult,
        dto.consultant_category_id ??
          (existing.consult_category_ids?.[0] || null),
        dto.consult_services_ids ?? existingServiceIds,
      );
    }

    // Convert consult_services_ids array to comma-separated string for DB storage
    let consultServicesIdsStr: string | null | undefined = undefined;
    if (dto.consult_services_ids !== undefined) {
      if (
        dto.consult_services_ids === null ||
        (Array.isArray(dto.consult_services_ids) &&
          dto.consult_services_ids.length === 0)
      ) {
        consultServicesIdsStr = null;
      } else if (Array.isArray(dto.consult_services_ids)) {
        consultServicesIdsStr = dto.consult_services_ids.join(',');
      }
    }

    // Convert consultant_category_id to array for DB storage
    let consultCategoryIdsArr: number[] | null | undefined = undefined;
    if (dto.consultant_category_id !== undefined) {
      if (dto.consultant_category_id === null) {
        consultCategoryIdsArr = null;
      } else {
        consultCategoryIdsArr = [Number(dto.consultant_category_id)];
      }
    }

    // Map frontend field names to database column names
    const durationDays =
      dto.duration !== undefined ? dto.duration : dto.duration_days;
    const maxFreeConsult =
      dto.max_free_consultant !== undefined
        ? dto.max_free_consultant
        : dto.max_free_consult;
    const maxDiscountConsult =
      dto.max_discount !== undefined
        ? dto.max_discount
        : dto.max_discount_consult;

    // Build dynamic SET clauses based on what's being updated
    const setClauses: string[] = [];
    const params: any[] = [id]; // $1 is always the id
    let paramIndex = 2;

    // Helper to add a parameter
    const addParam = (value: any) => {
      params.push(value);
      return `$${paramIndex++}`;
    };

    // Standard fields
    if (dto.name !== undefined) setClauses.push(`name = ${addParam(dto.name)}`);
    if (dto.description !== undefined)
      setClauses.push(`description = ${addParam(dto.description)}`);
    if (dto.price !== undefined)
      setClauses.push(`price = ${addParam(dto.price)}`);
    if (durationDays !== undefined)
      setClauses.push(`duration_days = ${addParam(durationDays)}`);
    if (dto.is_trial !== undefined)
      setClauses.push(`is_trial = ${addParam(dto.is_trial)}`);
    if (dto.trial_duration_days !== undefined)
      setClauses.push(
        `trial_duration_days = ${addParam(dto.trial_duration_days)}`,
      );
    if (dto.is_addon !== undefined)
      setClauses.push(`is_addon = ${addParam(dto.is_addon)}`);
    if (dto.max_resumes_download !== undefined)
      setClauses.push(
        `max_resumes_download = ${addParam(dto.max_resumes_download)}`,
      );
    if (dto.max_cover_letters_download !== undefined)
      setClauses.push(
        `max_cover_letters_download = ${addParam(dto.max_cover_letters_download)}`,
      );
    if (dto.max_jobs_apply !== undefined)
      setClauses.push(`max_jobs_apply = ${addParam(dto.max_jobs_apply)}`);
    if (dto.max_jobs_tailor !== undefined)
      setClauses.push(`max_jobs_tailor = ${addParam(dto.max_jobs_tailor)}`);
    if (dto.max_ats_checks !== undefined)
      setClauses.push(`max_ats_checks = ${addParam(dto.max_ats_checks)}`);
    if (dto.max_job_match !== undefined)
      setClauses.push(`max_job_match = ${addParam(dto.max_job_match)}`);
    if (dto.max_resumes_build !== undefined)
      setClauses.push(`max_resumes_build = ${addParam(dto.max_resumes_build)}`);
    if (maxFreeConsult !== undefined)
      setClauses.push(`max_free_consult = ${addParam(maxFreeConsult)}`);
    if (maxDiscountConsult !== undefined)
      setClauses.push(`max_discount_consult = ${addParam(maxDiscountConsult)}`);

    // Array fields - handle specially
    if (consultCategoryIdsArr !== undefined) {
      setClauses.push(
        `consult_category_ids = ${addParam(consultCategoryIdsArr)}::integer[]`,
      );
    }
    if (consultServicesIdsStr !== undefined) {
      setClauses.push(
        `consult_service_ids = ${addParam(consultServicesIdsStr)}`,
      );
    }
    if (dto.features !== undefined) {
      const featuresArray = dto.features ? dto.features : null;
      setClauses.push(`features = ${addParam(featuresArray)}::text[]`);
    }

    // If no fields to update, return existing
    if (setClauses.length === 0) {
      const existingRows = await this.dataSource.query(
        `SELECT * FROM md.subscriptions WHERE id = $1`,
        [id],
      );
      const row = existingRows[0];

      let parsedServiceIds: number[] = [];
      if (row.consult_service_ids) {
        parsedServiceIds = row.consult_service_ids
          .split(',')
          .map((sid: string) => parseInt(sid.trim()))
          .filter((sid: number) => !isNaN(sid));
      }

      return {
        id: Number(row.id),
        name: row.name,
        description: row.description || '',
        price: Number(row.price),
        duration: Number(row.duration_days),
        is_trial: Boolean(row.is_trial),
        trial_duration_days: Number(row.trial_duration_days || 0),
        is_addon: Boolean(row.is_addon),
        max_resumes_download: Number(row.max_resumes_download || 0),
        max_cover_letters_download: Number(row.max_cover_letters_download || 0),
        max_jobs_apply: Number(row.max_jobs_apply || 0),
        max_jobs_tailor: Number(row.max_jobs_tailor || 0),
        max_ats_checks: Number(row.max_ats_checks || 0),
        max_job_match: Number(row.max_job_match || 0),
        max_resumes_build: Number(row.max_resumes_build || 0),
        max_free_consultant: Number(row.max_free_consult || 0),
        consultant_category_id:
          row.consult_category_ids && row.consult_category_ids.length > 0
            ? Number(row.consult_category_ids[0])
            : null,
        consult_services_ids: parsedServiceIds,
        max_discount: Number(row.max_discount_consult || 0),
        features: row.features || [],
        created_at: row.created_at,
      };
    }

    const updatedRows = await this.dataSource.query(
      `
      UPDATE md.subscriptions
      SET ${setClauses.join(', ')}
      WHERE id = $1
      RETURNING *
      `,
      params,
    );

    const row = updatedRows[0];

    // Parse consult_service_ids from comma-separated string to array of numbers
    let parsedServiceIds: number[] = [];
    if (row.consult_service_ids) {
      parsedServiceIds = row.consult_service_ids
        .split(',')
        .map((sid: string) => parseInt(sid.trim()))
        .filter((sid: number) => !isNaN(sid));
    }

    return {
      id: Number(row.id),
      name: row.name,
      description: row.description || '',
      price: Number(row.price),
      duration: Number(row.duration_days),
      is_trial: Boolean(row.is_trial),
      trial_duration_days: Number(row.trial_duration_days || 0),
      is_addon: Boolean(row.is_addon),
      max_resumes_download: Number(row.max_resumes_download || 0),
      max_cover_letters_download: Number(row.max_cover_letters_download || 0),
      max_jobs_apply: Number(row.max_jobs_apply || 0),
      max_jobs_tailor: Number(row.max_jobs_tailor || 0),
      max_ats_checks: Number(row.max_ats_checks || 0),
      max_job_match: Number(row.max_job_match || 0),
      max_resumes_build: Number(row.max_resumes_build || 0),
      max_free_consultant: Number(row.max_free_consult || 0),
      consultant_category_id:
        row.consult_category_ids && row.consult_category_ids.length > 0
          ? Number(row.consult_category_ids[0])
          : null,
      consult_services_ids: parsedServiceIds,
      max_discount: Number(row.max_discount_consult || 0),
      features: row.features || [],
      created_at: row.created_at,
    };
  }

  /**
   * Delete subscription plan
   */
  @Delete('subscriptions/:id')
  @Roles('admin', 'super admin')
  async deleteSubscriptionPlan(@Param('id', ParseIntPipe) id: number) {
    // Check if plan exists
    const existingRows = await this.dataSource.query(
      `SELECT id, name FROM md.subscriptions WHERE id = $1 LIMIT 1`,
      [id],
    );

    if (!existingRows.length) {
      throw new NotFoundException('Subscription plan not found');
    }

    // Check if plan is in use
    const usageRows = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM cp.user_subscriptions WHERE subscription_id = $1`,
      [id],
    );

    const usageCount = Number(usageRows[0]?.total || 0);
    if (usageCount > 0) {
      throw new BadRequestException(
        'Cannot delete subscription plan that has active or historical user subscriptions',
      );
    }

    await this.dataSource.query(`DELETE FROM md.subscriptions WHERE id = $1`, [
      id,
    ]);

    return { success: true, id };
  }

  /**
   * Validate consultation benefit configuration
   * Task 9.1: Validation logic for consultation benefits
   */
  private async validateConsultationBenefits(
    maxDiscount?: number,
    consultantCategoryId?: number | null,
    consultServicesIds?: number[] | null,
  ): Promise<void> {
    // Validate max_discount is between 0 and 100
    if (maxDiscount !== undefined && maxDiscount !== null) {
      if (maxDiscount < 0 || maxDiscount > 100) {
        throw new BadRequestException('max_discount must be between 0 and 100');
      }
    }

    // Validate consultant_category_id references valid category
    if (consultantCategoryId !== undefined && consultantCategoryId !== null) {
      const categoryRows = await this.dataSource.query(
        `SELECT id FROM md.service_categories WHERE id = $1 LIMIT 1`,
        [consultantCategoryId],
      );

      if (!categoryRows.length) {
        throw new BadRequestException(
          `consultant_category_id ${consultantCategoryId} does not reference a valid service category`,
        );
      }
    }

    // Validate consult_services_ids contains valid service IDs
    if (consultServicesIds && consultServicesIds.length > 0) {
      const serviceRows = await this.dataSource.query(
        `SELECT id FROM md.consultation_services WHERE id = ANY($1)`,
        [consultServicesIds],
      );

      if (serviceRows.length !== consultServicesIds.length) {
        const foundIds = serviceRows.map((r: any) => Number(r.id));
        const missingIds = consultServicesIds.filter(
          (id) => !foundIds.includes(id),
        );
        throw new BadRequestException(
          `Invalid service IDs in consult_services_ids: ${missingIds.join(', ')}`,
        );
      }
      // Note: Services don't need to belong to a specific category
      // The category filter is optional and independent of service selection
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // USER ACCOUNT MANAGEMENT - Activate/Deactivate Users
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Activate a user account (set is_active = true)
   * Allows the user to log in and access the application
   */
  @Post('users/:userId/activate')
  @Roles('admin', 'super admin')
  async activateUser(@Param('userId', ParseIntPipe) userId: number) {
    const user = await this.userRepo.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    if (user.is_active) {
      return {
        success: true,
        message: `User ${user.email} is already active`,
        user: {
          id: user.id,
          email: user.email,
          is_active: user.is_active,
        },
      };
    }

    user.is_active = true;
    await this.userRepo.save(user);

    console.log(
      `[Admin] User activated - ID: ${user.id}, Email: ${user.email}`,
    );

    return {
      success: true,
      message: `User ${user.email} has been activated successfully`,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        is_active: user.is_active,
      },
    };
  }

  /**
   * Deactivate a user account (set is_active = false)
   * Blocks the user from logging in and accessing the application
   */
  @Post('users/:userId/deactivate')
  @Roles('admin', 'super admin')
  async deactivateUser(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() body: { reason?: string },
  ) {
    const user = await this.userRepo.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    if (!user.is_active) {
      return {
        success: true,
        message: `User ${user.email} is already inactive`,
        user: {
          id: user.id,
          email: user.email,
          is_active: user.is_active,
        },
      };
    }

    user.is_active = false;
    await this.userRepo.save(user);

    const reason = body.reason || 'Not provided';
    console.log(
      `[Admin] User deactivated - ID: ${user.id}, Email: ${user.email}, Reason: ${reason}`,
    );

    // Optional: Send email notification to user about deactivation
    // await this.emailNotificationService.sendToUserByTag({
    //   userId: user.id,
    //   customTag: EmailCustomTags.ACCOUNT_DEACTIVATED,
    //   role: 'STUDENT',
    //   variables: { reason },
    //   eventName: 'account_deactivated',
    //   entityId: `${user.id}`,
    //   featureFlagKey: 'EMAIL_FEATURE_USERS_ENABLED',
    // });

    return {
      success: true,
      message: `User ${user.email} has been deactivated successfully`,
      reason,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        is_active: user.is_active,
      },
    };
  }

  /**
   * Get user account status
   * Returns detailed information about a user's active status
   */
  @Get('users/:userId/status')
  @Roles('admin', 'super admin')
  async getUserStatus(@Param('userId', ParseIntPipe) userId: number) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['role'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      is_active: user.is_active,
      role: user.role?.name || 'unknown',
      created_at: user.created_at,
      status_message: user.is_active
        ? 'Account is active and can access the application'
        : 'Account is inactive and cannot access the application',
    };
  }

  /**
   * Bulk activate/deactivate users
   * Allows admins to activate or deactivate multiple users at once
   */
  @Post('users/bulk-status-update')
  @Roles('admin', 'super admin')
  async bulkUpdateUserStatus(
    @Body() body: { userIds: number[]; is_active: boolean; reason?: string },
  ) {
    if (!body.userIds || body.userIds.length === 0) {
      throw new BadRequestException(
        'userIds array is required and cannot be empty',
      );
    }

    if (typeof body.is_active !== 'boolean') {
      throw new BadRequestException('is_active must be a boolean value');
    }

    const users = await this.userRepo.findByIds(body.userIds);

    if (users.length === 0) {
      throw new NotFoundException('No users found with the provided IDs');
    }

    const updatedUsers: Array<{
      id: number;
      email: string;
      is_active: boolean;
    }> = [];
    for (const user of users) {
      user.is_active = body.is_active;
      await this.userRepo.save(user);
      updatedUsers.push({
        id: user.id,
        email: user.email,
        is_active: user.is_active,
      });
    }

    const action = body.is_active ? 'activated' : 'deactivated';
    const reason = body.reason || 'Not provided';

    console.log(
      `[Admin] Bulk user ${action} - Count: ${updatedUsers.length}, Reason: ${reason}`,
    );

    return {
      success: true,
      message: `Successfully ${action} ${updatedUsers.length} user(s)`,
      reason,
      users: updatedUsers,
    };
  }
}
