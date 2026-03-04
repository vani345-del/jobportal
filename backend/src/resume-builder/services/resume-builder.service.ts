import {
    Injectable,
    HttpException,
    HttpStatus,
    Logger,
    NotFoundException,
    ForbiddenException,
    BadRequestException,
    InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Resume } from '../../profile/entities/resume.entity';
import { Experience } from '../../profile/entities/experience.entity';
import { Education } from '../../profile/entities/education.entity';
import { Project } from '../../profile/entities/project.entity';
import { Certification } from '../../profile/entities/certification.entity';
import { Publication } from '../../profile/entities/publication.entity';
import { ProfileSkill } from '../../profile/entities/profile-skill.entity';
import { Skill } from '../../profile/entities/skill.entity';
import { JobRole } from '../../profile/entities/job-role.entity';
import { FieldOfStudy } from '../../profile/entities/field-of-study.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';
import { TemplateRendererService, ResumeRenderData } from './template-renderer.service';
import { DownloadService } from './download.service';
import { CompletenessService } from './completeness.service';
import { User } from '../../users/entities/user.entity';

@Injectable()
export class ResumeBuilderService {
    private readonly logger = new Logger(ResumeBuilderService.name);

    constructor(
        @InjectRepository(Resume)
        private resumeRepo: Repository<Resume>,
        @InjectRepository(Experience)
        private experienceRepo: Repository<Experience>,
        @InjectRepository(Education)
        private educationRepo: Repository<Education>,
        @InjectRepository(Project)
        private projectRepo: Repository<Project>,
        @InjectRepository(Certification)
        private certificationRepo: Repository<Certification>,
        @InjectRepository(Publication)
        private publicationRepo: Repository<Publication>,
        @InjectRepository(ProfileSkill)
        private profileSkillRepo: Repository<ProfileSkill>,
        @InjectRepository(Skill)
        private skillRepo: Repository<Skill>,
        @InjectRepository(JobRole)
        private jobRoleRepo: Repository<JobRole>,
        @InjectRepository(FieldOfStudy)
        private fieldOfStudyRepo: Repository<FieldOfStudy>,
        @InjectRepository(ResumeTemplate)
        private templateRepo: Repository<ResumeTemplate>,
        private templateRendererService: TemplateRendererService,
        private downloadService: DownloadService,
        private completenessService: CompletenessService,
    ) { }

