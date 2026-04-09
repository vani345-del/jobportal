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
  ConsultantApplication,
  ConsultantApplicationStatus,
} from '../users/entities/consultant-application.entity';
import { User } from '../users/entities/user.entity';
import { Role } from '../users/entities/role.entity';
import { CreateServiceCategoryDto } from './dto/create-service-category.dto';
import { CreateConsultationServiceDto } from './dto/create-consultation-service.dto';
import { UpdateConsultationServiceDto } from './dto/update-consultation-service.dto';

@Controller('admin')
@UseGuards(ClerkAuthGuard, RolesGuard)
export class AdminController {
  private readonly clerkClient;

  constructor(
    @InjectRepository(ConsultantApplication)
    private consultantRepo: Repository<ConsultantApplication>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Role)
    private roleRepo: Repository<Role>,
    private configService: ConfigService,
    private dataSource: DataSource,
  ) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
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
          FROM cp.consultant_applications a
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
          FROM cp.consultant_applications a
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
          FROM cp.consultant_applications a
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
          FROM cp.consultant_applications a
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
    @Body() body: { commissionPct: number },
  ) {
    const commissionPct = Number(body?.commissionPct);
    if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) {
      throw new BadRequestException('commissionPct must be a number between 0 and 100');
    }

    const updatedRows = await this.dataSource.query(
      `
      UPDATE cp.users
      SET commission_percentage = $2
      WHERE id = $1
      RETURNING id, commission_percentage
      `,
      [id, commissionPct],
    );

    if (!updatedRows.length) {
      throw new NotFoundException('Consultant user not found');
    }

    return {
      id: Number(updatedRows[0].id),
      commission_percentage: Number(updatedRows[0].commission_percentage || 0),
    };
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
      is_available: Boolean(updatedRows[0].is_available),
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
    if (
      status &&
      Object.values(ConsultantApplicationStatus).includes(
        status as ConsultantApplicationStatus,
      )
    ) {
      where.status = status as ConsultantApplicationStatus;
    }

    const apps = await this.consultantRepo.find({
      where,
      relations: ['user'],
      order: { created_at: 'DESC' },
    });

    return apps.map((app) => ({
      id: app.id,
      status: app.status,
      experience: app.experience,
      credentials: app.credentials,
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
    const app = await this.consultantRepo.findOne({
      where: { id: Number(id) },
      relations: ['user'],
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }

    // Find the 'consultant' role by name
    const consultantRole = await this.roleRepo.findOne({
      where: { name: 'consultant' },
    });
    if (!consultantRole) {
      throw new NotFoundException('Consultant role not found in md.roles');
    }

    const targetUserId = Number(app.user?.id ?? app.user_id);
    if (!Number.isFinite(targetUserId)) {
      throw new BadRequestException(
        'Unable to resolve consultant application user id',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      // Update application status
      app.status = ConsultantApplicationStatus.APPROVED;
      await manager.getRepository(ConsultantApplication).save(app);

      // Always update role/onboarding through repository first.
      const userUpdateResult = await manager.getRepository(User).update(
        { id: targetUserId },
        {
          role_id: consultantRole.id,
          onboarding_completed: true,
        },
      );

      if (!userUpdateResult.affected) {
        throw new NotFoundException(
          `User not found for consultant application: ${targetUserId}`,
        );
      }

      // Update consultant flag when the column exists in this environment.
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
        [targetUserId, app.experience ?? null],
      );
    });

    return { success: true, applicationId: app.id };
  }

  @Patch('consultant-applications/:id/reject')
  @Roles('admin', 'super admin')
  async rejectApplication(
    @Param('id') id: string,
    @Body() body: { adminRemarks?: string; adminNotes?: string },
  ) {
    const app = await this.consultantRepo.findOne({
      where: { id: Number(id) },
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }

    app.status = ConsultantApplicationStatus.REJECTED;
  const note = body.adminNotes ?? body.adminRemarks ?? null;
  app.admin_remarks = note;
    await this.consultantRepo.save(app);

    return { success: true, applicationId: app.id };
  }

  @Patch('consultant-applications/:id/notes')
  @Roles('admin', 'super admin')
  async updateNotes(
    @Param('id') id: string,
    @Body() body: { adminRemarks?: string; adminNotes?: string },
  ) {
    const app = await this.consultantRepo.findOne({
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
    await this.consultantRepo.save(app);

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
