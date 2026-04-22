import { Controller, Get, Post, Body, Req, UseGuards, UnauthorizedException, Request, Query, BadRequestException } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UsageStatsDto, SubscriptionLimitCheckDto } from './dto/usage-stats.dto';

@Controller('subscriptions')
export class SubscriptionsController {
    constructor(
        private readonly subscriptionsService: SubscriptionsService,
        private readonly usersService: UsersService
    ) { }

    @Get('plans')
    async getPlans() {
        return this.subscriptionsService.getPlans();
    }

    @Get('check-restriction')
    @UseGuards(ClerkAuthGuard)
    async checkRestriction(@Req() req: any, @Query('action') action: string): Promise<SubscriptionLimitCheckDto> {
        if (!['resume', 'cover_letter', 'ats', 'match', 'apply'].includes(action)) {
            throw new BadRequestException('Invalid action');
        }
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        
        const result = await this.subscriptionsService.canPerformAction(user.id, action as any);
        const usage = await this.subscriptionsService.getUsageStats(user.id);
        
        let current = 0;
        let max = 0;
        
        if (usage) {
            switch (action) {
                case 'ats':
                    current = usage.atsRuns.current;
                    max = usage.atsRuns.max;
                    break;
                case 'resume':
                    current = usage.resumes.current;
                    max = usage.resumes.max;
                    break;
                case 'cover_letter':
                    current = usage.coverLetters.current;
                    max = usage.coverLetters.max;
                    break;
                case 'match':
                    current = usage.jobMatches.current;
                    max = usage.jobMatches.max;
                    break;
                case 'apply':
                    current = usage.jobApplies.current;
                    max = usage.jobApplies.max;
                    break;
            }
        }
        
        return {
            allowed: result.allowed,
            message: result.message,
            current,
            max,
            planName: usage?.planName || 'free'
        };
    }

    @UseGuards(ClerkAuthGuard)
    @Post('create-order')
    async createOrder(@Req() req: any, @Body() body: CreateOrderDto) {
        console.log('[SubscriptionsController] createOrder request:', { body, user: req.user.sub });
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        const origin = req.headers.origin;
        console.log('[SubscriptionsController] creating order for user:', user.id, 'plan:', body.planId);
        return this.subscriptionsService.createOrder(user.id, body.planId, origin);
    }

    @UseGuards(ClerkAuthGuard)
    @Post('verify-payment')
    async verifyPayment(@Req() req: any, @Body() body: { planId: number, paymentDetails: any }) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.verifyPayment(user.id, body.planId, body.paymentDetails);
    }

    @Get('trial-status')
    @UseGuards(ClerkAuthGuard)
    async getTrialStatus(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.getTrialStatus(user.id);
    }

    @Get('usage')
    @UseGuards(ClerkAuthGuard)
    async getUsageStats(@Req() req: any): Promise<UsageStatsDto | null> {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.getUsageStatsWithTrial(user.id);
    }

    @Post('extend-trial')
    @UseGuards(ClerkAuthGuard)
    async extendTrial(@Req() req: any, @Body() body: { additionalDays: number }) {
        if (!body.additionalDays || body.additionalDays < 1) {
            throw new BadRequestException('additionalDays must be >= 1');
        }
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.extendTrial(user.id, body.additionalDays);
    }
}
