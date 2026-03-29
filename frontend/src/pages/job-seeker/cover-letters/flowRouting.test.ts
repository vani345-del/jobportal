import { describe, expect, it } from 'vitest';
import {
    isJobCardSource,
    isValidTrackedJobId,
    resolveTemplateEntryPointSource,
    shouldClearContextOnResumeStep,
    shouldResetTemplateWizard,
    shouldRouteToSuccessAfterGeneration,
} from './flowRouting';

describe('cover-letter flow routing', () => {
    describe('job-card source detection', () => {
        it('recognizes job-card source marker', () => {
            expect(isJobCardSource('job-card')).toBe(true);
            expect(isJobCardSource('manual')).toBe(false);
            expect(isJobCardSource(null)).toBe(false);
        });

        it('validates tracked job id correctly', () => {
            expect(isValidTrackedJobId(10)).toBe(true);
            expect(isValidTrackedJobId(0)).toBe(false);
            expect(isValidTrackedJobId(-1)).toBe(false);
            expect(isValidTrackedJobId(Number.NaN)).toBe(false);
            expect(isValidTrackedJobId(null)).toBe(false);
        });
    });

    describe('template entry source resolution', () => {
        it('keeps job-card route as context even without trackedJobId', () => {
            const source = resolveTemplateEntryPointSource({
                sourceParam: 'job-card',
                trackedJobId: null,
                hasPrefilledJobDetails: true,
            });
            expect(source).toBe('context');
        });

        it('keeps tracked job route as context', () => {
            const source = resolveTemplateEntryPointSource({
                sourceParam: null,
                trackedJobId: 44,
                hasPrefilledJobDetails: true,
            });
            expect(source).toBe('context');
        });

        it('treats manual prefill route as standalone', () => {
            const source = resolveTemplateEntryPointSource({
                sourceParam: null,
                trackedJobId: null,
                hasPrefilledJobDetails: true,
            });
            expect(source).toBe('standalone');
        });

        it('requests reset for empty manual route', () => {
            const shouldReset = shouldResetTemplateWizard({
                sourceParam: null,
                trackedJobId: null,
                hasPrefilledJobDetails: false,
            });
            expect(shouldReset).toBe(true);
        });
    });

    describe('step guards and final route behavior', () => {
        it('does not clear context autofill on resume step for context flow', () => {
            expect(shouldClearContextOnResumeStep('context')).toBe(false);
            expect(shouldClearContextOnResumeStep('standalone')).toBe(true);
            expect(shouldClearContextOnResumeStep(null)).toBe(true);
        });

        it('routes generation result correctly by source', () => {
            expect(shouldRouteToSuccessAfterGeneration('context')).toBe(true);
            expect(shouldRouteToSuccessAfterGeneration('standalone')).toBe(false);
            expect(shouldRouteToSuccessAfterGeneration(null)).toBe(false);
        });
    });
});
