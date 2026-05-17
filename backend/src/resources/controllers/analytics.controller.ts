import {
  Controller,
  Get,
  Query,
  HttpException,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AnalyticsService } from '../services/analytics.service';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';

@Controller('resources/analytics')
@UseGuards(ClerkAuthGuard)
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly usersService: UsersService,
  ) {}

  @Get('student-hub')
  async getStudentHubMetrics(@Req() req: any) {
    try {
      const metrics = await this.analyticsService.getStudentHubMetrics();
      return { success: true, data: metrics };
    } catch (e) {
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('student-hub/students')
  async getStudents(
    @Query('page') page: number,
    @Query('limit') limit: number,
  ) {
    try {
      const result = await this.analyticsService.getStudentPages(
        page ?? 1,
        limit ?? 10,
      );
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('student-hub/applications')
  async getApplicationHistory(
    @Query('page') page: number,
    @Query('limit') limit: number,
  ) {
    try {
      const result = await this.analyticsService.getApplicationHistory(
        page ?? 1,
        limit ?? 10,
      );
      return { success: true, ...result };
    } catch (e) {
      throw new HttpException(
        { success: false, message: e.message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
