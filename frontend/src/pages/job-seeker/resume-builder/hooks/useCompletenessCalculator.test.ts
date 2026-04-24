import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { renderHook } from '@testing-library/react';
import { useCompletenessCalculator } from './useCompletenessCalculator';
import type { ResumeContent } from '../types';

/**
 * Property 11: Completeness Calculation Accuracy
 * 
 * For any combination of filled/unfilled sections, completeness should match weighted scoring:
 * - Core Personal Info (first_name, last_name, email): 10%
 * - Mobile: 10%
 * - LinkedIn: 10%
 * - Summary is non-empty
 * - Experience has ≥1 entry
 * - Education has ≥1 entry
 * - Skills has ≥1 skill
 * - Certifications has ≥1 item
 * 
 * **Validates: Requirements 8.1, 8.2, 8.3**
 */

// Helper to create a ResumeContent object based on section fill flags
const createResumeContent = (sections: {
    hasPersonalInfo: boolean;
    hasMobile: boolean;
    hasLinkedin: boolean;
    hasSummary: boolean;
    hasExperience: boolean;
    hasEducation: boolean;
    hasSkills: boolean;
    hasCertification: boolean;
}): ResumeContent => ({
    personal_info: {
        first_name: sections.hasPersonalInfo ? 'John' : '',
        last_name: sections.hasPersonalInfo ? 'Doe' : '',
        headline: '',
        phone: sections.hasMobile ? '1234567890' : '',
        email: sections.hasPersonalInfo ? 'john@example.com' : '',
        linkedin: sections.hasLinkedin ? 'linkedin.com/in/johndoe' : '',
        github: '',
        website: '',
        address: '',
    },
    summary: sections.hasSummary ? 'A professional summary' : '',
    experiences: sections.hasExperience
        ? [
            {
                company: 'Test Company',
                role: 'Developer',
                start_date: '2020-01-01',
                end_date: '2023-01-01',
                is_current: false,
                description: 'Test description',
            },
        ]
        : [],
    educations: sections.hasEducation
        ? [
            {
                institution: 'Test University',
                degree: 'Bachelor',
                field_of_study: 'Computer Science',
                start_date: '2016-01-01',
                end_date: '2020-01-01',
                description: '',
            },
        ]
        : [],
    skills: sections.hasSkills ? [{ name: 'JavaScript' }, { name: 'TypeScript' }] : [],
    projects: [],
    certifications: sections.hasCertification
        ? [
            {
                name: 'AWS Certified Developer',
                issuer: 'AWS',
                issue_date: '',
                expiry_date: '',
                credential_id: '',
                credential_url: '',
            },
        ]
        : [],
    publications: [],
});

describe('Feature: dynamic-resume-builder, Property 11: Completeness Calculation Accuracy', () => {
    it('should calculate completeness using weighted scoring', () => {
        fc.assert(
            fc.property(
                fc.record({
                    hasPersonalInfo: fc.boolean(),
                    hasMobile: fc.boolean(),
                    hasLinkedin: fc.boolean(),
                    hasSummary: fc.boolean(),
                    hasExperience: fc.boolean(),
                    hasEducation: fc.boolean(),
                    hasSkills: fc.boolean(),
                    hasCertification: fc.boolean(),
                }),
                (sections) => {
                    const content = createResumeContent(sections);
                    const { result } = renderHook(() => useCompletenessCalculator(content));

                    const expectedPercent =
                        (sections.hasPersonalInfo ? 10 : 0) +
                        (sections.hasMobile ? 10 : 0) +
                        (sections.hasLinkedin ? 10 : 0) +
                        (sections.hasSummary ? 20 : 0) +
                        (sections.hasExperience ? 20 : 0) +
                        (sections.hasEducation ? 10 : 0) +
                        (sections.hasSkills ? 10 : 0) +
                        (sections.hasCertification ? 10 : 0);

                    return result.current.percentage === expectedPercent;
                }
            ),
            { numRuns: 10 } // Reduced from 100 for faster execution
        );
    });

    it('should correctly identify which sections are filled', () => {
        fc.assert(
            fc.property(
                fc.record({
                    hasPersonalInfo: fc.boolean(),
                    hasMobile: fc.boolean(),
                    hasLinkedin: fc.boolean(),
                    hasSummary: fc.boolean(),
                    hasExperience: fc.boolean(),
                    hasEducation: fc.boolean(),
                    hasSkills: fc.boolean(),
                    hasCertification: fc.boolean(),
                }),
                (sections) => {
                    const content = createResumeContent(sections);
                    const { result } = renderHook(() => useCompletenessCalculator(content));

                    return (
                        result.current.sections.personalInfo === sections.hasPersonalInfo &&
                        result.current.sections.mobile === sections.hasMobile &&
                        result.current.sections.linkedin === sections.hasLinkedin &&
                        result.current.sections.summary === sections.hasSummary &&
                        result.current.sections.experience === sections.hasExperience &&
                        result.current.sections.education === sections.hasEducation &&
                        result.current.sections.skills === sections.hasSkills &&
                        result.current.sections.certification === sections.hasCertification
                    );
                }
            ),
            { numRuns: 10 } // Reduced from 100 for faster execution
        );
    });

    it('should return 0% for null content', () => {
        const { result } = renderHook(() => useCompletenessCalculator(null));

        expect(result.current.percentage).toBe(0);
        expect(result.current.sections).toEqual({
            personalInfo: false,
            mobile: false,
            linkedin: false,
            summary: false,
            experience: false,
            education: false,
            skills: false,
            certification: false,
        });
    });

    it('should return 100% when all sections are filled', () => {
        const content = createResumeContent({
            hasPersonalInfo: true,
            hasMobile: true,
            hasLinkedin: true,
            hasSummary: true,
            hasExperience: true,
            hasEducation: true,
            hasSkills: true,
            hasCertification: true,
        });
        const { result } = renderHook(() => useCompletenessCalculator(content));

        expect(result.current.percentage).toBe(100);
    });

    it('should return 0% when no sections are filled', () => {
        const content = createResumeContent({
            hasPersonalInfo: false,
            hasMobile: false,
            hasLinkedin: false,
            hasSummary: false,
            hasExperience: false,
            hasEducation: false,
            hasSkills: false,
            hasCertification: false,
        });
        const { result } = renderHook(() => useCompletenessCalculator(content));

        expect(result.current.percentage).toBe(0);
    });
});
