import { Injectable } from '@nestjs/common';
import { Resume } from '../../profile/entities/resume.entity';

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
}

/**
 * Service for calculating resume completeness percentage.
 * 
 * Completeness is calculated as 20% per filled section:
 * - Personal Info (20%): Required fields present (firstName, lastName, email, phone)
 * - Summary (20%): Non-empty string
 * - Experience (20%): At least 1 entry
 * - Education (20%): At least 1 entry
 * - Skills (20%): At least 1 skill
 * 
 * Total: 100% when all 5 sections are filled
 */
@Injectable()
export class CompletenessService {
    private readonly SECTION_WEIGHT = 20;
    private readonly TOTAL_SECTIONS = 5;

    /**
     * Calculate completeness percentage from a CompletenessInput object
     * @param input The input containing section data
     * @returns Completeness percentage (0-100)
     */
    calculateFromInput(input: CompletenessInput): number {
        let filledSections = 0;

        // Check Personal Info (required fields: firstName, lastName, email, phone)
        if (this.isPersonalInfoFilled(input.personalInfo)) {
            filledSections++;
        }

        // Check Summary (non-empty string)
        if (this.isSummaryFilled(input.summary)) {
            filledSections++;
        }

        // Check Experience (at least 1 entry)
        if (this.hasExperience(input.experienceCount)) {
            filledSections++;
        }

        // Check Education (at least 1 entry)
        if (this.hasEducation(input.educationCount)) {
            filledSections++;
        }

        // Check Skills (at least 1 skill)
        if (this.hasSkills(input.skillsCount)) {
            filledSections++;
        }

        return filledSections * this.SECTION_WEIGHT;
    }

    /**
     * Calculate completeness percentage from a Resume entity
     * @param resume The resume entity with relations loaded
     * @returns Completeness percentage (0-100)
     */
    calculateFromResume(resume: Resume): number {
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
        };

        return this.calculateFromInput(input);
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
     * Get detailed breakdown of which sections are filled
     * @param input The input containing section data
     * @returns Object with boolean flags for each section
     */
    getSectionBreakdown(input: CompletenessInput): {
        personalInfoFilled: boolean;
        summaryFilled: boolean;
        experienceFilled: boolean;
        educationFilled: boolean;
        skillsFilled: boolean;
        filledCount: number;
        totalSections: number;
        percentage: number;
    } {
        const personalInfoFilled = this.isPersonalInfoFilled(input.personalInfo);
        const summaryFilled = this.isSummaryFilled(input.summary);
        const experienceFilled = this.hasExperience(input.experienceCount);
        const educationFilled = this.hasEducation(input.educationCount);
        const skillsFilled = this.hasSkills(input.skillsCount);

        const filledCount = [
            personalInfoFilled,
            summaryFilled,
            experienceFilled,
            educationFilled,
            skillsFilled,
        ].filter(Boolean).length;

        return {
            personalInfoFilled,
            summaryFilled,
            experienceFilled,
            educationFilled,
            skillsFilled,
            filledCount,
            totalSections: this.TOTAL_SECTIONS,
            percentage: filledCount * this.SECTION_WEIGHT,
        };
    }
}
