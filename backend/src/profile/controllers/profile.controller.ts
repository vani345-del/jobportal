import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, Query, UseInterceptors, UploadedFile, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { ExperienceService } from '../services/experience.service';
import { CreateExperienceDto } from '../dto/experience/create-experience.dto';
import { UpdateExperienceDto } from '../dto/experience/update-experience.dto';
import { ProjectService } from '../services/project.service';
import { CreateProjectDto } from '../dto/project/create-project.dto';
import { UpdateProjectDto } from '../dto/project/update-project.dto';
import { SkillsService } from '../services/skills.service';
import { EducationService } from '../services/education.service';
import { CreateEducationDto } from '../dto/education/create-education.dto';
import { UpdateEducationDto } from '../dto/education/update-education.dto';
import { CertificationService } from '../services/certification.service';
import { CreateCertificationDto } from '../dto/certification/create-certification.dto';
import { UpdateCertificationDto } from '../dto/certification/update-certification.dto';
import { PublicationService } from '../services/publication.service';
import { CreatePublicationDto } from '../dto/publication/create-publication.dto';
import { UpdatePublicationDto } from '../dto/publication/update-publication.dto';
import { WorkAuthorizationService } from '../services/work-authorization.service';
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { Resume } from '../entities/resume.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ProfileSkill } from '../entities/profile-skill.entity';
import { IndustryService } from '../services/industry.service';
import { DegreeService } from '../services/degree.service';
import { FieldOfStudyService } from '../services/field-of-study.service';
import type { Multer } from 'multer';
import { v2 as cloudinary } from 'cloudinary';

@Controller('profile')
@UseGuards(ClerkAuthGuard)
export class ProfileController {
    constructor(
        private readonly experienceService: ExperienceService,
        private readonly projectService: ProjectService,
        private readonly educationService: EducationService,
        private readonly certificationService: CertificationService,
        private readonly publicationService: PublicationService,
        private readonly skillsService: SkillsService,
        private readonly workAuthorizationService: WorkAuthorizationService,
        private readonly usersService: UsersService,
        private readonly configService: ConfigService,
        private readonly industryService: IndustryService,
        private readonly degreeService: DegreeService,
        private readonly fieldOfStudyService: FieldOfStudyService,
        @InjectRepository(Resume)
        private readonly resumeRepository: Repository<Resume>,
    ) {
        const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
        const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
        const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');

        if (cloudName && apiKey && apiSecret) {
            cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
        }

        console.log('ProfileController initialized');
    }

    private async getResumeForUser(userId: number): Promise<Resume> {
        const resumes = await this.resumeRepository.find({
            where: { user_id: userId },
            relations: ['experiences', 'educations', 'projects', 'certifications', 'publications']
        });

        if (resumes.length === 0) {
            throw new Error('No resume found. User must create a resume first.');
        }

        // Return explicitly selected default resume if it exists
        const defaultResume = resumes.find((item) => item.is_default);
        if (defaultResume) {
            return defaultResume;
        }

        // No explicit default selected. Use system placeholder as fallback for profile data entry.
        // This allows users to fill profile before explicitly selecting a default.
        const systemPlaceholder = resumes.find((r) => r.resume_origin === 'system_placeholder');
        if (systemPlaceholder) {
            console.log(`Using system placeholder resume ${systemPlaceholder.id} for user ${userId} (no default selected).`);
            return systemPlaceholder;
        }

        // Fallback: no default and no system placeholder. Use first resume (should not happen in normal flow).
        console.log(`No default resume found for user ${userId}. Using first available resume as fallback.`);
        return resumes[0];
    }

    // ===== EXPERIENCE ENDPOINTS =====

    @Post('experiences')
    async createExperience(@Req() req: any, @Body() createExperienceDto: CreateExperienceDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.experienceService.create(resume.id, createExperienceDto);
    }

    @Get('experiences')
    async findAllExperiences(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.experienceService.findAllByResume(resume.id);
    }

    @Get('experiences/:id')
    async findOneExperience(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.experienceService.findOne(+id, resume.id);
    }

    @Patch('experiences/:id')
    async updateExperience(@Req() req: any, @Param('id') id: string, @Body() updateExperienceDto: UpdateExperienceDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.experienceService.update(+id, resume.id, updateExperienceDto);
    }

    @Delete('experiences/:id')
    async removeExperience(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.experienceService.remove(+id, resume.id);
        return { message: 'Experience deleted successfully' };
    }

