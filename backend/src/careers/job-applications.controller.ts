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
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { JobApplicationsService } from './job-applications.service';
import { CreateJobApplicationDto } from './dto/create-job-application.dto';
import { UpdateApplicationStatusDto } from './dto/update-application-status.dto';
import { ApplicationSubmissionResponseDto } from './dto/application-response.dto';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

@Controller('careers')
export class JobApplicationsController {
  constructor(
    private readonly jobApplicationsService: JobApplicationsService,
    private readonly usersService: UsersService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  // Authenticated endpoint - Submit job application (requires subscription limit)
  @Post('public/:jobId/apply')
  @UseGuards(ClerkAuthGuard)
  async submitApplication(
    @Req() req: any,
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body() createDto: CreateJobApplicationDto,
  ): Promise<ApplicationSubmissionResponseDto> {
    // Get authenticated user
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Check if user can perform apply action
    const limitCheck = await this.subscriptionsService.canPerformAction(
      user.id,
      'apply',
    );

    if (!limitCheck.allowed) {
      throw new UnauthorizedException(
        limitCheck.message ||
          'You have reached your job application limit. Please upgrade your plan.',
      );
    }

    // Create the application
    const application = await this.jobApplicationsService.create(
      jobId,
      createDto,
    );

    // Consume the limit after successful application
    await this.subscriptionsService.consumeLimit(user.id, 'apply');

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
