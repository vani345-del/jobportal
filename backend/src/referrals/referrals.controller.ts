import {
    Body,
    Controller,
    ForbiddenException,
    Get,
    Post,
    Req,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { ReferralsService } from './referrals.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';
import { CreateReferralRequestDto } from './dto/create-referral-request.dto';

/** Rejects requests made in an agent delegation session. */
function blockDelegationSession(req: any) {
    if (req.headers?.['x-acting-as-user-id']) {
        throw new ForbiddenException('This action is not available in agent sessions');
    }
}

@Controller('referrals')
export class ReferralsController {
    constructor(
        private readonly referralsService: ReferralsService,
        private readonly usersService: UsersService,
    ) {}

    // Referral click tracking removed - using referral_click_count in users table instead
    // The cp.referral_clicks table has been removed

    @UseGuards(ClerkAuthGuard)
    @Get('link')
    async getLink(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getReferralLink(user.id);
    }

    @UseGuards(ClerkAuthGuard)
    @Get('analytics')
    async getAnalytics(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getAnalytics(user.id);
    }

    @UseGuards(ClerkAuthGuard)
    @Get('history')
    async getHistory(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.referralsService.getHistory(user.id);
    }

    @UseGuards(ClerkAuthGuard)
    @Post('requests')
    async createReferralRequest(
        @Req() req: any,
        @Body() dto: CreateReferralRequestDto,
    ) {
        blockDelegationSession(req);
        return this.referralsService.createReferralRequest(req.user.sub, dto);
    }
}
