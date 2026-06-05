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
  
  // Cache check results per user ID (val: timestamp when cache expires)
  // We just cache the boolean "isBlocked" state
  private delegationCache = new Map<number, { isUnderManagement: boolean, scopes: string[], expiresAt: number }>();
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

    // 4. Resolve User ID
    const userId = request.dbUser?.id || request.user?.sub;
    if (!userId) {
      return true; // No user to check against
    }

    // 5. Check if user is currently managed by an agent
    const managementData = await this.getManagementData(userId);
    
    if (!managementData.isUnderManagement) {
      return true;
    }

    // 6. Check if any required scope is in the agent's allowed scopes
    const isManaged = requiredScopes.some(scope => managementData.scopes.includes(scope));

    if (isManaged) {
      throw new ForbiddenException({
        statusCode: 403,
        errorCode: 'AGENT_MANAGED',
        message: 'This action is currently being handled by your assigned career agent.',
      });
    }

    return true;
  }

  private async getManagementData(userId: number): Promise<{ isUnderManagement: boolean, scopes: string[] }> {
    const now = Date.now();
    const cached = this.delegationCache.get(userId);

    if (cached && cached.expiresAt > now) {
      return { isUnderManagement: cached.isUnderManagement, scopes: cached.scopes };
    }

    // Query DB for active assignment
    try {
      const activeAssignment = await this.assignmentRepo.createQueryBuilder('assignment')
        .innerJoinAndSelect('assignment.request', 'request')
        .where('request.user_id = :userId', { userId })
        .andWhere("assignment.status = 'active'")
        .andWhere("request.request_status IN ('assigned', 'active')")
        .andWhere('(assignment.expires_at IS NULL OR assignment.expires_at > NOW())')
        .andWhere('(request.subscription_end_date IS NULL OR request.subscription_end_date > NOW())')
        .getOne();

      const result = {
        isUnderManagement: !!activeAssignment,
        scopes: activeAssignment?.allowed_scopes || [],
      };

      // Cache it
      this.delegationCache.set(userId, {
        ...result,
        expiresAt: now + this.CACHE_TTL_MS,
      });

      // Cleanup cache if it grows too large
      if (this.delegationCache.size > 1000) {
        const oldestKeys = Array.from(this.delegationCache.entries())
          .filter(([_, val]) => val.expiresAt < now)
          .map(([key]) => key);
        for (const key of oldestKeys) {
          this.delegationCache.delete(key);
        }
      }

      return result;
    } catch (error) {
      this.logger.error(`Failed to check delegation status for user ${userId}: ${error.message}`);
      return { isUnderManagement: false, scopes: [] };
    }
  }
}
