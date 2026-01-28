import {
    CanActivate,
    ExecutionContext,
    Injectable,
    ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../users/users.service';
import { SubscriptionStatus } from '../../users/entities/user-subscription.entity';

@Injectable()
export class SubscriptionGuard implements CanActivate {
    constructor(
        private reflector: Reflector,
        private usersService: UsersService,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredSubscriptions = this.reflector.get<string[]>(
            'subscriptions',
            context.getHandler(),
        );

        const request = context.switchToHttp().getRequest();
        const clerkUser = request.user;

        if (!clerkUser) {
            return false;
        }

        const user = await this.usersService.findByClerkId(clerkUser.sub);

        if (!user) {
            throw new ForbiddenException('User not found');
        }

        const activeSub = user.subscriptions?.find(
            (s) => s.status === SubscriptionStatus.ACTIVE && new Date(s.end_date) > new Date()
        );

        if (!activeSub) {
            throw new ForbiddenException('No active subscription found or subscription expired');
        }

        if (requiredSubscriptions && !requiredSubscriptions.includes(activeSub.subscription.name)) {
            throw new ForbiddenException(`This action requires a ${requiredSubscriptions.join(' or ')} subscription`);
        }

        return true;
    }
}
