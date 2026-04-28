import {
    Injectable,
    BadRequestException,
    NotFoundException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Country } from '../entities';

export interface CountryDto {
    id: number;
    code: string | null;
    name: string;
    description: string | null;
    currency: string | null;
    is_active: boolean;
    created_on: Date | string;
    updated_on: Date | string;
}

export interface CountryListQuery {
    page?: number;
    limit?: number;
    search?: string;
    sort?: 'name' | 'id' | 'code' | 'created_on';
    order?: 'asc' | 'desc';
}

export interface CountryCreateDto {
    name: string;
    code?: string;
    description?: string;
    currency?: string;
    is_active?: boolean;
}

export interface CountryUpdateDto {
    name?: string;
    code?: string;
    description?: string;
    currency?: string;
    is_active?: boolean;
}

export interface PaginatedCountries {
    data: CountryDto[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}

@Injectable()
export class CountriesService {
    private readonly logger = new Logger(CountriesService.name);

    constructor(
        @InjectRepository(Country)
        private readonly repo: Repository<Country>,
    ) { }

    async findAll(query: CountryListQuery): Promise<PaginatedCountries> {
        const qb = this.repo.createQueryBuilder('c');

        if (query.search?.trim()) {
            qb.where(
                'c.name ILIKE :s OR c.code ILIKE :s',
                { s: `%${query.search.trim()}%` },
            );
        }

        const sortCol = query.sort || 'name';
        const sortDir = query.order === 'desc' ? 'DESC' : 'ASC';
        qb.orderBy(`c.${sortCol}`, sortDir);

        const total = await qb.getCount();
        const page = query.page || 1;
        const limit = Math.min(query.limit || 25, 100);
        qb.skip((page - 1) * limit).take(limit);

        const data = await qb.getMany();
        return {
            data: data.map(this.toDto),
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    async findById(id: number): Promise<CountryDto | null> {
        const entity = await this.repo.findOne({ where: { id } });
        return entity ? this.toDto(entity) : null;
    }

    async create(dto: CountryCreateDto): Promise<CountryDto> {
        // Check name uniqueness
        const exists = await this.repo.findOne({ where: { name: dto.name } });
        if (exists) {
            throw new BadRequestException({
                code: 'DUPLICATE_NAME',
                message: 'A country with this name already exists',
                field: 'name',
            });
        }

        const entity = this.repo.create({
            name: dto.name,
            code: dto.code?.toUpperCase() || null,
            description: dto.description || null,
            currency: dto.currency || null,
            is_active: dto.is_active !== undefined ? dto.is_active : true,
        });

        const saved = await this.repo.save(entity);
        this.logger.log(`Country created: ${saved.id} - ${saved.name}`);
        return this.toDto(saved);
    }

    async update(id: number, dto: CountryUpdateDto): Promise<CountryDto> {
        const entity = await this.repo.findOne({ where: { id } });
        if (!entity) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Country not found' });

        if (dto.name && dto.name !== entity.name) {
            const exists = await this.repo.findOne({ where: { name: dto.name } });
            if (exists) {
                throw new BadRequestException({
                    code: 'DUPLICATE_NAME',
                    message: 'A country with this name already exists',
                    field: 'name',
                });
            }
        }

        Object.assign(entity, {
            ...(dto.name !== undefined && { name: dto.name }),
            ...(dto.code !== undefined && { code: dto.code?.toUpperCase() || null }),
            ...(dto.description !== undefined && { description: dto.description }),
            ...(dto.currency !== undefined && { currency: dto.currency }),
            ...(dto.is_active !== undefined && { is_active: dto.is_active }),
        });

        const saved = await this.repo.save(entity);
        this.logger.log(`Country updated: ${saved.id}`);
        return this.toDto(saved);
    }

    async delete(id: number): Promise<void> {
        const entity = await this.repo.findOne({ where: { id } });
        if (!entity) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Country not found' });
        await this.repo.delete(id);
        this.logger.log(`Country deleted: ${id}`);
    }

    async bulkDelete(ids: number[]): Promise<{ deleted: number; failed: number; errors: { id: number; reason: string }[] }> {
        let deleted = 0;
        const errors: { id: number; reason: string }[] = [];

        for (const id of ids) {
            try {
                const entity = await this.repo.findOne({ where: { id } });
                if (!entity) { errors.push({ id, reason: 'Not found' }); continue; }
                await this.repo.delete(id);
                deleted++;
            } catch (e) {
                errors.push({ id, reason: e.message || 'Delete failed' });
            }
        }

        return { deleted, failed: errors.length, errors };
    }

    async batchInsert(rows: { name: string; code?: string; description?: string; currency?: string }[]): Promise<{ inserted: number; failed: number; failedRows: { row: number; error: string }[] }> {
        let inserted = 0;
        const failedRows: { row: number; error: string }[] = [];

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            try {
                const entity = this.repo.create({
                    name: row.name,
                    code: row.code?.toUpperCase() || null,
                    description: row.description || null,
                    currency: row.currency || null,
                    is_active: true,
                });
                await this.repo.save(entity);
                inserted++;
            } catch (e) {
                failedRows.push({ row: i + 1, error: e.message || 'Insert failed' });
            }
        }

        return { inserted, failed: failedRows.length, failedRows };
    }

    private toDto(e: Country): CountryDto {
        return {
            id: e.id,
            code: e.code,
            name: e.name,
            description: e.description,
            currency: e.currency,
            is_active: e.is_active,
            created_on: e.created_on,
            updated_on: e.updated_on,
        };
    }
}