    // ===== PROJECT ENDPOINTS =====

    @Post('projects')
    async createProject(@Req() req: any, @Body() createProjectDto: CreateProjectDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.projectService.create(resume.id, createProjectDto);
    }

    @Get('projects')
    async findAllProjects(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.projectService.findAllByResume(resume.id);
    }

    @Get('projects/:id')
    async findOneProject(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.projectService.findOne(+id, resume.id);
    }

    @Patch('projects/:id')
    async updateProject(@Req() req: any, @Param('id') id: string, @Body() updateProjectDto: UpdateProjectDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.projectService.update(+id, resume.id, updateProjectDto);
    }

    @Delete('projects/:id')
    async removeProject(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.projectService.remove(+id, resume.id);
        return { message: 'Project deleted successfully' };
    }

    @Delete('projects/:id/pdf')
    async deleteProjectPdf(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.projectService.deletePdf(+id, resume.id);
        return { message: 'PDF deleted successfully' };
    }

    // ===== EDUCATION ENDPOINTS =====

    @Post('educations')
    async createEducation(@Req() req: any, @Body() createEducationDto: CreateEducationDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.educationService.create(resume.id, createEducationDto);
    }

    @Get('educations')
    async findAllEducations(@Req() req: any, @Query('resume_id') resumeIdQuery?: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        console.log('[ProfileController][EducationDebug] fetch requested', {
            userId: user.id,
            resumeIdQuery: resumeIdQuery || null,
        });

        const requestedResumeId = Number(resumeIdQuery);
        if (Number.isFinite(requestedResumeId) && requestedResumeId > 0) {
            const requestedResume = await this.resumeRepository.findOne({
                where: { id: requestedResumeId, user_id: user.id },
            });

            if (requestedResume) {
                const rows = await this.educationService.findAllByResume(requestedResume.id);
                console.log('[ProfileController][EducationDebug] using requested resume', {
                    userId: user.id,
                    resumeId: requestedResume.id,
                    count: rows.length,
                });
                return rows;
            }

            console.log('[ProfileController][EducationDebug] requested resume not found for user', {
                userId: user.id,
                requestedResumeId,
            });
        }

        const resume = await this.getResumeForUser(user.id);
        const rows = await this.educationService.findAllByResume(resume.id);
        console.log('[ProfileController][EducationDebug] using resolved resume fallback', {
            userId: user.id,
            resumeId: resume.id,
            count: rows.length,
        });

        return rows;
    }

    @Get('educations/:id')
    async findOneEducation(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.educationService.findOne(+id, resume.id);
    }

    @Patch('educations/:id')
    async updateEducation(@Req() req: any, @Param('id') id: string, @Body() updateEducationDto: UpdateEducationDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.educationService.update(+id, resume.id, updateEducationDto);
    }

    @Delete('educations/:id')
    async removeEducation(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.educationService.remove(+id, resume.id);
        return { message: 'Education deleted successfully' };
    }

    // ===== CERTIFICATION ENDPOINTS =====

    @Post('certifications')
    async createCertification(@Req() req: any, @Body() createCertificationDto: CreateCertificationDto) {
        console.log('=== BACKEND CONTROLLER DEBUG ===');
        console.log('Received DTO:', createCertificationDto);
        console.log('DTO keys:', Object.keys(createCertificationDto));
        console.log('DTO values:', Object.values(createCertificationDto));
        console.log('===============================');

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.certificationService.create(resume.id, createCertificationDto);
    }

    @Get('certifications')
    async findAllCertifications(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.certificationService.findAllByResume(resume.id);
    }

    @Get('certifications/:id')
    async findOneCertification(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.certificationService.findOne(+id, resume.id);
    }

