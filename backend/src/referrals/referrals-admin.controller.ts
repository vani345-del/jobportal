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
    const handledBy = [actingAdmin?.first_name, actingAdmin?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || actingAdmin?.email || 'Admin';

    return this.referralsService.updateReferralRequestByAdmin(id, dto, handledBy);
  }

  @Patch(':id/eligible')
  @Roles('admin', 'super admin')
  async markEligible(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy = [actingAdmin?.first_name, actingAdmin?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || actingAdmin?.email || 'Admin';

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
    @Body() dto: Pick<UpdateReferralRequestDto, 'placed_company' | 'refered_by' | 'placed_salary'>,
    @Req() req: any,
  ) {
    const actingAdmin = await this.usersService.findRoleByClerkId(req.user.sub);
    const handledBy = [actingAdmin?.first_name, actingAdmin?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || actingAdmin?.email || 'Admin';

    return this.referralsService.updateReferralRequestByAdmin(
      id,
      {
        status: ReferralRequestStatus.SHORTLISTED,
        is_placed: true,
        placed_company: dto.placed_company,
        refered_by: dto.refered_by,
        placed_salary: dto.placed_salary,
      },
      handledBy,
    );
  }
}
