import { Controller, Get, Post, Body, Req, UseGuards, Query, Ip, UnauthorizedException } from '@nestjs/common';
import { ReferralsService } from './referrals.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';

@Controller('referrals')
export class ReferralsController {
    constructor(
        private readonly referralsService: ReferralsService,
        private readonly usersService: UsersService
    ) { }

    // Referral click tracking removed - using referral_click_count in users table instead
    // The cp.referral_clicks table has been removed

    @UseGuards(ClerkAuthGuard)
    @Get('link')
    async getLink(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getReferralLink(user.id);
    }

    @UseGuards(ClerkAuthGuard)
    @Get('analytics')
    async getAnalytics(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getAnalytics(user.id);
    }

    @UseGuards(ClerkAuthGuard)
    @Get('history')
    async getHistory(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getHistory(user.id);
    }
}
