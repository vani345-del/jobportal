import type { DashboardCareerDoc } from '../types';

export const isEligibleCareerResume = (doc: DashboardCareerDoc): boolean => {
    if (doc.type !== 'resume') return false;

    const isUploaded = Boolean(doc.isUploaded);
    const origin = String(doc.resumeOrigin || '').trim().toLowerCase();
    const status = String(doc.resumeStatus || '').trim().toLowerCase();
    const completeness = Number(doc.completenessPercent || 0);
    const name = String(doc.name || '').trim().toLowerCase();

    // Uploaded/manual resumes are hidden in dashboard/vault resume sections.
    if (isUploaded || origin === 'user_upload') return false;

    const looksLikeLegacySystemPlaceholder =
        !origin && !isUploaded && name === 'my resume' && status === 'draft' && completeness === 0;

    const isSystemGenerated =
        origin === 'system_placeholder' ||
        origin === 'system_generated' ||
        looksLikeLegacySystemPlaceholder;

    // Hide system-generated placeholders in these lists.
    if (isSystemGenerated) return false;

    const isCompleted = status === 'completed' || status === 'downloaded' || completeness >= 100;

    // Keep only completed resumes in Dashboard My Career Docs and My Vault.
    return isCompleted;
};
