/**
 * Campaign Interfaces Barrel Export
 *
 * Exports all campaign-related interfaces for easy importing.
 */

// Campaign interfaces
export type {
  CampaignMetrics,
  DashboardMetrics,
  ValidationResult,
  BatchResult,
  RecipientResult,
  PaginatedResult,
  PaginatedResponse,
} from './campaign.interfaces';

// Rate limiter interfaces
export type { RateLimiterConfig, IRateLimiter } from './rate-limiter.interface';
export { DEFAULT_RATE_LIMITER_CONFIG } from './rate-limiter.interface';

// Circuit breaker interfaces
export type {
  CircuitBreakerConfig,
  CircuitState,
  CircuitBreakerState,
  ICircuitBreaker,
} from './circuit-breaker.interface';
export { DEFAULT_CIRCUIT_BREAKER_CONFIG } from './circuit-breaker.interface';
