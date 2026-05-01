import { Controller, Get, Post, Body, Req, UseGuards, UnauthorizedException, Request, Query, BadRequestException, NotFoundException } from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { IsActiveGuard } from '../auth/guards/is-active.guard';
import { UsersService } from '../users/users.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UsageStatsDto, SubscriptionLimitCheckDto } from './dto/usage-stats.dto';
import { ConsultationBenefitService } from '../consultation/consultation-benefit.service';

@Controller('subscriptions')
export class SubscriptionsController {
    constructor(
        private readonly subscriptionsService: SubscriptionsService,
        private readonly usersService: UsersService,
        private readonly consultationBenefitService: ConsultationBenefitService,
    ) { }

    /**
     * TASK 15: Get all plans with optional filtering
     * Query params: is_addon (boolean), is_trial (boolean)
     * PUBLIC ENDPOINT - No authentication required
     */
    @Get('plans')
    async getPlans(
        @Query('is_addon') isAddon?: string,
        @Query('is_trial') isTrial?: string,
        @Query('ids') ids?: string
    ) {
        const filters: { is_addon?: boolean; is_trial?: boolean; ids?: number[] } = {};
        
        if (isAddon !== undefined) {
            filters.is_addon = isAddon === 'true';
        }
        
        if (isTrial !== undefined) {
            filters.is_trial = isTrial === 'true';
        }
        
        if (ids !== undefined) {
            filters.ids = ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
        }
        
        return this.subscriptionsService.getPlans(filters);
    }

    @Get('check-restriction')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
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

    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    @Post('create-order')
    async createOrder(@Req() req: any, @Body() body: CreateOrderDto) {
        console.log('[SubscriptionsController] createOrder request:', { body, user: req.user.sub });
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        const origin = req.headers.origin;
        console.log('[SubscriptionsController] creating order for user:', user.id, 'plan:', body.planId);
        return this.subscriptionsService.createOrder(user.id, body.planId, origin);
    }

    /**
     * TASK 11: Add-on purchase endpoint
     * Allows users to purchase add-on plans on top of their existing subscription
     */
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    @Post('purchase-addon')
    async purchaseAddon(@Req() req: any, @Body() body: CreateOrderDto) {
        console.log('[SubscriptionsController] purchase-addon request:', { body, user: req.user.sub });
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        
        // TASK 11.2: Accept userId, planId, origin parameters
        const origin = req.headers.origin;
        
        // TASK 11.4: Call createOrder() with add-on plan (validation happens in service)
        console.log('[SubscriptionsController] purchasing add-on for user:', user.id, 'plan:', body.planId);
        
        // TASK 11.5: Return orderId, redirectUrl, amount, currency
        return this.subscriptionsService.createOrder(user.id, body.planId, origin);
    }

    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    @Post('verify-payment')
    async verifyPayment(@Req() req: any, @Body() body: { planId: number, paymentDetails: any }) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.verifyPayment(user.id, body.planId, body.paymentDetails);
    }

    @Get('trial-status')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    async getTrialStatus(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.getTrialStatus(user.id);
    }

    @Get('usage')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    async getUsageStats(@Req() req: any): Promise<UsageStatsDto | null> {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.getUsageStats(user.id);
    }

    @Post('extend-trial')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    async extendTrial(@Req() req: any, @Body() body: { additionalDays: number }) {
        if (!body.additionalDays || body.additionalDays < 1) {
            throw new BadRequestException('additionalDays must be >= 1');
        }
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.extendTrial(user.id, body.additionalDays);
    }

    /**
     * Check if user is eligible to start a free trial
     * Returns eligibility status and reason
     */
    @Get('trial-eligibility')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    async checkTrialEligibility(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.subscriptionsService.checkTrialEligibility(user.id);
    }

    /**
     * TASK 16: Trial upgrade endpoint
     * Allow users on trial to upgrade to paid plan early
     */
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    @Post('upgrade-from-trial')
    async upgradeFromTrial(@Req() req: any, @Body() body: CreateOrderDto) {
        console.log('[SubscriptionsController] upgrade-from-trial request:', { body, user: req.user.sub });
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        
        const origin = req.headers.origin;
        console.log('[SubscriptionsController] upgrading from trial for user:', user.id, 'plan:', body.planId);
        
        return this.subscriptionsService.upgradeFromTrial(user.id, body.planId, origin);
    }

    /**
     * TASK 10.1: Get consultation benefits for authenticated user
     * Returns aggregated consultation benefits across all active subscriptions
     */
    @Get('consultation-benefits')
    @UseGuards(ClerkAuthGuard, IsActiveGuard)
    async getConsultationBenefits(@Req() req: any) {
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        
        // Get active subscriptions with benefits
        const activeSubscriptions = await this.consultationBenefitService.getActiveSubscriptionsWithBenefits(user.id);
        
        if (activeSubscriptions.length === 0) {
            throw new NotFoundException('No active subscription found');
        }
        
        // Get user benefit details
        const benefits = await this.consultationBenefitService.getUserBenefits(user.id);
        
        return benefits;
    }
}

