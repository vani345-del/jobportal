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
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';
import { ConsultationStatus } from '../consultation/entities/user-consultation.entity';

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
    const normalized = String(value || '').trim().toLowerCase();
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
      rows.map((row) => String(row?.column_name || '').trim().toLowerCase()),
    );

    this.consultantProfileCommissionColumnsReady =
      columns.has('commission_type') &&
      columns.has('consultant_profile_commission_percentage');

    return this.consultantProfileCommissionColumnsReady;
  }

  private async assertConsultantProfileCommissionColumns(
    executor: SqlExecutor,
  ): Promise<void> {
    const hasColumns = await this.hasConsultantProfileCommissionColumns(executor);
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
        .map((row) => String(row?.column_name || '').trim().toLowerCase())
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

  private resolveHistoryColumns(columns: Set<string>): CommissionHistoryColumns {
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
    const clerkUserId = String(request?.user?.sub || request?.user?.id || '').trim();
    if (!clerkUserId) {
      throw new BadRequestException('Unable to identify authenticated admin user.');
    }

    const rows = await executor.query(
      `SELECT id FROM cp.users WHERE clerk_user_id = $1 LIMIT 1`,
      [clerkUserId],
    );

    if (!rows.length) {
      throw new NotFoundException('Authenticated admin user was not found in cp.users.');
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
            experienceYears = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365.25));
          }
        } catch { /* ignore */ }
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
        status: row.onboarding_completed ? 'Active' : 'Pending',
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
      const rows = await this.dataSource.query(`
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
      `, [ConsultationStatus.COMPLETED]);
      const s = rows[0] || {};
      const sessLast = Number(s.sessions_last_month || 1);
      const sessThis = Number(s.sessions_this_month || 0);
      const sessionTrend = sessLast > 0
        ? `+ ${((sessThis - sessLast) / sessLast * 100).toFixed(1)}%`
        : null;

      return [
        { title: 'Total Revenue', value: `$${Number(s.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, trend: null },
        { title: 'Completed Sessions', value: String(Number(s.completed_sessions || 0)), trend: sessionTrend },
        { title: 'Active Consultants', value: String(Number(s.active_consultants || 0)), trend: null },
        { title: 'Client Satisfaction', value: '94.8%', trend: null },
      ];
    }

    // Default: All Users tab stats — pulled from cp.jobs tracking table
    const jobRows = await this.dataSource.query(`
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
    `).catch(() => [{}]);

    const jb = jobRows[0] || {};
    const appliedThis = Number(jb.applied_this_month || 0);
    const appliedLast = Number(jb.applied_last_month || 0);
    let appliedTrend: string | null = null;
    if (appliedLast > 0) {
      appliedTrend = `${appliedThis >= appliedLast ? '+' : '-'} ${Math.abs(((appliedThis - appliedLast) / appliedLast) * 100).toFixed(1)}%`;
    }

    return [
      { title: 'Job Applied',     value: String(Number(jb.total_applied || 0)), trend: appliedTrend },
      { title: 'Interviewed',     value: String(Number(jb.interviewed  || 0)), trend: null },
      { title: 'Offer Made',      value: String(Number(jb.offer_made   || 0)), trend: null },
      { title: 'Rejected People', value: String(Number(jb.rejected     || 0)), trend: null, isNegative: true },
    ];
  }

  @Patch('users/:id/assign-agent')
  @Roles('admin', 'super admin')
  async assignAgentRole(@Param('id', ParseIntPipe) userId: number) {
    // 1. Find or create the 'agent' role
    let agentRole = await this.roleRepo.findOne({ where: { name: 'agent' } });
    if (!agentRole) {
      agentRole = this.roleRepo.create({ name: 'agent', description: 'CareerPanda agent — assists job seekers' });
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

    const parsedCommissionType = this.normalizeCommissionType(body?.commissionType);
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

        previousCustomCommissionPercentage =
          this.normalizeCommissionPercentage(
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
          [
            profileId,
            commissionType,
            consultantProfileCommissionPercentage,
          ],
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
          VALUES ($1, NULL, NULL, FALSE, FALSE, 0, $2, $3, NOW(), NOW())
          RETURNING id, consultant_id, commission_type, consultant_profile_commission_percentage
          `,
          [
            id,
            commissionType,
            consultantProfileCommissionPercentage,
          ],
        );

        profileId = Number(updatedRows[0].id);
      }

      const updated = updatedRows[0];
      const nextCommissionType =
        this.normalizeCommissionType(updated?.commission_type) || commissionType;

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
        nextCustomCommissionPercentageFromDb ?? nextResolvedCommissionPercentage;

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

      const previousEffectiveCommissionPercentage = this.resolveEffectiveCommission(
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

      const changedByName = `${row?.changed_by_first_name || ''} ${
        row?.changed_by_last_name || ''
      }`
        .trim() || String(row?.changed_by_email || 'Admin');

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
  async createConsultationService(
    @Body() dto: CreateConsultationServiceDto,
  ) {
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
      default_commision_percentage: Number(row.default_commision_percentage || 0),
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
    const nextDescription = dto.description !== undefined ? dto.description : existing.description;
    const nextDefaultPrice = dto.default_price ?? Number(existing.default_price || 0);
    const nextDefaultDuration = dto.default_duration_minutes ?? Number(existing.default_duration_minutes || 0);
    const nextDefaultBuffer = dto.default_buffer_time ?? Number(existing.default_buffer_time || 0);
    const nextCommission = dto.default_commision_percentage ?? Number(existing.default_commision_percentage || 0);
    const nextIsPopular = dto.is_popular ?? Boolean(existing.is_popular);
    const nextStatus = dto.status ?? Boolean(existing.status);
    const nextIcon = dto.icon !== undefined ? dto.icon || null : existing.icon;
    const nextImage = dto.image !== undefined ? dto.image || null : existing.image;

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
      default_commision_percentage: Number(row.default_commision_percentage || 0),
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
      throw new NotFoundException(
        `${roleName} role not found in md.roles`,
      );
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
        await manager.query(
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
            FALSE,
            0,
            NOW(),
            NOW()
          WHERE NOT EXISTS (
            SELECT 1
            FROM cp.consultant_profiles
            WHERE consultant_id = $1
          )
          `,
          [targetUserId, app.experience ?? app.resume ?? null],
        );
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
        const existingInvitations = await this.clerkClient.invitations.getInvitationList({
          status: 'pending',
        });
        const invList: any[] = Array.isArray(existingInvitations)
          ? existingInvitations
          : (existingInvitations?.data ?? []);
        const duplicates = invList.filter(
          (inv: any) => inv.emailAddress?.toLowerCase() === email.toLowerCase(),
        );
        console.log(`[AdminController] Found ${duplicates.length} existing pending invitation(s) for ${email} — revoking`);
        for (const inv of duplicates) {
          await this.clerkClient.invitations.revokeInvitation(inv.id);
          console.log(`[AdminController] Revoked invitation ${inv.id}`);
        }
      } catch (revokeErr) {
        console.warn('[AdminController] Could not revoke existing invitations:', revokeErr);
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
        email: (invitation as any).emailAddress,
        status: (invitation as any).status,
      });

      // NOTE: In Clerk DEV mode emails are NOT sent to real inboxes.
      // Share this link manually with the consultant.
      // In production with a real domain Clerk will email it automatically.
      const inviteLink = `${frontendUrl}/signup/consultant?invite_token=${invitation.id}&email=${encodedEmail}&name=${encodedName}`;

      return {
        success: true,
        inviteLink,
        invitationId: invitation.id,
        devNote: 'In development mode Clerk does not send real emails. Share the inviteLink manually.',
      };
    } catch (err: any) {
      const msg =
        err?.errors?.[0]?.longMessage ||
        err?.message ||
        'Failed to create invitation';
      throw new BadRequestException(msg);
    }
  }
}
