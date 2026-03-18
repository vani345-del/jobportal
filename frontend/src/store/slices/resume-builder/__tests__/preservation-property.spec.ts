/**
 * Preservation Property Tests — Resume Builder Data Flow Fix
 *
 * Property 2: Preservation — Editor Form, Auto-Save, and Navigation Unchanged
 *
 * These tests capture the BASELINE behavior of the editor reducers on UNFIXED code.
 * They must PASS on unfixed code, confirming the behavior we need to preserve.
 * After the fix is applied, these tests must STILL PASS (no regressions).
 *
 * Observation-first methodology:
 * - Typing dispatches updatePersonalInfo, updateSummary, setExperiences, etc.
 *   and immediately updates editorSlice.content
 * - hasUnsavedChanges is set to true after any edit reducer fires
 * - setSaved resets hasUnsavedChanges to false and updates lastSaved
 * - loadResume sets content and resets hasUnsavedChanges to false
 * - setSelectedFont updates selectedFont without setting hasUnsavedChanges
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8**
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { configureStore } from '@reduxjs/toolkit';
import editorReducer, {
    loadResume,
    updatePersonalInfo,
    updateSummary,
    setExperiences,
    setSaved,
    setSelectedFont,
    type ResumeContent,
    type PersonalInfo,
    type Experience,
} from '../editorSlice';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeStore() {
    return configureStore({
        reducer: { resumeEditor: editorReducer },
    });
}

const baseContent: ResumeContent = {
    personal_info: {
        first_name: 'Test',
        last_name: 'User',
        headline: 'Engineer',
        phone: '555-0100',
        email: 'test@example.com',
        linkedin: '',
        github: '',
        website: '',
        address: '',
    },
    summary: 'A summary',
    experiences: [],
    educations: [],
    skills: [],
    projects: [],
    certifications: [],
    publications: [],
};

// ── Generators ─────────────────────────────────────────────────────────────────

/** Arbitrary partial PersonalInfo updates */
const personalInfoPartialArb: fc.Arbitrary<Partial<PersonalInfo>> = fc.record({
    first_name: fc.option(fc.string({ minLength: 0, maxLength: 40 }), { nil: undefined }),
    last_name: fc.option(fc.string({ minLength: 0, maxLength: 40 }), { nil: undefined }),
    headline: fc.option(fc.string({ minLength: 0, maxLength: 60 }), { nil: undefined }),
    phone: fc.option(fc.string({ minLength: 0, maxLength: 20 }), { nil: undefined }),
    email: fc.option(fc.string({ minLength: 0, maxLength: 50 }), { nil: undefined }),
    linkedin: fc.option(fc.string({ minLength: 0, maxLength: 80 }), { nil: undefined }),
    github: fc.option(fc.string({ minLength: 0, maxLength: 80 }), { nil: undefined }),
    website: fc.option(fc.string({ minLength: 0, maxLength: 80 }), { nil: undefined }),
    address: fc.option(fc.string({ minLength: 0, maxLength: 100 }), { nil: undefined }),
}, { requiredKeys: [] }).map(obj => {
    // Strip undefined keys so the partial only contains defined fields
    const result: Partial<PersonalInfo> = {};
    for (const [key, value] of Object.entries(obj)) {
        if (value !== undefined) {
            (result as any)[key] = value;
        }
    }
    return result;
});

/** Arbitrary summary string */
const summaryArb = fc.string({ minLength: 0, maxLength: 300 });

/** Arbitrary Experience object */
const experienceArb: fc.Arbitrary<Experience> = fc.record({
    company: fc.string({ minLength: 1, maxLength: 40 }),
    role: fc.string({ minLength: 1, maxLength: 40 }),
    start_date: fc.string({ minLength: 0, maxLength: 10 }),
    end_date: fc.string({ minLength: 0, maxLength: 10 }),
    is_current: fc.boolean(),
    description: fc.string({ minLength: 0, maxLength: 200 }),
});

/** Arbitrary array of Experience objects (0–5 items) */
const experiencesArb = fc.array(experienceArb, { minLength: 0, maxLength: 5 });

