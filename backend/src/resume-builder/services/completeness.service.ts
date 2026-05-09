import { Injectable } from '@nestjs/common';
import { Resume } from '../../profile/entities/resume.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { extractTemplateSectionOrder } from './shared-renderer';

/**
 * Interface representing the sections used for completeness calculation
 */
export interface CompletenessInput {
    personalInfo?: {
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
    };
    summary?: string;
    experienceCount: number;
    educationCount: number;
    skillsCount: number;
    projectsCount?: number;
    certificationsCount?: number;
    publicationsCount?: number;
}

/**
 * Service for calculating resume completeness percentage.
 * 
 * Completeness is calculated based on the sections supported by the selected template.
 * Each section has equal weight, so if a template has 3 sections, each is worth 33.33%.
 * 
 * Default sections (when no template is specified):
 * - Personal Info (20%): Required fields present (firstName, lastName, email, phone)
 * - Summary (20%): Non-empty string
 * - Experience (20%): At least 1 entry
 * - Education (20%): At least 1 entry
 * - Skills (20%): At least 1 skill
 * 
 * Template-based calculation:
 * - Only counts sections that the template supports
 * - Each supported section has equal weight (100% / number of supported sections)
 */
@Injectable()
export class CompletenessService {
    private readonly DEFAULT_SECTION_WEIGHT = 20;
    private readonly DEFAULT_TOTAL_SECTIONS = 5;

    constructor(
        @InjectRepository(ResumeTemplate)
        private templateRepo: Repository<ResumeTemplate>,
    ) { }

    /**
     * Calculate completeness percentage from a CompletenessInput object
     * @param input The input containing section data
     * @param templateSections Optional array of sections supported by the template
     * @returns Completeness percentage (0-100)
     */
    calculateFromInput(input: CompletenessInput, templateSections?: string[]): number {
        // If no template sections provided, use default calculation
        if (!templateSections || templateSections.length === 0) {
            return this.calculateDefaultCompleteness(input);
        }

        // Calculate based on template sections
        return this.calculateTemplateBasedCompleteness(input, templateSections);
    }

    /**
     * Calculate completeness using default 5-section model (20% each)
     */
    private calculateDefaultCompleteness(input: CompletenessInput): number {
        let filledSections = 0;

        if (this.isPersonalInfoFilled(input.personalInfo)) filledSections++;
        if (this.isSummaryFilled(input.summary)) filledSections++;
        if (this.hasExperience(input.experienceCount)) filledSections++;
        if (this.hasEducation(input.educationCount)) filledSections++;
        if (this.hasSkills(input.skillsCount)) filledSections++;

        return filledSections * this.DEFAULT_SECTION_WEIGHT;
    }

    /**
     * Calculate completeness based on template's supported sections
     */
    private calculateTemplateBasedCompleteness(input: CompletenessInput, templateSections: string[]): number {
        const sectionChecks: Record<string, boolean> = {
            'summary': this.isSummaryFilled(input.summary),
            'experiences': this.hasExperience(input.experienceCount),
            'educations': this.hasEducation(input.educationCount),
            'skills': this.hasSkills(input.skillsCount),
            'projects': this.hasProjects(input.projectsCount || 0),
            'certifications': this.hasCertifications(input.certificationsCount || 0),
            'publications': this.hasPublications(input.publicationsCount || 0),
        };

        // Always include personal info if it's in the template sections or if template has any sections
        const includePersonalInfo = templateSections.length > 0;

        // Count filled sections that are supported by the template
        let filledCount = 0;
        let totalCount = 0;

        // Personal info is always counted if template has sections
        if (includePersonalInfo) {
            totalCount++;
            if (this.isPersonalInfoFilled(input.personalInfo)) {
                filledCount++;
            }
        }

        // Count other sections
        for (const section of templateSections) {
            if (sectionChecks[section] !== undefined) {
                totalCount++;
                if (sectionChecks[section]) {
                    filledCount++;
                }
            }
        }

        // Calculate percentage based on filled vs total
        if (totalCount === 0) return 0;
        return Math.round((filledCount / totalCount) * 100);
    }

