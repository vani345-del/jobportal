import {
    Controller,
    Post,
    Body,
    UseGuards,
    Req,
    NotFoundException,
    UnauthorizedException,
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
        const clerkUserId = req.user?.sub || req.user?.id;
        if (!clerkUserId) {
            throw new UnauthorizedException('User not authenticated');
        }

        const user = await this.usersService.findBasicByClerkId(clerkUserId);
        if (!user) {
            throw new NotFoundException('User not found');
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
    }
}
