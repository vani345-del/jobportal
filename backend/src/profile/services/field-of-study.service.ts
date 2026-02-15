import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FieldOfStudy } from '../entities/field-of-study.entity';

@Injectable()
export class FieldOfStudyService {
    constructor(
        @InjectRepository(FieldOfStudy)
        private fieldOfStudyRepository: Repository<FieldOfStudy>,
    ) { }

    async findAll(): Promise<FieldOfStudy[]> {
        return this.fieldOfStudyRepository.find({
            order: { name: 'ASC' },
            relations: ['degree']
        });
    }

    async findByDegree(degreeId: number): Promise<FieldOfStudy[]> {
        return this.fieldOfStudyRepository.find({
            where: { degree_id: degreeId },
            order: { name: 'ASC' }
        });
    }
}
