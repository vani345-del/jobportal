import { SetMetadata } from '@nestjs/common';

export const AGENT_MANAGED_SCOPES_KEY = 'agentManagedScopes';

/**
 * Decorator to mark a controller or method with the agent scopes it modifies.
 * Used by AgentManagedGuard to block user mutations when an agent is active.
 * Only non-GET requests are blocked.
 */
export const AgentManagedScope = (...scopes: string[]) => 
  SetMetadata(AGENT_MANAGED_SCOPES_KEY, scopes);
