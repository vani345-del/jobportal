import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AGENT_MANAGED_SCOPES_KEY } from '../decorators/agent-managed-scope.decorator';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { SelfMarketingRequest } from '../../self-marketing/entities/self-marketing-request.entity';

@Injectable()
export class AgentManagedGuard implements CanActivate {
  private readonly logger = new Logger(AgentManagedGuard.name);

  // Cache management state keyed by the requester identity (Clerk id, or "db:<id>"
  // when the DB user is already resolved). We cache the boolean "isUnderManagement"
  // state so each mutating request usually costs zero DB queries.
  private delegationCache = new Map<string, { isUnderManagement: boolean, scopes: string[], expiresAt: number }>();
  private readonly CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes

  constructor(
    private reflector: Reflector,
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
    @InjectRepository(SelfMarketingRequest)
    private requestRepo: Repository<SelfMarketingRequest>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(AGENT_MANAGED_SCOPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // 1. Pass if no scopes defined
    if (!requiredScopes || requiredScopes.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();

    // 2. ONLY Block state-mutating requests. GET/OPTIONS/HEAD always pass (Read-Only Mode)
    if (['GET', 'OPTIONS', 'HEAD'].includes(request.method)) {
      return true;
    }

    // 3. Skip if this is an agent making a delegation request
    if (request.headers['x-acting-as-user-id']) {
      return true;
    }

    // 4. Identify the requester.
    //    NOTE: This guard is registered as a global APP_GUARD, so it runs BEFORE the
    //    controller-scoped ClerkAuthGuard/IsActiveGuard. That means `request.dbUser`
    //    is normally NOT populated yet, and `request.user.sub` is the *Clerk* string id
    //    (e.g. "user_2abc..."), which never matches the numeric `user_id` column.
    //    Rather than doing a separate lookup to resolve the Clerk id -> DB user id, we
    //    join through the request's `user` relation and filter on the Clerk id directly,
    //    keeping this to a single indexed query (cached for CACHE_TTL_MS).
    const dbUserId: number | undefined = request.dbUser?.id;
    let clerkUserId: string | undefined = request.user?.sub;

    // If ClerkAuthGuard hasn't run yet (because this is an APP_GUARD), manually
    // extract the `sub` claim from the JWT. We don't need to verify the token here
    // because ClerkAuthGuard will run immediately after and throw 401 if it's invalid.
    if (!clerkUserId && request.headers.authorization?.startsWith('Bearer ')) {
      const token = request.headers.authorization.split(' ')[1];
      if (token) {
        try {
          const payloadStr = Buffer.from(token.split('.')[1], 'base64').toString();
          const payload = JSON.parse(payloadStr);
          clerkUserId = payload.sub;
        } catch (e) {
          // Ignore parse errors; ClerkAuthGuard handles invalid tokens.
        }
      }
    }

    if (!dbUserId && !clerkUserId) {
      return true; // No authenticated user to check against
    }

    // 5. Check if user is currently managed by an agent
    const managementData = dbUserId
      ? await this.getManagementData(`db:${dbUserId}`, { dbUserId })
      : await this.getManagementData(clerkUserId!, { clerkUserId });

    if (!managementData.isUnderManagement) {
      return true;
    }

    // 6. Check if any required scope is in the agent's allowed scopes
    const isManaged = requiredScopes.some(scope => managementData.scopes.includes('*') || managementData.scopes.includes(scope));

    if (isManaged) {
      throw new ForbiddenException({
        statusCode: 403,
        errorCode: 'AGENT_MANAGED',
        message: 'This action is currently being handled by your assigned career agent.',
      });
    }

    return true;
  }

  /**
   * Determine whether the requester is currently managed by an agent. Cached per
   * identity for CACHE_TTL_MS.
   *
   * SOURCE OF TRUTH: the `agent_assignments` table — this is exactly what
   * `DelegationGuard` / `resolveEffectiveDelegation` use to decide an agent has an
   * active assignment over a user. An assignment is "active management" when
   * `status = 'active'` and (`expires_at IS NULL OR expires_at > NOW()`). The
   * assignment links to the user via its `request` relation (`request.user_id`).
   *
   * NOTE: we intentionally do NOT key off `self_marketing_requests.request_status`
   * here — that is a different lifecycle signal and does not reliably indicate that
   * an agent currently controls the account (that's what was letting saves through).
   *
   * `cacheKey` is the cache identity ("db:<id>" or the Clerk id). `identity` carries
   * exactly one of `dbUserId` / `clerkUserId` to drive a single, indexed lookup:
   *   - dbUserId    -> filter on request.user_id directly
   *   - clerkUserId -> inner join request.user and filter on the indexed clerk_user_id
   *
   * Only `assignment.id` is selected (no entity hydration), keeping the query cheap.
   */
  private async getManagementData(
    cacheKey: string,
    identity: { dbUserId?: number; clerkUserId?: string },
  ): Promise<{ isUnderManagement: boolean, scopes: string[] }> {
    const now = Date.now();
    const cached = this.delegationCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
      return { isUnderManagement: cached.isUnderManagement, scopes: cached.scopes };
    }

    try {
      const qb = this.assignmentRepo.createQueryBuilder('assignment')
        .select(['assignment.id', 'assignment.allowed_scopes'])
        .innerJoin('assignment.request', 'request')
        .where("assignment.status = 'active'")
        .andWhere('(assignment.expires_at IS NULL OR assignment.expires_at > NOW())')
        .limit(1);

      if (identity.dbUserId !== undefined) {
        qb.andWhere('request.user_id = :userId', { userId: identity.dbUserId });
      } else {
        qb.innerJoin('request.user', 'u')
          .andWhere('u.clerk_user_id = :clerkUserId', { clerkUserId: identity.clerkUserId });
      }

      const activeAssignment = await qb.getOne();

      const result = {
        isUnderManagement: !!activeAssignment,
        // Surface the assignment's granted scopes (fallback to '*' if none recorded).
        scopes: activeAssignment
          ? (activeAssignment.allowed_scopes?.length ? activeAssignment.allowed_scopes : ['*'])
          : [],
      };

      // Cache it
      this.delegationCache.set(cacheKey, {
        ...result,
        expiresAt: now + this.CACHE_TTL_MS,
      });

      // Cleanup cache if it grows too large
      if (this.delegationCache.size > 1000) {
        for (const [key, val] of this.delegationCache.entries()) {
          if (val.expiresAt < now) {
            this.delegationCache.delete(key);
          }
        }
      }

      return result;
    } catch (error) {
      this.logger.error(`Failed to check delegation status for ${cacheKey}: ${error.message}`);
      return { isUnderManagement: false, scopes: [] };
    }
  }
}
