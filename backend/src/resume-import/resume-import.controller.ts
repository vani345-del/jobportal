import {
  Controller,
  Post,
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
import type { Multer } from 'multer';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';
import { ResumeImportService } from './resume-import.service';

@Controller('resume-import')
@UseGuards(ClerkAuthGuard)
export class ResumeImportController {
  private readonly logger = new Logger(ResumeImportController.name);

  constructor(
    private usersService: UsersService,
    private resumeImportService: ResumeImportService,
  ) {}

  /**
   * Upload and import a resume during onboarding (step-3).
   *
   * POST /api/resume-import/onboarding-upload
   *
   * - Parses the uploaded PDF/DOCX
   * - Sends parsed text to AI for pure data extraction
   * - Updates the user's existing system_placeholder resume
   * - Sets that resume as default
   *
   * This endpoint ONLY affects the onboarding placeholder resume.
   * It does NOT create new resume records.
   * It does NOT touch any other resume upload flow.
   */
  @Post('onboarding-upload')
  @UseInterceptors(FileInterceptor('file'))
  async onboardingUpload(
    @UploadedFile() file: Multer.File,
    @Req() req: any,
  ) {
    try {
      const clerkId = req.user?.sub || req.user?.id;
      if (!clerkId) {
        throw new HttpException(
          { success: false, message: 'Authentication required' },
          HttpStatus.UNAUTHORIZED,
        );
      }

      // Resolve user
      const user = await this.usersService.findByClerkId(clerkId);
      if (!user) {
        throw new HttpException(
          { success: false, message: 'User not found' },
          HttpStatus.NOT_FOUND,
        );
      }

      // Validate file presence
      if (!file) {
        throw new BadRequestException('No file uploaded');
      }

      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024;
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

      this.logger.log(
        `[onboardingUpload] Processing resume for user ${user.id} (${file.originalname}, ${file.size} bytes)`,
      );

      // Import the resume — this handles everything:
      // parse → AI extract → update placeholder → set metadata
      const result = await this.resumeImportService.importOnboardingResume(
        user.id,
        file,
      );

      return {
        success: true,
        message: 'Resume imported and analyzed successfully',
        data: {
          resumeId: result.resumeId,
        },
      };
    } catch (error) {
      this.logger.error(
        `[onboardingUpload] Failed: ${error.message}`,
        error.stack,
      );
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        {
          success: false,
          message: 'Failed to import resume',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
