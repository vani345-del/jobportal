import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req, Query } from '@nestjs/common';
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
import { ClerkAuthGuard } from '../../auth/guards/clerk-auth.guard';
import { UsersService } from '../../users/users.service';
import { Resume } from '../entities/resume.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ProfileSkill } from '../entities/profile-skill.entity';
import { IndustryService } from '../services/industry.service';
import { DegreeService } from '../services/degree.service';
import { FieldOfStudyService } from '../services/field-of-study.service';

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
        private readonly usersService: UsersService,
        private readonly industryService: IndustryService,
        private readonly degreeService: DegreeService,
        private readonly fieldOfStudyService: FieldOfStudyService,
        @InjectRepository(Resume)
        private readonly resumeRepository: Repository<Resume>,
    ) {
        console.log('ProfileController initialized');
    }

    private async getResumeForUser(userId: number): Promise<Resume> {
        const resumes = await this.resumeRepository.find({
            where: { user_id: userId },
            relations: ['experiences', 'educations', 'projects', 'certifications', 'publications']
        });

        if (resumes.length === 0) {
            console.log(`No resumes found for user ${userId}, creating default.`);
            const newResume = this.resumeRepository.create({
                user_id: userId,
                is_default: true,
                headline: 'My Resume',
                version: 1
            });
            return this.resumeRepository.save(newResume);
        }

        // If we have multiple resumes, pick the best one
        if (resumes.length > 1) {
            console.warn(`Found ${resumes.length} resumes for user ${userId}. Picking the best one.`);
        }

        const resumeScore = (resume: Resume) => {
            const experienceCount = resume.experiences?.length ?? 0;
            const educationCount = resume.educations?.length ?? 0;
            const projectCount = resume.projects?.length ?? 0;
            const certificationCount = resume.certifications?.length ?? 0;
            const publicationCount = resume.publications?.length ?? 0;
            return experienceCount + educationCount + projectCount + certificationCount + publicationCount;
        };

        const defaultResume = resumes.find((item) => item.is_default);
        const scored = resumes.map((item) => ({ resume: item, score: resumeScore(item) }));
        const best = scored.sort((a, b) => b.score - a.score)[0];

        // If a default exists and has content, use it.
        if (defaultResume && resumeScore(defaultResume) > 0) {
            return defaultResume;
        }

        // If another one is better, make it the default and return it.
        if (best && best.score > 0) {
            if (!defaultResume || defaultResume.id !== best.resume.id) {
                console.log(`Setting resume ${best.resume.id} as default due to better content score.`);
                // Reset other defaults if they exist
                for (const r of resumes) {
                    if (r.is_default) {
                        r.is_default = false;
                        await this.resumeRepository.save(r);
                    }
                }
                best.resume.is_default = true;
                await this.resumeRepository.save(best.resume);
            }
            return best.resume;
        }

        // Fallback to the first default or the first record found
        return defaultResume ?? resumes[0];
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
    async findAllEducations(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) throw new Error('User not found');
        const resume = await this.getResumeForUser(user.id);

        return this.educationService.findAllByResume(resume.id);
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

    // ===== PUBLICATION ENDPOINTS =====

    @Post('publications')
    async createPublication(@Req() req: any, @Body() createPublicationDto: CreatePublicationDto) {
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

        // Update about text
        resume.about = data.about;
        await this.resumeRepository.save(resume);

        // Update skills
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
}
