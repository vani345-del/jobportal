import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ReferralsService } from './referrals.service';
import { UpdateReferralRequestDto } from './dto/update-referral-request.dto';
import { ReferralRequestAdminQueryDto } from './dto/referral-request-admin-query.dto';
import { UsersService } from '../users/users.service';
import { ReferralRequestStatus } from './entities/referral-request.entity';

@Controller('admin/referral-requests')
@UseGuards(ClerkAuthGuard, RolesGuard)
export class ReferralsAdminController {
  constructor(
    private readonly referralsService: ReferralsService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  @Roles('admin', 'super admin')
  async list(@Query() query: ReferralRequestAdminQueryDto) {
    return this.referralsService.getAdminReferralRequests(query);
  }

  @Patch(':id')
  @Roles('admin', 'super admin')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReferralRequestDto,
    @Req() req: any,
  ) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      dto,
      handledBy,
    );
  }

  @Patch(':id/eligible')
  @Roles('admin', 'super admin')
  async markEligible(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      { status: ReferralRequestStatus.ELIGIBLE },
      handledBy,
    );
  }

  @Patch(':id/shortlisted')
  @Roles('admin', 'super admin')
  async markShortlisted(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    dto: Pick<
      UpdateReferralRequestDto,
      'placed_company' | 'refered_by' | 'placed_salary'
    >,
    @Req() req: any,
  ) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      {
        status: ReferralRequestStatus.SHORTLISTED,
        placed_company: dto.placed_company,
        refered_by: dto.refered_by,
        placed_salary: dto.placed_salary,
      },
      handledBy,
    );
  }

  @Patch(':id/placed')
  @Roles('admin', 'super admin')
  async markPlaced(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    dto: Pick<
      UpdateReferralRequestDto,
      'commission_percentage' | 'commission_amount'
    >,
    @Req() req: any,
  ) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      {
        status: ReferralRequestStatus.PLACED,
        is_placed: true,
        commission_percentage: dto.commission_percentage,
        commission_amount: dto.commission_amount,
      },
      handledBy,
    );
  }

  @Patch(':id/rejected')
  @Roles('admin', 'super admin')
  async markRejected(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Pick<UpdateReferralRequestDto, 'rejection_reason'>,
    @Req() req: any,
  ) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      {
        status: ReferralRequestStatus.REJECTED,
        rejection_reason: dto.rejection_reason,
      },
      handledBy,
    );
  }

  @Patch(':id/retry-referral')
  @Roles('admin', 'super admin')
  async retryReferral(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy =
      [actingAdmin?.first_name, actingAdmin?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      actingAdmin?.email ||
      'Admin';

    return this.referralsService.retryReferralRequest(id, handledBy);
  }
}
