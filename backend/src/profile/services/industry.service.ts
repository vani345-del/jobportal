import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Industry } from '../entities/industry.entity';

@Injectable()
export class IndustryService {
    constructor(
        @InjectRepository(Industry)
        private industryRepository: Repository<Industry>,
    ) { }

    async findAll(): Promise<Industry[]> {
        return this.industryRepository.find({
            order: { name: 'ASC' }
        });
    }
}
