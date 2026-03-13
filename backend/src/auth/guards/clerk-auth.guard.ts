import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createClerkClient } from '@clerk/clerk-sdk-node';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private clerkClient;

  constructor(private configService: ConfigService) {
    this.clerkClient = createClerkClient({
      secretKey: this.configService.get<string>('CLERK_SECRET_KEY'),
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      console.error('No authorization header found');
      throw new UnauthorizedException('No authorization header found');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      console.error('No token found in header');
      throw new UnauthorizedException('No token found');
    }

    try {
      // Verify the token first
      const sessionClaims = await this.clerkClient.verifyToken(token);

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
      console.error('Clerk Token Verification Error:', err.message);
      throw new UnauthorizedException(`Invalid token: ${err.message}`);
    }
  }
}
