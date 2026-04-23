/**
 * Rate Limiter Interface
 *
 * Defines the contract for rate limiting email sends to respect
 * SendGrid API limits and prevent throttling.
 */

/**
 * Configuration for the rate limiter
 *
 * @property maxRequestsPerSecond - Maximum number of requests allowed per second (default: 50)
 * @property burstSize - Number of tokens available for burst traffic (default: 10)
 */
export interface RateLimiterConfig {
  maxRequestsPerSecond: number;
  burstSize: number;
}

/**
 * Default rate limiter configuration values
 */
export const DEFAULT_RATE_LIMITER_CONFIG: RateLimiterConfig = {
  maxRequestsPerSecond: 50,
  burstSize: 10,
};

/**
 * Rate limiter interface for controlling email send rate
 *
 * Implements a token bucket algorithm to ensure email sends
 * stay within SendGrid API rate limits.
 */
export interface IRateLimiter {
  /**
   * Acquire a token to send an email.
   * Blocks until a token is available.
   *
   * @returns Promise that resolves when a token is acquired
   */
  acquire(): Promise<void>;

  /**
   * Acquire a token with exponential backoff retry.
   *
   * @param maxRetries - Maximum number of retry attempts
   * @returns Promise that resolves to true if token acquired, false if all retries exhausted
   */
  acquireWithBackoff(maxRetries: number): Promise<boolean>;

  /**
   * Get the current number of available tokens.
   *
   * @returns Number of tokens currently available
   */
  getAvailableTokens(): number;

  /**
   * Reset the rate limiter to its initial state.
   * Useful for testing or when starting a new campaign.
   */
  reset(): void;
}
