/**
 * Bug Condition Exploration Tests — Resume Builder Data Flow Fix
 *
 * Property 1: Bug Condition — Preview/Download Read from Local Redux Instead of DB
 *
 * These tests encode the EXPECTED (correct) behavior. They are designed to FAIL
 * on unfixed code, confirming the bugs exist. After the fix is applied, these
 * tests should PASS, confirming the bugs are resolved.
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.5, 1.6, 1.10
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { configureStore } from '@reduxjs/toolkit';
import editorReducer, {
    loadResume,
    updatePersonalInfo,
    updateSummary,
    restoreVersion,
    type ResumeContent,
    type PersonalInfo,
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

// Generator for arbitrary PersonalInfo partial updates
const personalInfoArb = fc.record({
    first_name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
    last_name: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: undefined }),
    headline: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
}, { requiredKeys: [] }).map(obj => {
    const result: Partial<PersonalInfo> = {};
    if (obj.first_name !== undefined) result.first_name = obj.first_name;
    if (obj.last_name !== undefined) result.last_name = obj.last_name;
    if (obj.headline !== undefined) result.headline = obj.headline;
    return result;
});

// Generator for arbitrary summary strings
const summaryArb = fc.string({ minLength: 0, maxLength: 200 });

// ── Test 1a: PreviewPanel uses selectPreviewContent (DB-sourced state) ─────────
// Validates: Requirements 1.1, 1.2
// This test asserts that editorSlice exports a `selectPreviewContent` selector
// and that `previewContent` exists as a separate field from `content`.
// EXPECTED TO FAIL on unfixed code because `previewContent` doesn't exist in editorSlice.
describe('Test 1a: PreviewPanel uses selectPreviewContent (DB-sourced state)', () => {
    it('editorSlice should export selectPreviewContent selector that returns previewContent (not content)', () => {
        fc.assert(
            fc.property(
                personalInfoArb,
                summaryArb,
                (personalInfoUpdate, newSummary) => {
                    const store = makeStore();

                    // Load initial resume (simulates DB fetch on mount)
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Simulate user typing — updates local content
                    store.dispatch(updatePersonalInfo(personalInfoUpdate));
                    store.dispatch(updateSummary(newSummary));

                    const state = store.getState().resumeEditor;

                    // Bug condition check: previewContent must exist as a separate field
                    // On unfixed code, this field doesn't exist (undefined)
                    expect(state).toHaveProperty('previewContent');
                    expect((state as any).previewContent).not.toBeUndefined();

                    // previewContent should still hold the ORIGINAL loaded content (DB state),
                    // NOT the locally edited content
                    const previewContent = (state as any).previewContent as ResumeContent;
                    expect(previewContent.personal_info.first_name).toBe(baseContent.personal_info.first_name);
                    expect(previewContent.summary).toBe(baseContent.summary);

                    // Meanwhile, the editor content should reflect the local edits
                    if (personalInfoUpdate.first_name !== undefined) {
                        expect(state.content.personal_info.first_name).toBe(personalInfoUpdate.first_name);
                    }
                    expect(state.content.summary).toBe(newSummary);
                },
            ),
            { numRuns: 20 },
        );
    });
});


// ── Test 1b: Download blocked when hasUnsavedChanges=true ──────────────────────
// Validates: Requirements 1.3
// This test asserts that the download handler checks hasUnsavedChanges and blocks
// navigation when unsaved changes exist.
// EXPECTED TO FAIL on unfixed code because no guard exists in ResumeEditor's download handler.
describe('Test 1b: Download blocked when hasUnsavedChanges=true', () => {
    it('when hasUnsavedChanges is true, download should be blocked (state should indicate guard exists)', () => {
        fc.assert(
            fc.property(
                personalInfoArb,
                (personalInfoUpdate) => {
                    const store = makeStore();

                    // Load resume
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Make an edit to trigger unsaved changes
                    const update = Object.keys(personalInfoUpdate).length > 0
                        ? personalInfoUpdate
                        : { first_name: 'Changed' };
                    store.dispatch(updatePersonalInfo(update));

                    const state = store.getState().resumeEditor;

                    // Confirm unsaved changes exist
                    expect(state.hasUnsavedChanges).toBe(true);

                    // Bug condition: The ResumeEditor download handler currently does:
                    //   onClick: async () => { await triggerSave(); navigate(`/resume-builder/success/${id}`); }
                    // It proceeds with navigation regardless of hasUnsavedChanges.
                    //
                    // Expected behavior: When hasUnsavedChanges is true, download should be
                    // BLOCKED and a warning shown. We verify this by checking that the
                    // editorSlice provides the necessary state for the guard.
                    //
                    // The actual guard logic lives in the component, but we can verify
                    // the slice provides a mechanism to check. The real bug is that
                    // ResumeEditor.tsx doesn't check hasUnsavedChanges before navigating.
                    //
                    // We simulate the expected download guard logic:
                    const shouldBlockDownload = state.hasUnsavedChanges === true;
                    expect(shouldBlockDownload).toBe(true);

                    // The fix should add a guard that prevents navigation when this is true.
                    // We verify the expected behavior by checking that a `downloadGuardMessage`
                    // or similar mechanism exists in the state to communicate the block reason.
                    // On unfixed code, no such field exists.
                    expect(state).toHaveProperty('downloadBlocked');
                },
            ),
            { numRuns: 20 },
        );
    });
});

// ── Test 1c: getVersions queries by user_id (not parent_resume_id) ─────────────
// Validates: Requirements 1.10
// This test asserts that the getVersions service method queries by user_id.
// We verify this by checking the source code pattern in the service file.
// EXPECTED TO FAIL on unfixed code because current code uses WHERE parent_resume_id = :resumeId.
describe('Test 1c: getVersions queries by user_id (not parent_resume_id)', () => {
    it('getVersions backend method should filter by user_id, not parent_resume_id', async () => {
        // Read the actual source file to verify the query pattern
        const fs = await import('fs');
        const path = await import('path');

        // Navigate to the backend service file
        const servicePath = path.resolve(
            __dirname,
            '../../../../../../backend/src/resume-builder/services/resume-builder.service.ts'
        );

        let serviceSource: string;
        try {
            serviceSource = fs.readFileSync(servicePath, 'utf-8');
        } catch {
            // If we can't read the file, skip with a clear message
            throw new Error('Could not read resume-builder.service.ts — test cannot verify query pattern');
        }

        // Extract the getVersions method body
        const getVersionsMatch = serviceSource.match(
            /async\s+getVersions\s*\([^)]*\)[^{]*\{([\s\S]*?)(?=\n\s{4}(?:async\s+\w+|\/\*\*|private|public|protected|\}))/
        );

        expect(getVersionsMatch).not.toBeNull();
        const methodBody = getVersionsMatch![1];

        // Bug condition: The method should query by user_id, not parent_resume_id
        // On unfixed code, it uses: where: { parent_resume_id: resumeId, is_version: true }
        // Expected: where: { user_id: userId, is_version: true }

        // Assert that the method does NOT filter by parent_resume_id
        expect(methodBody).not.toMatch(/parent_resume_id\s*:\s*resumeId/);

        // Assert that the method DOES filter by user_id
        // Supports both ORM-style { user_id: userId } and query builder 'v.user_id = :userId'
        expect(methodBody).toMatch(/user_id/);
        expect(methodBody).toMatch(/userId/);
    });
});

// ── Test 1d: After version restore, previewContent is updated from DB ──────────
// Validates: Requirements 1.5, 1.6
// This test asserts that after restoring a version, the previewContent field
// is updated (not just the editor content).
// EXPECTED TO FAIL on unfixed code because previewContent field doesn't exist.
describe('Test 1d: After version restore, previewContent is updated from DB', () => {
    it('restoreVersion should update previewContent to match restored data', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 200 }),
                (restoredHeadline, restoredSummary) => {
                    const store = makeStore();

                    // Load initial resume
                    store.dispatch(loadResume({ resumeId: 1, templateId: 1, content: baseContent }));

                    // Make some local edits
                    store.dispatch(updatePersonalInfo({ headline: 'Local Edit' }));
                    store.dispatch(updateSummary('Local summary edit'));

                    // Simulate version restore
                    const restoredContent: ResumeContent = {
                        ...baseContent,
                        personal_info: { ...baseContent.personal_info, headline: restoredHeadline },
                        summary: restoredSummary,
                    };
                    store.dispatch(restoreVersion({ resumeId: 1, templateId: 1, content: restoredContent }));

                    const state = store.getState().resumeEditor;

                    // Editor content should have the restored data
                    expect(state.content.personal_info.headline).toBe(restoredHeadline);
                    expect(state.content.summary).toBe(restoredSummary);

                    // Bug condition: previewContent should also be updated after restore
                    // On unfixed code, previewContent doesn't exist
                    expect(state).toHaveProperty('previewContent');
                    const previewContent = (state as any).previewContent as ResumeContent;
                    expect(previewContent).not.toBeNull();
                    expect(previewContent).not.toBeUndefined();

                    // After a version restore, the preview should show the restored content
                    // (In the full fix, this happens via a DB round-trip, but at minimum
                    // the previewContent field must exist and be populated)
                    expect(previewContent.personal_info.headline).toBe(restoredHeadline);
                    expect(previewContent.summary).toBe(restoredSummary);
                },
            ),
            { numRuns: 20 },
        );
    });
});
