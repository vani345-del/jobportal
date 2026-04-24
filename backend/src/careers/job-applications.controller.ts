import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { JobApplicationsService } from './job-applications.service';
import { CreateJobApplicationDto } from './dto/create-job-application.dto';
import { UpdateApplicationStatusDto } from './dto/update-application-status.dto';
import { ApplicationSubmissionResponseDto } from './dto/application-response.dto';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('careers')
export class JobApplicationsController {
  constructor(
    private readonly jobApplicationsService: JobApplicationsService,
  ) {}

  // Public endpoint - Submit job application
  @Post('public/:jobId/apply')
  async submitApplication(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body() createDto: CreateJobApplicationDto,
  ): Promise<ApplicationSubmissionResponseDto> {
    const application = await this.jobApplicationsService.create(
      jobId,
      createDto,
    );

    return {
      success: true,
      message: 'Application submitted successfully! We will review it soon.',
      applicationId: application.id,
    };
  }

  // Admin endpoint - Get all applications for a job with stats
  @Get(':jobId/applications')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getJobApplications(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Query('status') status?: string,
  ) {
    if (status) {
      const applications = await this.jobApplicationsService.findAllByJob(
        jobId,
        status,
      );
      return { applications };
    }

    return await this.jobApplicationsService.getApplicationStats(jobId);
  }

  // Admin endpoint - Get single application details
  @Get('applications/:id')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getApplication(@Param('id', ParseIntPipe) id: number) {
    return await this.jobApplicationsService.findOne(id);
  }

  // Admin endpoint - Update application status
  @Patch('applications/:id/status')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async updateApplicationStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateApplicationStatusDto,
  ) {
    const application = await this.jobApplicationsService.updateStatus(
      id,
      updateDto.status,
    );

    return {
      success: true,
      application,
    };
  }
}
