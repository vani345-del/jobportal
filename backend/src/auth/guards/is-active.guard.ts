import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { UsersService } from '../../users/users.service';

interface CacheEntry {
  user: any;
  expiresAt: number;
}

/**
 * IsActiveGuard - Enforces user account active status
 *
 * This guard checks if a user's account is active (is_active = true).
 * If the account is inactive, the user is blocked from accessing the endpoint.
 *
 * Usage:
 * @UseGuards(ClerkAuthGuard, IsActiveGuard)
 *
 * This guard should be applied AFTER ClerkAuthGuard to ensure the user is authenticated first.
 */
@Injectable()
export class IsActiveGuard implements CanActivate {
  private readonly logger = new Logger(IsActiveGuard.name);
  private userCache = new Map<string, CacheEntry>();
  private readonly CACHE_TTL_MS = 60 * 1000; // 1 minute cache

  constructor(private usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const clerkUserId = request.user?.sub;

    if (!clerkUserId) {
      this.logger.warn('IsActiveGuard: No Clerk user ID found in request');
      throw new UnauthorizedException('User not authenticated');
    }

    try {
      let user: any = null;
      const now = Date.now();
      const cached = this.userCache.get(clerkUserId);

      if (cached && cached.expiresAt > now) {
        user = cached.user;
      } else {
        // Find user in database with minimal relations to improve performance
        user = await this.usersService.findLightweightUserByClerkId(clerkUserId);

        if (!user) {
          this.logger.warn(
            `IsActiveGuard: User not found for Clerk ID: ${clerkUserId}`,
          );
          throw new UnauthorizedException('User not found in database');
        }

        // Cache the user object
        this.userCache.set(clerkUserId, {
          user,
          expiresAt: now + this.CACHE_TTL_MS,
        });

        // Cleanup expired entries periodically to prevent memory leaks
        if (this.userCache.size > 1000) {
          for (const [key, entry] of this.userCache.entries()) {
            if (entry.expiresAt < now) {
              this.userCache.delete(key);
            }
          }
        }
      }

      // Check if user account is active
      if (!user.is_active) {
        this.logger.warn(
          `IsActiveGuard: Inactive user attempted access - User ID: ${user.id}, Email: ${user.email}`,
        );
        throw new UnauthorizedException(
          'Your account has been deactivated. Please contact support at hello@careerpanda.ai for assistance.',
        );
      }

      // Attach full user object to request for later use in controllers
      request.dbUser = user;

      // Only debug log if not cached to avoid spam
      if (!cached || cached.expiresAt <= now) {
        this.logger.debug(
          `IsActiveGuard: Active user verified - User ID: ${user.id}`,
        );
      }
      return true;
    } catch (error) {
      // Re-throw UnauthorizedException as-is
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      // Log unexpected errors
      this.logger.error(
        `IsActiveGuard: Unexpected error checking user active status`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new UnauthorizedException('Unable to verify account status');
    }
  }
}
