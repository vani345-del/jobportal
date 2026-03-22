import { useMemo } from 'react';
import type { ResumeContent } from '../types';

interface CompletenessResult {
    percentage: number;
    sections: {
        personalInfo: boolean;
        mobile: boolean;
        linkedin: boolean;
        summary: boolean;
        experience: boolean;
        education: boolean;
        skills: boolean;
        certification: boolean;
    };
}

/**
 * Hook for calculating resume completeness percentage.
 * Weighted model (100% total):
 * - Core personal info (first name, last name, email): 10%
 * - Mobile number: 10%
 * - LinkedIn: 10%
 * - Summary: 20%
 * - Experience: 20%
 * - Education: 10%
 * - Skills: 10%
 * - Certifications: 10%
 */
export const useCompletenessCalculator = (content: ResumeContent | null): CompletenessResult => {
    return useMemo(() => {
        if (!content) {
            return {
                percentage: 0,
                sections: {
                    personalInfo: false,
                    mobile: false,
                    linkedin: false,
                    summary: false,
                    experience: false,
                    education: false,
                    skills: false,
                    certification: false,
                },
            };
        }

        const sections = {
            // Core personal info excludes phone/linkedin so they can have independent weights.
            personalInfo: Boolean(
                content.personal_info?.first_name &&
                content.personal_info?.last_name &&
                content.personal_info?.email
            ),
            mobile: Boolean(content.personal_info?.phone && content.personal_info.phone.trim().length > 0),
            linkedin: Boolean(content.personal_info?.linkedin && content.personal_info.linkedin.trim().length > 0),
            // Summary is filled if non-empty
            summary: Boolean(content.summary && content.summary.trim().length > 0),
            // Experience is filled if at least 1 entry exists
            experience: Boolean(content.experiences && content.experiences.length > 0),
            // Education is filled if at least 1 entry exists
            education: Boolean(content.educations && content.educations.length > 0),
            // Skills is filled if at least 1 skill exists
            skills: Boolean(content.skills && content.skills.length > 0),
            // Certifications is filled if at least 1 certification exists
            certification: Boolean(content.certifications && content.certifications.length > 0),
        };

        const percentage =
            (sections.personalInfo ? 10 : 0) +
            (sections.mobile ? 10 : 0) +
            (sections.linkedin ? 10 : 0) +
            (sections.summary ? 20 : 0) +
            (sections.experience ? 20 : 0) +
            (sections.education ? 10 : 0) +
            (sections.skills ? 10 : 0) +
            (sections.certification ? 10 : 0);

        return { percentage, sections };
    }, [content]);
};