    /**
     * Create a new resume
     * Sets is_default=false and is_manual=true for new resumes
     * Sets created_on timestamp automatically via TypeORM
     * Clones data from the user's default resume if it exists
     */
    async createResume(userId: number, dto: CreateResumeDto): Promise<Resume> {
        this.logger.log(`Creating resume for user ${userId}`);

        // Find the user's default resume to clone data from
        const defaultResume = await this.resumeRepo.findOne({
            where: { user_id: userId, is_default: true },
            relations: ['experiences', 'educations', 'projects', 'certifications', 'publications', 'profile_skills'],
        });

        const resume = this.resumeRepo.create({
            user_id: userId,
            headline: dto.headline || (defaultResume ? defaultResume.headline : 'New Resume'),
            about: defaultResume ? defaultResume.about : '',
            is_default: false,
            is_manual: true,
            version: 1,
            completeness_percent: defaultResume ? defaultResume.completeness_percent : 0,
            template_id: dto.template_id,
        } as any);

        const savedResume = await this.resumeRepo.save(resume);
        const newResume = Array.isArray(savedResume) ? savedResume[0] : savedResume;

        this.logger.log(`Created resume ${newResume.id} for user ${userId}. Initializing with cloned data.`);

        if (defaultResume) {
            // Clone Experiences
            if (defaultResume.experiences && defaultResume.experiences.length > 0) {
                const newExperiences = defaultResume.experiences.map(exp => {
                    const { id, created_on, updated_on, resume, ...data } = exp;
                    return this.experienceRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.experienceRepo.save(newExperiences);
            }

            // Clone Educations
            if (defaultResume.educations && defaultResume.educations.length > 0) {
                const newEducations = defaultResume.educations.map(edu => {
                    const { id, created_on, updated_on, resume, ...data } = edu;
                    return this.educationRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.educationRepo.save(newEducations);
            }

            // Clone Projects
            if (defaultResume.projects && defaultResume.projects.length > 0) {
                const newProjects = defaultResume.projects.map(proj => {
                    const { id, created_on, updated_on, resume, ...data } = proj;
                    return this.projectRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.projectRepo.save(newProjects);
            }

            // Clone Certifications
            if (defaultResume.certifications && defaultResume.certifications.length > 0) {
                const newCertifications = defaultResume.certifications.map(cert => {
                    const { id, created_on, updated_on, resume, ...data } = cert;
                    return this.certificationRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.certificationRepo.save(newCertifications);
            }

            // Clone Publications
            if (defaultResume.publications && defaultResume.publications.length > 0) {
                const newPublications = defaultResume.publications.map(pub => {
                    const { id, created_on, updated_on, resume, ...data } = pub;
                    return this.publicationRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.publicationRepo.save(newPublications);
            }

            // Clone Skills
            if (defaultResume.profile_skills && defaultResume.profile_skills.length > 0) {
                const newProfileSkills = defaultResume.profile_skills.map(ps => {
                    const { resume, ...data } = ps;
                    return this.profileSkillRepo.create({
                        ...data,
                        resume_id: newResume.id,
                    });
                });
                await this.profileSkillRepo.save(newProfileSkills);
            }
        }

        return newResume;
    }

    /**
     * Get all resumes for a user
     */
    async getUserResumes(userId: number): Promise<Resume[]> {
        return this.resumeRepo.find({
            where: { user_id: userId },
            order: { updated_on: 'DESC' },
        });
    }

    /**
     * Get user resumes for selection (list view with basic info)
     * Returns resumes with id, headline, created_on, updated_on, completeness_percent, template_name
     * Used by Job Optimizer resume selection
     * 
     * Validates: Requirements 3.1
     */
    async getUserResumesForSelection(userId: number): Promise<any[]> {
        const resumes = await this.resumeRepo.find({
            where: { user_id: userId },
            order: { updated_on: 'DESC' },
        });

        // Map resumes to include template names
        const resumesWithTemplates = await Promise.all(
            resumes.map(async (resume) => {
                let templateName = 'No Template';

                // Get template ID from new field
                const templateId = resume.template_id;

                if (templateId) {
                    const template = await this.templateRepo.findOne({
                        where: { id: templateId },
                    });
                    if (template) {
                        templateName = template.templateName;
                    }
                }

                return {
                    id: resume.id,
                    headline: resume.headline || 'Untitled Resume',
                    created_on: resume.created_on,
                    updated_on: resume.updated_on,
                    completeness_percent: resume.completeness_percent || 0,
                    template_name: templateName,
                };
            })
        );

        return resumesWithTemplates;
    }

    /**
     * Get a specific resume by ID
     * Throws 403 if user doesn't own the resume
     */
    async getResumeById(userId: number, resumeId: number): Promise<Resume> {
        const resume = await this.resumeRepo.findOne({
            where: { id: resumeId },
            relations: [
                'experiences',
                'experiences.job_role',
                'educations',
                'educations.field_of_study',
                'projects',
                'projects.skills',
                'certifications',
                'publications',
                'profile_skills',
                'profile_skills.skill',
                'user'
            ],
        });

        if (!resume) {
            throw new NotFoundException('Resume not found');
        }

        // Authorization check: resume.user_id === current_user.id
        if (Number(resume.user_id) !== Number(userId)) {
            throw new ForbiddenException('Access denied');
        }

        return resume;
    }

    /**
     * Update a resume
     * Increments version on each save (version V → V+1)
     * Updates updated_on timestamp automatically via TypeORM
     */
    async updateResume(userId: number, resumeId: number, dto: UpdateResumeDto): Promise<Resume> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Updating resume ${resumeId} for user ${userId}`);

        // Update basic fields
        if (dto.headline !== undefined) resume.headline = dto.headline;
        if (dto.about !== undefined) resume.about = dto.about;
        if (dto.template_id !== undefined) resume.template_id = dto.template_id;

        // Handle personal_info - store in headline/about or user profile
        // Personal info is typically stored on the User entity, but headline can be updated
        if (dto.personal_info?.headline !== undefined) {
            resume.headline = dto.personal_info.headline;
        }

        // Increment version (version V → V+1)
        resume.version = (resume.version || 1) + 1;

        // Save the resume first
        await this.resumeRepo.save(resume);

        // Handle experiences
        if (dto.experiences !== undefined) {
            await this.updateExperiences(resumeId, dto.experiences);
        }

        // Handle educations
        if (dto.educations !== undefined) {
            await this.updateEducations(resumeId, dto.educations);
        }

        // Handle skills
        if (dto.skills !== undefined) {
            await this.updateSkills(resumeId, dto.skills);
        }

        // Handle projects
        if (dto.projects !== undefined) {
            await this.updateProjects(resumeId, dto.projects);
        }

        // Handle certifications
        if (dto.certifications !== undefined) {
            await this.updateCertifications(resumeId, dto.certifications);
        }

        // Handle publications
        if (dto.publications !== undefined) {
            await this.updatePublications(resumeId, dto.publications);
        }

        // Reload the resume with all relations to calculate completeness
        const updatedResume = await this.getResumeById(userId, resumeId);

        // Calculate and update completeness percentage
        const completenessPercent = this.completenessService.calculateFromResume(updatedResume);
        updatedResume.completeness_percent = completenessPercent;
        await this.resumeRepo.save(updatedResume);

        this.logger.log(`Updated resume ${resumeId} completeness to ${completenessPercent}%`);

        // Reload and return the updated resume with all relations
        return this.getResumeById(userId, resumeId);
    }

    /**
     * Update experiences for a resume
     */
    private async updateExperiences(resumeId: number, experiences: UpdateResumeDto['experiences']): Promise<void> {
        if (!experiences) return;

        // Get existing experiences
        const existingExperiences = await this.experienceRepo.find({
            where: { resume_id: resumeId },
        });

        const existingIds = existingExperiences.map(e => Number(e.id));
        const incomingIds = experiences.filter(e => e.id).map(e => Number(e.id));

        // Delete experiences that are no longer in the list
        const toDelete = existingIds.filter(id => !incomingIds.includes(id));
        if (toDelete.length > 0) {
            await this.experienceRepo.delete({ id: In(toDelete) });
        }

        // Update or create experiences
        for (const exp of experiences) {
            let roleId = 1; // Default job role
            if (exp.role) {
                let jobRole = await this.jobRoleRepo.findOne({ where: { name: exp.role.trim() } });
                if (!jobRole) {
                    jobRole = this.jobRoleRepo.create({
                        name: exp.role.trim(),
                        slug: exp.role.trim().toLowerCase().replace(/\s+/g, '-'),
                        industry_id: 1, // Default industry
                    });
                    jobRole = await this.jobRoleRepo.save(jobRole);
                }
                roleId = jobRole.id;
            }

            if (exp.id && existingIds.includes(Number(exp.id))) {
                // Update existing
                const updateData: Partial<Experience> = {
                    company_name: exp.company || '',
                    job_role_id: roleId,
                    location: '',
                    start_date: exp.start_date ? new Date(exp.start_date) : new Date(),
                    is_current: exp.is_current || false,
                    description: exp.description || '',
                };
                if (exp.end_date) {
                    updateData.end_date = new Date(exp.end_date);
                }
                await this.experienceRepo.update(exp.id, updateData);
            } else {
                // Create new
                const newExp = new Experience();
                newExp.resume_id = resumeId;
                newExp.company_name = exp.company || '';
                newExp.job_role_id = roleId;
                newExp.location = '';
                newExp.start_date = exp.start_date ? new Date(exp.start_date) : new Date();
                if (exp.end_date) {
                    newExp.end_date = new Date(exp.end_date);
                }
                newExp.is_current = exp.is_current || false;
                newExp.description = exp.description || '';
                await this.experienceRepo.save(newExp);
            }
        }
    }

    /**
     * Update educations for a resume
     */
    private async updateEducations(resumeId: number, educations: UpdateResumeDto['educations']): Promise<void> {
        if (!educations) return;

        const existingEducations = await this.educationRepo.find({
            where: { resume_id: resumeId },
        });

        const existingIds = existingEducations.map(e => Number(e.id));
        const incomingIds = educations.filter(e => e.id).map(e => Number(e.id));

        // Delete educations that are no longer in the list
        const toDelete = existingIds.filter(id => !incomingIds.includes(id));
        if (toDelete.length > 0) {
            await this.educationRepo.delete({ id: In(toDelete) });
        }

        // Update or create educations
        for (const edu of educations) {
            let fosId: number | null = null;
            if (edu.field_of_study) {
                let fos = await this.fieldOfStudyRepo.findOne({ where: { name: edu.field_of_study.trim() } });
                if (!fos) {
                    fos = this.fieldOfStudyRepo.create({
                        name: edu.field_of_study.trim(),
                        slug: edu.field_of_study.trim().toLowerCase().replace(/\s+/g, '-'),
                        degree_id: 1, // Default degree
                    });
                    fos = await this.fieldOfStudyRepo.save(fos);
                }
                fosId = fos.id;
            }

            if (edu.id && existingIds.includes(Number(edu.id))) {
                const updateData: Partial<Education> = {
                    school_name: edu.institution || '',
                    degree: edu.degree || '',
                    field_of_study_id: fosId as any,
                    description: edu.description || '',
                };
                if (edu.start_date) {
                    updateData.start_date = new Date(edu.start_date);
                }
                if (edu.end_date) {
                    updateData.end_date = new Date(edu.end_date);
                }
                await this.educationRepo.update(edu.id, updateData);
            } else {
                const newEdu = new Education();
                newEdu.resume_id = resumeId;
                newEdu.school_name = edu.institution || '';
                newEdu.degree = edu.degree || '';
                newEdu.field_of_study_id = fosId as any;
                newEdu.description = edu.description || '';
                if (edu.start_date) {
                    newEdu.start_date = new Date(edu.start_date);
                }
                if (edu.end_date) {
                    newEdu.end_date = new Date(edu.end_date);
                }
                await this.educationRepo.save(newEdu);
            }
        }
    }

    /**
     * Update skills for a resume
     */
    private async updateSkills(resumeId: number, skills: UpdateResumeDto['skills']): Promise<void> {
        if (!skills) return;

        // Delete existing profile skills for this resume
        await this.profileSkillRepo.delete({ resume_id: resumeId });

        // Find or upsert skills and link them
        for (const skillObj of skills) {
            // Handle backwards compatibility (if string) or new object format
            const skillName = typeof skillObj === 'string' ? skillObj : skillObj.name;
            const category = typeof skillObj === 'object' ? skillObj.category : null;
            const rating = typeof skillObj === 'object' ? skillObj.rating : null;

            if (!skillName || !skillName.trim()) continue;

            const trimmedName = skillName.trim();
            const slug = trimmedName.toLowerCase().replace(/\s+/g, '-');

            // Upsert - avoids duplicate key race condition from concurrent auto-saves
            await this.skillRepo
                .createQueryBuilder()
                .insert()
                .into('md.skills')
                .values({ name: trimmedName, slug })
                .orUpdate(['name'], ['slug'])
                .execute();

            // Now fetch the skill (guaranteed to exist after upsert)
            const skill = await this.skillRepo.findOne({ where: { slug } });
            if (!skill) continue;

            // Create profile skill link
            const profileSkill = this.profileSkillRepo.create({
                resume_id: resumeId,
                skill_id: skill.id,
                resume_category: category,
                proficiency: rating,
            });
            await this.profileSkillRepo.save(profileSkill);
        }
    }

    /**
     * Update projects for a resume
     */
    private async updateProjects(resumeId: number, projects: UpdateResumeDto['projects']): Promise<void> {
        if (!projects) return;

        const existingProjects = await this.projectRepo.find({
            where: { resume_id: resumeId },
        });

        const existingIds = existingProjects.map(p => Number(p.id));
        const incomingIds = projects.filter(p => p.id).map(p => Number(p.id));

        // Delete projects that are no longer in the list
        const toDelete = existingIds.filter(id => !incomingIds.includes(id));
        if (toDelete.length > 0) {
            await this.projectRepo.delete({ id: In(toDelete) });
        }

        // Update or create projects
        for (const proj of projects) {
            if (proj.id && existingIds.includes(Number(proj.id))) {
                const updateData: Partial<Project> = {
                    title: proj.name || '',
                    description: proj.description || '',
                    project_url: proj.url || '',
                    start_date: proj.start_date ? new Date(proj.start_date) : new Date(),
                };
                if (proj.end_date) {
                    updateData.end_date = new Date(proj.end_date);
                }
                await this.projectRepo.update(proj.id, updateData);
            } else {
                const newProj = new Project();
                newProj.resume_id = resumeId;
                newProj.title = proj.name || '';
                newProj.description = proj.description || '';
                newProj.project_url = proj.url || '';
                newProj.start_date = proj.start_date ? new Date(proj.start_date) : new Date();
                if (proj.end_date) {
                    newProj.end_date = new Date(proj.end_date);
                }
                await this.projectRepo.save(newProj);
            }
        }
    }

    /**
     * Update certifications for a resume
     */
    private async updateCertifications(resumeId: number, certifications: UpdateResumeDto['certifications']): Promise<void> {
        if (!certifications) return;

        const existingCerts = await this.certificationRepo.find({
            where: { resume_id: resumeId },
        });

        const existingIds = existingCerts.map(c => Number(c.id));
        const incomingIds = certifications.filter(c => c.id).map(c => Number(c.id));

        // Delete certifications that are no longer in the list
        const toDelete = existingIds.filter(id => !incomingIds.includes(id));
        if (toDelete.length > 0) {
            await this.certificationRepo.delete({ id: In(toDelete) });
        }

        // Update or create certifications
        for (const cert of certifications) {
            if (cert.id && existingIds.includes(Number(cert.id))) {
                const updateData: Partial<Certification> = {
                    name: cert.name || '',
                    issuer: cert.issuer || '',
                    credential_id: cert.credential_id || '',
                    credential_url: cert.credential_url || '',
                };
                if (cert.issue_date) {
                    updateData.issue_date = new Date(cert.issue_date);
                }
                if (cert.expiry_date) {
                    updateData.expiry_date = new Date(cert.expiry_date);
                }
                await this.certificationRepo.update(cert.id, updateData);
            } else {
                const newCert = new Certification();
                newCert.resume_id = resumeId;
                newCert.name = cert.name || '';
                newCert.issuer = cert.issuer || '';
                newCert.credential_id = cert.credential_id || '';
                newCert.credential_url = cert.credential_url || '';
                if (cert.issue_date) {
                    newCert.issue_date = new Date(cert.issue_date);
                }
                if (cert.expiry_date) {
                    newCert.expiry_date = new Date(cert.expiry_date);
                }
                await this.certificationRepo.save(newCert);
            }
        }
    }

    /**
     * Update publications for a resume
     */
    private async updatePublications(resumeId: number, publications: UpdateResumeDto['publications']): Promise<void> {
        if (!publications) return;

        const existingPubs = await this.publicationRepo.find({
            where: { resume_id: resumeId },
        });

        const existingIds = existingPubs.map(p => Number(p.id));
        const incomingIds = publications.filter(p => p.id).map(p => Number(p.id));

        // Delete publications that are no longer in the list
        const toDelete = existingIds.filter(id => !incomingIds.includes(id));
        if (toDelete.length > 0) {
            await this.publicationRepo.delete({ id: In(toDelete) });
        }

        // Update or create publications
        for (const pub of publications) {
            if (pub.id && existingIds.includes(Number(pub.id))) {
                const updateData: Partial<Publication> = {
                    title: pub.title || '',
                    journal: pub.publisher || '',
                    abstract: pub.description || '',
                    url: pub.url || '',
                };
                if (pub.publication_date) {
                    updateData.issue_date = new Date(pub.publication_date);
                }
                await this.publicationRepo.update(pub.id, updateData);
            } else {
                const newPub = new Publication();
                newPub.resume_id = resumeId;
                newPub.type = 'publication';
                newPub.title = pub.title || '';
                newPub.journal = pub.publisher || '';
                newPub.abstract = pub.description || '';
                newPub.url = pub.url || '';
                if (pub.publication_date) {
                    newPub.issue_date = new Date(pub.publication_date);
                }
                await this.publicationRepo.save(newPub);
            }
        }
    }

    /**
     * Delete a resume
     */
    async deleteResume(userId: number, resumeId: number): Promise<void> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Deleting resume ${resumeId} for user ${userId}`);

        // Delete related entities first
        await this.experienceRepo.delete({ resume_id: resumeId });
        await this.educationRepo.delete({ resume_id: resumeId });
        await this.projectRepo.delete({ resume_id: resumeId });
        await this.certificationRepo.delete({ resume_id: resumeId });
        await this.publicationRepo.delete({ resume_id: resumeId });
        await this.profileSkillRepo.delete({ resume_id: resumeId });

        // Unlink from any cover letters that might reference this resume to prevent foreign key constraint violations
        await this.resumeRepo.manager.query(
            'UPDATE cp.cover_letters SET resume_id = NULL WHERE resume_id = $1',
            [resumeId]
        );

        // Delete the resume
        await this.resumeRepo.remove(resume);

        this.logger.log(`Deleted resume ${resumeId}`);
    }

    /**
     * Switch resume template
     * Note: Since Resume entity doesn't have template_id, we store it in parsed_text metadata
     * or this could be extended to add template_id to the Resume entity
     */
    async switchTemplate(userId: number, resumeId: number, templateId: number): Promise<Resume> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Switching template for resume ${resumeId} to template ${templateId}`);

        // Validate template exists
        const template = await this.templateRepo.findOne({
            where: { id: templateId },
        });

        if (!template) {
            throw new NotFoundException('Template not found');
        }

        resume.template_id = templateId;
        resume.version = (resume.version || 1) + 1;

        await this.resumeRepo.save(resume);

        this.logger.log(`Switched template for resume ${resumeId} to template ${templateId}`);
        return this.getResumeById(userId, resumeId);
    }

    /**
     * Get template ID from resume
     */
    private getTemplateIdFromResume(resume: Resume): number | null {
        return resume.template_id || null;
    }

    /**
     * Finalize resume and generate PDF
     * Stores pdf_path and parsed_text
     */
    async finishResume(userId: number, resumeId: number, templateId?: number): Promise<Resume> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Finishing resume ${resumeId} for user ${userId}`);

        // Get template ID from resume or use provided one
        const resolvedTemplateId = templateId || this.getTemplateIdFromResume(resume);

        if (!resolvedTemplateId) {
            throw new BadRequestException('No template selected for this resume');
        }

        // Get template
        const template = await this.templateRepo.findOne({
            where: { id: resolvedTemplateId },
        });

        if (!template) {
            throw new NotFoundException('Template not found');
        }

        // Build render data
        const renderData = this.buildRenderData(resume);

        // Generate parsed_text
        const parsedText = this.templateRendererService.generateParsedText(renderData);
        resume.parsed_text = parsedText;

        // Render HTML
        const renderedHTML = this.templateRendererService.renderTemplate(template.htmlCode, renderData);

        // Generate PDF
        const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.pdf`;
        const pdfBuffer = await this.downloadService.generatePDF(renderedHTML, filename);

        // Store PDF path (in production, this would upload to S3/storage and store the URL)
        // For now, we'll store a reference path
        (resume as any).pdf_path = `/resumes/${userId}/${resumeId}/${filename}`;

        // Increment version
        resume.version = (resume.version || 1) + 1;

        await this.resumeRepo.save(resume);

        this.logger.log(`Finished resume ${resumeId}, PDF generated at ${(resume as any).pdf_path}`);
        return this.getResumeById(userId, resumeId);
    }

    /**
     * Build render data from resume for template rendering
     */
    private buildRenderData(resume: Resume): ResumeRenderData {
        const user = resume.user;

        // Build full name
        const firstName = user?.first_name || '';
        const lastName = user?.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();

        // Build experiences HTML
        const experiencesHtml = (resume.experiences || [])
            .map(exp => `
                <div class="experience-item">
                    <strong>${exp.company_name || ''}</strong>
                    ${exp.start_date ? `<span>${this.formatDate(exp.start_date)} - ${exp.is_current ? 'Present' : this.formatDate(exp.end_date)}</span>` : ''}
                    <p>${exp.description || ''}</p>
                </div>
            `)
            .join('');

        // Build educations HTML
        const educationsHtml = (resume.educations || [])
            .map(edu => `
                <div class="education-item">
                    <strong>${edu.school_name || ''}</strong>
                    ${edu.degree ? `<span>${edu.degree}</span>` : ''}
                    ${edu.start_date ? `<span>${this.formatDate(edu.start_date)} - ${this.formatDate(edu.end_date)}</span>` : ''}
                    ${edu.description ? `<p>${edu.description}</p>` : ''}
                </div>
            `)
            .join('');

        // Build skills HTML
        let skillsHtml = '';
        if (resume.profile_skills && resume.profile_skills.length > 0) {
            // Group skills by category
            const categoryMap = new Map<string, typeof resume.profile_skills>();

            resume.profile_skills.forEach(ps => {
                // Determine category, default to "Other Skills" if empty
                const cat = ps.resume_category ? String(ps.resume_category).trim() : 'Skills';
                const actualCategory = cat === '' ? 'Skills' : cat;

                if (!categoryMap.has(actualCategory)) {
                    categoryMap.set(actualCategory, []);
                }
                categoryMap.get(actualCategory)!.push(ps);
            });

            // Build HTML grouped by category
            const htmlFragments: string[] = [];

            for (const [category, groupedSkills] of categoryMap.entries()) {
                const categoryClass = categoryMap.size > 1 ? `<strong class="skill-category-title">${category}</strong>` : '';

                const skillItemsHtml = groupedSkills.map(ps => {
                    const skillName = ps.skill?.name || '';
                    if (!skillName) return '';

                    if (ps.proficiency !== null && ps.proficiency !== undefined) {
                        return `
                        <div class="skill-item">
                            <span class="skill-name">${skillName}</span>
                            <div class="skill-bar-container">
                                <div class="skill-bar-fill" style="width: ${ps.proficiency}%"></div>
                            </div>
                        </div>`;
                    } else {
                        return `<span class="skill-tag">${skillName}</span>`;
                    }
                }).filter(Boolean).join(' ');

                if (skillItemsHtml) {
                    htmlFragments.push(`
                        <div class="skill-category-group">
                            ${categoryClass}
                            <div class="skill-list ${groupedSkills.some(s => s.proficiency != null) ? 'has-bars' : ''}">${skillItemsHtml}</div>
                        </div>
                    `);
                }
            }
            skillsHtml = htmlFragments.join('\n');
        }

        // Build projects HTML
        const projectsHtml = (resume.projects || [])
            .map(proj => `
                <div class="project-item">
                    <strong>${proj.description?.substring(0, 50) || 'Project'}</strong>
                    ${proj.project_url ? `<a href="${proj.project_url}">${proj.project_url}</a>` : ''}
                    <p>${proj.description || ''}</p>
                </div>
            `)
            .join('');

        // Build certifications HTML
        const certificationsHtml = (resume.certifications || [])
            .map(cert => `
                <div class="certification-item">
                    <strong>${cert.name || ''}</strong>
                    ${cert.issuer ? `<span>Issued by ${cert.issuer}</span>` : ''}
                    ${cert.issue_date ? `<span>${this.formatDate(cert.issue_date)}</span>` : ''}
                </div>
            `)
            .join('');

        // Build publications HTML
        const publicationsHtml = (resume.publications || [])
            .map(pub => `
                <div class="publication-item">
                    <div class="publication-header"><strong>${pub.title || ''}</strong></div>
                    ${pub.journal ? `<span class="publication-publisher">${pub.journal}</span>` : ''}
                    ${pub.issue_date ? `<span class="publication-date">${this.formatDate(pub.issue_date)}</span>` : ''}
                    ${pub.url ? `<a class="publication-link" href="${pub.url}">${pub.url}</a>` : ''}
                    ${pub.abstract ? `<p class="publication-description">${pub.abstract}</p>` : ''}
                </div>
            `)
            .join('');

        return {
            full_name: fullName,
            first_name: firstName,
            last_name: lastName,
            headline: resume.headline || '',
            email: user?.email || '',
            phone: user?.contact_number || '',
            linkedin: user?.linkedin_url || '',
            website: user?.website_url || '',
            address: user?.location || '',
            summary: resume.about || '',
            experiences: experiencesHtml,
            educations: educationsHtml,
            skills: skillsHtml,
            projects: projectsHtml,
            certifications: certificationsHtml,
            publications: publicationsHtml,
        };
    }

    /**
     * Format date for display
     */
    private formatDate(date: Date | null | undefined): string {
        if (!date) return '';
        const d = new Date(date);
        return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }

    /**
     * Download resume as PDF
     */
    async downloadPDF(userId: number, resumeId: number, templateId?: number): Promise<Buffer> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Generating PDF download for resume ${resumeId}`);

        // Get template ID
        const resolvedTemplateId = templateId || this.getTemplateIdFromResume(resume);

        if (!resolvedTemplateId) {
            throw new BadRequestException('No template selected for this resume');
        }

        // Get template
        const template = await this.templateRepo.findOne({
            where: { id: resolvedTemplateId },
        });

        if (!template) {
            throw new NotFoundException('Template not found');
        }

        // Build render data and render HTML
        const renderData = this.buildRenderData(resume);
        const renderedHTML = this.templateRendererService.renderTemplate(template.htmlCode, renderData);

        // Generate PDF
        const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.pdf`;
        return this.downloadService.generatePDF(renderedHTML, filename);
    }

    /**
     * Download resume as DOCX
     */
    async downloadDOCX(userId: number, resumeId: number, templateId?: number): Promise<Buffer> {
        const resume = await this.getResumeById(userId, resumeId);

        this.logger.log(`Generating DOCX download for resume ${resumeId}`);

        // Get template ID
        const resolvedTemplateId = templateId || this.getTemplateIdFromResume(resume);

        if (!resolvedTemplateId) {
            throw new BadRequestException('No template selected for this resume');
        }

        // Get template
        const template = await this.templateRepo.findOne({
            where: { id: resolvedTemplateId },
        });

        if (!template) {
            throw new NotFoundException('Template not found');
        }

        // Build render data and render HTML
        const renderData = this.buildRenderData(resume);
        const renderedHTML = this.templateRendererService.renderTemplate(template.htmlCode, renderData);

        // Generate DOCX
        const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.docx`;
        return this.downloadService.generateDOCX(renderedHTML, filename);
    }
}
