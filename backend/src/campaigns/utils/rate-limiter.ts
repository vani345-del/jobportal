/**
 * Rate Limiter Utility
 *
 * Implements a token bucket algorithm to control email sending rate
 * and respect SendGrid API limits. The rate limiter ensures that
 * email sends stay within configured limits while allowing for
 * burst traffic when needed.
 *
 * Features:
 * - Token bucket algorithm with configurable rate
 * - Burst capacity for handling traffic spikes
 * - Exponential backoff retry support
 * - Automatic token refill based on elapsed time
 *
 * @requirements 7.2, 7.5
 */

import {
  RateLimiterConfig,
  DEFAULT_RATE_LIMITER_CONFIG,
  IRateLimiter,
} from '../interfaces';

export class RateLimiter implements IRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly config: RateLimiterConfig;

  /**
   * Create a new RateLimiter instance
   *
   * @param config - Configuration options for the rate limiter
   * @param config.maxRequestsPerSecond - Maximum number of requests allowed per second (default: 50)
   * @param config.burstSize - Number of additional tokens available for burst traffic (default: 10)
   */
  constructor(config: Partial<RateLimiterConfig> = {}) {
    this.config = {
      ...DEFAULT_RATE_LIMITER_CONFIG,
      ...config,
    };
    this.tokens = this.config.maxRequestsPerSecond;
    this.lastRefill = Date.now();
  }

  /**
   * Acquire a token to send an email.
   * Blocks until a token is available.
   *
   * @returns Promise that resolves when a token is acquired
   */
  async acquire(): Promise<void> {
    this.refillTokens();

    if (this.tokens <= 0) {
      // Calculate wait time based on rate
      const waitTime = Math.ceil(1000 / this.config.maxRequestsPerSecond);
      await this.sleep(waitTime);
      this.refillTokens();
    }

    this.tokens--;
  }

  /**
   * Acquire a token with exponential backoff retry.
   *
   * Attempts to acquire a token, and if none are available,
   * retries with exponentially increasing delays up to maxRetries times.
   *
   * @param maxRetries - Maximum number of retry attempts (default: 3)
   * @returns Promise that resolves to true if token acquired, false if all retries exhausted
   */
  async acquireWithBackoff(maxRetries: number = 3): Promise<boolean> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      this.refillTokens();

      if (this.tokens > 0) {
        this.tokens--;
        return true;
      }

      // Exponential backoff: 1s, 2s, 4s, 8s... capped at 60s
      const backoffTime = Math.min(1000 * Math.pow(2, attempt), 60000);
      await this.sleep(backoffTime);
    }

    return false;
  }

  /**
   * Get the current number of available tokens.
   *
   * @returns Number of tokens currently available
   */
  getAvailableTokens(): number {
    this.refillTokens();
    return this.tokens;
  }

  /**
   * Reset the rate limiter to its initial state.
   * Useful for testing or when starting a new campaign.
   */
  reset(): void {
    this.tokens = this.config.maxRequestsPerSecond;
    this.lastRefill = Date.now();
  }

  /**
   * Refill tokens based on elapsed time since last refill.
   * Tokens are added at the configured rate per second.
   */
  private refillTokens(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;

    // Calculate tokens to add based on elapsed time
    // We add tokens proportionally to the time elapsed
    const tokensToAdd = Math.floor(
      (elapsed / 1000) * this.config.maxRequestsPerSecond,
    );

    if (tokensToAdd > 0) {
      // Cap tokens at maxRequestsPerSecond + burstSize
      const maxTokens =
        this.config.maxRequestsPerSecond + this.config.burstSize;
      this.tokens = Math.min(this.tokens + tokensToAdd, maxTokens);
      this.lastRefill = now;
    }
  }

  /**
   * Sleep for the specified duration.
   *
   * @param ms - Duration to sleep in milliseconds
   * @returns Promise that resolves after the specified duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
