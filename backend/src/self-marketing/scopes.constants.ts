/**
 * Agent scope constants.
 *
 * NEVER add payment.*, referral.*, billing.*, password.*, account.delete,
 * or profile.write to DEFAULT_AGENT_SCOPES. These are permanently blocked.
 */

export const DEFAULT_AGENT_SCOPES: string[] = [
  'jobs.read',
  'jobs.write',
  'resume.read',
  'resume.write',
  'coverletter.read',
  'coverletter.write',
  'ats.read',
  'profile.read',
  'applications.write',
  'job-match.read',
  'job-match.write',
];

/**
 * These patterns must NEVER appear in allowed_scopes on any assignment.
 * Enforced in SelfMarketingService.assignAgent() before saving.
 */
export const BLOCKED_SCOPE_PATTERNS: RegExp[] = [
  /^payment\./,
  /^billing\./,
  /^referral\./,
  /^password\./,
  /^account\.delete/,
  /^profile\.write/,
];

export function filterBlockedScopes(scopes: string[]): string[] {
  return scopes.filter(
    (s) => !BLOCKED_SCOPE_PATTERNS.some((pattern) => pattern.test(s)),
  );
}

export function hasBlockedScope(scopes: string[]): boolean {
  return scopes.some((s) =>
    BLOCKED_SCOPE_PATTERNS.some((pattern) => pattern.test(s)),
  );
}
