import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { UsersService } from './users.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    @Get('me')
    @UseGuards(ClerkAuthGuard)
    async getMe(@Req() req: any) {
        // The guard attaches the clerk user claims to req.user
        // We use the 'sub' claim which is the Clerk User ID
        const clerkId = req.user.sub;
        return this.usersService.findByClerkId(clerkId);
    }
}
