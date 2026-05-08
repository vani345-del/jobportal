import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserWorkAuthorization } from '../entities/user-work-authorization.entity';
import { WorkAuthorizationType } from '../entities/work-authorization-type.entity';

@Injectable()
export class WorkAuthorizationService {
    constructor(
        @InjectRepository(UserWorkAuthorization)
        private readonly workAuthRepository: Repository<UserWorkAuthorization>,
        @InjectRepository(WorkAuthorizationType)
        private readonly authTypeRepository: Repository<WorkAuthorizationType>,
    ) { }

    async getWorkAuthorizations(userId: number): Promise<(UserWorkAuthorization & { type_name?: string })[]> {
        const rows = await this.workAuthRepository
            .createQueryBuilder('wa')
            .leftJoin(
                WorkAuthorizationType,
                'wt',
                'wt.id = wa.wa_type_id',
            )
            .select('wa.id', 'id')
            .addSelect('wa.user_id', 'user_id')
            .addSelect('wa.wa_type_id', 'wa_type_id')
            .addSelect('wa.start_date', 'start_date')
            .addSelect('wa.end_date', 'end_date')
            .addSelect('wa.is_active', 'is_active')
            .addSelect('wa.source', 'source')
            .addSelect('wa.custom_type_name', 'custom_type_name')
            .addSelect('wa.created_on', 'created_on')
            .addSelect('wa.updated_on', 'updated_on')
            .addSelect('wt.name', 'type_name')
            .where('wa.user_id = :userId', { userId })
            .addOrderBy('wa.created_on', 'DESC')
            .getRawMany();

        return rows.map((row: any) => ({
            id: Number(row.id),
            user_id: Number(row.user_id),
            wa_type_id: Number(row.wa_type_id),
            start_date: row.start_date,
            end_date: row.end_date,
            is_active: row.is_active,
            source: row.source,
            custom_type_name: row.custom_type_name,
            created_on: row.created_on,
            updated_on: row.updated_on,
            // Use custom_type_name if available, otherwise use type_name from master data
            type_name: row.custom_type_name || row.type_name || 'Unknown',
        } as UserWorkAuthorization & { type_name?: string }));
    }

    async getWorkAuthorizationTypes(): Promise<WorkAuthorizationType[]> {
        return this.authTypeRepository.find();
    }

    async createWorkAuthorization(
        userId: number,
        waTypeId: number,
        startDate?: Date,
        endDate?: Date,
        source?: string,
        customTypeName?: string,
    ): Promise<UserWorkAuthorization> {
        const waType = await this.authTypeRepository.findOne({ where: { id: waTypeId } });
        if (!waType) {
            throw new BadRequestException(`Invalid work authorization type id: ${waTypeId}`);
        }

        const workAuth = this.workAuthRepository.create({
            user_id: userId,
            wa_type_id: waTypeId,
            start_date: startDate,
            end_date: endDate,
            source,
            custom_type_name: customTypeName,
            is_active: true,
        });

        return this.workAuthRepository.save(workAuth);
    }

    async updateWorkAuthorization(
        id: number,
        userId: number,
        waTypeId?: number,
        startDate?: Date,
        endDate?: Date,
        source?: string,
        customTypeName?: string,
        isActive?: boolean,
    ): Promise<UserWorkAuthorization> {
        const workAuth = await this.workAuthRepository.findOne({
            where: { id, user_id: userId },
        });

        if (!workAuth) {
            throw new Error('Work authorization not found');
        }

        if (waTypeId !== undefined) {
            const waType = await this.authTypeRepository.findOne({ where: { id: waTypeId } });
            if (!waType) {
                throw new BadRequestException(`Invalid work authorization type id: ${waTypeId}`);
            }
            workAuth.wa_type_id = waTypeId;
        }
        if (startDate !== undefined) workAuth.start_date = startDate;
        if (endDate !== undefined) workAuth.end_date = endDate;
        if (source !== undefined) workAuth.source = source;
        if (customTypeName !== undefined) workAuth.custom_type_name = customTypeName;
        if (isActive !== undefined) workAuth.is_active = isActive;

        return this.workAuthRepository.save(workAuth);
    }

    async deleteWorkAuthorization(id: number, userId: number): Promise<void> {
        const result = await this.workAuthRepository.delete({
            id,
            user_id: userId,
        });

        if (result.affected === 0) {
            throw new Error('Work authorization not found');
        }
    }
}
