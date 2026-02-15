import { Controller, Post, UseGuards, Req, Patch, Body } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';

@Controller('auth')
export class AuthController {
    constructor(private usersService: UsersService) { }

    @Post('sync')
    @UseGuards(ClerkAuthGuard)
    async syncUser(@Req() req: any) {
        const clerkUser = req.user;


        const email = clerkUser.email || clerkUser.primary_email_address;
        const name = clerkUser.name || clerkUser.full_name || 'User';
        const contactNumber = clerkUser.contactNumber;



        const { user, isNewUser } = await this.usersService.findOrCreateByClerkId(
            clerkUser.sub,
            email,
            name,
            contactNumber,
        );

        const activeSub = user.subscriptions?.find(s => s.status === 'active')?.subscription?.name || 'free';

        return {
            user: {
                id: user.id,
                role: user.role?.name || 'student',
                subscription: activeSub,
                onboardingCompleted: user.onboarding_completed,
            },
            isNewUser,
            token: req.headers.authorization?.split(' ')[1] || '',
        };
    }

    @Patch('onboarding/complete')
    @UseGuards(ClerkAuthGuard)
    async completeOnboarding(@Req() req: any) {
        const clerkUser = req.user;
        console.log('Completing onboarding for user:', clerkUser.sub);

        const email = clerkUser.email || clerkUser.primary_email_address;
        const name = clerkUser.name || clerkUser.full_name || 'User';
        const contactNumber = clerkUser.contactNumber;

        const user = await this.usersService.completeOnboarding(clerkUser.sub, email, name, contactNumber);

        return {
            success: true,
            onboardingCompleted: user.onboarding_completed,
        };
    }
}
