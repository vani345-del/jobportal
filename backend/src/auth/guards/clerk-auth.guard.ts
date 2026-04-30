import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private readonly logger = new Logger(ClerkAuthGuard.name);
  private clerkClient;
  private readonly clockSkewInMs: number;

  constructor(private configService: ConfigService) {
    const configuredClockSkewInSeconds = Number(
      this.configService.get<string>('CLERK_JWT_CLOCK_SKEW_SECONDS'),
    );
    const fallbackClockSkewInSeconds = 300;
    const safeClockSkewInSeconds =
      Number.isFinite(configuredClockSkewInSeconds) &&
        configuredClockSkewInSeconds >= 0 &&
        configuredClockSkewInSeconds <= 900
        ? configuredClockSkewInSeconds
        : fallbackClockSkewInSeconds;
    this.clockSkewInMs = safeClockSkewInSeconds * 1000;

    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      this.logger.warn('No authorization header found');
      throw new UnauthorizedException('No authorization header found');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      this.logger.warn('No token found in header');
      throw new UnauthorizedException('No token found');
    }

    try {
      // Verify the token — use a generous clock skew to handle transient timing drift
      const sessionClaims = await this.clerkClient.verifyToken(token, {
        clockSkewInMs: this.clockSkewInMs,
      });

      // Extract user ID from the token
      const userId = sessionClaims.sub;

      // Fetch full user profile from Clerk API
      const fullUser = await this.clerkClient.users.getUser(userId);

      // Attach full user object to request (includes email, name, phone, etc.)
      request['user'] = {
        ...sessionClaims,
        ...fullUser,
      };

      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      const isExpiredToken = /jwt is expired/i.test(errorMessage);
      const isNotActiveYetToken =
        /issued at date claim \(iat\) is in the future|cannot be used prior to not before date claim/i.test(
          errorMessage,
        );

      if (isExpiredToken || isNotActiveYetToken) {
        // These are transient timing issues — log as WARN not ERROR
        // The frontend will silently refresh the token and retry
        this.logger.warn(`Transient Clerk JWT timing issue: ${errorMessage}`);
        throw new UnauthorizedException('TOKEN_EXPIRED');
      }

      this.logger.error(`Clerk token verification failed: ${errorMessage}`);
      throw new UnauthorizedException('Invalid token');
    }
  }
}
