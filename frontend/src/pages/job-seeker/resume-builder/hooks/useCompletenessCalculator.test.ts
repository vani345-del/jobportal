import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { renderHook } from '@testing-library/react';
import { useCompletenessCalculator } from './useCompletenessCalculator';
import type { ResumeContent } from '../types';

/**
 * Property 11: Completeness Calculation Accuracy
 * 
 * For any combination of filled/unfilled sections (Personal Info, Summary, Experience, Education, Skills),
 * the completeness percentage should equal 20% × (number of filled sections), where a section is "filled" if:
 * - Personal Info has required fields (first_name, last_name, email, phone)
 * - Summary is non-empty
 * - Experience has ≥1 entry
 * - Education has ≥1 entry
 * - Skills has ≥1 skill
 * 
 * **Validates: Requirements 8.1, 8.2, 8.3**
 */

// Helper to create a ResumeContent object based on section fill flags
const createResumeContent = (sections: {
    hasPersonalInfo: boolean;
    hasSummary: boolean;
    hasExperience: boolean;
    hasEducation: boolean;
    hasSkills: boolean;
}): ResumeContent => ({
    personal_info: {
        first_name: sections.hasPersonalInfo ? 'John' : '',
        last_name: sections.hasPersonalInfo ? 'Doe' : '',
        headline: '',
        phone: sections.hasPersonalInfo ? '1234567890' : '',
        email: sections.hasPersonalInfo ? 'john@example.com' : '',
        linkedin: '',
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
    certifications: [],
    publications: [],
});

describe('Feature: dynamic-resume-builder, Property 11: Completeness Calculation Accuracy', () => {
    it('should calculate completeness as 20% per filled section', () => {
        fc.assert(
            fc.property(
                fc.record({
                    hasPersonalInfo: fc.boolean(),
                    hasSummary: fc.boolean(),
                    hasExperience: fc.boolean(),
                    hasEducation: fc.boolean(),
                    hasSkills: fc.boolean(),
                }),
                (sections) => {
                    const content = createResumeContent(sections);
                    const { result } = renderHook(() => useCompletenessCalculator(content));

                    const filledCount = Object.values(sections).filter(Boolean).length;
                    const expectedPercent = filledCount * 20;

                    return result.current.percentage === expectedPercent;
                }
            ),
            { numRuns: 100 }
        );
    });

    it('should correctly identify which sections are filled', () => {
        fc.assert(
            fc.property(
                fc.record({
                    hasPersonalInfo: fc.boolean(),
                    hasSummary: fc.boolean(),
                    hasExperience: fc.boolean(),
                    hasEducation: fc.boolean(),
                    hasSkills: fc.boolean(),
                }),
                (sections) => {
                    const content = createResumeContent(sections);
                    const { result } = renderHook(() => useCompletenessCalculator(content));

                    return (
                        result.current.sections.personalInfo === sections.hasPersonalInfo &&
                        result.current.sections.summary === sections.hasSummary &&
                        result.current.sections.experience === sections.hasExperience &&
                        result.current.sections.education === sections.hasEducation &&
                        result.current.sections.skills === sections.hasSkills
                    );
                }
            ),
            { numRuns: 100 }
        );
    });

    it('should return 0% for null content', () => {
        const { result } = renderHook(() => useCompletenessCalculator(null));

        expect(result.current.percentage).toBe(0);
        expect(result.current.sections).toEqual({
            personalInfo: false,
            summary: false,
            experience: false,
            education: false,
            skills: false,
        });
    });

    it('should return 100% when all sections are filled', () => {
        const content = createResumeContent({
            hasPersonalInfo: true,
            hasSummary: true,
            hasExperience: true,
            hasEducation: true,
            hasSkills: true,
        });
        const { result } = renderHook(() => useCompletenessCalculator(content));

        expect(result.current.percentage).toBe(100);
    });

    it('should return 0% when no sections are filled', () => {
        const content = createResumeContent({
            hasPersonalInfo: false,
            hasSummary: false,
            hasExperience: false,
            hasEducation: false,
            hasSkills: false,
        });
        const { result } = renderHook(() => useCompletenessCalculator(content));

        expect(result.current.percentage).toBe(0);
    });
});
