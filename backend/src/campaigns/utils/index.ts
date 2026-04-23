/**
 * Campaign Utilities Barrel Export
 *
 * Exports all utility classes and functions for the campaign system.
 */

// Circuit Breaker
export { CircuitBreaker } from './circuit-breaker';

// Rate Limiter
export { RateLimiter } from './rate-limiter';

// Sanitization utilities
export {
  sanitizeHtml,
  validateSubject,
  validateCampaignName,
  stripHtmlTags,
  escapeHtml,
} from './sanitizer';
export type { ValidationResult } from './sanitizer';
