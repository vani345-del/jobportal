import { Controller, ForbiddenException, Get, Req, UseGuards, UnauthorizedException } from '@nestjs/common';
import { BillingService } from './billing.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { UsersService } from '../users/users.service';

/** Rejects requests made in an agent delegation session. */
function blockDelegationSession(req: any) {
  if (req.headers?.['x-acting-as-user-id']) {
    throw new ForbiddenException('This action is not available in agent sessions');
  }
}

@Controller('billing')
@UseGuards(ClerkAuthGuard)
export class BillingController {
    constructor(
        private readonly billingService: BillingService,
        private readonly usersService: UsersService
    ) { }

    @Get('current-plan')
    async getCurrentPlan(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.billingService.getCurrentPlan(user.id);
    }

    @Get('invoices')
    async getInvoices(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.billingService.getInvoices(user.id);
    }

    @Get('usage')
    async getUsage(@Req() req: any) {
        blockDelegationSession(req);
        const user = await this.usersService.findByClerkId(req.user.sub);
        if (!user) throw new UnauthorizedException('User not found');
        return this.billingService.getUsage(user.id);
    }
}
