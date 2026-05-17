import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JobApplication } from './entities/job-application.entity';
import { CareerJob } from './entities/career-job.entity';
import { CreateJobApplicationDto } from './dto/create-job-application.dto';
import { ApplicationStatsDto } from './dto/application-response.dto';

@Injectable()
export class JobApplicationsService {
  constructor(
    @InjectRepository(JobApplication)
    private jobApplicationRepo: Repository<JobApplication>,
    @InjectRepository(CareerJob)
    private careerJobRepo: Repository<CareerJob>,
  ) {}

  async create(
    jobId: number,
    createDto: CreateJobApplicationDto,
  ): Promise<JobApplication> {
    // Verify job exists and is active
    const job = await this.careerJobRepo.findOne({ where: { id: jobId } });

    if (!job) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    if (!job.is_active) {
      throw new BadRequestException('This job posting is no longer active');
    }

    // Validate at least one of resume or cover letter is provided
    if (
      !createDto.resumeUrl &&
      !createDto.coverLetterUrl &&
      !createDto.coverLetterText
    ) {
      throw new BadRequestException(
        'Please provide either a resume or cover letter',
      );
    }

    const application = this.jobApplicationRepo.create({
      jobId,
      ...createDto,
      status: 'pending',
    });

    return await this.jobApplicationRepo.save(application);
  }

  async findAllByJob(
    jobId: number,
    status?: string,
  ): Promise<JobApplication[]> {
    const query = this.jobApplicationRepo
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.job', 'job')
      .where('application.job_id = :jobId', { jobId });

    if (status) {
      query.andWhere('application.status = :status', { status });
    }

    return await query.orderBy('application.created_at', 'DESC').getMany();
  }

  async findOne(id: number): Promise<JobApplication> {
    const application = await this.jobApplicationRepo.findOne({
      where: { id },
      relations: ['job'],
    });

    if (!application) {
      throw new NotFoundException(`Application with ID ${id} not found`);
    }

    return application;
  }

  async updateStatus(
    id: number,
    status: 'pending' | 'shortlisted' | 'rejected',
  ): Promise<JobApplication> {
    const application = await this.findOne(id);
    application.status = status;
    return await this.jobApplicationRepo.save(application);
  }

  async getApplicationStats(jobId: number): Promise<ApplicationStatsDto> {
    // Verify job exists
    const job = await this.careerJobRepo.findOne({ where: { id: jobId } });

    if (!job) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    const applications = await this.findAllByJob(jobId);

    const statusCounts = {
      pending: applications.filter((app) => app.status === 'pending').length,
      shortlisted: applications.filter((app) => app.status === 'shortlisted')
        .length,
      rejected: applications.filter((app) => app.status === 'rejected').length,
    };

    return {
      jobId,
      jobTitle: job.title,
      totalApplications: applications.length,
      statusCounts,
      applications,
    };
  }

  async getApplicationCountByJob(jobId: number): Promise<number> {
    return await this.jobApplicationRepo.count({ where: { jobId } });
  }
}
