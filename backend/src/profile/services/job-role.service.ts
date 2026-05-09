import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { JobRole } from '../../master-data/entities/job-role.entity';

@Injectable()
export class JobRoleService {
    constructor(
        @InjectRepository(JobRole)
        private jobRoleRepository: Repository<JobRole>,
    ) { }

    async findAll(): Promise<JobRole[]> {
        return this.jobRoleRepository.find({
            order: { name: 'ASC' }
        });
    }

    async search(query: string): Promise<JobRole[]> {
        if (!query) return [];
        return this.jobRoleRepository.find({
            where: { name: Like(`%${query}%`) },
            take: 10,
            order: { name: 'ASC' }
        });
    }
}
