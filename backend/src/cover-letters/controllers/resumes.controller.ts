import {
    Controller,
    Get,
    Post,
    Delete,
    Param,
    UseGuards,
    UseInterceptors,
    UploadedFile,
    Req,
    HttpException,
    HttpStatus,
    BadRequestException,
    Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Multer } from 'multer';
import { Resume } from '../../profile/entities/resume.entity';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { ResumeParserService } from '../services/resume-parser.service';

@Controller('cover-letters/resumes')
@UseGuards(ClerkAuthGuard)
export class ResumesController {
    private readonly logger = new Logger(ResumesController.name);

    constructor(
        @InjectRepository(Resume)
        private resumeRepo: Repository<Resume>,
        private usersService: UsersService,
        private resumeParserService: ResumeParserService,
    ) { }

    /**
     * Get user's resumes (both builder and uploaded)
     * GET /api/cover-letters/resumes
     */
    @Get()
    async getResumes(@Req() req: any) {
        try {
            this.logger.log('Getting resumes for user');

            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                this.logger.warn('No clerk user ID found in request');
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            this.logger.log(`Looking up user with clerk ID: ${clerkUserId}`);

            // Get internal user ID - use lightweight query
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                this.logger.warn(`User not found for clerk ID: ${clerkUserId}`);
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            this.logger.log(`Found user ${user.id}, fetching resumes`);

            const resumes = await this.resumeRepo.find({
                where: {
                    user_id: user.id,
                    is_version: false,
                },
                select: [
                    'id',
                    'user_id',
                    'headline',
                    'is_manual',
                    'is_default',
                    'resume_origin',
                    'completeness_percent',
                    'template_id',
                    'status',
                    'file_name',
                    'parsing_failed',
                    'parsed_text',
                    'created_on',
                ],
                order: { is_default: 'DESC', created_on: 'DESC' },
            });

            const visibleResumes = resumes.filter((resume) => {
                const origin = String((resume as any)?.resume_origin || '').trim().toLowerCase();
                const isSystemGenerated = origin === 'system_placeholder' || origin === 'system_generated';
                if (!isSystemGenerated) {
                    return true;
                }

                return Boolean(resume.is_default) && Number(resume.completeness_percent || 0) >= 90;
            });

            this.logger.log(`Found ${visibleResumes.length} visible resumes for user ${user.id}`);

            return {
                success: true,
                data: visibleResumes.map((resume) => ({
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    is_manual: resume.is_manual,
                    is_default: resume.is_default,
                    resume_origin: resume.resume_origin,
                    template_id: resume.template_id,
                    status: resume.status,
                    file_name: resume.file_name,
                    parsing_failed: resume.parsing_failed,
                    parsed_text: resume.parsed_text,
                    created_on: resume.created_on,
                })),
            };
        } catch (error) {
            this.logger.error(`Error getting resumes: ${error.message}`, error.stack);
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to fetch resumes',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Upload and parse a new resume file
     * POST /api/cover-letters/resumes/upload
     */
    @Post('upload')
    @UseInterceptors(FileInterceptor('file'))
    async uploadResume(
        @UploadedFile() file: Multer.File,
        @Req() req: any,
    ) {
        try {
            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID - use lightweight query
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            // Validate file
            if (!file) {
                throw new BadRequestException('No file uploaded');
            }

            // Validate file size (max 5MB)
            const maxSize = 5 * 1024 * 1024; // 5MB in bytes
            if (file.size > maxSize) {
                throw new BadRequestException('File size exceeds 5MB limit');
            }

            // Validate file type
            const allowedTypes = [
                'application/pdf',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'application/msword',
            ];

            if (!allowedTypes.includes(file.mimetype)) {
                throw new BadRequestException('Only PDF and DOCX files are allowed');
            }

            // Parse resume
            const parsedData = await this.resumeParserService.parseResume(file);

            // If Cloudinary upload failed, surface it as an error
            if (parsedData.parsingFailed && parsedData.errorMessage?.toLowerCase().includes('cloudinary')) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'Failed to store resume file. Please try again.',
                        error: parsedData.errorMessage,
                    },
                    HttpStatus.INTERNAL_SERVER_ERROR,
                );
            }

            // Create resume record
            const resume = this.resumeRepo.create({
                user_id: user.id,
                headline: file.originalname.replace(/\.[^/.]+$/, ''), // Remove extension
                is_manual: true,
                status: 'saved',
                pdf_path: parsedData.fileUrl,
                file_name: parsedData.fileName,
                parsed_text: parsedData.parsedText,
                parsing_failed: parsedData.parsingFailed,
                completeness_percent: 100,
                version: 1,
                resume_origin: 'user_upload'
            });

            await this.resumeRepo.save(resume);

            // Do not auto-set as default. User must explicitly set via setDefaultResume endpoint.
            // This ensures default selection is always explicit user action.

            return {
                success: true,
                message: parsedData.parsingFailed
                    ? 'Resume uploaded but parsing failed'
                    : 'Resume uploaded and parsed successfully',
                data: {
                    id: resume.id,
                    user_id: resume.user_id,
                    headline: resume.headline,
                    file_name: resume.file_name,
                    file_url: resume.pdf_path,
                    parsed_text: resume.parsed_text,
                    is_manual: resume.is_manual,
                    parsing_failed: resume.parsing_failed,
                    created_on: resume.created_on,
                },
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to upload resume',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Delete a resume
     * DELETE /api/cover-letters/resumes/:id
     */
    @Delete(':id')
    async deleteResume(@Param('id') id: string, @Req() req: any) {
        try {
            const resumeId = parseInt(id, 10);
            if (isNaN(resumeId)) {
                throw new BadRequestException('Invalid resume ID');
            }

            // Extract user ID from Clerk session
            const clerkUserId = req.user?.sub;
            if (!clerkUserId) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not authenticated',
                    },
                    HttpStatus.UNAUTHORIZED,
                );
            }

            // Get internal user ID - use lightweight query
            const user = await this.usersService.findByClerkId(clerkUserId);
            if (!user) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'User not found',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            // Find resume and verify ownership
            const resume = await this.resumeRepo.findOne({
                where: { id: resumeId, user_id: user.id },
            });

            if (!resume) {
                throw new HttpException(
                    {
                        success: false,
                        message: 'Resume not found or you do not have permission to delete it',
                    },
                    HttpStatus.NOT_FOUND,
                );
            }

            // Delete the resume
            await this.resumeRepo.remove(resume);

            return {
                success: true,
                message: 'Resume deleted successfully',
            };
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(
                {
                    success: false,
                    message: 'Failed to delete resume',
                    error: error.message,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }
}
