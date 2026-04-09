import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  UnauthorizedException,
  ParseIntPipe,
} from '@nestjs/common';
import { ConsultantApplicationService } from './consultant-application.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';
import { CreateConsultantApplicationDto } from './dto/create-consultant-application.dto';
import { UpdateConsultantApplicationStatusDto } from './dto/update-consultant-application-status.dto';

@Controller('consultant-applications')
export class ConsultantApplicationController {
  constructor(
    private readonly applicationService: ConsultantApplicationService,
    private readonly usersService: UsersService,
  ) {}

  @Post()
  @UseGuards(ClerkAuthGuard)
  async submitApplication(
    @Req() req: any,
    @Body() dto: CreateConsultantApplicationDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.applicationService.submitApplication(user.id, dto);
  }

  @Get('me')
  @UseGuards(ClerkAuthGuard)
  async getMyApplication(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.applicationService.getApplicationByUserId(user.id);
  }

  @Get('admin')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async listApplications() {
    return this.applicationService.listApplicationsForAdmin();
  }

  @Patch('admin/:id/status')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultantApplicationStatusDto,
  ) {
    return this.applicationService.updateApplicationStatus(id, dto);
  }
}