    /**
     * Calculate completeness percentage from a Resume entity
     * @param resume The resume entity with relations loaded
     * @returns Completeness percentage (0-100)
     */
    async calculateFromResume(resume: Resume): Promise<number> {
        const user = resume.user;

        const input: CompletenessInput = {
            personalInfo: user ? {
                firstName: user.first_name,
                lastName: user.last_name,
                email: user.email,
                phone: user.contact_number,
            } : undefined,
            summary: resume.about,
            experienceCount: resume.experiences?.length || 0,
            educationCount: resume.educations?.length || 0,
            skillsCount: resume.profile_skills?.length || 0,
            projectsCount: resume.projects?.length || 0,
            certificationsCount: resume.certifications?.length || 0,
            publicationsCount: resume.publications?.length || 0,
        };

        // Get template sections if template is assigned
        let templateSections: string[] | undefined;
        if (resume.template_id) {
            const template = await this.templateRepo.findOne({
                where: { id: resume.template_id },
            });
            if (template && template.htmlCode) {
                templateSections = extractTemplateSectionOrder(template.htmlCode);
            }
        }

        return this.calculateFromInput(input, templateSections);
    }

    /**
     * Check if Personal Info section is filled
     * Required fields: firstName, lastName, email, phone
     */
    isPersonalInfoFilled(personalInfo?: CompletenessInput['personalInfo']): boolean {
        if (!personalInfo) return false;

        const { firstName, lastName, email, phone } = personalInfo;

        return Boolean(
            firstName && firstName.trim() &&
            lastName && lastName.trim() &&
            email && email.trim() &&
            phone && phone.trim()
        );
    }

    /**
     * Check if Summary section is filled (non-empty string)
     */
    isSummaryFilled(summary?: string): boolean {
        return Boolean(summary && summary.trim());
    }

    /**
     * Check if Experience section is filled (at least 1 entry)
     */
    hasExperience(count: number): boolean {
        return count >= 1;
    }

    /**
     * Check if Education section is filled (at least 1 entry)
     */
    hasEducation(count: number): boolean {
        return count >= 1;
    }

    /**
     * Check if Skills section is filled (at least 1 skill)
     */
    hasSkills(count: number): boolean {
        return count >= 1;
    }

    /**
     * Check if Projects section is filled (at least 1 entry)
     */
    hasProjects(count: number): boolean {
        return count >= 1;
    }

    /**
     * Check if Certifications section is filled (at least 1 entry)
     */
    hasCertifications(count: number): boolean {
        return count >= 1;
    }

    /**
     * Check if Publications section is filled (at least 1 entry)
     */
    hasPublications(count: number): boolean {
        return count >= 1;
    }

    /**
     * Get detailed breakdown of which sections are filled
     * @param input The input containing section data
     * @param templateSections Optional array of sections supported by the template
     * @returns Object with boolean flags for each section
     */
    getSectionBreakdown(input: CompletenessInput, templateSections?: string[]): {
        personalInfoFilled: boolean;
        summaryFilled: boolean;
        experienceFilled: boolean;
        educationFilled: boolean;
        skillsFilled: boolean;
        projectsFilled: boolean;
        certificationsFilled: boolean;
        publicationsFilled: boolean;
        filledCount: number;
        totalSections: number;
        percentage: number;
    } {
        const personalInfoFilled = this.isPersonalInfoFilled(input.personalInfo);
        const summaryFilled = this.isSummaryFilled(input.summary);
        const experienceFilled = this.hasExperience(input.experienceCount);
        const educationFilled = this.hasEducation(input.educationCount);
        const skillsFilled = this.hasSkills(input.skillsCount);
        const projectsFilled = this.hasProjects(input.projectsCount || 0);
        const certificationsFilled = this.hasCertifications(input.certificationsCount || 0);
        const publicationsFilled = this.hasPublications(input.publicationsCount || 0);

        let filledCount = 0;
        let totalSections = 0;

        if (!templateSections || templateSections.length === 0) {
            // Default calculation
            totalSections = this.DEFAULT_TOTAL_SECTIONS;
            filledCount = [
                personalInfoFilled,
                summaryFilled,
                experienceFilled,
                educationFilled,
                skillsFilled,
            ].filter(Boolean).length;
        } else {
            // Template-based calculation
            const sectionChecks: Record<string, boolean> = {
                'summary': summaryFilled,
                'experiences': experienceFilled,
                'educations': educationFilled,
                'skills': skillsFilled,
                'projects': projectsFilled,
                'certifications': certificationsFilled,
                'publications': publicationsFilled,
            };

            // Always count personal info
            totalSections = 1;
            if (personalInfoFilled) filledCount = 1;

            // Count template sections
            for (const section of templateSections) {
                if (sectionChecks[section] !== undefined) {
                    totalSections++;
                    if (sectionChecks[section]) filledCount++;
                }
            }
        }

        return {
            personalInfoFilled,
            summaryFilled,
            experienceFilled,
            educationFilled,
            skillsFilled,
            projectsFilled,
            certificationsFilled,
            publicationsFilled,
            filledCount,
            totalSections,
            percentage: totalSections > 0 ? Math.round((filledCount / totalSections) * 100) : 0,
        };
    }
}
