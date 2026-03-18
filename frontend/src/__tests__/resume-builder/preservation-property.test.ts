/**
 * Preservation Property Tests — Task 2
 *
 * These tests verify that editor form reducers, auto-save flags, and font selection
 * behave correctly on the UNFIXED code. They capture baseline behavior that must
 * not regress after the data flow fix.
 *
 * Property 2: Preservation — Editor Form, Auto-Save, and Navigation Unchanged
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import editorReducer, {
    updatePersonalInfo,
    updateSummary,
    setExperiences,
    setSaved,
    loadResume,
    setSelectedFont,
    type PersonalInfo,
    type Experience,
    type ResumeContent,
} from '../../store/slices/resume-builder/editorSlice';

// --- Arbitraries ---

const arbPersonalInfoPartial: fc.Arbitrary<Partial<PersonalInfo>> = fc.record(
    {
        first_name: fc.string({ minLength: 0, maxLength: 50 }),
        last_name: fc.string({ minLength: 0, maxLength: 50 }),
        headline: fc.string({ minLength: 0, maxLength: 100 }),
        phone: fc.string({ minLength: 0, maxLength: 20 }),
        email: fc.emailAddress(),
        linkedin: fc.webUrl(),
        github: fc.webUrl(),
        website: fc.webUrl(),
        address: fc.string({ minLength: 0, maxLength: 100 }),
    },
    { requiredKeys: [] },
);

const arbExperience: fc.Arbitrary<Experience> = fc.record({
    company: fc.string({ minLength: 1, maxLength: 50 }),
    role: fc.string({ minLength: 1, maxLength: 50 }),
    start_date: fc.date({ min: new Date('2000-01-01'), max: new Date('2025-01-01') }).map((d) => d.toISOString().slice(0, 10)),
    end_date: fc.date({ min: new Date('2000-01-01'), max: new Date('2025-12-31') }).map((d) => d.toISOString().slice(0, 10)),
    is_current: fc.boolean(),
    description: fc.string({ minLength: 0, maxLength: 200 }),
});

const arbSummary: fc.Arbitrary<string> = fc.string({ minLength: 0, maxLength: 500 });

const arbFont: fc.Arbitrary<string> = fc.oneof(
    fc.constant('Roboto'),
    fc.constant('Open Sans'),
    fc.constant('Lato'),
    fc.constant('Montserrat'),
    fc.string({ minLength: 1, maxLength: 30 }),
);

const defaultContent: ResumeContent = {
    personal_info: {
        first_name: '',
        last_name: '',
        headline: '',
        phone: '',
        email: '',
        linkedin: '',
        github: '',
        website: '',
        address: '',
    },
    summary: '',
    experiences: [],
    educations: [],
    skills: [],
    projects: [],
    certifications: [],
    publications: [],
};

function makeInitialState() {
    return editorReducer(undefined, { type: '@@INIT' });
}

describe('Preservation Property Tests — Editor Form, Auto-Save, Navigation (Task 2)', () => {
    /**
     * Property 2a: For all valid PersonalInfo partial updates, updatePersonalInfo
     * merges into content.personal_info and sets hasUnsavedChanges=true
     *
     * **Validates: Requirements 3.1**
     */
    it('Property 2a: updatePersonalInfo merges partial into personal_info and sets hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(arbPersonalInfoPartial, (partial) => {
                const state = makeInitialState();
                const next = editorReducer(state, updatePersonalInfo(partial));

                // Every key in the partial should be merged
                for (const [key, value] of Object.entries(partial)) {
                    expect(next.content.personal_info[key as keyof PersonalInfo]).toBe(value);
                }

                // Keys NOT in the partial should remain unchanged
                for (const key of Object.keys(state.content.personal_info) as (keyof PersonalInfo)[]) {
                    if (!(key in partial)) {
                        expect(next.content.personal_info[key]).toBe(state.content.personal_info[key]);
                    }
                }

                // hasUnsavedChanges must be true
                expect(next.hasUnsavedChanges).toBe(true);
            }),
            { numRuns: 100 },
        );
    });

    /**
     * Property 2b: For all valid summary strings, updateSummary sets content.summary
     * and hasUnsavedChanges=true
     *
     * **Validates: Requirements 3.1**
     */
    it('Property 2b: updateSummary sets content.summary and hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(arbSummary, (summary) => {
                const state = makeInitialState();
                const next = editorReducer(state, updateSummary(summary));

                expect(next.content.summary).toBe(summary);
                expect(next.hasUnsavedChanges).toBe(true);
            }),
            { numRuns: 100 },
        );
    });

    /**
     * Property 2c: For all valid experience arrays, setExperiences replaces
     * content.experiences and sets hasUnsavedChanges=true
     *
     * **Validates: Requirements 3.1**
     */
    it('Property 2c: setExperiences replaces experiences array and sets hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(fc.array(arbExperience, { minLength: 0, maxLength: 10 }), (experiences) => {
                const state = makeInitialState();
                const next = editorReducer(state, setExperiences(experiences));

                expect(next.content.experiences).toEqual(experiences);
                expect(next.hasUnsavedChanges).toBe(true);
            }),
            { numRuns: 100 },
        );
    });

    /**
     * Property 2d: setSaved always resets hasUnsavedChanges to false regardless of prior state
     *
     * **Validates: Requirements 3.3, 3.4**
     */
    it('Property 2d: setSaved resets hasUnsavedChanges to false regardless of prior state', () => {
        fc.assert(
            fc.property(arbSummary, (summary) => {
                // Start from initial, make an edit (so hasUnsavedChanges=true), then setSaved
                const state = makeInitialState();
                const edited = editorReducer(state, updateSummary(summary));
                expect(edited.hasUnsavedChanges).toBe(true);

                const saved = editorReducer(edited, setSaved());
                expect(saved.hasUnsavedChanges).toBe(false);
                expect(saved.isSaving).toBe(false);
                expect(saved.lastSaved).toBeTypeOf('number');
                expect(saved.saveError).toBeNull();
            }),
            { numRuns: 100 },
        );
    });

    /**
     * Property 2e: loadResume sets content and resets hasUnsavedChanges to false
     *
     * **Validates: Requirements 3.5, 3.7**
     */
    it('Property 2e: loadResume sets content and resets hasUnsavedChanges to false', () => {
        fc.assert(
            fc.property(
                fc.nat({ max: 10000 }),
                fc.nat({ max: 100 }),
                arbSummary,
                (resumeId, templateId, summary) => {
                    const content: ResumeContent = {
                        ...defaultContent,
                        summary,
                    };

                    // Start with dirty state
                    let state = makeInitialState();
                    state = editorReducer(state, updateSummary('dirty'));
                    expect(state.hasUnsavedChanges).toBe(true);

                    const next = editorReducer(
                        state,
                        loadResume({ resumeId, templateId, content }),
                    );

                    expect(next.resumeId).toBe(resumeId);
                    expect(next.templateId).toBe(templateId);
                    expect(next.content.summary).toBe(summary);
                    expect(next.hasUnsavedChanges).toBe(false);
                    expect(next.saveError).toBeNull();
                },
            ),
            { numRuns: 100 },
        );
    });

    /**
     * Property 2f: setSelectedFont updates font without setting hasUnsavedChanges
     *
     * **Validates: Requirements 3.8**
     */
    it('Property 2f: setSelectedFont updates font without setting hasUnsavedChanges', () => {
        fc.assert(
            fc.property(arbFont, (font) => {
                const state = makeInitialState();
                // Ensure hasUnsavedChanges starts false
                expect(state.hasUnsavedChanges).toBe(false);

                const next = editorReducer(state, setSelectedFont(font));

                expect(next.selectedFont).toBe(font);
                // Font change must NOT set hasUnsavedChanges
                expect(next.hasUnsavedChanges).toBe(false);
            }),
            { numRuns: 100 },
        );
    });
});
