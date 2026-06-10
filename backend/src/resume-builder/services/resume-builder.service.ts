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
import { JobRole } from '../../master-data/entities/job-role.entity';
import { FieldOfStudy } from '../../profile/entities/field-of-study.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';
import {
  TemplateRendererService,
  ResumeRenderData,
} from './template-renderer.service';
import { DownloadService } from './download.service';
import { CompletenessService } from './completeness.service';
import { User } from '../../users/entities/user.entity';
import { EmailNotificationService } from '../../email/email-notification.service';
import {
  renderForDownload,
  ResumeContent,
  extractTemplateSectionOrder,
} from './shared-renderer';
import { EmailCustomTags } from '../../email/email-custom-tags';
import {
  buildDefaultResumeFileName,
  resolveResumeFileName,
} from '../utils/resume-naming';

const HIDDEN_RESUME_TEMPLATE_IDS = [166];

@Injectable()
export class ResumeBuilderService {
  private readonly logger = new Logger(ResumeBuilderService.name);
  private static readonly MIN_SYSTEM_RESUME_COMPLETENESS_FOR_DEFAULT = 90;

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
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private templateRendererService: TemplateRendererService,
    private downloadService: DownloadService,
    private completenessService: CompletenessService,
    private readonly emailNotificationService: EmailNotificationService,
  ) {}

  /**
   * Parse a date string into a valid Date, returning null if the value is empty,
   * unparseable (e.g. "Present", "Current", "Now"), or produces an Invalid Date.
   * This prevents "0NaN-aN-aN" errors from pg when the AI returns bad date strings.
   */
  private parseValidDate(value: string | null | undefined): Date | null {
    if (!value || typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    // Reject human-readable non-dates the AI sometimes returns
    const INVALID_STRINGS = [
      'present',
      'current',
      'now',
      'today',
      'ongoing',
      'n/a',
      'na',
      '-',
      '—',
    ];
    if (INVALID_STRINGS.includes(trimmed.toLowerCase())) return null;

    // Handle MM/YYYY format (e.g., "02/2024")
    const mmYYYY = trimmed.match(/^(\d{1,2})\/(\d{4})$/);
    if (mmYYYY) {
      const month = parseInt(mmYYYY[1], 10) - 1;
      const year = parseInt(mmYYYY[2], 10);
      if (month >= 0 && month <= 11 && year >= 1900 && year <= 2100) {
        return new Date(year, month, 1);
      }
    }

    // Handle MM-YYYY format
    const mmDashYYYY = trimmed.match(/^(\d{1,2})-(\d{4})$/);
    if (mmDashYYYY) {
      const month = parseInt(mmDashYYYY[1], 10) - 1;
      const year = parseInt(mmDashYYYY[2], 10);
      if (month >= 0 && month <= 11 && year >= 1900 && year <= 2100) {
        return new Date(year, month, 1);
      }
    }

    // Handle YYYY-MM format (e.g., "2024-02")
    const yyyyMM = trimmed.match(/^(\d{4})-(\d{1,2})$/);
    if (yyyyMM) {
      const year = parseInt(yyyyMM[1], 10);
      const month = parseInt(yyyyMM[2], 10) - 1;
      if (month >= 0 && month <= 11 && year >= 1900 && year <= 2100) {
        return new Date(year, month, 1);
      }
    }

    // Handle YYYY only (e.g., "2024")
    const yyyy = trimmed.match(/^(\d{4})$/);
    if (yyyy) {
      const year = parseInt(yyyy[1], 10);
      if (year >= 1900 && year <= 2100) {
        return new Date(year, 0, 1);
      }
    }

    // Handle "Month YYYY" format (e.g., "Feb 2024", "February 2024")
    const monthYear = trimmed.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (monthYear) {
      const months: Record<string, number> = {
        jan: 0,
        january: 0,
        feb: 1,
        february: 1,
        mar: 2,
        march: 2,
        apr: 3,
        april: 3,
        may: 4,
        jun: 5,
        june: 5,
        jul: 6,
        july: 6,
        aug: 7,
        august: 7,
        sep: 8,
        september: 8,
        sept: 8,
        oct: 9,
        october: 9,
        nov: 10,
        november: 10,
        dec: 11,
        december: 11,
      };
      const month = months[monthYear[1].toLowerCase()];
      const year = parseInt(monthYear[2], 10);
      if (month !== undefined && year >= 1900 && year <= 2100) {
        return new Date(year, month, 1);
      }
    }

    const d = new Date(trimmed);
    if (isNaN(d.getTime())) return null;
    return d;
  }

  private parseStringArray(value?: string | null): string[] {
    if (!value) return [];
    const arr: any[] = Array.isArray(value)
      ? value
      : (() => {
          try {
            const p = JSON.parse(value);
            return Array.isArray(p) ? p : [];
          } catch {
            return [];
          }
        })();
    return arr
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && 'cat' in item)
          return String(item.cat).trim();
        return '';
      })
      .filter(Boolean);
  }

  private parseSkillOrderMap(value?: string | null): Record<string, string[]> {
    if (!value) return {};
    const arr: any[] = Array.isArray(value)
      ? value
      : ((() => {
          try {
            const p = JSON.parse(value);
            return Array.isArray(p) ? p : [];
          } catch {
            return {};
          }
        })() as any[]);
    const map: Record<string, string[]> = {};
    for (const item of arr) {
      if (
        item &&
        typeof item === 'object' &&
        'cat' in item &&
        Array.isArray(item.skills)
      ) {
        const cat = String(item.cat).trim();
        if (cat)
          map[cat] = (item.skills as any[])
            .map((s) => String(s).trim())
            .filter(Boolean);
      }
    }
    return map;
  }

  private serializeStringArray(value?: any[] | null): string | null {
    if (!value || value.length === 0) return null;
    return JSON.stringify(value);
  }

  private isSystemGeneratedResume(resume: Resume): boolean {
    const origin = String((resume as any)?.resume_origin || '')
      .trim()
      .toLowerCase();
    return origin === 'system_placeholder' || origin === 'system_generated';
  }

  private isSystemResumeEligibleForDefault(resume: Resume): boolean {
    const completeness = Number(resume?.completeness_percent || 0);
    return (
      completeness >=
      ResumeBuilderService.MIN_SYSTEM_RESUME_COMPLETENESS_FOR_DEFAULT
    );
  }

  private shouldExposeResumeInSelector(resume: Resume): boolean {
    // Show uploaded resumes (is_manual=true) regardless of status
    // because they are complete files uploaded by the user
    if (resume.is_manual) {
      return true;
    }

    // For builder resumes, only show completed ones
    if (resume.status !== 'completed') {
      return false;
    }

    if (!this.isSystemGeneratedResume(resume)) {
      return true;
    }

    // System-generated resumes are hidden from selectors unless explicitly default
    // and sufficiently complete.
    return (
      Boolean(resume.is_default) &&
      this.isSystemResumeEligibleForDefault(resume)
    );
  }

  private async validateSelectableResumeTemplate(templateId: number) {
    if (HIDDEN_RESUME_TEMPLATE_IDS.includes(templateId)) {
      throw new BadRequestException('Invalid resume template id');
    }

    const template = await this.templateRepo.findOne({
      where: { id: templateId, templateTypeId: 1 },
      select: ['id'],
    });

    if (!template) {
      throw new NotFoundException('Template not found');
    }
  }

  /**
   * Create a new resume
   * Sets is_default=false and resume_origin=user_builder for new user-created resumes
   * Sets created_on timestamp automatically via TypeORM
   * Clones data from the user's default resume if it exists
   */
  async createResume(
    userId: number,
    dto: CreateResumeDto,
    actedByAgentId?: number | null,
  ): Promise<Resume> {
    this.logger.log(`Creating resume for user ${userId}`);

    await this.validateSelectableResumeTemplate(dto.template_id);

    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: ['first_name', 'last_name'],
    });

    const resolvedFileName = (dto.file_name || '').trim()
      ? dto.file_name
      : buildDefaultResumeFileName({
          first_name: user?.first_name,
          last_name: user?.last_name,
          headline: dto.headline || '',
          resume_origin: 'user_builder',
        });

    const resume = this.resumeRepo.create({
      user_id: userId,
      headline: dto.headline || 'New Resume',
      file_name: resolvedFileName || null,
      about: '',
      is_default: false,
      is_manual: false,
      version: 1,
      completeness_percent: 0,
      template_id: dto.template_id,
      acted_by_agent_id: actedByAgentId ?? null,
      resume_origin: 'user_builder',
    } as any);

    const savedResume = await this.resumeRepo.save(resume);
    const newResume = Array.isArray(savedResume) ? savedResume[0] : savedResume;

    this.logger.log(
      `Created empty resume ${newResume.id} for user ${userId} with template ${dto.template_id}`,
    );

    // Email notification removed - will be sent when resume is completed (downloaded)

    return newResume;
  }

  /**
   * Get all resumes for a user (excludes version snapshots)
   * Optimized to prevent timeout issues
   */
  async getUserResumes(userId: number): Promise<Resume[]> {
    // Use query builder for better performance control
    const resumes = await this.resumeRepo
      .createQueryBuilder('resume')
      .leftJoinAndSelect('resume.user', 'user')
      .leftJoin('resume.experiences', 'experience')
      .addSelect(['experience.id', 'experience.job_role_id'])
      .leftJoin('resume.profile_skills', 'profile_skill')
      .addSelect(['profile_skill.id', 'profile_skill.skill_id', 'profile_skill.resume_id'])
      .leftJoin('profile_skill.skill', 'skill')
      .addSelect(['skill.id', 'skill.name'])
      .where('resume.user_id = :userId', { userId })
      .andWhere('resume.is_version = :isVersion', { isVersion: false })
      .orderBy('resume.updated_on', 'DESC')
      .limit(50) // Limit to prevent massive queries
      .getMany();
    
    return resumes;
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
      where: { user_id: userId, is_version: false },
      relations: ['user', 'experiences'],
      order: { updated_on: 'DESC' },
    });

    const visibleResumes = resumes.filter((resume) =>
      this.shouldExposeResumeInSelector(resume),
    );

    // Map resumes to include template names
    const resumesWithTemplates = await Promise.all(
      visibleResumes.map(async (resume) => {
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
          headline: resume.headline || '',
          created_on: resume.created_on,
          updated_on: resume.updated_on,
          completeness_percent: resume.completeness_percent || 0,
          template_name: templateName,
          status: resume.status || 'draft',
          is_manual: resume.is_manual || false,
          is_default: resume.is_default || false,
          resume_origin: resume.resume_origin || 'user_builder',
          file_name: resolveResumeFileName(resume),
        };
      }),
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
        'user',
      ],
    });

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }

    // Authorization check: resume.user_id === current_user.id
    if (Number(resume.user_id) !== Number(userId)) {
      throw new ForbiddenException('Access denied');
    }

    // Preserve dragged order for templates 201 and 204 based on auto-save sequential updates
    if (resume.experiences && resume.experiences.length > 0) {
      const isTemplate201 = [201, 202].includes(Number(resume.template_id));
      const isTemplate204 = Number(resume.template_id) === 204;
      if (isTemplate201 || isTemplate204) {
        resume.experiences.sort((a, b) => {
          const aTime = a.updated_on ? new Date(a.updated_on).getTime() : 0;
          const bTime = b.updated_on ? new Date(b.updated_on).getTime() : 0;
          return aTime - bTime;
        });
      }
    }

    return resume;
  }

  /**
   * Update resume status (e.g. 'draft' -> 'completed')
   * Sends email notification when status becomes 'completed'
   */
  async updateResumeStatus(
    userId: number,
    resumeId: number,
    status: string,
  ): Promise<void> {
    const resume = await this.getResumeById(userId, resumeId);
    const previousStatus = resume.status;
    resume.status = status;
    // Avoid saving the full resume entity (with relations) to prevent accidental
    // relation updates (e.g., profile_skills resume_id being set to null).
    await this.resumeRepo.update({ id: resumeId }, { status });

    // Send email notification when resume is completed (downloaded)
    if (status === 'completed' && previousStatus !== 'completed') {
      this.logger.log(
        `Resume ${resumeId} completed for user ${userId}, sending email notification`,
      );

      await this.emailNotificationService.sendToUserByTag({
        userId,
        customTag: EmailCustomTags.STUDENT_RESUME_GENERATED,
        role: 'STUDENT',
        variables: {
          name: resume.user?.first_name || resume.user?.email || 'User',
          resume_headline: resume.headline || 'Your Resume',
        },
        eventName: 'resume_completed',
        entityId: `${resumeId}`,
        featureFlagKey: 'EMAIL_FEATURE_RESUME_TOOLS_ENABLED',
      });
    }
  }

  /**
   * Update a resume
   * Increments version on each save (version V → V+1)
   * Updates updated_on timestamp automatically via TypeORM
   */
  async updateResume(
    userId: number,
    resumeId: number,
    dto: UpdateResumeDto,
  ): Promise<Resume> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(`Updating resume ${resumeId} for user ${userId}`);
    try {
      this.logger.log(
        `Incoming personal_info for resume ${resumeId}: ${JSON.stringify(dto.personal_info || {})}`,
      );
    } catch (e) {
      this.logger.log(
        `Incoming personal_info for resume ${resumeId}: <unserializable>`,
      );
    }

    // Update basic fields
    if (dto.headline !== undefined) resume.headline = dto.headline;
    if (dto.about !== undefined) resume.about = dto.about;
    if (dto.template_id !== undefined) resume.template_id = dto.template_id;
    if (dto.file_name !== undefined) resume.file_name = dto.file_name;
    if (dto.font_name !== undefined) resume.font_name = dto.font_name || null;
    if (dto.section_order !== undefined) {
      (resume as any).section_order = this.serializeStringArray(
        dto.section_order,
      );
    }
    if (dto.skills_category_order !== undefined) {
      (resume as any).skills_category_order = this.serializeStringArray(
        dto.skills_category_order,
      );
    }

    // Helper: only set when incoming value is a non-empty string (prevents accidental overwrites
    // with empty values from the client). If the client intentionally wants to clear a field,
    // a dedicated API should be used.
    const isNonEmptyString = (v: unknown): v is string =>
      typeof v === 'string' && v.trim() !== '';

    // Handle personal_info - update headline on resume when non-empty
    if (
      dto.personal_info?.headline !== undefined &&
      isNonEmptyString(dto.personal_info.headline)
    ) {
      resume.headline = dto.personal_info.headline;
    }

    // Persist personal_info fields to the resume entity's own columns (per-resume personal info)
    if (dto.personal_info) {
      const firstName = dto.personal_info.first_name;
      const lastName = dto.personal_info.last_name;
      const phone = dto.personal_info.phone;
      const email = dto.personal_info.email;
      const linkedin = dto.personal_info.linkedin;
      const github = dto.personal_info.github;
      const website = dto.personal_info.website;
      const address = dto.personal_info.address;

      if (isNonEmptyString(firstName))
        resume.first_name = firstName.trim().slice(0, 100);
      if (isNonEmptyString(lastName))
        resume.last_name = lastName.trim().slice(0, 100);
      // mobile_no column is varchar(15) — strip spaces/dashes to fit, keep only digits and leading +
      if (isNonEmptyString(phone)) {
        const cleaned = phone.trim().replace(/[\s\-().]/g, '');
        resume.mobile_no = cleaned.slice(0, 15);
      }
      if (isNonEmptyString(email)) resume.email = email.trim().slice(0, 255);
      if (isNonEmptyString(linkedin))
        resume.linkedin_url = linkedin.trim().slice(0, 500);
      if (isNonEmptyString(github))
        resume.github_url = github.trim().slice(0, 500);
      if (isNonEmptyString(website))
        resume.website_url = website.trim().slice(0, 500);
      // city column — only store clean location text, not multi-line garbage
      if (isNonEmptyString(address)) {
        const cleanAddress = address.trim().split('\n')[0].trim().slice(0, 255);
        resume.city = cleanAddress;
      }
    }

    // Increment version (version V → V+1)
    resume.version = (resume.version || 1) + 1;

    // Use targeted update() — NOT save() — to avoid TypeORM cascading into relations
    // and nullifying resume_id on certifications/profile_skills.
    await this.resumeRepo.update(
      { id: resumeId },
      {
        headline: resume.headline,
        about: resume.about,
        template_id: resume.template_id,
        file_name: resume.file_name,
        font_name: resume.font_name,
        version: resume.version,
        first_name: resume.first_name,
        last_name: resume.last_name,
        mobile_no: resume.mobile_no,
        email: resume.email,
        linkedin_url: resume.linkedin_url,
        github_url: resume.github_url,
        website_url: resume.website_url,
        city: resume.city,
        ...((resume as any).section_order !== undefined
          ? { section_order: (resume as any).section_order }
          : {}),
        ...((resume as any).skills_category_order !== undefined
          ? { skills_category_order: (resume as any).skills_category_order }
          : {}),
      },
    );
    try {
      this.logger.log(
        `Saved resume ${resumeId} personal fields: ${JSON.stringify({ first_name: resume.first_name, last_name: resume.last_name, mobile_no: resume.mobile_no, email: resume.email, linkedin_url: resume.linkedin_url, github_url: resume.github_url, website_url: resume.website_url, city: resume.city })}`,
      );
    } catch (e) {
      this.logger.log(
        `Saved resume ${resumeId} personal fields: <unserializable>`,
      );
    }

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
    const completenessPercent =
      await this.completenessService.calculateFromResume(updatedResume);
    updatedResume.completeness_percent = completenessPercent;
    // Targeted update — avoid cascading save that breaks certification resume_id
    await this.resumeRepo.update(
      { id: resumeId },
      { completeness_percent: completenessPercent },
    );

    this.logger.log(
      `Updated resume ${resumeId} completeness to ${completenessPercent}%`,
    );

    // Reload and return the updated resume with all relations
    return this.getResumeById(userId, resumeId);
  }

  /**
   * Update experiences for a resume
   */
  private async updateExperiences(
    resumeId: number,
    experiences: UpdateResumeDto['experiences'],
  ): Promise<void> {
    if (!experiences) return;

    this.logger.log(
      `[updateExperiences] Received array of length ${experiences.length} for resume ${resumeId}. Incoming ID order: ${experiences.map((e) => e.id).join(', ')}`,
    );

    // Get existing experiences
    const existingExperiences = await this.experienceRepo.find({
      where: { resume_id: resumeId },
    });

    const existingIds = existingExperiences.map((e) => Number(e.id));
    const incomingIds = experiences
      .filter((e) => e.id)
      .map((e) => Number(e.id));

    // Delete experiences that are no longer in the list
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length > 0) {
      this.logger.log(
        `[updateExperiences] Deleting experiences: ${toDelete.join(', ')}`,
      );
      await this.experienceRepo.delete({ id: In(toDelete) });
    }

    // Update or create experiences
    for (let i = 0; i < experiences.length; i++) {
      const exp = experiences[i];
      let roleId = 1; // Default job role
      if (exp.role) {
        let jobRole = await this.jobRoleRepo.findOne({
          where: { name: exp.role.trim() },
        });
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
        const parsedStart = this.parseValidDate(exp.start_date);
        const parsedEnd = this.parseValidDate(exp.end_date);
        const updateData: Partial<Experience> = {
          company_name: exp.company || '',
          job_role_id: roleId,
          is_current: exp.is_current || false,
          description: exp.description || '',
          start_date: parsedStart ?? new Date(2020, 0, 1),
          end_date: parsedEnd !== null ? parsedEnd : (null as any),
        };

        // Force a unique updated_on timestamp in case of too-fast execution
        // using Date.now() + index so they are strictly sequential
        const forcedUpdateDate = new Date(Date.now() + i * 10);
        updateData.updated_on = forcedUpdateDate;

        this.logger.log(
          `[updateExperiences] Updating experience ID ${exp.id} at index ${i} with forced date ${forcedUpdateDate.toISOString()}`,
        );
        await this.experienceRepo.update(exp.id, updateData);
      } else {
        // Create new
        const parsedStart = this.parseValidDate(exp.start_date);
        const parsedEnd = this.parseValidDate(exp.end_date);
        const newExp = new Experience();
        newExp.resume_id = resumeId;
        newExp.company_name = exp.company || '';
        newExp.job_role_id = roleId;
        // Use parsed date if available, otherwise use a placeholder (Jan 2020) instead of today
        // This makes it obvious the date needs to be filled in by the user
        newExp.start_date = parsedStart ?? new Date(2020, 0, 1);
        if (parsedEnd) {
          newExp.end_date = parsedEnd;
        }
        newExp.is_current = exp.is_current || false;
        newExp.description = exp.description || '';

        const forcedCreateDate = new Date(Date.now() + i * 10);
        newExp.updated_on = forcedCreateDate;

        const savedExp = await this.experienceRepo.save(newExp);
        this.logger.log(
          `[updateExperiences] Created new experience ID ${savedExp.id} at index ${i} with forced date ${forcedCreateDate.toISOString()}`,
        );
      }
    }
  }

  /**
   * Update educations for a resume
   */
  private async updateEducations(
    resumeId: number,
    educations: UpdateResumeDto['educations'],
  ): Promise<void> {
    if (!educations) return;

    const existingEducations = await this.educationRepo.find({
      where: { resume_id: resumeId },
    });

    const existingIds = existingEducations.map((e) => Number(e.id));
    const incomingIds = educations.filter((e) => e.id).map((e) => Number(e.id));

    // Delete educations that are no longer in the list
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length > 0) {
      await this.educationRepo.delete({ id: In(toDelete) });
    }

    // Update or create educations
    for (let i = 0; i < educations.length; i++) {
      const edu = educations[i];
      let fosId: number | null = null;
      if (edu.field_of_study) {
        // Handle both string and object (relation) formats
        const fosValue =
          typeof edu.field_of_study === 'string'
            ? edu.field_of_study
            : (edu.field_of_study as any)?.name || '';
        const trimmedFos = fosValue.trim();

        if (trimmedFos) {
          const fosSlug = trimmedFos.toLowerCase().replace(/\s+/g, '-');

          // Upsert - avoids duplicate key race condition (same pattern as skills)
          await this.fieldOfStudyRepo
            .createQueryBuilder()
            .insert()
            .into('md.field_of_study')
            .values({ name: trimmedFos, slug: fosSlug, degree_id: 1 })
            .orIgnore() // ON CONFLICT DO NOTHING — row already exists, skip silently
            .execute();

          // Fetch the row (guaranteed to exist after upsert)
          const fos = await this.fieldOfStudyRepo.findOne({
            where: { slug: fosSlug },
          });
          if (fos) {
            fosId = fos.id;
          }
        }
      }

      if (edu.id && existingIds.includes(Number(edu.id))) {
        const eduStart = this.parseValidDate(edu.start_date);
        const eduEnd = this.parseValidDate(edu.end_date);
        const updateData: Partial<Education> = {
          school_name: edu.institution || '',
          degree: edu.degree || '',
          field_of_study_id: fosId as any,
          description: edu.description || '',
          location: edu.location || '',
          gpa: edu.gpa ? (parseFloat(edu.gpa) as any) : (null as any),
          start_date: eduStart !== null ? eduStart : (null as any),
          end_date: eduEnd !== null ? eduEnd : (null as any),
        };

        updateData.updated_on = new Date(Date.now() + i * 10);

        await this.educationRepo.update(edu.id, updateData);
      } else {
        const newEdu = new Education();
        newEdu.resume_id = resumeId;
        newEdu.school_name = edu.institution || '';
        newEdu.degree = edu.degree || '';
        newEdu.field_of_study_id = fosId as any;
        newEdu.description = edu.description || '';
        newEdu.location = edu.location || '';
        newEdu.gpa = edu.gpa ? (parseFloat(edu.gpa) as any) : (null as any);
        const eduStart = this.parseValidDate(edu.start_date);
        const eduEnd = this.parseValidDate(edu.end_date);
        if (eduStart) newEdu.start_date = eduStart;
        if (eduEnd) newEdu.end_date = eduEnd;

        newEdu.updated_on = new Date(Date.now() + i * 10);

        await this.educationRepo.save(newEdu);
      }
    }
  }

  /**
   * Update skills for a resume
   */
  private async updateSkills(
    resumeId: number,
    skills: UpdateResumeDto['skills'],
  ): Promise<void> {
    if (!skills) return;

    // Delete existing profile skills for this resume
    await this.profileSkillRepo.delete({ resume_id: resumeId });

    // Deduplicate incoming skills by slug to prevent composite PK conflicts.
    // When the same skill name appears more than once (e.g. different casing or
    // rapid concurrent auto-saves sending overlapping lists), only the first
    // occurrence per slug is kept.
    const seenSlugs = new Map<
      string,
      { name: string; category: string | null; rating: any }
    >();

    for (const skillObj of skills) {
      const skillName = typeof skillObj === 'string' ? skillObj : skillObj.name;
      const category =
        typeof skillObj === 'object' ? (skillObj.category ?? null) : null;
      const rating = typeof skillObj === 'object' ? skillObj.rating : null;

      if (!skillName || !skillName.trim()) continue;

      const trimmedName = skillName.trim();
      const slug = trimmedName.toLowerCase().replace(/\s+/g, '-');

      if (!seenSlugs.has(slug)) {
        seenSlugs.set(slug, { name: trimmedName, category, rating });
      }
    }

    // Find or upsert skills and link them
    // Use try/catch to handle transient connection errors gracefully
    for (const [slug, { name: trimmedName, category, rating }] of seenSlugs) {
      try {
        // Upsert skill master record - avoids duplicate key race condition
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

        // Insert profile skill link — use orIgnore as a safety net against any
        // remaining concurrent-save race conditions on the composite PK.
        await this.profileSkillRepo
          .createQueryBuilder()
          .insert()
          .into('cp.profile_skills')
          .values({
            resume_id: resumeId,
            skill_id: skill.id,
            resume_category: category,
            proficiency: rating,
          })
          .orIgnore()
          .execute();
      } catch (err: any) {
        // Log and continue - don't fail the entire optimization for one skill
        this.logger.warn(
          `[updateSkills] Failed to save skill "${trimmedName}" for resume ${resumeId}: ${err?.message || err}`,
        );
        // Brief pause to allow connection to recover
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    // Derive extended skills_category_order from the ordered input and persist it.
    // This ensures the download path always has correct within-category skill ordering
    // even if the frontend didn't send the extended format, or the user downloads
    // without making a subsequent edit.
    const catMapForOrder = new Map<string, string[]>();
    for (const skillObj of skills) {
      const skillName = typeof skillObj === 'string' ? skillObj : skillObj.name;
      const category =
        typeof skillObj === 'object' ? (skillObj.category ?? null) : null;
      if (!skillName || !skillName.trim()) continue;
      const cat = (category || 'Skills').trim() || 'Skills';
      if (!catMapForOrder.has(cat)) catMapForOrder.set(cat, []);
      const trimmed = skillName.trim();
      if (!catMapForOrder.get(cat)!.includes(trimmed)) {
        catMapForOrder.get(cat)!.push(trimmed);
      }
    }
    if (catMapForOrder.size > 0) {
      const extendedOrder = Array.from(catMapForOrder.entries()).map(
        ([cat, skillNames]) => ({ cat, skills: skillNames }),
      );
      await this.resumeRepo.update({ id: resumeId }, {
        skills_category_order: JSON.stringify(extendedOrder),
      } as any);
    }
  }

  /**
   * Update projects for a resume
   */
  private async updateProjects(
    resumeId: number,
    projects: UpdateResumeDto['projects'],
  ): Promise<void> {
    if (!projects) return;

    const existingProjects = await this.projectRepo.find({
      where: { resume_id: resumeId },
    });

    const existingIds = existingProjects.map((p) => Number(p.id));
    const incomingIds = projects.filter((p) => p.id).map((p) => Number(p.id));

    // Delete projects that are no longer in the list
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length > 0) {
      await this.projectRepo.delete({ id: In(toDelete) });
    }

    // Update or create projects
    for (let i = 0; i < projects.length; i++) {
      const proj = projects[i];
      if (proj.id && existingIds.includes(Number(proj.id))) {
        const parsedStart = this.parseValidDate(proj.start_date);
        const parsedEnd = this.parseValidDate(proj.end_date);
        const updateData: Partial<Project> = {
          title: proj.name || '',
          description: proj.description || '',
          project_url: proj.url || '',
          start_date: parsedStart ?? new Date(2020, 0, 1),
          end_date: parsedEnd !== null ? parsedEnd : (null as any),
        };

        updateData.updated_on = new Date(Date.now() + i * 10);

        await this.projectRepo.update(proj.id, updateData);
      } else {
        const parsedStart = this.parseValidDate(proj.start_date);
        const parsedEnd = this.parseValidDate(proj.end_date);
        const newProj = new Project();
        newProj.resume_id = resumeId;
        newProj.title = proj.name || '';
        newProj.description = proj.description || '';
        newProj.project_url = proj.url || '';
        // Only set dates if valid - placeholder Jan 2020 if start_date is required
        newProj.start_date = parsedStart ?? new Date(2020, 0, 1);
        if (parsedEnd) {
          newProj.end_date = parsedEnd;
        }

        newProj.updated_on = new Date(Date.now() + i * 10);

        await this.projectRepo.save(newProj);
      }
    }
  }

  /**
   * Update certifications for a resume
   */
  private async updateCertifications(
    resumeId: number,
    certifications: UpdateResumeDto['certifications'],
  ): Promise<void> {
    if (!certifications) return;

    const existingCerts = await this.certificationRepo.find({
      where: { resume_id: resumeId },
    });

    const existingIds = existingCerts.map((c) => Number(c.id));
    const incomingIds = certifications
      .filter((c) => c.id)
      .map((c) => Number(c.id));

    // Delete certifications that are no longer in the list
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length > 0) {
      await this.certificationRepo.delete({ id: In(toDelete) });
    }

    // Update or create certifications
    for (let i = 0; i < certifications.length; i++) {
      const cert = certifications[i];
      if (cert.id && existingIds.includes(Number(cert.id))) {
        const parsedIssue = this.parseValidDate(cert.issue_date);
        const parsedExpiry = this.parseValidDate(cert.expiry_date);
        const updateData: Partial<Certification> = {
          name: cert.name || '',
          issuer: cert.issuer || '',
          credential_id: cert.credential_id || '',
          credential_url: cert.credential_url || '',
          description: cert.description || '',
          issue_date: parsedIssue ?? new Date(1970, 0, 1),
          expiry_date: parsedExpiry !== null ? parsedExpiry : (null as any),
        };

        // Force sequential updated_on to preserve order
        updateData.updated_on = new Date(Date.now() + i * 10);

        await this.certificationRepo.update(cert.id, updateData);
      } else {
        const parsedIssue = this.parseValidDate(cert.issue_date);
        const parsedExpiry = this.parseValidDate(cert.expiry_date);
        const newCert = new Certification();
        newCert.resume_id = resumeId;
        newCert.name = cert.name || '';
        newCert.issuer = cert.issuer || '';
        newCert.credential_id = cert.credential_id || '';
        newCert.credential_url = cert.credential_url || '';
        newCert.description = cert.description || '';
        // issue_date is NOT NULL in DB. If user didn't provide a date,
        // use a sentinel date that the frontend renders as empty/blank
        // (1970-01-01 is a known "no date" marker)
        newCert.issue_date = parsedIssue ?? new Date(1970, 0, 1);
        if (parsedExpiry) {
          newCert.expiry_date = parsedExpiry;
        }

        newCert.updated_on = new Date(Date.now() + i * 10);

        await this.certificationRepo.save(newCert);
      }
    }
  }

  /**
   * Update publications for a resume
   */
  private async updatePublications(
    resumeId: number,
    publications: UpdateResumeDto['publications'],
  ): Promise<void> {
    if (!publications) return;

    const existingPubs = await this.publicationRepo.find({
      where: { resume_id: resumeId },
    });

    const existingIds = existingPubs.map((p) => Number(p.id));
    const incomingIds = publications
      .filter((p) => p.id)
      .map((p) => Number(p.id));

    // Delete publications that are no longer in the list
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length > 0) {
      await this.publicationRepo.delete({ id: In(toDelete) });
    }

    // Update or create publications
    for (let i = 0; i < publications.length; i++) {
      const pub = publications[i];
      if (pub.id && existingIds.includes(Number(pub.id))) {
        const parsedDate = this.parseValidDate(pub.publication_date);
        const updateData: Partial<Publication> = {
          title: pub.title || '',
          journal: pub.publisher || '',
          url: pub.url || '',
          abstract: pub.description || '',
          issue_date: parsedDate !== null ? parsedDate : (null as any),
        };

        updateData.updated_on = new Date(Date.now() + i * 10);

        await this.publicationRepo.update(pub.id, updateData);
      } else {
        const parsedDate = this.parseValidDate(pub.publication_date);
        const newPub = new Publication();
        newPub.resume_id = resumeId;
        newPub.type = 'publication';
        newPub.title = pub.title || '';
        newPub.journal = pub.publisher || '';
        newPub.abstract = pub.description || '';
        newPub.url = pub.url || '';
        if (parsedDate) {
          newPub.issue_date = parsedDate;
        }

        newPub.updated_on = new Date(Date.now() + i * 10);

        await this.publicationRepo.save(newPub);
      }
    }
  }

  // ─── Version Control Methods ───────────────────────────────────────────────

  /**
   * Create a version snapshot of a working resume.
   * Clones the resume row and all child records into a new row with is_version=true.
   */
  async createVersion(
    userId: number,
    resumeId: number,
    dto: { version_name: string; version_description?: string },
  ): Promise<Resume> {
    const workingResume = await this.getResumeById(userId, resumeId);

    this.logger.log(
      `Creating version "${dto.version_name}" for resume ${resumeId}`,
    );

    const versionRow = this.resumeRepo.create({
      user_id: workingResume.user_id,
      headline: workingResume.headline,
      about: workingResume.about,
      template_id: workingResume.template_id,
      is_version: true,
      parent_resume_id: resumeId,
      version_name: dto.version_name,
      version_description: dto.version_description || null,
      is_default: false,
      is_manual: false,
      version: 1,
      completeness_percent: workingResume.completeness_percent,
      resume_origin: workingResume.resume_origin,
      skills_category_order:
        (workingResume as any).skills_category_order ?? null,
    } as any);

    const savedVersion = await this.resumeRepo.save(versionRow);
    const newVersion = Array.isArray(savedVersion)
      ? savedVersion[0]
      : savedVersion;

    // Clone experiences
    if (workingResume.experiences?.length > 0) {
      const cloned = workingResume.experiences.map((exp) => {
        const { id, created_on, updated_on, resume, ...data } = exp;
        return this.experienceRepo.create({
          ...data,
          resume_id: newVersion.id,
        });
      });
      await this.experienceRepo.save(cloned);
    }

    // Clone educations
    if (workingResume.educations?.length > 0) {
      const cloned = workingResume.educations.map((edu) => {
        const { id, created_on, updated_on, resume, ...data } = edu;
        return this.educationRepo.create({ ...data, resume_id: newVersion.id });
      });
      await this.educationRepo.save(cloned);
    }

    // Clone projects
    if (workingResume.projects?.length > 0) {
      const cloned = workingResume.projects.map((proj) => {
        const { id, created_on, updated_on, resume, ...data } = proj;
        return this.projectRepo.create({ ...data, resume_id: newVersion.id });
      });
      await this.projectRepo.save(cloned);
    }

    // Clone certifications
    if (workingResume.certifications?.length > 0) {
      const cloned = workingResume.certifications.map((cert) => {
        const { id, created_on, updated_on, resume, ...data } = cert;
        return this.certificationRepo.create({
          ...data,
          resume_id: newVersion.id,
        });
      });
      await this.certificationRepo.save(cloned);
    }

    // Clone publications
    if (workingResume.publications?.length > 0) {
      const cloned = workingResume.publications.map((pub) => {
        const { id, created_on, updated_on, resume, ...data } = pub;
        return this.publicationRepo.create({
          ...data,
          resume_id: newVersion.id,
        });
      });
      await this.publicationRepo.save(cloned);
    }

    // Clone profile skills
    if (workingResume.profile_skills?.length > 0) {
      const cloned = workingResume.profile_skills.map((ps) => {
        const { resume, ...data } = ps;
        return this.profileSkillRepo.create({
          ...data,
          resume_id: newVersion.id,
        });
      });
      await this.profileSkillRepo.save(cloned);
    }

    this.logger.log(`Created version ${newVersion.id} for resume ${resumeId}`);
    return newVersion;
  }

  /**
   * List all version snapshots for a working resume.
   */
  async getVersions(
    userId: number,
    resumeId: number,
  ): Promise<
    {
      id: number;
      version_name: string;
      version_description: string | null;
      created_on: Date;
      parent_resume_headline: string;
    }[]
  > {
    // Ownership check
    await this.getResumeById(userId, resumeId);

    const versions = await this.resumeRepo
      .createQueryBuilder('v')
      .leftJoin('Resume', 'parent', 'parent.id = v.parent_resume_id')
      .where('v.user_id = :userId', { userId })
      .andWhere('v.is_version = true')
      .andWhere('v.parent_resume_id = :resumeId', { resumeId })
      .orderBy('v.created_on', 'DESC')
      .select([
        'v.id AS id',
        'v.version_name AS version_name',
        'v.version_description AS version_description',
        'v.created_on AS created_on',
        'parent.headline AS parent_resume_headline',
      ])
      .getRawMany();

    return versions.map((v) => ({
      id: Number(v.id),
      version_name: v.version_name || '',
      version_description: v.version_description || null,
      created_on: v.created_on,
      parent_resume_headline: v.parent_resume_headline || '',
    }));
  }

  /**
   * Get the full content of a version snapshot as a ResumeContent-compatible object.
   */
  async getVersionContent(
    userId: number,
    resumeId: number,
    versionId: number,
  ): Promise<any> {
    // Ownership check on parent
    await this.getResumeById(userId, resumeId);

    const version = await this.resumeRepo.findOne({
      where: {
        id: versionId,
        parent_resume_id: resumeId,
        is_version: true,
      } as any,
      relations: [
        'experiences',
        'experiences.job_role',
        'educations',
        'educations.field_of_study',
        'projects',
        'certifications',
        'publications',
        'profile_skills',
        'profile_skills.skill',
        'user',
      ],
    });

    if (!version) {
      throw new NotFoundException('Version not found');
    }

    const user = (version as any).user || {};

    return {
      personal_info: {
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        headline: version.headline || '',
        phone: user.contact_number || '',
        email: user.email || '',
        linkedin: user.linkedin_url || '',
        github: user.github_url || '',
        website: user.website_url || '',
        address:
          [user.city, user.state, user.country].filter(Boolean).join(', ') ||
          '',
      },
      summary: version.about || '',
      experiences: (version.experiences || []).map((exp: any) => ({
        id: exp.id,
        company: exp.company_name || '',
        role: exp.job_role?.name || '',
        start_date: exp.start_date || '',
        end_date: exp.end_date || '',
        is_current: exp.is_current || false,
        description: exp.description || '',
      })),
      educations: (version.educations || []).map((edu: any) => ({
        id: edu.id,
        institution: edu.school_name || '',
        degree: edu.degree || '',
        field_of_study: edu.field_of_study?.name || '',
        start_date: edu.start_date || '',
        end_date: edu.end_date || '',
        location: edu.location || '',
        gpa: edu.gpa != null ? String(edu.gpa) : '',
        description: edu.description || '',
      })),
      skills: (version.profile_skills || []).map((ps: any) => ({
        name: ps.skill?.name || '',
        category: ps.resume_category || 'Skills',
        rating: ps.proficiency || undefined,
      })),
      skills_category_order: this.parseStringArray(
        (version as any).skills_category_order,
      ),
      projects: (version.projects || []).map((proj: any) => ({
        id: proj.id,
        name: proj.title || '',
        description: proj.description || '',
        url: proj.project_url || '',
        start_date: proj.start_date || '',
        end_date: proj.end_date || '',
      })),
      certifications: (version.certifications || []).map((cert: any) => ({
        id: cert.id,
        name: cert.name || '',
        issuer: cert.issuer || '',
        issue_date: cert.issue_date || '',
        expiry_date: cert.expiry_date || '',
        credential_id: cert.credential_id || '',
        credential_url: cert.credential_url || '',
      })),
      publications: (version.publications || []).map((pub: any) => ({
        id: pub.id,
        title: pub.title || '',
        publisher: pub.journal || '',
        publication_date: pub.issue_date || '',
        url: pub.url || '',
        description: pub.abstract || '',
      })),
    };
  }

  /**
   * Update version_name and version_description on a version snapshot.
   */
  async updateVersion(
    userId: number,
    resumeId: number,
    versionId: number,
    dto: { version_name: string; version_description?: string },
  ): Promise<Resume> {
    // Ownership check on parent
    await this.getResumeById(userId, resumeId);

    const version = await this.resumeRepo.findOne({
      where: {
        id: versionId,
        parent_resume_id: resumeId,
        is_version: true,
      } as any,
    });

    if (!version) {
      throw new NotFoundException('Version not found');
    }

    version.version_name = dto.version_name;
    version.version_description =
      dto.version_description !== undefined
        ? dto.version_description
        : version.version_description;

    return this.resumeRepo.save(version);
  }

  /**
   * Delete a version snapshot and all its child records.
   */
  async deleteVersion(
    userId: number,
    resumeId: number,
    versionId: number,
  ): Promise<void> {
    // Ownership check on parent
    await this.getResumeById(userId, resumeId);

    const version = await this.resumeRepo.findOne({
      where: {
        id: versionId,
        parent_resume_id: resumeId,
        is_version: true,
      } as any,
    });

    if (!version) {
      throw new NotFoundException('Version not found');
    }

    // Delete child records
    await this.experienceRepo.delete({ resume_id: versionId });
    await this.educationRepo.delete({ resume_id: versionId });
    await this.projectRepo.delete({ resume_id: versionId });
    await this.certificationRepo.delete({ resume_id: versionId });
    await this.publicationRepo.delete({ resume_id: versionId });
    await this.profileSkillRepo.delete({ resume_id: versionId });

    await this.resumeRepo.remove(version);
    this.logger.log(`Deleted version ${versionId} for resume ${resumeId}`);
  }

  /**
   * Delete a resume
   * If the deleted resume is the default, clears the default state without auto-promoting another resume.
   * User must explicitly set a new default via setDefaultResume endpoint.
   */
  async deleteResume(userId: number, resumeId: number): Promise<void> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(`Deleting resume ${resumeId} for user ${userId}`);

    // If deleting the default resume, clear default state but do not auto-promote
    if (resume.is_default) {
      this.logger.log(
        `Resume ${resumeId} is the default. Default state will be cleared. User must set a new default.`,
      );
    }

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
      [resumeId],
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
  async switchTemplate(
    userId: number,
    resumeId: number,
    templateId: number,
  ): Promise<Resume> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(
      `Switching template for resume ${resumeId} to template ${templateId}`,
    );

    await this.validateSelectableResumeTemplate(templateId);

    resume.template_id = templateId;
    resume.version = (resume.version || 1) + 1;

    await this.resumeRepo.save(resume);

    this.logger.log(
      `Switched template for resume ${resumeId} to template ${templateId}`,
    );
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
  async finishResume(
    userId: number,
    resumeId: number,
    templateId?: number,
  ): Promise<Resume> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(`Finishing resume ${resumeId} for user ${userId}`);

    // Get template ID from resume or use provided one
    const resolvedTemplateId =
      templateId || this.getTemplateIdFromResume(resume);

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
    const parsedText =
      this.templateRendererService.generateParsedText(renderData);
    resume.parsed_text = parsedText;

    // Render HTML
    const renderedHTML = this.templateRendererService.renderTemplate(
      template.htmlCode,
      renderData,
    );

    // Generate PDF
    const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.pdf`;
    const pdfBuffer = await this.downloadService.generatePDF(
      renderedHTML,
      filename,
    );

    // Store PDF path (in production, this would upload to S3/storage and store the URL)
    // For now, we'll store a reference path
    (resume as any).pdf_path = `/resumes/${userId}/${resumeId}/${filename}`;

    // Mark resume as completed
    resume.status = 'completed';

    // Increment version
    resume.version = (resume.version || 1) + 1;

    await this.resumeRepo.save(resume);

    this.logger.log(
      `Finished resume ${resumeId}, PDF generated at ${(resume as any).pdf_path}`,
    );
    return this.getResumeById(userId, resumeId);
  }

  /**
   * Build render data from resume for template rendering
   */
  private buildRenderData(resume: Resume): ResumeRenderData {
    const user = resume.user;

    // For optimized resumes (origin = 'ai_generated'), never fall back to user database details
    const isOptimized = resume.resume_origin === 'ai_generated';
    const firstName = isOptimized
      ? (resume.first_name ?? '')
      : resume.first_name || user?.first_name || '';
    const lastName = isOptimized
      ? (resume.last_name ?? '')
      : resume.last_name || user?.last_name || '';
    const fullName = `${firstName} ${lastName}`.trim();

    const phone = isOptimized
      ? (resume.mobile_no ?? '')
      : resume.mobile_no || user?.contact_number || '';
    const email = isOptimized
      ? (resume.email ?? '')
      : resume.email || user?.email || '';
    const linkedin = isOptimized
      ? (resume.linkedin_url ?? '')
      : resume.linkedin_url || user?.linkedin_url || '';
    const github = isOptimized
      ? (resume.github_url ?? '')
      : resume.github_url || user?.github_url || '';
    const website = isOptimized
      ? (resume.website_url ?? '')
      : resume.website_url || user?.website_url || '';
    const address = isOptimized
      ? (resume.city ?? '')
      : resume.city ||
        [user?.city, user?.state, user?.country].filter(Boolean).join(', ') ||
        '';
    const skillsCategoryOrder = this.parseStringArray(
      (resume as any).skills_category_order,
    );

    // ── Experiences ──
    const experiencesHtml = (resume.experiences || [])
      .map((exp) => {
        const role = exp.job_role?.name || '';
        const company = exp.company_name || '';
        const dateRange = exp.is_current
          ? `${this.formatDate(exp.start_date)} - Present`
          : `${this.formatDate(exp.start_date)} - ${this.formatDate(exp.end_date)}`;
        return `
                <div class="experience-item">
                    <div class="experience-header">
                        <strong>${role}</strong>
                        <span class="company">${company}</span>
                    </div>
                    <div class="experience-dates">${dateRange}</div>
                    <div class="experience-description">${this.formatDescriptionToHtml(exp.description)}</div>
                </div>`.trim();
      })
      .join('\n');

    // ── Educations ──
    const educationsHtml = (resume.educations || [])
      .map((edu) => {
        const start = this.formatDate(edu.start_date);
        const end = this.formatDate(edu.end_date);
        // Avoid showing duplicate dates like "May 2026 - May 2026"
        const dateRange =
          start && end && start !== end
            ? `${start} - ${end}`
            : start || end || '';
        const fieldName = edu.field_of_study?.name || '';
        const schoolName = edu.school_name || '';
        const location = edu.location || '';
        // Avoid duplicating location if it's already part of the school name
        const locationAlreadyInSchool =
          location &&
          schoolName
            .toLowerCase()
            .includes(location.split(',')[0].trim().toLowerCase());
        const institutionDisplay =
          location && !locationAlreadyInSchool
            ? `${schoolName} · ${location}`
            : schoolName;
        return `
                <div class="education-item">
                    <div class="education-header">
                        <strong>${edu.degree || ''}</strong>
                        <span class="field">${fieldName}</span>
                    </div>
                    <div class="institution">${institutionDisplay}</div>
                    ${dateRange ? `<div class="education-dates">${dateRange}${edu.gpa ? ` · GPA: ${edu.gpa}` : ''}</div>` : edu.gpa ? `<div class="education-dates">GPA: ${edu.gpa}</div>` : ''}
                    ${edu.description ? `<div class="education-description">${this.formatDescriptionToHtml(edu.description)}</div>` : ''}
                </div>`.trim();
      })
      .join('\n');

    // ── Skills (grouped by category, matching frontend) ──
    let skillsHtml = '';
    if (resume.profile_skills && resume.profile_skills.length > 0) {
      const categoryMap = new Map<string, typeof resume.profile_skills>();
      resume.profile_skills.forEach((ps) => {
        const cat = ps.resume_category
          ? String(ps.resume_category).trim()
          : 'Skills';
        const actualCategory = cat === '' ? 'Skills' : cat;
        if (!categoryMap.has(actualCategory))
          categoryMap.set(actualCategory, []);
        categoryMap.get(actualCategory)!.push(ps);
      });

      const htmlFragments: string[] = [];
      // Check if the only category is the generic "Skills" (i.e. uncategorized)
      const isOnlyGenericCategory =
        categoryMap.size === 1 && categoryMap.has('Skills');

      const inferredOrder = Array.from(categoryMap.keys());
      const storedOrder = this.parseStringArray(
        (resume as any).skills_category_order,
      );
      const renderSkillOrderMap = this.parseSkillOrderMap(
        (resume as any).skills_category_order,
      );
      const normalizedStored = storedOrder.filter((cat) =>
        categoryMap.has(cat),
      );
      const orderedCategories =
        storedOrder.length > 0
          ? [
              ...normalizedStored,
              ...inferredOrder.filter((cat) => !normalizedStored.includes(cat)),
            ]
          : inferredOrder;

      for (const category of orderedCategories) {
        let groupedSkills = categoryMap.get(category);
        if (groupedSkills && renderSkillOrderMap[category]?.length) {
          const nameOrder = renderSkillOrderMap[category];
          groupedSkills = [...groupedSkills].sort((a, b) => {
            const ai = nameOrder.indexOf(a.skill?.name || '');
            const bi = nameOrder.indexOf(b.skill?.name || '');
            const aiEff = ai === -1 ? Number.MAX_SAFE_INTEGER : ai;
            const biEff = bi === -1 ? Number.MAX_SAFE_INTEGER : bi;
            if (aiEff !== biEff) return aiEff - biEff;
            return Number((a as any).id || 0) - Number((b as any).id || 0);
          });
        }
        if (!groupedSkills) continue;
        // Treat proficiency of 0 as no rating (AI sets 0 by default)
        const hasRatings = groupedSkills.some(
          (s) => s.proficiency != null && s.proficiency > 0,
        );

        if (hasRatings) {
          const ratedItems = groupedSkills
            .filter(
              (s) =>
                s.proficiency != null && s.proficiency > 0 && s.skill?.name,
            )
            .map(
              (s) => `
                            <div class="skill-item">
                                <span class="skill-name">${s.skill?.name || ''}</span>
                                <div class="skill-bar-container">
                                    <div class="skill-bar-fill" style="width: ${s.proficiency}%"></div>
                                </div>
                            </div>`,
            )
            .join('');

          const unrated = groupedSkills
            .filter(
              (s) =>
                (s.proficiency == null || s.proficiency === 0) && s.skill?.name,
            )
            .map((s) => s.skill?.name || '')
            .filter(Boolean);
          const unratedHtml =
            unrated.length > 0
              ? `<span class="skill-category-inline">${unrated.join(', ')}</span>`
              : '';

          if (ratedItems || unratedHtml) {
            htmlFragments.push(`
                            <div class="skill-category-group">
                                <div class="skill-category-title"><strong>${category}</strong></div>
                                ${ratedItems ? `<div class="skill-list has-bars">${ratedItems}</div>` : ''}
                                ${unratedHtml}
                            </div>`);
          }
        } else {
          const skillNames = groupedSkills
            .map((s) => s.skill?.name || '')
            .filter(Boolean)
            .join(', ');
          if (skillNames) {
            // If only generic "Skills" category, show comma-separated without label
            if (isOnlyGenericCategory) {
              htmlFragments.push(`
                            <div class="skill-category-group">
                                <span class="skill-category-inline">${skillNames}</span>
                            </div>`);
            } else {
              htmlFragments.push(`
                            <div class="skill-category-group">
                                <span class="skill-category-inline"><strong>${category}:</strong> ${skillNames}</span>
                            </div>`);
            }
          }
        }
      }
      skillsHtml = htmlFragments.join('\n');
    }

    // ── Projects ──
    const projectsHtml = (resume.projects || [])
      .map((proj) => {
        const dateRange = proj.start_date
          ? `${this.formatDate(proj.start_date)}${proj.end_date ? ` - ${this.formatDate(proj.end_date)}` : ''}`
          : '';
        return `
                <div class="project-item">
                    <div class="project-header">
                        <strong>${proj.title || ''}</strong>
                        ${proj.project_url ? `<a href="${proj.project_url}" class="project-link">${proj.project_url}</a>` : ''}
                    </div>
                    ${dateRange ? `<div class="project-dates">${dateRange}</div>` : ''}
                    <div class="project-description">${this.formatDescriptionToHtml(proj.description)}</div>
                </div>`.trim();
      })
      .join('\n');

    // ── Certifications ──
    const certificationsHtml = (resume.certifications || [])
      .map((cert) => {
        const dateInfo =
          cert.issue_date && cert.expiry_date
            ? `${this.formatDate(cert.issue_date)} - ${this.formatDate(cert.expiry_date)}`
            : cert.issue_date
              ? this.formatDate(cert.issue_date)
              : '';
        return `
                <div class="certification-item">
                    <div class="certification-header">
                        <strong>${cert.name || ''}</strong>
                    </div>
                    ${cert.issuer ? `<div class="certification-issuer">${cert.issuer}</div>` : ''}
                    ${dateInfo ? `<div class="certification-dates">${dateInfo}</div>` : ''}
                    ${cert.credential_id ? `<div class="credential-id">Credential ID: ${cert.credential_id}</div>` : ''}
                    ${cert.credential_url ? `<a href="${cert.credential_url}" class="credential-link">View Credential</a>` : ''}
                </div>`.trim();
      })
      .join('\n');

    // ── Publications ──
    const publicationsHtml = (resume.publications || [])
      .map((pub) =>
        `
                <div class="publication-item">
                    <div class="publication-header"><strong>${pub.title || ''}</strong></div>
                    ${pub.journal ? `<div class="publication-publisher">${pub.journal}</div>` : ''}
                    ${pub.issue_date ? `<div class="publication-date">${this.formatDate(pub.issue_date)}</div>` : ''}
                    ${pub.url ? `<a class="publication-link" href="${pub.url}">${pub.url}</a>` : ''}
                    ${pub.abstract ? `<div class="publication-description">${this.formatDescriptionToHtml(pub.abstract)}</div>` : ''}
                </div>`.trim(),
      )
      .join('\n');

    return {
      full_name: fullName,
      first_name: firstName,
      last_name: lastName,
      headline: resume.headline || '',
      email,
      phone,
      linkedin,
      github,
      website,
      address,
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
    if (isNaN(d.getTime())) return '';
    // Treat sentinel "no date" markers as empty (Jan 2020 for projects, Jan 1970 for certifications)
    if (
      d.getUTCFullYear() === 2020 &&
      d.getUTCMonth() === 0 &&
      d.getUTCDate() === 1
    )
      return '';
    if (
      d.getUTCFullYear() === 1970 &&
      d.getUTCMonth() === 0 &&
      d.getUTCDate() === 1
    )
      return '';
    // Use UTC-based extraction so the displayed month/year is never shifted
    // by the server's local timezone.
    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${monthNames[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  /**
   * Check if a date is a sentinel/placeholder value (not a real user date)
   */
  private isSentinelDate(date: Date | string | null | undefined): boolean {
    if (!date) return false;
    const d = new Date(date);
    if (isNaN(d.getTime())) return false;
    // Jan 1, 2020 = project placeholder
    if (
      d.getUTCFullYear() === 2020 &&
      d.getUTCMonth() === 0 &&
      d.getUTCDate() === 1
    )
      return true;
    // Jan 1, 1970 = certification placeholder
    if (
      d.getUTCFullYear() === 1970 &&
      d.getUTCMonth() === 0 &&
      d.getUTCDate() === 1
    )
      return true;
    return false;
  }

  /**
   * Convert plain-text description (with bullet lines) to HTML.
   * Matches the frontend formatDescriptionToHtml logic.
   */
  private formatDescriptionToHtml(text: string | null | undefined): string {
    if (!text) return '';
    const lines = text.split('\n');
    let html = '';
    let inList = false;

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        if (inList) {
          html += '</ul>\n';
          inList = false;
        }
        // Empty line: ignore if in a list to keep consecutive bullets together.
        // If outside a list, add a break to preserve paragraph spacing.
        if (!inList) {
          html += '<br/>\n';
        }
        return;
      }
      const isBullet = /^[\u2022\-\*]\s+(.*)$/.exec(trimmed);
      if (isBullet) {
        if (!inList) {
          html += '<ul class="description-list">\n';
          inList = true;
        }
        html += `  <li>${isBullet[1]}</li>\n`;
      } else {
        if (inList) {
          html += '</ul>\n';
          inList = false;
        }
        html += `<p>${trimmed}</p>\n`;
      }
    });
    if (inList) html += '</ul>\n';
    return html;
  }

  // NOTE: injectMissingSections() and cleanupRenderedHtml() have been removed.
  // Section injection and cleanup are now handled by the shared renderer
  // (see shared-renderer.ts renderForDownload). Task 3.4 wires up downloadPDF/downloadDOCX.

  /**
   * Build structured ResumeContent from a Resume entity.
   * The shared renderer consumes this shape (arrays of typed objects)
   * rather than the pre-rendered HTML strings of ResumeRenderData.
   */
  private buildResumeContent(resume: Resume): ResumeContent {
    const user = resume.user;

    // For optimized resumes (origin = 'ai_generated'), never fall back to user database details
    const isOptimized = resume.resume_origin === 'ai_generated';
    const firstName = isOptimized
      ? (resume.first_name ?? '')
      : resume.first_name || user?.first_name || '';
    const lastName = isOptimized
      ? (resume.last_name ?? '')
      : resume.last_name || user?.last_name || '';
    const phone = isOptimized
      ? (resume.mobile_no ?? '')
      : resume.mobile_no || user?.contact_number || '';
    const email = isOptimized
      ? (resume.email ?? '')
      : resume.email || user?.email || '';
    const linkedin = isOptimized
      ? (resume.linkedin_url ?? '')
      : resume.linkedin_url || user?.linkedin_url || '';
    const github = isOptimized
      ? (resume.github_url ?? '')
      : resume.github_url || user?.github_url || '';
    const website = isOptimized
      ? (resume.website_url ?? '')
      : resume.website_url || user?.website_url || '';
    const address = isOptimized
      ? (resume.city ?? '')
      : resume.city ||
        [user?.city, user?.state, user?.country].filter(Boolean).join(', ') ||
        '';
    const skillsCategoryOrder = this.parseStringArray(
      (resume as any).skills_category_order,
    );
    const skillOrderMap = this.parseSkillOrderMap(
      (resume as any).skills_category_order,
    );

    const sortedExperiences = [...(resume.experiences || [])].sort((a, b) => {
      // For ALL templates: sort by updated_on ascending.
      // Experiences are saved with sequential updated_on = Date.now() + i * 10
      // so updated_on ascending matches the user's arranged order in the editor.
      // The frontend sorts by is_current/start_date at load time, and
      // user drag-and-drop reordering is preserved through the sequential timestamps.
      const aTime = a.updated_on ? new Date(a.updated_on).getTime() : 0;
      const bTime = b.updated_on ? new Date(b.updated_on).getTime() : 0;
      return aTime - bTime;
    });
    const sortedCertifications = [...(resume.certifications || [])].sort(
      (a, b) => {
        // For ALL templates: sort by updated_on ascending to match editor order.
        const aTime = a.updated_on ? new Date(a.updated_on).getTime() : 0;
        const bTime = b.updated_on ? new Date(b.updated_on).getTime() : 0;
        return aTime - bTime;
      },
    );

    const sortedEducations = [...(resume.educations || [])].sort((a, b) => {
      // For ALL templates: sort by updated_on ascending.
      // Educations are saved with sequential updated_on = Date.now() + i * 10
      // so updated_on ascending matches the user's entered order in the editor.
      // This ensures the download order matches the preview order.
      const aTime = a.updated_on
        ? new Date(a.updated_on).getTime()
        : Number(a.id || 0);
      const bTime = b.updated_on
        ? new Date(b.updated_on).getTime()
        : Number(b.id || 0);
      return aTime - bTime;
    });

    const sortedProjects = [...(resume.projects || [])].sort((a, b) => {
      // For ALL templates: sort by updated_on ascending to match editor order.
      const aTime = a.updated_on ? new Date(a.updated_on).getTime() : 0;
      const bTime = b.updated_on ? new Date(b.updated_on).getTime() : 0;
      return aTime - bTime;
    });

    const sortedPublications = [...(resume.publications || [])].sort((a, b) => {
      // For ALL templates: sort by updated_on ascending to match editor order.
      const aTime = a.updated_on ? new Date(a.updated_on).getTime() : 0;
      const bTime = b.updated_on ? new Date(b.updated_on).getTime() : 0;
      return aTime - bTime;
    });

    return {
      personal_info: {
        first_name: firstName,
        last_name: lastName,
        headline: resume.headline || '',
        phone,
        email,
        linkedin,
        github,
        website,
        address,
      },
      summary: resume.about || '',
      experiences: sortedExperiences.map((exp) => ({
        id: Number(exp.id),
        company: exp.company_name || '',
        role: exp.job_role?.name || '',
        start_date: exp.start_date
          ? new Date(exp.start_date).toISOString()
          : '',
        end_date: exp.end_date ? new Date(exp.end_date).toISOString() : '',
        is_current: exp.is_current || false,
        description: exp.description || '',
      })),
      educations: sortedEducations.map((edu) => ({
        id: Number(edu.id),
        institution: edu.school_name || '',
        degree: edu.degree || '',
        field_of_study: edu.field_of_study?.name || '',
        start_date: edu.start_date
          ? new Date(edu.start_date).toISOString()
          : '',
        end_date: edu.end_date ? new Date(edu.end_date).toISOString() : '',
        gpa: edu.gpa != null ? String(edu.gpa) : undefined,
        location: edu.location || undefined,
        description: edu.description || '',
      })),
      skills: (resume.profile_skills || [])
        .filter((ps) => ps.skill?.name)
        .sort((a, b) => {
          // Primary sort: respect the user's drag-and-drop category order.
          const aCategory = (a.resume_category || '').trim() || 'Skills';
          const bCategory = (b.resume_category || '').trim() || 'Skills';
          const aCatIdx = skillsCategoryOrder.indexOf(aCategory);
          const bCatIdx = skillsCategoryOrder.indexOf(bCategory);
          const aEffIdx = aCatIdx === -1 ? Infinity : aCatIdx;
          const bEffIdx = bCatIdx === -1 ? Infinity : bCatIdx;

          if (aEffIdx !== bEffIdx) return aEffIdx - bEffIdx;

          // Secondary sort: preserve exact within-category order encoded in skills_category_order.
          const catOrder = skillOrderMap[aCategory] || [];
          const aSkillIdx = catOrder.indexOf(a.skill?.name || '');
          const bSkillIdx = catOrder.indexOf(b.skill?.name || '');
          const aEffSkillIdx =
            aSkillIdx === -1 ? Number.MAX_SAFE_INTEGER : aSkillIdx;
          const bEffSkillIdx =
            bSkillIdx === -1 ? Number.MAX_SAFE_INTEGER : bSkillIdx;

          if (aEffSkillIdx !== bEffSkillIdx) {
            return aEffSkillIdx - bEffSkillIdx;
          }

          // Fallback to stable ID sort to prevent random swapping for unmapped skills
          return Number((a as any).id || 0) - Number((b as any).id || 0);
        })
        .map((ps) => ({
          name: ps.skill?.name || '',
          category: ps.resume_category || undefined,
          rating:
            ps.proficiency != null && ps.proficiency > 0
              ? ps.proficiency
              : undefined,
        })),
      skills_category_order:
        skillsCategoryOrder.length > 0 ? skillsCategoryOrder : undefined,
      projects: sortedProjects.map((proj) => ({
        id: Number(proj.id),
        name: proj.title || '',
        description: proj.description || '',
        url: proj.project_url || '',
        start_date:
          proj.start_date && !this.isSentinelDate(proj.start_date)
            ? new Date(proj.start_date).toISOString()
            : '',
        end_date:
          proj.end_date && !this.isSentinelDate(proj.end_date)
            ? new Date(proj.end_date).toISOString()
            : '',
      })),
      certifications: sortedCertifications.map((cert) => ({
        id: Number(cert.id),
        name: cert.name || '',
        issuer: cert.issuer || '',
        issue_date:
          cert.issue_date && !this.isSentinelDate(cert.issue_date)
            ? new Date(cert.issue_date).toISOString()
            : '',
        expiry_date:
          cert.expiry_date && !this.isSentinelDate(cert.expiry_date)
            ? new Date(cert.expiry_date).toISOString()
            : '',
        credential_id: cert.credential_id || '',
        credential_url: cert.credential_url || '',
        description: cert.description || '',
      })),
      publications: sortedPublications.map((pub) => ({
        id: Number(pub.id),
        title: pub.title || '',
        publisher: pub.journal || '',
        publication_date: pub.issue_date
          ? new Date(pub.issue_date).toISOString()
          : '',
        url: pub.url || '',
        description: pub.abstract || '',
      })),
    };
  }

  /**
   * Download resume as PDF
   */
  async downloadPDF(
    userId: number,
    resumeId: number,
    templateId?: number,
    font?: string,
    sectionOrder?: string[],
    hiddenSections?: string[],
  ): Promise<Buffer> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(`Generating PDF download for resume ${resumeId}`);

    // Get template ID
    const resolvedTemplateId =
      templateId || this.getTemplateIdFromResume(resume);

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

    // Build structured resume content and render via shared renderer
    const resumeContent = this.buildResumeContent(resume);
    // If no sectionOrder provided (or empty), derive it from the template HTML
    // so sections always render in the correct template-defined order.
    const effectiveSectionOrder =
      sectionOrder && sectionOrder.length > 0
        ? sectionOrder
        : extractTemplateSectionOrder(template.htmlCode);
    const renderedHTML = renderForDownload(
      template.htmlCode,
      resumeContent,
      effectiveSectionOrder,
      hiddenSections || [],
      font,
      template.id,
    );

    // Generate PDF
    const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.pdf`;
    const pdfBuffer = await this.downloadService.generatePDF(
      renderedHTML,
      filename,
      font,
    );

    // Mark resume as completed
    resume.status = 'completed';
    await this.resumeRepo.save(resume);

    return pdfBuffer;
  }

  /**
   * Download resume as DOCX
   */
  async downloadDOCX(
    userId: number,
    resumeId: number,
    templateId?: number,
    font?: string,
    sectionOrder?: string[],
    hiddenSections?: string[],
  ): Promise<Buffer> {
    const resume = await this.getResumeById(userId, resumeId);

    this.logger.log(`Generating DOCX download for resume ${resumeId}`);

    // Get template ID
    const resolvedTemplateId =
      templateId || this.getTemplateIdFromResume(resume);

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

    // Build structured resume content and render via shared renderer
    const resumeContent = this.buildResumeContent(resume);
    // If no sectionOrder provided (or empty), derive it from the template HTML
    const effectiveSectionOrder =
      sectionOrder && sectionOrder.length > 0
        ? sectionOrder
        : extractTemplateSectionOrder(template.htmlCode);
    const renderedHTML = renderForDownload(
      template.htmlCode,
      resumeContent,
      effectiveSectionOrder,
      hiddenSections || [],
      font,
      template.id,
    );

    // Generate DOCX
    const filename = `Resume_${resume.headline || 'Untitled'}_${resumeId}.docx`;
    const docxBuffer = await this.downloadService.generateDOCX(
      renderedHTML,
      filename,
      font,
    );

    // Mark resume as completed
    resume.status = 'completed';
    await this.resumeRepo.save(resume);

    return docxBuffer;
  }

  /**
   * Set a resume as the default for a user.
   * Unsets any previously default resume first, ensuring only one default at a time.
   * Syncs the resume's about text to cp.users.about so the profile page reflects it.
   */
  async setDefaultResume(userId: number, resumeId: number): Promise<Resume> {
    const resume = await this.getResumeById(userId, resumeId);

    const isSystemGenerated = this.isSystemGeneratedResume(resume);
    if (isSystemGenerated && !this.isSystemResumeEligibleForDefault(resume)) {
      throw new BadRequestException(
        `Resume should be completed at least ${ResumeBuilderService.MIN_SYSTEM_RESUME_COMPLETENESS_FOR_DEFAULT}% before setting it as default.`,
      );
    }

    // If a system-generated resume is now eligible and selected as default,
    // move it out of draft state to keep status aligned with policy.
    if (
      isSystemGenerated &&
      String(resume.status || '').toLowerCase() === 'draft'
    ) {
      resume.status = 'completed';
    }

    this.logger.log(`Setting resume ${resumeId} as default for user ${userId}`);

    // Unset all other defaults for this user (transactional)
    await this.resumeRepo
      .createQueryBuilder()
      .update(Resume)
      .set({ is_default: false })
      .where('user_id = :userId AND id != :resumeId', { userId, resumeId })
      .execute();

    // Set the selected resume as default
    resume.is_default = true;
    await this.resumeRepo.save(resume);

    // Always sync selected resume about to cp.users.about so profile page
    // does not keep stale content from a previously default resume.
    await this.userRepo.update(userId, { about: resume.about ?? null });

    // Return the resume with full relations
    return this.getResumeById(userId, resumeId);
  }
}
