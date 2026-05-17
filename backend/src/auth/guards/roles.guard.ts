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
  ) {}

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

    const user = await this.usersService.findRoleByClerkId(clerkUser.sub);

    if (!user || !user.role || !requiredRoles.includes(user.role.name)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const roleName = String(user.role?.name || '').toLowerCase();
    const consultantRoleRequired = requiredRoles.some(
      (role) => String(role).toLowerCase() === 'consultant',
    );

    if (roleName === 'consultant' && consultantRoleRequired) {
      const consultantAccountEnabled =
        await this.usersService.isConsultantAccountEnabled(
          user.id,
          user.role?.name,
        );

      if (!consultantAccountEnabled) {
        throw new ForbiddenException(
          'Consultant account disabled. Please contact support or admin.',
        );
      }
    }

    return true;
  }
}
