import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { UsersService } from './users.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    @Get('me')
    @UseGuards(ClerkAuthGuard)
    async getMe(@Req() req: any) {
        const clerkId = req.user.sub;
        const user = await this.usersService.findByClerkId(clerkId);
        if (!user) return null;

        const activeSubRecord = user.subscriptions?.find(s => s.status === 'active');
        const subscriptionName = activeSubRecord?.subscription?.name || 'free';

        return {
            ...user,
            role: user.role?.name || 'job seeker',
            subscription: subscriptionName,
            subscription_details: activeSubRecord ? {
                name: subscriptionName,
                start_date: activeSubRecord.start_date,
                end_date: activeSubRecord.end_date,
                status: activeSubRecord.status,
                features: activeSubRecord.subscription?.features || {},
            } : null,
        };
    }
}
