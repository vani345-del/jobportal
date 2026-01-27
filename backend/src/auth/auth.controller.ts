import { Controller, Post, UseGuards, Req } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';

@Controller('auth')
export class AuthController {
    constructor(private usersService: UsersService) { }

    @Post('sync')
    @UseGuards(ClerkAuthGuard)
    async syncUser(@Req() req: any) {
        const clerkUser = req.user;
        // Clerk token claims include email and name/full_name depending on config
        const email = clerkUser.email || clerkUser.primary_email_address;
        const name = clerkUser.name || clerkUser.full_name || 'User';
        const contactNumber = clerkUser.contactNumber;

        return this.usersService.findOrCreateByClerkId(
            clerkUser.sub,
            email,
            name,
            contactNumber,
        );
    }
}
