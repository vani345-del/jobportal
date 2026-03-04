import { useMemo } from 'react';
import type { ResumeContent } from '../types';

interface CompletenessResult {
    percentage: number;
    sections: {
        personalInfo: boolean;
        summary: boolean;
        experience: boolean;
        education: boolean;
        skills: boolean;
    };
}

/**
 * Hook for calculating resume completeness percentage.
 * Each major section contributes 20% to the total (5 sections = 100%).
 */
export const useCompletenessCalculator = (content: ResumeContent | null): CompletenessResult => {
    return useMemo(() => {
        if (!content) {
            return {
                percentage: 0,
                sections: {
                    personalInfo: false,
                    summary: false,
                    experience: false,
                    education: false,
                    skills: false,
                },
            };
        }

        const sections = {
            // Personal Info is filled if required fields are present
            personalInfo: Boolean(
                content.personal_info?.first_name &&
                content.personal_info?.last_name &&
                content.personal_info?.email &&
                content.personal_info?.phone
            ),
            // Summary is filled if non-empty
            summary: Boolean(content.summary && content.summary.trim().length > 0),
            // Experience is filled if at least 1 entry exists
            experience: Boolean(content.experiences && content.experiences.length > 0),
            // Education is filled if at least 1 entry exists
            education: Boolean(content.educations && content.educations.length > 0),
            // Skills is filled if at least 1 skill exists
            skills: Boolean(content.skills && content.skills.length > 0),
        };

        const filledCount = Object.values(sections).filter(Boolean).length;
        const percentage = filledCount * 20;

        return { percentage, sections };
    }, [content]);
};
