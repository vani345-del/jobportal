import {
    Body,
    Controller,
    Get,
    HttpException,
    InternalServerErrorException,
    NotFoundException,
    Param,
    ParseIntPipe,
    Post,
    Req,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { AtsScannerService } from '../services/ats-scanner.service';
import { AtsAnalyzeDto } from '../dto/ats-analyze.dto';

@Controller('ats')
@UseGuards(ClerkAuthGuard)
export class AtsScannerController {
    constructor(
        private readonly atsScannerService: AtsScannerService,
        private readonly usersService: UsersService,
    ) { }

    /**
     * Run an ATS analysis for a given resume and job description.
     * POST /api/ats/analyze
     */
    @Post('analyze')
    async analyze(@Body() dto: AtsAnalyzeDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }
            const { resume, report } = await this.atsScannerService.analyzeResume(user.id, dto.resume_id);

            return {
                success: true,
                message: 'ATS analysis completed successfully',
                data: {
                    resume_id: resume.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    issues_count: report.issues_count,
                    analyzed_on: resume.ats_last_scanned_on,
                    report,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to analyze resume');
        }
    }

    /**
     * List ATS reports for the current user ("My Resume Scores").
     * GET /api/ats/reports
     */
    @Get('reports')
    async listReports(@Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const summaries = await this.atsScannerService.getUserAtsSummaries(user.id);

            return {
                success: true,
                data: summaries.map(({ resume, report }) => ({
                    resume_id: resume.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    analyzed_on: resume.ats_last_scanned_on || resume.updated_on,
                    file_name: resume.file_name,
                })),
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS reports');
        }
    }

    /**
     * Get a single ATS report for a specific resume.
     * GET /api/ats/reports/:resumeId
     */
    @Get('reports/:resumeId')
    async getReport(
        @Param('resumeId', ParseIntPipe) resumeId: number,
        @Req() req: any,
    ) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new NotFoundException('User not found');
            }

            const { resume, report } = await this.atsScannerService.getReportForResume(user.id, resumeId);

            return {
                success: true,
                data: {
                    resume_id: resume.id,
                    resume_name: resume.file_name || resume.headline || 'Resume',
                    score: report.overall_score,
                    issues_count: report.issues_count,
                    analyzed_on: resume.ats_last_scanned_on || resume.updated_on,
                    report,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new InternalServerErrorException('Failed to fetch ATS report');
        }
    }
}
