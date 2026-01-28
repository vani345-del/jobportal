import {
    CanActivate,
    ExecutionContext,
    Injectable,
    ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../users/users.service';

@Injectable()
export class RolesGuard implements CanActivate {
    constructor(
        private reflector: Reflector,
        private usersService: UsersService,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredRoles = this.reflector.get<string[]>(
            'roles',
            context.getHandler(),
        );
        if (!requiredRoles) {
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const clerkUser = request.user; // Set by ClerkAuthGuard

        if (!clerkUser) {
            return false;
        }

        const user = await this.usersService.findByClerkId(clerkUser.sub);

        if (!user || !user.role || !requiredRoles.includes(user.role.name)) {
            throw new ForbiddenException('Insufficient permissions');
        }

        return true;
    }
}
