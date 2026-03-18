import {
    Controller,
    Post,
    Body,
    UseGuards,
    Req,
    HttpException,
    HttpStatus,
} from '@nestjs/common';
import { ReportJobService } from '../services/report-job.service';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { CreateReportJobDto } from '../dto/create-report-job.dto';

@Controller('report-job')
@UseGuards(ClerkAuthGuard)
export class ReportJobController {
    constructor(
        private readonly reportJobService: ReportJobService,
        private readonly usersService: UsersService,
    ) {}

    /**
     * Report a job
     * POST /api/report-job
     */
    @Post()
    async reportJob(@Body() dto: CreateReportJobDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    { success: false, message: 'User not authenticated' },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    { success: false, message: 'User not found' },
                    HttpStatus.NOT_FOUND,
                );
            }

            const report = await this.reportJobService.reportJob(
                user.id,
                dto.jobId,
                dto.reportReason,
            );

            return {
                success: true,
                message: 'Job reported successfully',
                data: report,
            };
        } catch (error) {
            if (error instanceof HttpException) throw error;
            throw new HttpException(
                { success: false, message: 'Failed to report job', error: error.message },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}
