/**
 * Circuit Breaker Interface
 *
 * Defines the contract for the circuit breaker pattern used to
 * prevent cascading failures during high error rates in email delivery.
 */

/**
 * Configuration for the circuit breaker
 *
 * @property failureThreshold - Percentage of failures that triggers the circuit to open (default: 20%)
 * @property windowSize - Number of consecutive emails to track for failure rate calculation (default: 100)
 * @property resetTimeout - Time in milliseconds before attempting to close the circuit (default: 60000ms)
 */
export interface CircuitBreakerConfig {
  failureThreshold: number;
  windowSize: number;
  resetTimeout: number;
}

/**
 * Default circuit breaker configuration values
 */
export const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 20,
  windowSize: 100,
  resetTimeout: 60000,
};

/**
 * Possible states of the circuit breaker
 *
 * - 'closed': Normal operation, requests are allowed through
 * - 'open': Circuit is tripped, requests are blocked
 * - 'half-open': Testing state, limited requests allowed to check if service recovered
 */
export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * Current state of the circuit breaker
 *
 * @property state - Current circuit state ('closed', 'open', or 'half-open')
 * @property failures - Number of failures in the current window
 * @property successes - Number of successes in the current window
 * @property totalInWindow - Total number of requests tracked in the current window
 * @property lastFailureTime - Timestamp of the last failure (null if no failures)
 */
export interface CircuitBreakerState {
  state: CircuitState;
  failures: number;
  successes: number;
  totalInWindow: number;
  lastFailureTime: number | null;
}

/**
 * Circuit breaker interface for preventing cascading failures
 *
 * Implements the circuit breaker pattern to stop processing when
 * the failure rate exceeds the configured threshold.
 */
export interface ICircuitBreaker {
  /**
   * Record a successful email delivery.
   * Updates the success count and may transition state from half-open to closed.
   */
  recordSuccess(): void;

  /**
   * Record a failed email delivery.
   * Updates the failure count and may trip the circuit if threshold is exceeded.
   */
  recordFailure(): void;

  /**
   * Check if the circuit is currently open (blocking requests).
   *
   * @returns true if the circuit is open and requests should be blocked
   */
  isOpen(): boolean;

  /**
   * Get the current state of the circuit breaker.
   *
   * @returns The current circuit breaker state including counts and timestamps
   */
  getState(): CircuitBreakerState;

  /**
   * Reset the circuit breaker to its initial closed state.
   * Clears all counters and timestamps.
   */
  reset(): void;
}
