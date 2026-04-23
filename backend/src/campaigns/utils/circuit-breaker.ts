/**
 * Circuit Breaker Utility
 *
 * Implements the circuit breaker pattern to prevent cascading failures
 * during high error rates in email delivery. The circuit breaker monitors
 * the failure rate over a sliding window and trips when the threshold is exceeded.
 *
 * States:
 * - closed: Normal operation, requests are allowed through
 * - open: Circuit is tripped, requests are blocked
 * - half-open: Testing state, limited requests allowed to check if service recovered
 *
 * @requirements 9.5, 9.6
 */

import {
  CircuitBreakerConfig,
  CircuitBreakerState,
  CircuitState,
  DEFAULT_CIRCUIT_BREAKER_CONFIG,
  ICircuitBreaker,
} from '../interfaces';

export class CircuitBreaker implements ICircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private successes = 0;
  private totalInWindow = 0;
  private lastFailureTime: number | null = null;
  private readonly config: CircuitBreakerConfig;

  /**
   * Create a new CircuitBreaker instance
   *
   * @param config - Configuration options for the circuit breaker
   * @param config.failureThreshold - Percentage of failures that triggers the circuit to open (default: 20%)
   * @param config.windowSize - Number of consecutive emails to track for failure rate calculation (default: 100)
   * @param config.resetTimeout - Time in milliseconds before attempting to close the circuit (default: 60000ms)
   */
  constructor(config: Partial<CircuitBreakerConfig> = {}) {
    this.config = {
      ...DEFAULT_CIRCUIT_BREAKER_CONFIG,
      ...config,
    };
  }

  /**
   * Record a successful email delivery.
   * Updates the success count and may transition state from half-open to closed.
   */
  recordSuccess(): void {
    this.successes++;
    this.totalInWindow++;

    // If in half-open state and we get a success, transition back to closed
    if (this.state === 'half-open') {
      this.reset();
    }

    this.checkWindow();
  }

  /**
   * Record a failed email delivery.
   * Updates the failure count and may trip the circuit if threshold is exceeded.
   */
  recordFailure(): void {
    this.failures++;
    this.totalInWindow++;
    this.lastFailureTime = Date.now();

    this.checkThreshold();
    this.checkWindow();
  }

  /**
   * Check if the circuit is currently open (blocking requests).
   *
   * If the circuit is open and the reset timeout has passed, it transitions
   * to half-open state to allow a test request through.
   *
   * @returns true if the circuit is open and requests should be blocked
   */
  isOpen(): boolean {
    if (this.state === 'open') {
      // Check if reset timeout has passed
      if (
        this.lastFailureTime &&
        Date.now() - this.lastFailureTime > this.config.resetTimeout
      ) {
        // Transition to half-open to allow a test request
        this.state = 'half-open';
        return false;
      }
      return true;
    }
    return false;
  }

  /**
   * Get the current state of the circuit breaker.
   *
   * @returns The current circuit breaker state including counts and timestamps
   */
  getState(): CircuitBreakerState {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      totalInWindow: this.totalInWindow,
      lastFailureTime: this.lastFailureTime,
    };
  }

  /**
   * Reset the circuit breaker to its initial closed state.
   * Clears all counters and timestamps.
   */
  reset(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successes = 0;
    this.totalInWindow = 0;
    this.lastFailureTime = null;
  }

  /**
   * Check if the failure rate exceeds the threshold and trip the circuit if needed.
   * Only checks when we have enough samples in the window.
   */
  private checkThreshold(): void {
    // Only check threshold when we have enough samples
    if (this.totalInWindow >= this.config.windowSize) {
      const failureRate = (this.failures / this.totalInWindow) * 100;
      if (failureRate >= this.config.failureThreshold) {
        this.state = 'open';
      }
    }
  }

  /**
   * Check if the window is full and reset counters if needed.
   * This implements the sliding window behavior.
   */
  private checkWindow(): void {
    if (this.totalInWindow >= this.config.windowSize) {
      // Reset window counters but keep state
      this.failures = 0;
      this.successes = 0;
      this.totalInWindow = 0;
    }
  }
}
