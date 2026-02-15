import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Publication } from '../entities/publication.entity';
import { CreatePublicationDto } from '../dto/publication/create-publication.dto';
import { UpdatePublicationDto } from '../dto/publication/update-publication.dto';

@Injectable()
export class PublicationService {
    constructor(
        @InjectRepository(Publication)
        private publicationRepository: Repository<Publication>,
    ) { }

    async create(resumeId: number, createPublicationDto: CreatePublicationDto): Promise<Publication> {
        const publication = this.publicationRepository.create({
            ...createPublicationDto,
            resume_id: resumeId,
        });
        return this.publicationRepository.save(publication);
    }

    async findAllByResume(resumeId: number): Promise<Publication[]> {
        return this.publicationRepository.find({
            where: { resume_id: resumeId },
            order: { issue_date: 'DESC' },
        });
    }

    async findOne(id: number, resumeId: number): Promise<Publication> {
        const publication = await this.publicationRepository.findOne({
            where: { id, resume_id: resumeId },
        });

        if (!publication) {
            throw new NotFoundException(`Publication with ID ${id} not found`);
        }

        return publication;
    }

    async update(id: number, resumeId: number, updatePublicationDto: UpdatePublicationDto): Promise<Publication> {
        const publication = await this.findOne(id, resumeId);
        Object.assign(publication, updatePublicationDto);
        return this.publicationRepository.save(publication);
    }

    async remove(id: number, resumeId: number): Promise<void> {
        const publication = await this.findOne(id, resumeId);
        await this.publicationRepository.remove(publication);
    }
}
