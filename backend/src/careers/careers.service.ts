import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CareerJob } from './entities/career-job.entity';
import { CreateCareerJobDto } from './dto/create-career-job.dto';
import { UpdateCareerJobDto } from './dto/update-career-job.dto';
import { ApplyJobDto } from './dto/apply-job.dto';

@Injectable()
export class CareersService {
  constructor(
    @InjectRepository(CareerJob)
    private careerJobRepo: Repository<CareerJob>,
  ) {}

  async create(createCareerJobDto: CreateCareerJobDto): Promise<CareerJob> {
    const job = this.careerJobRepo.create(createCareerJobDto);
    return await this.careerJobRepo.save(job);
  }

  async findAll(activeOnly = false): Promise<CareerJob[]> {
    const query = this.careerJobRepo.createQueryBuilder('job');

    if (activeOnly) {
      query.where('job.is_active = :isActive', { isActive: true });
    }

    return await query.orderBy('job.created_at', 'DESC').getMany();
  }

  async findOne(id: number): Promise<CareerJob> {
    const job = await this.careerJobRepo.findOne({ where: { id } });

    if (!job) {
      throw new NotFoundException(`Career job with ID ${id} not found`);
    }

    return job;
  }

  async update(
    id: number,
    updateCareerJobDto: UpdateCareerJobDto,
  ): Promise<CareerJob> {
    const job = await this.findOne(id);
    Object.assign(job, updateCareerJobDto);
    return await this.careerJobRepo.save(job);
  }

  async remove(id: number): Promise<void> {
    const job = await this.findOne(id);
    await this.careerJobRepo.remove(job);
  }

  async applyForJob(
    jobId: number,
    applyJobDto: ApplyJobDto,
  ): Promise<{
    success: boolean;
    message: string;
    emailTo: string;
    subject: string;
    body: string;
  }> {
    const job = await this.findOne(jobId);

    if (!job.is_active) {
      throw new NotFoundException('This job posting is no longer active');
    }

    // Determine the email to send to - always use hello@careerpanda.ai
    const recipientEmail = 'hello@careerpanda.ai';

    // Build email subject
    const emailSubject = `Job Application: ${job.title} - ${applyJobDto.name}`;

    // Build email body (plain text for mailto link)
    const emailBody = `
Job Application for: ${job.title}

Applicant Details:
Name: ${applyJobDto.name}
Email: ${applyJobDto.email}
Phone: ${applyJobDto.phone}
${applyJobDto.linkedin_url ? `LinkedIn: ${applyJobDto.linkedin_url}` : ''}
${applyJobDto.resume_url ? `Resume: ${applyJobDto.resume_url}` : ''}

${applyJobDto.cover_letter ? `Cover Letter:\n${applyJobDto.cover_letter}` : ''}

---
This application was submitted through the CareerPanda careers page.
    `.trim();

    return {
      success: true,
      message: 'Opening your email client to send the application...',
      emailTo: recipientEmail,
      subject: emailSubject,
      body: emailBody,
    };
  }
}
