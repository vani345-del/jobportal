import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentAssignment } from './entities/agent-assignment.entity';
import { UsersService } from '../users/users.service';
import { SetMetadata } from '@nestjs/common';
import { DEFAULT_AGENT_SCOPES } from './scopes.constants';

export const DELEGATION_SCOPE_KEY = 'delegation_scope';

/** Decorates a route with the required delegation scope. */
export const RequireScope = (scope: string) =>
  SetMetadata(DELEGATION_SCOPE_KEY, scope);

/**
 * DelegationGuard — must run AFTER ClerkAuthGuard.
 *
 * Security contract:
 * 1. Caller must have role = 'agent'.
 * 2. X-Acting-As-User-Id header must be present.
 * 3. An active, non-expired agent_assignments row must exist for (agentId, userId).
 * 4. The required scope (if declared via @RequireScope) must be in allowed_scopes.
 *
 * On success, attaches req.delegation = { userId, agentId, scopes, assignmentId }.
 */
@Injectable()
export class DelegationGuard implements CanActivate {
  constructor(
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
    private reflector: Reflector,
    private usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const clerkUser = request.user;

    if (!clerkUser?.sub) {
      throw new UnauthorizedException('Not authenticated');
    }

    // Resolve DB user to check role, using cached req.dbUser if populated by IsActiveGuard
    const dbUser = request.dbUser || await this.usersService.findByClerkId(clerkUser.sub);
    if (!dbUser) {
      throw new UnauthorizedException('User not found');
    }

    if (dbUser.role?.name !== 'agent') {
      throw new ForbiddenException('Only agents may use delegation sessions');
    }

    const targetUserIdRaw = request.headers['x-acting-as-user-id'];
    if (!targetUserIdRaw) {
      throw new BadRequestException('X-Acting-As-User-Id header is required');
    }

    const targetUserId = Number(targetUserIdRaw);
    if (isNaN(targetUserId) || targetUserId <= 0) {
      throw new BadRequestException(
        'X-Acting-As-User-Id must be a valid user ID',
      );
    }

    // Prevent agents from delegating to themselves
    if (targetUserId === dbUser.id) {
      throw new ForbiddenException('Cannot delegate to own account');
    }

    const assignment = await this.assignmentRepo.findOne({
      where: {
        agent_id: dbUser.id,
        status: 'active',
        request: { user_id: targetUserId },
      },
      relations: ['request'],
    });

    if (!assignment) {
      throw new ForbiddenException('No active assignment found for this user');
    }

    if (assignment.expires_at && assignment.expires_at < new Date()) {
      throw new ForbiddenException('Assignment has expired');
    }

    const requiredScope = this.reflector.get<string>(
      DELEGATION_SCOPE_KEY,
      context.getHandler(),
    );

    if (requiredScope && !assignment.allowed_scopes.includes(requiredScope)) {
      throw new ForbiddenException(
        `Scope '${requiredScope}' is not granted for this delegation`,
      );
    }

    // Attach delegation context for use in controllers/services
    request.delegation = {
      userId: targetUserId,
      agentId: dbUser.id,
      scopes: assignment.allowed_scopes,
      assignmentId: assignment.id,
    };

    return true;
  }
}

export interface DelegationContext {
  userId: number;
  agentId: number;
  scopes: string[];
  assignmentId: number;
}

export interface EffectiveDelegation {
  userId: number;
  isDelegate: boolean;
  agentId?: number;
  assignmentId?: number;
}

/**
 * resolveEffectiveDelegation — call this inside any controller endpoint instead of
 * `usersService.findByClerkId(req.user.sub)` when the endpoint should support
 * both normal users and agents acting on behalf of users.
 *
 * - No X-Acting-As-User-Id header → resolves the caller's own DB user id.
 * - Header present → validates agent role + active assignment + optional scope,
 *   then returns the target user's id with isDelegate=true.
 *
 * Returns null when there is no authenticated user at all (new user with no DB row
 * AND no delegation header).  Callers may return an empty 200 in that case.
 *
 * Throws ForbiddenException / BadRequestException on any policy violation.
 */
export async function resolveEffectiveDelegation(
  req: any,
  assignmentRepo: Repository<AgentAssignment>,
  usersService: UsersService,
  requiredScope?: string,
): Promise<EffectiveDelegation | null> {
  const targetUserIdRaw = req.headers?.['x-acting-as-user-id'];

  if (!targetUserIdRaw) {
    // Normal (non-delegation) flow
    const dbUser = await usersService.findByClerkId(req.user?.sub);
    if (!dbUser) return null;
    return { userId: dbUser.id, isDelegate: false };
  }

  // Delegation flow — agent is acting as another user
  const targetUserId = Number(targetUserIdRaw);
  if (isNaN(targetUserId) || targetUserId <= 0) {
    throw new BadRequestException(
      'X-Acting-As-User-Id must be a valid user ID',
    );
  }

  const agentDbUser = await usersService.findByClerkId(req.user?.sub);
  if (!agentDbUser) {
    throw new UnauthorizedException('Agent user not found');
  }

  if (agentDbUser.role?.name !== 'agent') {
    throw new ForbiddenException('Only agents may use delegation sessions');
  }

  if (targetUserId === agentDbUser.id) {
    throw new ForbiddenException('Cannot delegate to own account');
  }

  const assignment = await assignmentRepo.findOne({
    where: {
      agent_id: agentDbUser.id,
      status: 'active',
      request: { user_id: targetUserId },
    },
    relations: ['request'],
  });

  if (!assignment) {
    throw new ForbiddenException('No active assignment found for this user');
  }

  if (assignment.expires_at && assignment.expires_at < new Date()) {
    throw new ForbiddenException('Assignment has expired');
  }

  // Auto-upgrade: persist any DEFAULT_AGENT_SCOPES that are missing from this
  // assignment (e.g. scopes added after the assignment was originally created).
  const missingDefaults = DEFAULT_AGENT_SCOPES.filter(
    (s) => !assignment.allowed_scopes.includes(s),
  );
  if (missingDefaults.length > 0) {
    assignment.allowed_scopes = [
      ...assignment.allowed_scopes,
      ...missingDefaults,
    ];
    await assignmentRepo.save(assignment);
  }

  if (requiredScope && !assignment.allowed_scopes.includes(requiredScope)) {
    throw new ForbiddenException(
      `Scope '${requiredScope}' is not granted for this delegation`,
    );
  }

  return {
    userId: targetUserId,
    isDelegate: true,
    agentId: agentDbUser.id,
    assignmentId: assignment.id,
  };
}