    @Patch('certifications/:id')
    async updateCertification(@Req() req: any, @Param('id') id: string, @Body() updateCertificationDto: UpdateCertificationDto) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.certificationService.update(+id, resume.id, updateCertificationDto);
    }

    @Delete('certifications/:id')
    async removeCertification(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.certificationService.remove(+id, resume.id);
        return { message: 'Certification deleted successfully' };
    }

    @UseInterceptors(FileInterceptor('file'))
    @Post('certifications/:id/upload-pdf')
    async uploadCertificationPdf(@Req() req: any, @Param('id') id: string, @UploadedFile() file: Multer.File) {
        if (!file) {
            throw new BadRequestException('No file uploaded');
        }

        // Validate file type
        const extension = file.originalname.split('.').pop()?.toLowerCase();
        if (extension !== 'pdf') {
            throw new BadRequestException('Only PDF files are allowed');
        }

        if (file.mimetype !== 'application/pdf') {
            throw new BadRequestException('Only PDF files are allowed');
        }

        // Validate file size (10MB = 10485760 bytes)
        const MAX_FILE_SIZE = 10 * 1024 * 1024;
        if (file.size > MAX_FILE_SIZE) {
            throw new BadRequestException('File size must not exceed 10MB');
        }

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        try {
            const pdfUrl = await this.uploadPdfToCloudinary(file, 'certifications');
            const certification = await this.certificationService.uploadPdf(+id, resume.id, pdfUrl);
            return { pdfUrl: certification.pdf_url };
        } catch (error) {
            console.error('Certification PDF upload error:', error);
            throw new BadRequestException('Upload failed, please try again');
        }
    }

    @Delete('certifications/:id/pdf')
    async deleteCertificationPdf(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.certificationService.deletePdf(+id, resume.id);
        return { message: 'PDF deleted successfully' };
    }

    // ===== PROJECT PDF ENDPOINTS =====

    @UseInterceptors(FileInterceptor('file'))
    @Post('projects/:id/upload-pdf')
    async uploadProjectPdf(@Req() req: any, @Param('id') id: string, @UploadedFile() file: Multer.File) {
        if (!file) {
            throw new BadRequestException('No file uploaded');
        }

        // Validate file type
        const extension = file.originalname.split('.').pop()?.toLowerCase();
        if (extension !== 'pdf') {
            throw new BadRequestException('Only PDF files are allowed');
        }

        if (file.mimetype !== 'application/pdf') {
            throw new BadRequestException('Only PDF files are allowed');
        }

        // Validate file size (10MB = 10485760 bytes)
        const MAX_FILE_SIZE = 10 * 1024 * 1024;
        if (file.size > MAX_FILE_SIZE) {
            throw new BadRequestException('File size must not exceed 10MB');
        }

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        try {
            const pdfUrl = await this.uploadPdfToCloudinary(file, 'projects');
            const project = await this.projectService.uploadPdf(+id, resume.id, pdfUrl);
            return { pdfUrl: project.pdf_url };
        } catch (error) {
            console.error('Project PDF upload error:', error);
            throw new BadRequestException('Upload failed, please try again');
        }
    }

    @Delete('projects/:id/pdf')
    async deleteProjectPdf(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.projectService.deletePdf(+id, resume.id);
        return { message: 'PDF deleted successfully' };
    }

    // ===== PUBLICATION ENDPOINTS =====

    @Post('publications')
    async createPublication(@Req() req: any, @Body() createPublicationDto: CreatePublicationDto) {
        console.log('=== CREATE PUBLICATION DEBUG ===');
        console.log('Received DTO:', createPublicationDto);
        console.log('DTO keys:', Object.keys(createPublicationDto));
        console.log('DTO type:', typeof createPublicationDto);
        console.log('DTO JSON:', JSON.stringify(createPublicationDto));
        console.log('===============================');

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.publicationService.create(resume.id, createPublicationDto);
    }

    @Get('publications')
    async findAllPublications(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.publicationService.findAllByResume(resume.id);
    }

    @Get('publications/:id')
    async findOnePublication(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.publicationService.findOne(+id, resume.id);
    }

    @Patch('publications/:id')
    async updatePublication(@Req() req: any, @Param('id') id: string, @Body() updatePublicationDto: UpdatePublicationDto) {
        console.log('=== UPDATE PUBLICATION DEBUG ===');
        console.log('Publication ID:', id);
        console.log('Received DTO:', updatePublicationDto);
        console.log('DTO JSON:', JSON.stringify(updatePublicationDto));
        console.log('===============================');

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.publicationService.update(+id, resume.id, updatePublicationDto);
    }

    @Delete('publications/:id')
    async removePublication(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        await this.publicationService.remove(+id, resume.id);
        return { message: 'Publication deleted successfully' };
    }

    // ===== WORK AUTHORIZATION ENDPOINTS =====

    @Post('work-authorizations')
    async createWorkAuthorization(@Req() req: any, @Body() body: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        const workAuth = await this.workAuthorizationService.createWorkAuthorization(
            user.id,
            body.wa_type_id,
            body.start_date ? new Date(body.start_date) : undefined,
            body.end_date ? new Date(body.end_date) : undefined,
            body.source,
        );

        return workAuth;
    }

    @Get('work-authorizations')
    async getWorkAuthorizations(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        const workAuths = await this.workAuthorizationService.getWorkAuthorizations(user.id);
        return workAuths;
    }

    @Get('work-authorizations/types')
    async getWorkAuthorizationTypes() {
        const types = await this.workAuthorizationService.getWorkAuthorizationTypes();
        return types;
    }

    @Patch('work-authorizations/:id')
    async updateWorkAuthorization(@Req() req: any, @Param('id') id: string, @Body() body: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        const workAuth = await this.workAuthorizationService.updateWorkAuthorization(
            +id,
            user.id,
            body.wa_type_id,
            body.start_date ? new Date(body.start_date) : undefined,
            body.end_date ? new Date(body.end_date) : undefined,
            body.source,
            body.is_active,
        );

        return workAuth;
    }

    @Delete('work-authorizations/:id')
    async deleteWorkAuthorization(@Req() req: any, @Param('id') id: string) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        await this.workAuthorizationService.deleteWorkAuthorization(+id, user.id);
        return { message: 'Work authorization deleted successfully' };
    }

    // ===== SKILLS ENDPOINTS =====

    @Get('skills/search')
    async searchSkills(@Req() req: any, @Query('q') q: string) {
        return this.skillsService.searchSkills(q || '');
    }

    @Patch('about')
    async updateAbout(@Req() req: any, @Body() data: { about: string; skills: { skillId: number; proficiency: number; yearsExperience: number; lastUsedYear: number; }[] }) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        // Save about to cp.users — profile page about is user-level, not resume-level
        await this.usersService.updateProfile(clerkId, { about: data.about });

        // Update skills on the profile resume
        if (data.skills) {
            const profileSkillsRepository = this.resumeRepository.manager.getRepository(ProfileSkill);
            await profileSkillsRepository.delete({ resume_id: resume.id });

            const newSkills = data.skills.map(s => profileSkillsRepository.create({
                resume_id: resume.id,
                skill_id: s.skillId,
                proficiency: s.proficiency || 1,
                years_experience: s.yearsExperience || 0,
                last_used_year: s.lastUsedYear || new Date().getFullYear(),
            }));
            await profileSkillsRepository.save(newSkills);
        }

        return { message: 'Profile about and skills updated successfully', resume };
    }

    @Get('master/industries')
    async getMasterIndustries() {
        return this.industryService.findAll();
    }

    @Get('master/degrees')
    async getMasterDegrees() {
        return this.degreeService.findAll();
    }

    @Get('master/fields-of-study')
    async getMasterFieldsOfStudy() {
        return this.fieldOfStudyService.findAll();
    }

    @UseInterceptors(FileInterceptor('file'))
    @Post('upload-avatar')
    async uploadAvatar(@Req() req: any, @UploadedFile() file: Multer.File) {
        if (!file) {
            throw new BadRequestException('No file uploaded');
        }

        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');

        const avatarUrl = await this.uploadToCloudinary(file);
        await this.usersService.updateProfile(clerkId, { avatar: avatarUrl });

        return { message: 'Avatar uploaded successfully', avatarUrl };
    }

    private async uploadToCloudinary(file: Multer.File): Promise<string> {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: 'avatars',
                    resource_type: 'image',
                    public_id: `avatar_${Date.now()}_${file.originalname.replace(/\.[^/.]+$/, '')}`,
                },
                (error, result) => {
                    if (error) {
                        console.error(`Cloudinary upload error: ${error.message}`);
                        reject(new Error('Failed to upload file to cloud storage'));
                    } else if (result) {
                        resolve(result.secure_url);
                    } else {
                        reject(new Error('Upload result is undefined'));
                    }
                }
            );

            uploadStream.end(file.buffer);
        });
    }

    private async uploadPdfToCloudinary(file: Multer.File, folder: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: folder,
                    resource_type: 'raw',
                    public_id: `${folder.replace('/', '-')}-${Date.now()}`,
                },
                (error, result) => {
                    if (error) {
                        console.error(`Cloudinary PDF upload error: ${error.message}`);
                        reject(new Error('Upload failed, please try again'));
                    } else if (result) {
                        resolve(result.secure_url);
                    } else {
                        reject(new Error('Upload result is undefined'));
                    }
                }
            );

            uploadStream.end(file.buffer);
        });
    }
}
