import {
  createParamDecorator,
  ExecutionContext,
  BadRequestException,
  Injectable,
  CanActivate,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { UsersService } from '../../users/users.service';
import { AgentAssignment } from '../../self-marketing/entities/agent-assignment.entity';
import { resolveEffectiveDelegation } from '../../self-marketing/delegation.guard';

async function resolveSubscriptionUserId(
  req: any,
  assignmentRepo: Repository<AgentAssignment>,
  usersService: UsersService,
): Promise<number> {
  const delegation = await resolveEffectiveDelegation(
    req,
    assignmentRepo,
    usersService,
  );

  if (!delegation?.userId) {
    throw new BadRequestException('User ID not found');
  }

  return delegation.userId;
}

/**
 * SUBSCRIPTION CHECK DECORATOR
 *
 * Usage:
 * @Post('create-resume')
 * @CheckSubscription('resume')
 * async createResume(@Req() req: any) { ... }
 *
 * This decorator will:
 * 1. Check if user has active subscription
 * 2. Check if subscription is not expired
 * 3. Check if usage limit not exceeded
 * 4. Throw BadRequestException if any check fails
 */
export const CheckSubscription = createParamDecorator(
  async (featureAction: string, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    const userId = req.user?.id || req.body?.userId;

    if (!userId) {
      throw new BadRequestException('User ID not found in request');
    }

    if (
      !['resume', 'cover_letter', 'ats', 'match', 'apply'].includes(
        featureAction,
      )
    ) {
      throw new BadRequestException('Invalid feature action');
    }

    const subscriptionsService = req.app.get(SubscriptionsService);
    if (!subscriptionsService) {
      throw new BadRequestException('SubscriptionsService not available');
    }

    // Check subscription validity
    const restriction =
      await subscriptionsService.enforceTrialRestrictions(userId);
    if (!restriction.allowed) {
      throw new BadRequestException(
        restriction.message || 'Subscription restriction',
      );
    }

    // Check feature usage
    const canPerform = await subscriptionsService.canPerformAction(
      userId,
      featureAction as any,
    );
    if (!canPerform.allowed) {
      throw new BadRequestException(
        canPerform.message || `Cannot perform ${featureAction}`,
      );
    }

    return { success: true, message: 'Subscription check passed' };
  },
);

/**
 * REQUIRE PAID PLAN GUARD
 *
 * Usage:
 * @Post('premium-feature')
 * @RequirePaidPlan()
 * async premiumFeature(@Req() req: any) { ... }
 *
 * Blocks free users from accessing premium features
 */
@Injectable()
export class RequirePaidPlanGuard implements CanActivate {
  constructor(
    private subscriptionsService: SubscriptionsService,
    private usersService: UsersService,
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userId = await resolveSubscriptionUserId(
      req,
      this.assignmentRepo,
      this.usersService,
    );

    const activeSub =
      await this.subscriptionsService.getMainSubscription(userId);
    if (!activeSub) {
      throw new BadRequestException('No active subscription found');
    }

    if (activeSub.subscription.name === 'free') {
      throw new BadRequestException('This feature requires a paid plan');
    }

    return true;
  }
}

/**
 * REQUIRE TRIAL CHECK GUARD
 *
 * Ensures trial has not expired
 */
@Injectable()
export class RequireValidTrialGuard implements CanActivate {
  constructor(
    private subscriptionsService: SubscriptionsService,
    private usersService: UsersService,
    @InjectRepository(AgentAssignment)
    private assignmentRepo: Repository<AgentAssignment>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const userId = await resolveSubscriptionUserId(
      req,
      this.assignmentRepo,
      this.usersService,
    );

    const restriction =
      await this.subscriptionsService.enforceTrialRestrictions(userId);
    if (!restriction.allowed) {
      throw new BadRequestException(restriction.message);
    }

    return true;
  }
}