/** Arbitrary font name */
const fontArb = fc.constantFrom(
    'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Inter', 'Merriweather',
);

/** Arbitrary ResumeContent for loadResume */
const resumeContentArb: fc.Arbitrary<ResumeContent> = fc.record({
    personal_info: fc.record({
        first_name: fc.string({ minLength: 0, maxLength: 30 }),
        last_name: fc.string({ minLength: 0, maxLength: 30 }),
        headline: fc.string({ minLength: 0, maxLength: 50 }),
        phone: fc.string({ minLength: 0, maxLength: 20 }),
        email: fc.string({ minLength: 0, maxLength: 50 }),
        linkedin: fc.string({ minLength: 0, maxLength: 80 }),
        github: fc.string({ minLength: 0, maxLength: 80 }),
        website: fc.string({ minLength: 0, maxLength: 80 }),
        address: fc.string({ minLength: 0, maxLength: 100 }),
    }),
    summary: fc.string({ minLength: 0, maxLength: 200 }),
    experiences: fc.array(experienceArb, { minLength: 0, maxLength: 3 }),
    educations: fc.constant([]),
    skills: fc.constant([]),
    projects: fc.constant([]),
    certifications: fc.constant([]),
    publications: fc.constant([]),
});

// ── Property Tests ─────────────────────────────────────────────────────────────

/**
 * Validates: Requirements 3.1
 *
 * For all valid PersonalInfo partial updates, updatePersonalInfo merges into
 * content.personal_info and sets hasUnsavedChanges=true.
 */
describe('Preservation: updatePersonalInfo merges and marks unsaved', () => {
    it('for all valid partial PersonalInfo, merges fields into content.personal_info and sets hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(
                personalInfoPartialArb,
                (partialUpdate) => {
                    const store = makeStore();
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Capture state before edit
                    const before = store.getState().resumeEditor.content.personal_info;

                    store.dispatch(updatePersonalInfo(partialUpdate));

                    const state = store.getState().resumeEditor;

                    // hasUnsavedChanges must be true after any edit
                    expect(state.hasUnsavedChanges).toBe(true);

                    // Each provided field must be merged
                    for (const [key, value] of Object.entries(partialUpdate)) {
                        expect((state.content.personal_info as any)[key]).toBe(value);
                    }

                    // Fields NOT in the partial must remain unchanged
                    for (const key of Object.keys(before) as (keyof PersonalInfo)[]) {
                        if (!(key in partialUpdate)) {
                            expect(state.content.personal_info[key]).toBe(before[key]);
                        }
                    }
                },
            ),
            { numRuns: 50 },
        );
    });
});


/**
 * Validates: Requirements 3.1
 *
 * For all valid summary strings, updateSummary sets content.summary
 * and sets hasUnsavedChanges=true.
 */
describe('Preservation: updateSummary sets summary and marks unsaved', () => {
    it('for all valid summary strings, sets content.summary and hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(
                summaryArb,
                (newSummary) => {
                    const store = makeStore();
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    store.dispatch(updateSummary(newSummary));

                    const state = store.getState().resumeEditor;

                    expect(state.content.summary).toBe(newSummary);
                    expect(state.hasUnsavedChanges).toBe(true);
                },
            ),
            { numRuns: 50 },
        );
    });
});

/**
 * Validates: Requirements 3.1
 *
 * For all valid experience arrays, setExperiences replaces content.experiences
 * and sets hasUnsavedChanges=true.
 */
describe('Preservation: setExperiences replaces experiences and marks unsaved', () => {
    it('for all valid experience arrays, replaces content.experiences and sets hasUnsavedChanges=true', () => {
        fc.assert(
            fc.property(
                experiencesArb,
                (newExperiences) => {
                    const store = makeStore();
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    store.dispatch(setExperiences(newExperiences));

                    const state = store.getState().resumeEditor;

                    expect(state.content.experiences).toEqual(newExperiences);
                    expect(state.hasUnsavedChanges).toBe(true);
                },
            ),
            { numRuns: 50 },
        );
    });
});

