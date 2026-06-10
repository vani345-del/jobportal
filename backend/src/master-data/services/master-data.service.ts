import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, ILike } from 'typeorm';
import { Degree, FieldOfStudy, Industry, JobRole, Skill } from '../entities';
import { ConfigKey } from '../../config/entities/config-key.entity';
import { ListQueryDto, CreateMasterDataDto, UpdateMasterDataDto } from '../dto';
import {
  PaginatedResponse,
  MasterDataDto,
  BulkDeleteResult,
  ParentOption,
} from '../interfaces';

/**
 * Table name type for type safety
 */
export type TableName =
  | 'degrees'
  | 'fields-of-study'
  | 'industries'
  | 'job-roles'
  | 'skills';

/**
 * MasterDataService
 *
 * Main service for managing master data tables including:
 * - CRUD operations for all 5 master data tables
 * - Slug generation and uniqueness validation
 * - Parent-child relationship handling
 * - Bulk operations with FK constraint checking
 *
 * @requirements 2.2, 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10, 16.1-16.10
 */
@Injectable()
export class MasterDataService {
  private readonly logger = new Logger(MasterDataService.name);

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
    @InjectRepository(ConfigKey)
    private readonly configKeyRepo: Repository<ConfigKey>,
    private readonly dataSource: DataSource,
  ) {}

  // ============================================================================
  // Repository Selection Helper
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
   * Get parent repository for child tables
   */
  private getParentRepository(table: TableName): Repository<any> | null {
    if (table === 'fields-of-study') {
      return this.degreeRepo;
    }
    if (table === 'job-roles') {
      return this.industryRepo;
    }
    return null;
  }

  /**
   * Get parent field name for child tables
   */
  private getParentFieldName(table: TableName): string | null {
    if (table === 'fields-of-study') {
      return 'degree_id';
    }
    if (table === 'job-roles') {
      return 'industry_id';
    }
    return null;
  }

  // ============================================================================
  // CRUD Operations
  // ============================================================================

  /**
   * Find all records with pagination, search, sort, and filters
   *
   * @param table - Table name
   * @param query - Query parameters
   * @returns Paginated list of records
   *
   * @requirements 2.2, 2.3, 2.4, 3.1-3.6
   */
  async findAll(
    table: TableName,
    query: ListQueryDto,
  ): Promise<PaginatedResponse<MasterDataDto>> {
    const repository = this.getRepository(table);
    const queryBuilder = repository.createQueryBuilder('entity');

    // Ensure we only fetch approved records for active master data list
    queryBuilder.where('entity.status = :status', { status: 'approved' });

    // Apply search filter
    if (query.search && query.search.trim() !== '') {
      const searchPattern = `%${query.search.trim()}%`;
      queryBuilder.andWhere(
        '(entity.name ILIKE :search OR entity.slug ILIKE :search)',
        { search: searchPattern },
      );
    }

    // Apply parent filter for child tables
    const parentFieldName = this.getParentFieldName(table);
    if (parentFieldName && query[parentFieldName]) {
      queryBuilder.andWhere(`entity.${parentFieldName} = :parentId`, {
        parentId: query[parentFieldName],
      });
    }

    // Apply sorting
    const sortColumn = query.sort || 'created_on';
    const sortOrder = query.order === 'asc' ? 'ASC' : 'DESC';
    queryBuilder.orderBy(`entity.${sortColumn}`, sortOrder);

    // Get total count
    const total = await queryBuilder.getCount();

    // Apply pagination
    const page = query.page || 1;
    const limit = Math.min(query.limit || 25, 100);
    const skip = (page - 1) * limit;

    queryBuilder.skip(skip).take(limit);

    // Load parent relations for child tables
    if (table === 'fields-of-study') {
      queryBuilder.leftJoinAndSelect('entity.degree', 'degree');
    } else if (table === 'job-roles') {
      queryBuilder.leftJoinAndSelect('entity.industry', 'industry');
    }

    // Execute query
    const data = await queryBuilder.getMany();

    // Transform to DTO
    const dtoData = data.map((entity) => this.entityToDto(entity, table));

    return {
      data: dtoData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Find a single record by ID
   *
   * @param table - Table name
   * @param id - Record ID
   * @returns The record or null if not found
   *
   * @requirements 5.1-5.7
   */
  async findById(table: TableName, id: number): Promise<MasterDataDto | null> {
    const repository = this.getRepository(table);
    const queryBuilder = repository.createQueryBuilder('entity');

    queryBuilder.where('entity.id = :id', { id });

    // Load parent relations for child tables
    if (table === 'fields-of-study') {
      queryBuilder.leftJoinAndSelect('entity.degree', 'degree');
    } else if (table === 'job-roles') {
      queryBuilder.leftJoinAndSelect('entity.industry', 'industry');
    }

    const entity = await queryBuilder.getOne();

    if (!entity) {
      return null;
    }

    return this.entityToDto(entity, table);
  }

  /**
   * Create a new record with slug uniqueness validation
   *
   * @param table - Table name
   * @param dto - Creation data
   * @param adminUserId - ID of the admin creating the record
   * @returns The created record
   *
   * @requirements 4.1-4.13, 16.1-16.10
   */
  async create(
    table: TableName,
    dto: CreateMasterDataDto,
    adminUserId: number,
  ): Promise<MasterDataDto> {
    const repository = this.getRepository(table);

    // Validate name uniqueness
    const nameUnique = await this.isNameUnique(table, dto.name);
    if (!nameUnique) {
      throw new BadRequestException({
        code: 'DUPLICATE_NAME',
        message: 'A record with this name already exists',
        field: 'name',
      });
    }

    // Validate slug uniqueness
    const slugExists = await this.isSlugUnique(table, dto.slug);
    if (!slugExists) {
      throw new BadRequestException({
        code: 'DUPLICATE_SLUG',
        message: 'A record with this slug already exists',
        field: 'slug',
      });
    }

    // Validate parent exists for child tables
    await this.validateParent(table, dto);

    // Create entity
    const entity = repository.create({
      name: dto.name,
      slug: dto.slug.toLowerCase(),
      description: dto.description || null,
      ...(dto.degree_id && { degree_id: dto.degree_id }),
      ...(dto.industry_id && { industry_id: dto.industry_id }),
      ...(dto.category && { category: dto.category }),
    });

    const savedEntity = await repository.save(entity);

    this.logger.log(
      `${table} record ${savedEntity.id} created by admin ${adminUserId}`,
    );

    return this.entityToDto(savedEntity, table);
  }

  /**
   * Update an existing record
   *
   * @param table - Table name
   * @param id - Record ID
   * @param dto - Update data
   * @param adminUserId - ID of the admin making the update
   * @returns The updated record
   *
   * @requirements 5.1-5.7, 16.1-16.10
   */
  async update(
    table: TableName,
    id: number,
    dto: UpdateMasterDataDto,
    adminUserId: number,
  ): Promise<MasterDataDto> {
    const repository = this.getRepository(table);

    // Check if record exists
    const entity = await repository.findOne({ where: { id } });
    if (!entity) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Record not found',
      });
    }

    // Store old data for audit log
    const oldData = { ...entity };

    // Validate name uniqueness if name is being updated
    if (dto.name) {
      const nextName = dto.name.trim().toLowerCase();
      const currentName = (entity.name || '').trim().toLowerCase();
      if (nextName !== currentName) {
        const nameUnique = await this.isNameUnique(table, dto.name, id);
        if (!nameUnique) {
          throw new BadRequestException({
            code: 'DUPLICATE_NAME',
            message: 'A record with this name already exists',
            field: 'name',
          });
        }
      }
    }

    // Validate slug uniqueness if slug is being updated
    if (dto.slug && dto.slug !== entity.slug) {
      const slugExists = await this.isSlugUnique(table, dto.slug, id);
      if (!slugExists) {
        throw new BadRequestException({
          code: 'DUPLICATE_SLUG',
          message: 'A record with this slug already exists',
          field: 'slug',
        });
      }
    }

    // Validate parent exists for child tables if parent is being updated
    if (dto.degree_id || dto.industry_id) {
      await this.validateParent(table, dto);
    }

    // Update entity
    Object.assign(entity, {
      ...(dto.name && { name: dto.name }),
      ...(dto.slug && { slug: dto.slug.toLowerCase() }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.degree_id !== undefined && { degree_id: dto.degree_id }),
      ...(dto.industry_id !== undefined && { industry_id: dto.industry_id }),
      ...(dto.category !== undefined && { category: dto.category }),
    });

    const savedEntity = await repository.save(entity);

    this.logger.log(
      `${table} record ${savedEntity.id} updated by admin ${adminUserId}`,
    );

    return this.entityToDto(savedEntity, table);
  }

  /**
   * Delete a record with FK constraint checking
   *
   * @param table - Table name
   * @param id - Record ID
   * @param adminUserId - ID of the admin deleting the record
   *
   * @requirements 6.1-6.6, 16.6
   */
  async delete(
    table: TableName,
    id: number,
    adminUserId: number,
  ): Promise<void> {
    const repository = this.getRepository(table);

    // Check if record exists
    const entity = await repository.findOne({ where: { id } });
    if (!entity) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Record not found',
      });
    }

    // Store entity data for audit log
    const deletedData = { ...entity };

    // Check for FK constraints (parent tables only)
    await this.checkForeignKeyConstraints(table, id);

    // Delete record
    await repository.delete(id);

    this.logger.log(`${table} record ${id} deleted by admin ${adminUserId}`);
  }

  /**
   * Bulk delete records with FK checks for each ID
   *
   * @param table - Table name
   * @param ids - Array of record IDs
   * @param adminUserId - ID of the admin performing bulk delete
   * @returns Result with deleted and failed counts
   *
   * @requirements 7.1-7.10
   */
  async bulkDelete(
    table: TableName,
    ids: number[],
    adminUserId: number,
  ): Promise<BulkDeleteResult> {
    const repository = this.getRepository(table);
    let deleted = 0;
    const errors: Array<{ id: number; reason: string }> = [];
    const deletedIds: number[] = [];

    for (const id of ids) {
      try {
        // Check if record exists
        const entity = await repository.findOne({ where: { id } });
        if (!entity) {
          errors.push({
            id,
            reason: 'Record not found',
          });
          continue;
        }

        // Check for FK constraints
        await this.checkForeignKeyConstraints(table, id);

        // Delete record
        await repository.delete(id);
        deleted++;
        deletedIds.push(id);
      } catch (error) {
        errors.push({
          id,
          reason: error.message || 'Delete failed',
        });
      }
    }

    this.logger.log(
      `Bulk delete on ${table}: ${deleted} deleted, ${errors.length} failed by admin ${adminUserId}`,
    );

    return {
      deleted,
      failed: errors.length,
      errors,
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Check for foreign key constraints before deletion
   */
  private async checkForeignKeyConstraints(
    table: TableName,
    id: number,
  ): Promise<void> {
    if (table === 'degrees') {
      const childCount = await this.fieldOfStudyRepo.count({
        where: { degree_id: id },
      });
      if (childCount > 0) {
        throw new ConflictException({
          code: 'FK_CONSTRAINT',
          message: 'Cannot delete — this record is referenced by existing data',
        });
      }
    }

    if (table === 'industries') {
      const childCount = await this.jobRoleRepo.count({
        where: { industry_id: id },
      });
      if (childCount > 0) {
        throw new ConflictException({
          code: 'FK_CONSTRAINT',
          message: 'Cannot delete — this record is referenced by existing data',
        });
      }
    }
  }

  /**
   * Validate parent exists for child tables
   */
  private async validateParent(
    table: TableName,
    dto: CreateMasterDataDto | UpdateMasterDataDto,
  ): Promise<void> {
    if (table === 'fields-of-study' && dto.degree_id) {
      const parentExists = await this.degreeRepo.findOne({
        where: { id: dto.degree_id },
      });
      if (!parentExists) {
        throw new BadRequestException({
          code: 'PARENT_NOT_FOUND',
          message: 'Degree not found',
          field: 'degree_id',
        });
      }
    }

    if (table === 'job-roles' && dto.industry_id) {
      const parentExists = await this.industryRepo.findOne({
        where: { id: dto.industry_id },
      });
      if (!parentExists) {
        throw new BadRequestException({
          code: 'PARENT_NOT_FOUND',
          message: 'Industry not found',
          field: 'industry_id',
        });
      }
    }
  }

  /**
   * Transform entity to DTO
   */
  private entityToDto(entity: any, table: TableName): MasterDataDto {
    const dto: MasterDataDto = {
      id: entity.id,
      name: entity.name,
      slug: entity.slug,
      description: entity.description || null,
      created_on: entity.created_on,
      status: entity.status || 'approved',
      submitted_by: entity.submitted_by || null,
      reference_link: entity.reference_link || null,
    };

    // Add parent info for child tables
    if (table === 'fields-of-study') {
      dto.degree_id = entity.degree_id;
      if (entity.degree) {
        dto.degree_name = entity.degree.name;
      }
    } else if (table === 'job-roles') {
      dto.industry_id = entity.industry_id;
      if (entity.industry) {
        dto.industry_name = entity.industry.name;
      }
    } else if (table === 'skills') {
      dto.category = entity.category;
    }

    return dto;
  }

  /**
   * Get parent options for dropdowns
   *
   * @param parentTable - Parent table name ('degrees' or 'industries')
   * @returns Array of parent options
   *
   * @requirements 4.4, 15.3
   */
  async getParentOptions(
    parentTable: 'degrees' | 'industries',
  ): Promise<ParentOption[]> {
    const repository =
      parentTable === 'degrees' ? this.degreeRepo : this.industryRepo;

    const entities = await repository.find({
      select: ['id', 'name', 'slug'],
      order: { name: 'ASC' },
    });

    return entities.map((entity) => ({
      id: entity.id,
      name: entity.name,
      slug: entity.slug,
    }));
  }

  /**
   * Validate slug uniqueness
   *
   * @param table - Table name
   * @param slug - Slug to validate
   * @param excludeId - Optional ID to exclude from check (for updates)
   * @returns True if slug is unique, false otherwise
   *
   * @requirements 4.5, 4.6, 16.2
   */
  async isSlugUnique(
    table: TableName,
    slug: string,
    excludeId?: number,
  ): Promise<boolean> {
    const repository = this.getRepository(table);
    const queryBuilder = repository.createQueryBuilder('entity');

    queryBuilder.where('entity.slug = :slug', { slug: slug.toLowerCase() });

    if (excludeId) {
      queryBuilder.andWhere('entity.id != :excludeId', { excludeId });
    }

    const count = await queryBuilder.getCount();
    return count === 0;
  }

  /**
   * Validate name uniqueness (case-insensitive)
   */
  async isNameUnique(
    table: TableName,
    name: string,
    excludeId?: number,
  ): Promise<boolean> {
    const repository = this.getRepository(table);
    const normalizedName = name.trim().toLowerCase();
    const queryBuilder = repository.createQueryBuilder('entity');

    queryBuilder.where('LOWER(entity.name) = :name', { name: normalizedName });

    if (excludeId) {
      queryBuilder.andWhere('entity.id != :excludeId', { excludeId });
    }

    const count = await queryBuilder.getCount();
    return count === 0;
  }

  /**
   * Generate slug from name
   *
   * @param name - Name to generate slug from
   * @returns Generated slug
   *
   * @requirements 4.5, 4.6, 16.7
   */
  generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Resolve parent name to ID for bulk upload
   *
   * @param parentTable - Parent table name
   * @param parentName - Parent name to resolve
   * @returns Parent ID or null if not found
   *
   * @requirements 10.5
   */
  async resolveParentId(
    parentTable: 'degrees' | 'industries',
    parentName: string,
  ): Promise<number | null> {
    const repository =
      parentTable === 'degrees' ? this.degreeRepo : this.industryRepo;

    const entity = await repository.findOne({
      where: { name: ILike(parentName.trim()) },
      select: ['id'],
    });

    return entity ? entity.id : null;
  }

  // ============================================================================
  // Suggestions & Approvals
  // ============================================================================

  /**
   * Get pending suggestions for a table
   *
   * @param table - Table name
   * @returns List of pending suggestions
   */
  async findPendingSuggestions(table: TableName): Promise<MasterDataDto[]> {
    const repository = this.getRepository(table);
    const queryBuilder = repository.createQueryBuilder('entity');
    
    queryBuilder.where('entity.status = :status', { status: 'pending' });
    queryBuilder.orderBy('entity.created_on', 'DESC');
    
    // Load parent relations for child tables
    if (table === 'fields-of-study') {
      queryBuilder.leftJoinAndSelect('entity.degree', 'degree');
    } else if (table === 'job-roles') {
      queryBuilder.leftJoinAndSelect('entity.industry', 'industry');
    }

    const data = await queryBuilder.getMany();
    
    // Fetch user details for submitted_by field
    const userIds = data
      .map(entity => entity.submitted_by)
      .filter(id => id !== null && id !== undefined);
    
    let userMap: Map<number, any> = new Map();
    
    if (userIds.length > 0) {
      const users = await this.dataSource.query(
        `SELECT id, first_name, last_name, email FROM cp.users WHERE id = ANY($1)`,
        [userIds]
      );
      
      users.forEach((user: any) => {
        userMap.set(user.id, user);
      });
    }
    
    // Map entities to DTOs with user details
    return data.map((entity) => {
      const dto = this.entityToDto(entity, table);
      
      if (entity.submitted_by && userMap.has(entity.submitted_by)) {
        const user = userMap.get(entity.submitted_by);
        dto.submitted_by_name = user.first_name && user.last_name 
          ? `${user.first_name} ${user.last_name}`.trim()
          : user.email;
      }
      
      return dto;
    });
  }

  /**
   * Submit a new suggestion for master data
   *
   * @param table - Table name
   * @param dto - Suggestion data
   * @param userId - ID of user submitting
   * @returns Created suggestion
   */
  async submitSuggestion(
    table: TableName,
    dto: any,
    userId: number | null,
  ): Promise<MasterDataDto> {
    const repository = this.getRepository(table);
    
    // Check if name is unique
    const isUnique = await this.isNameUnique(table, dto.name);
    if (!isUnique) {
      throw new ConflictException(`A record with name "${dto.name}" already exists`);
    }

    const slug = this.generateSlug(dto.name);
    
    const newEntity = repository.create({
      ...dto,
      slug,
      status: 'pending',
      submitted_by: userId,
    });
    
    const savedEntity = await repository.save(newEntity);
    return this.entityToDto(savedEntity, table);
  }

  /**
   * Approve a pending suggestion
   */
  async approveSuggestion(table: TableName, id: number, data: any): Promise<MasterDataDto> {
    const repository = this.getRepository(table);
    const entity = await repository.findOne({ where: { id } as any });
    if (!entity) throw new NotFoundException('Record not found');
    
    if (data.finalName) {
      entity.name = data.finalName;
    }
    if (data.finalSlug) {
      entity.slug = data.finalSlug;
    }
    
    const otherData = { ...data };
    delete otherData.finalName;
    delete otherData.finalSlug;
    Object.assign(entity, otherData);

    (entity as any).status = 'approved';
    const savedEntity = await repository.save(entity);
    return this.entityToDto(savedEntity, table);
  }

  /**
   * Reject a pending suggestion
   */
  async rejectSuggestion(table: TableName, id: number): Promise<void> {
    const repository = this.getRepository(table);
    const entity = await repository.findOne({ where: { id } as any });
    if (!entity) throw new NotFoundException('Record not found');
    
    (entity as any).status = 'rejected';
    await repository.save(entity);
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  async getConfig(table: TableName): Promise<{ allowUserSuggestions: boolean }> {
    const keyString = `master_data.${table}.allowUserSuggestions`;
    const config = await this.configKeyRepo.findOne({ where: { key: keyString } });
    if (!config || config.value === 'true') {
      return { allowUserSuggestions: true };
    }
    return { allowUserSuggestions: false };
  }

  async updateConfig(table: TableName, allowUserSuggestions: boolean): Promise<{ allowUserSuggestions: boolean }> {
    const keyString = `master_data.${table}.allowUserSuggestions`;
    let config = await this.configKeyRepo.findOne({ where: { key: keyString } });
    
    if (!config) {
      config = this.configKeyRepo.create({
        key: keyString,
        value: allowUserSuggestions ? 'true' : 'false',
        description: `Allow users to suggest new entries for ${table}`,
      });
    } else {
      config.value = allowUserSuggestions ? 'true' : 'false';
    }
    
    await this.configKeyRepo.save(config);
    return { allowUserSuggestions };
  }
}
