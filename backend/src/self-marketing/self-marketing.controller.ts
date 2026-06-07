import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { IsActiveGuard } from '../auth/guards/is-active.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { DelegationGuard, RequireScope } from './delegation.guard';
import { SelfMarketingService } from './self-marketing.service';
import { CreateSelfMarketingOrderDto } from './dto/create-self-marketing-order.dto';
import { AssignAgentDto } from './dto/assign-agent.dto';
import { UsersService } from '../users/users.service';

@Controller()
export class SelfMarketingController {
  constructor(
    private readonly smService: SelfMarketingService,
    private readonly usersService: UsersService,
  ) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // USER ROUTES
  // ═══════════════════════════════════════════════════════════════════════════

  /** Create Stripe payment order (returns redirect URL / clientSecret) */
  @Post('self-marketing/create-order')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async createOrder(@Req() req: any) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    const origin = req.headers.origin;
    return this.smService.createPaymentOrder(user.id, origin);
  }

  /** Called after successful Stripe redirect — records the request */
  @Post('self-marketing/verify-payment')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async verifyPayment(
    @Req() req: any,
    @Body() dto: CreateSelfMarketingOrderDto,
  ) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.verifyPaymentAndCreateRequest(user.id, dto);
  }

  /** Get authenticated user's latest self-marketing request */
  @Get('self-marketing/my-request')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async getMyRequest(@Req() req: any) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.getMyRequest(user.id);
  }

  /** Analytics page — only available after agent is assigned */
  @Get('self-marketing/analytics')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async getAnalytics(
    @Req() req: any,
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.getAnalytics(user.id, range, startDate, endDate);
  }

  /** User's own application ledger */
  @Get('self-marketing/applications')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async getMyApplications(
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '15',
    @Query('status') status?: string,
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.getMyApplications(
      user.id,
      parseInt(page, 10),
      parseInt(limit, 10),
      status,
      range,
      startDate,
      endDate,
    );
  }

  /** Get whether the user is currently managed by an agent */
  @Get('self-marketing/my-delegation-status')
  @UseGuards(ClerkAuthGuard, IsActiveGuard)
  async getMyDelegationStatus(@Req() req: any) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.getDelegationStatus(user.id);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN ROUTES
  // ═══════════════════════════════════════════════════════════════════════════

  /** Pending / assigned queue */
  @Get('admin/self-marketing/queue')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getQueue(
    @Query('status') status?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '15',
  ) {
    return this.smService.getAdminQueue(
      status,
      parseInt(page, 10),
      parseInt(limit, 10),
    );
  }

  /** List of users eligible to be agents + their capacity */
  @Get('admin/self-marketing/agents')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getAgentList(@Query('specialty') specialty?: string) {
    return this.smService.getAgentList(specialty);
  }

  /** Admin: list active users assigned to a specific agent */
  @Get('admin/self-marketing/agents/:agentId/users')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getAgentUsersForAdmin(@Param('agentId', ParseIntPipe) agentId: number) {
    return this.smService.getAdminAgentAssignedUsers(agentId);
  }

  /** Admin: safe user profile scoped to a specific agent assignment */
  @Get('admin/self-marketing/agents/:agentId/users/:userId/profile')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getAdminAgentUserProfile(
    @Param('agentId', ParseIntPipe) agentId: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.smService.getAdminAgentUserProfile(agentId, userId);
  }

  /** Admin: metrics for a specific agent and assigned user */
  @Get('admin/self-marketing/agents/:agentId/users/:userId/metrics')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getAdminAgentUserMetrics(
    @Param('agentId', ParseIntPipe) agentId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.smService.getAdminAgentUserMetrics(
      agentId,
      userId,
      range,
      startDate,
      endDate,
    );
  }

  /** Admin: applications for a specific agent and assigned user */
  @Get('admin/self-marketing/agents/:agentId/users/:userId/applications')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getAdminAgentUserApplications(
    @Param('agentId', ParseIntPipe) agentId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Query('page') page = '1',
    @Query('limit') limit = '15',
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.smService.getAdminAgentUserApplications(
      agentId,
      userId,
      parseInt(page, 10),
      parseInt(limit, 10),
      range,
      startDate,
      endDate,
    );
  }

  /** Dashboard stats card */
  @Get('admin/self-marketing/stats')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async getStats() {
    return this.smService.getAdminStats();
  }

  /** Assign an agent to a pending request */
  @Post('admin/self-marketing/assign-agent')
  @UseGuards(ClerkAuthGuard, IsActiveGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async assignAgent(@Req() req: any, @Body() dto: AssignAgentDto) {
    const admin = req.dbUser;
    if (!admin) throw new UnauthorizedException('Admin user not found');
    return this.smService.assignAgent(admin.id, dto);
  }

  /** Revoke an active assignment */
  @Patch('admin/self-marketing/assignments/:id/revoke')
  @UseGuards(ClerkAuthGuard, IsActiveGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async revokeAssignment(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const admin = req.dbUser;
    if (!admin) throw new UnauthorizedException('Admin user not found');
    return this.smService.revokeAssignment(id, admin.id);
  }

  @Patch('admin/self-marketing/requests/:id/complete')
  @UseGuards(ClerkAuthGuard, IsActiveGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async completeRequest(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const admin = req.dbUser;
    if (!admin) throw new UnauthorizedException('Admin user not found');
    return this.smService.completeRequest(id, admin.id);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // AGENT ROUTES  (DelegationGuard validates assignment + scope per endpoint)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Agent: list all assigned users */
  @Get('agent/my-users')
  @UseGuards(ClerkAuthGuard, IsActiveGuard, RolesGuard)
  @Roles('agent')
  async getMyUsers(@Req() req: any) {
    const user = req.dbUser;
    if (!user) throw new UnauthorizedException('User not found');
    return this.smService.getAgentAssignedUsers(user.id);
  }

  /**
   * Agent: Safe (non-sensitive) profile of an assigned user.
   * Never returns email, phone, bank/referral data.
   */
  @Get('agent/users/:userId/profile')
  @UseGuards(ClerkAuthGuard, DelegationGuard)
  @RequireScope('profile.read')
  async getUserProfile(
    @Param('userId', ParseIntPipe) _userId: number,
    @Req() req: any,
  ) {
    return this.smService.getSafeUserProfile(req.delegation.userId);
  }

  /**
   * Agent: Date-filtered metrics for a single assigned user.
   */
  @Get('agent/users/:userId/metrics')
  @UseGuards(ClerkAuthGuard, DelegationGuard)
  @RequireScope('profile.read')
  async getUserMetrics(
    @Param('userId', ParseIntPipe) _userId: number,
    @Req() req: any,
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.smService.getAgentUserMetrics(
      req.delegation.userId,
      req.delegation.agentId,
      req.delegation.assignmentId,
      range,
      startDate,
      endDate,
    );
  }

  /**
   * Agent: Get applications submitted for an assigned user (reads from cp.jobs)
   */
  @Get('agent/users/:userId/applications')
  @UseGuards(ClerkAuthGuard, DelegationGuard)
  @RequireScope('jobs.read')
  async getUserApplications(
    @Param('userId', ParseIntPipe) _userId: number,
    @Req() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '15',
    @Query('range') range = 'all',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.smService.getApplicationsForUser(
      req.delegation.userId,
      req.delegation.agentId,
      parseInt(page, 10),
      parseInt(limit, 10),
      range,
      startDate,
      endDate,
    );
  }
}
