import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { createClerkClient } from '@clerk/clerk-sdk-node';

@Injectable()
export class ClerkAuthGuard implements CanActivate {
    private clerkClient = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const authHeader = request.headers.authorization;

        if (!authHeader) {
            throw new UnauthorizedException('No authorization header found');
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            throw new UnauthorizedException('No token found');
        }

        try {
            const sessionClaims = await this.clerkClient.verifyToken(token);
            request['user'] = sessionClaims;
            return true;
        } catch (err) {
            throw new UnauthorizedException('Invalid token');
        }
    }
}
