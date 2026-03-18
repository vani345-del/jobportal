import {
    Controller,
    Post,
    Body,
    UseGuards,
    Req,
    BadRequestException,
    InternalServerErrorException,
    UnauthorizedException,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { AiSummaryService } from '../services/ai-summary.service';

import { IsString, IsNotEmpty } from 'class-validator';

class ImproveSummaryDto {
    @IsString()
    @IsNotEmpty()
    summary: string;
}

class ImproveExperienceDto {
    @IsString()
    @IsNotEmpty()
    description: string;

    @IsString()
    role?: string;

    @IsString()
    company?: string;
}

class ImproveProjectDto {
    @IsString()
    @IsNotEmpty()
    description: string;

    @IsString()
    project_name?: string;
}

class ImproveEducationDto {
    @IsString()
    @IsNotEmpty()
    description: string;

    @IsString()
    degree?: string;

    @IsString()
    institution?: string;
}

@Controller('resume-builder/ai')
@UseGuards(ClerkAuthGuard)
export class AiResumeController {
    constructor(
        private readonly aiSummaryService: AiSummaryService,
    ) { }

    /**
     * Improve resume summary using AI
     * POST /api/resume-builder/ai/improve-summary
     */
    @Post('improve-summary')
    async improveSummary(@Body() dto: ImproveSummaryDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            if (!dto.summary || dto.summary.trim().length === 0) {
                throw new BadRequestException('Summary text is required');
            }

            if (dto.summary.length > 2000) {
                throw new BadRequestException('Summary text is too long (max 2000 characters)');
            }

            const improvedSummary = await this.aiSummaryService.improveSummary(dto.summary);

            return {
                success: true,
                data: {
                    improved_summary: improvedSummary,
                },
                message: 'Summary improved successfully',
            };
        } catch (error) {
            if (error instanceof BadRequestException || error instanceof UnauthorizedException) {
                throw error;
            }

            console.error('Error improving summary:', error);
            throw new InternalServerErrorException({
                success: false,
                message: error.message || 'Failed to improve summary',
            });
        }
    }

    /**
     * Improve resume experience using AI
     * POST /api/resume-builder/ai/improve-experience
     */
    @Post('improve-experience')
    async improveExperience(@Body() dto: ImproveExperienceDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            if (!dto.description || dto.description.trim().length === 0) {
                throw new BadRequestException('Description text is required');
            }

            if (dto.description.length > 5000) {
                throw new BadRequestException('Description text is too long (max 5000 characters)');
            }

            const improvedExperience = await this.aiSummaryService.improveExperience(dto.description, dto.role, dto.company);

            return {
                success: true,
                data: {
                    improved_experience: improvedExperience,
                },
                message: 'Experience improved successfully',
            };
        } catch (error) {
            if (error instanceof BadRequestException || error instanceof UnauthorizedException) {
                throw error;
            }

            console.error('Error improving experience:', error);
            throw new InternalServerErrorException({
                success: false,
                message: error.message || 'Failed to improve experience',
            });
        }
    }

    /**
     * Improve project description using AI
     * POST /api/resume-builder/ai/improve-project
     */
    @Post('improve-project')
    async improveProject(@Body() dto: ImproveProjectDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            if (!dto.description || dto.description.trim().length === 0) {
                throw new BadRequestException('Description text is required');
            }

            if (dto.description.length > 5000) {
                throw new BadRequestException('Description text is too long (max 5000 characters)');
            }

            const improvedProject = await this.aiSummaryService.improveProject(dto.description, dto.project_name);

            return {
                success: true,
                data: {
                    improved_project: improvedProject,
                },
                message: 'Project description improved successfully',
            };
        } catch (error) {
            if (error instanceof BadRequestException || error instanceof UnauthorizedException) {
                throw error;
            }

            console.error('Error improving project description:', error);
            throw new InternalServerErrorException({
                success: false,
                message: error.message || 'Failed to improve project description',
            });
        }
    }

    /**
     * Improve education description using AI
     * POST /api/resume-builder/ai/improve-education
     */
    @Post('improve-education')
    async improveEducation(@Body() dto: ImproveEducationDto, @Req() req: any) {
        try {
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new UnauthorizedException('User not authenticated');
            }

            if (!dto.description || dto.description.trim().length === 0) {
                throw new BadRequestException('Description text is required');
            }

            if (dto.description.length > 5000) {
                throw new BadRequestException('Description text is too long (max 5000 characters)');
            }

            const improvedEducation = await this.aiSummaryService.improveEducation(dto.description, dto.degree, dto.institution);

            return {
                success: true,
                data: {
                    improved_education: improvedEducation,
                },
                message: 'Education description improved successfully',
            };
        } catch (error) {
            if (error instanceof BadRequestException || error instanceof UnauthorizedException) {
                throw error;
            }

            console.error('Error improving education description:', error);
            throw new InternalServerErrorException({
                success: false,
                message: error.message || 'Failed to improve education description',
            });
        }
    }
}