/**
 * Validates: Requirements 3.3, 3.4
 *
 * setSaved always resets hasUnsavedChanges to false regardless of prior state.
 * Also sets isSaving=false and updates lastSaved.
 */
describe('Preservation: setSaved resets hasUnsavedChanges to false', () => {
    it('setSaved always resets hasUnsavedChanges to false regardless of prior state', () => {
        fc.assert(
            fc.property(
                personalInfoPartialArb,
                summaryArb,
                experiencesArb,
                (partialUpdate, newSummary, newExperiences) => {
                    const store = makeStore();
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Apply various edits to ensure hasUnsavedChanges is true
                    if (Object.keys(partialUpdate).length > 0) {
                        store.dispatch(updatePersonalInfo(partialUpdate));
                    }
                    store.dispatch(updateSummary(newSummary));
                    store.dispatch(setExperiences(newExperiences));

                    // Confirm unsaved changes exist
                    expect(store.getState().resumeEditor.hasUnsavedChanges).toBe(true);

                    // Dispatch setSaved
                    store.dispatch(setSaved());

                    const state = store.getState().resumeEditor;

                    expect(state.hasUnsavedChanges).toBe(false);
                    expect(state.isSaving).toBe(false);
                    expect(state.lastSaved).not.toBeNull();
                    expect(state.saveError).toBeNull();
                },
            ),
            { numRuns: 50 },
        );
    });
});


/**
 * Validates: Requirements 3.2, 3.5
 *
 * loadResume sets content to the provided ResumeContent and resets
 * hasUnsavedChanges to false. This is the behavior when a resume is
 * fetched from the DB and loaded into the editor.
 */
describe('Preservation: loadResume sets content and resets hasUnsavedChanges', () => {
    it('for all valid ResumeContent, loadResume sets content and hasUnsavedChanges=false', () => {
        fc.assert(
            fc.property(
                resumeContentArb,
                fc.integer({ min: 1, max: 10000 }),
                fc.integer({ min: 1, max: 100 }),
                (content, resumeId, templateId) => {
                    const store = makeStore();

                    // First make some edits to dirty the state
                    store.dispatch(loadResume({ resumeId: 99, templateId: 1, content: baseContent }));
                    store.dispatch(updateSummary('dirty edit'));
                    expect(store.getState().resumeEditor.hasUnsavedChanges).toBe(true);

                    // Now load a new resume (simulates DB fetch)
                    store.dispatch(loadResume({ resumeId, templateId, content }));

                    const state = store.getState().resumeEditor;

                    // Content must match what was loaded
                    expect(state.content.personal_info).toEqual(content.personal_info);
                    expect(state.content.summary).toBe(content.summary);
                    expect(state.content.experiences).toEqual(content.experiences);
                    expect(state.resumeId).toBe(resumeId);
                    expect(state.templateId).toBe(templateId);

                    // hasUnsavedChanges must be reset to false
                    expect(state.hasUnsavedChanges).toBe(false);

                    // lastSaved must be set (not null)
                    expect(state.lastSaved).not.toBeNull();

                    // saveError must be cleared
                    expect(state.saveError).toBeNull();
                },
            ),
            { numRuns: 50 },
        );
    });
});

/**
 * Validates: Requirements 3.7, 3.8
 *
 * setSelectedFont updates selectedFont without setting hasUnsavedChanges.
 * Font selection is a UI-only preference that doesn't dirty the resume content.
 */
describe('Preservation: setSelectedFont updates font without marking unsaved', () => {
    it('for all valid fonts, setSelectedFont updates selectedFont and does NOT set hasUnsavedChanges', () => {
        fc.assert(
            fc.property(
                fontArb,
                (newFont) => {
                    const store = makeStore();
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Confirm clean state
                    expect(store.getState().resumeEditor.hasUnsavedChanges).toBe(false);

                    store.dispatch(setSelectedFont(newFont));

                    const state = store.getState().resumeEditor;

                    expect(state.selectedFont).toBe(newFont);
                    // Font change must NOT mark as unsaved
                    expect(state.hasUnsavedChanges).toBe(false);
                },
            ),
            { numRuns: 20 },
        );
    });
});
