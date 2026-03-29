export type CoverLetterEntryPointSource = 'context' | 'standalone' | null;

export interface ResolveTemplateFlowInput {
    sourceParam?: string | null;
    trackedJobId?: number | null;
    hasPrefilledJobDetails: boolean;
}

export const isValidTrackedJobId = (trackedJobId?: number | null): boolean => {
    return Boolean(trackedJobId && Number.isFinite(trackedJobId) && trackedJobId > 0);
};

export const isJobCardSource = (sourceParam?: string | null): boolean => {
    return sourceParam === 'job-card';
};

// Resolve wizard source deterministically from URL params.
export const resolveTemplateEntryPointSource = (
    input: ResolveTemplateFlowInput,
): CoverLetterEntryPointSource => {
    const fromJobCard = isJobCardSource(input.sourceParam);
    const hasTrackedJob = isValidTrackedJobId(input.trackedJobId);

    if (fromJobCard || hasTrackedJob) {
        return 'context';
    }

    if (input.hasPrefilledJobDetails) {
        return 'standalone';
    }

    return null;
};

export const shouldResetTemplateWizard = (input: ResolveTemplateFlowInput): boolean => {
    return resolveTemplateEntryPointSource(input) === null;
};

export const shouldClearContextOnResumeStep = (
    entryPointSource: CoverLetterEntryPointSource,
): boolean => {
    return entryPointSource !== 'context';
};

export const shouldRouteToSuccessAfterGeneration = (
    entryPointSource: CoverLetterEntryPointSource,
): boolean => {
    return entryPointSource === 'context';
};
