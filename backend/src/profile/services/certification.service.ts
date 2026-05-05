import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Certification } from '../entities/certification.entity';
import { CreateCertificationDto } from '../dto/certification/create-certification.dto';
import { UpdateCertificationDto } from '../dto/certification/update-certification.dto';

@Injectable()
export class CertificationService {
    constructor(
        @InjectRepository(Certification)
        private certificationRepository: Repository<Certification>,
    ) { }

    async create(resumeId: number, createCertificationDto: CreateCertificationDto): Promise<Certification> {
        const certification = this.certificationRepository.create({
            ...createCertificationDto,
            resume_id: resumeId,
        });
        return this.certificationRepository.save(certification);
    }

    async findAllByResume(resumeId: number): Promise<Certification[]> {
        return this.certificationRepository.find({
            where: { resume_id: resumeId },
            order: { issue_date: 'DESC' },
        });
    }

    async findOne(id: number, resumeId: number): Promise<Certification> {
        const certification = await this.certificationRepository.findOne({
            where: { id, resume_id: resumeId },
        });

        if (!certification) {
            throw new NotFoundException(`Certification with ID ${id} not found`);
        }

        return certification;
    }

    async update(id: number, resumeId: number, updateCertificationDto: UpdateCertificationDto): Promise<Certification> {
        const certification = await this.findOne(id, resumeId);
        Object.assign(certification, updateCertificationDto);
        return this.certificationRepository.save(certification);
    }

    async remove(id: number, resumeId: number): Promise<void> {
        const certification = await this.findOne(id, resumeId);
        await this.certificationRepository.remove(certification);
    }

    async uploadPdf(certificationId: number, resumeId: number, pdfUrl: string): Promise<Certification> {
        const certification = await this.certificationRepository.findOne({
            where: { id: certificationId, resume_id: resumeId },
        });

        if (!certification) {
            throw new NotFoundException(`Certification with ID ${certificationId} not found`);
        }

        certification.pdf_url = pdfUrl;
        return this.certificationRepository.save(certification);
    }

    async deletePdf(certificationId: number, resumeId: number): Promise<void> {
        const certification = await this.certificationRepository.findOne({
            where: { id: certificationId, resume_id: resumeId },
        });

        if (!certification) {
            throw new NotFoundException(`Certification with ID ${certificationId} not found`);
        }

        if (!certification.pdf_url) {
            throw new NotFoundException('No PDF found for this certification');
        }

        certification.pdf_url = null;
        await this.certificationRepository.save(certification);
    }
}
