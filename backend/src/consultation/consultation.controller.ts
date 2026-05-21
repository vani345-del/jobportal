import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
  Put,
  Delete,
  Request,
  Headers,
} from '@nestjs/common';
import { ConsultationService } from './consultation.service';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsersService } from '../users/users.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateConsultationServiceDto } from './dto/create-consultation-service.dto';
import { CreateConsultantProfileDto } from './dto/create-consultant-profile.dto';
import { UpdateConsultantAvailabilityDto } from './dto/update-consultant-availability.dto';
import { CreateConsultantServiceDto } from './dto/create-consultant-service.dto';
import { BookConsultationDto } from './dto/book-consultation.dto';
import { UpdateConsultationStatusDto } from './dto/update-consultation-status.dto';
import { CreateRefundRequestDto } from './dto/create-refund-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateWithdrawalRequestDto } from './dto/create-withdrawal-request.dto';
import { UpdateConsultationServiceDto } from './dto/update-consultation-service.dto';
import { UpdateConsultantServiceDto } from './dto/update-consultant-service.dto';
import { GetConsultantsDto } from './dto/get-consultants.dto';
import { ConsultantServiceStatus } from './entities/consultant-service.entity';
import { UserRescheduleDto } from './dto/user-reschedule.dto';
import { UserRequestRefundDto } from './dto/user-request-refund.dto';
import { AdminRefundActionDto } from './dto/admin-refund-action.dto';
import { AdminRefundRescheduleDto } from './dto/admin-refund-reschedule.dto';
import { BulkReleasePaymentDto } from './dto/bulk-release-payment.dto';

@Controller('consultations')
export class ConsultationController {
  constructor(
    private readonly consultationService: ConsultationService,
    private readonly usersService: UsersService,
  ) {}

  // ---------- PUBLIC ----------

  @Get('categories')
  async getCategories() {
    return this.consultationService.listCategoriesWithServices();
  }

  @Get('popular-services')
  async getPopularServices() {
    return this.consultationService.listPopularServices();
  }

  @Get('master-services')
  async getAllMasterServices() {
    return this.consultationService.listAllMasterServices();
  }

  @Get('services/:serviceId/consultants')
  async getConsultantsForService(
    @Param('serviceId', ParseIntPipe) serviceId: number,
  ) {
    return this.consultationService.listConsultantServicesForService(serviceId);
  }

  // ---------- PUBLIC DATA ----------

  @Get('consultants')
  async getConsultants(@Query() query: GetConsultantsDto) {
    return this.consultationService.listAllConsultants(query || {});
  }

  @Get('top-consultants')
  async getTopConsultants() {
    return this.consultationService.getTopConsultants();
  }

  @Get('consultants/:id')
  async getConsultantById(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.getConsultantById(id);
  }

  @Get('consultant-services/:consultantServiceId/available-slots')
  async getAvailableSlotsForConsultantService(
    @Param('consultantServiceId', ParseIntPipe) consultantServiceId: number,
    @Query('excludeBookingId') excludeBookingId?: string,
  ) {
    const parsedExcludeBookingId = Number(excludeBookingId);

    if (
      excludeBookingId &&
      (!Number.isFinite(parsedExcludeBookingId) || parsedExcludeBookingId <= 0)
    ) {
      throw new BadRequestException(
        'excludeBookingId must be a positive number',
      );
    }

    return this.consultationService.listAvailableSlotsForConsultantService(
      consultantServiceId,
      Number.isFinite(parsedExcludeBookingId) && parsedExcludeBookingId > 0
        ? parsedExcludeBookingId
        : undefined,
    );
  }

  @Get('consultants/:consultantId/services/:serviceId/available-slots')
  async getAvailableSlotsForConsultantAndService(
    @Param('consultantId', ParseIntPipe) consultantId: number,
    @Param('serviceId', ParseIntPipe) serviceId: number,
    @Query('excludeBookingId') excludeBookingId?: string,
  ) {
    const parsedExcludeBookingId = Number(excludeBookingId);

    if (
      excludeBookingId &&
      (!Number.isFinite(parsedExcludeBookingId) || parsedExcludeBookingId <= 0)
    ) {
      throw new BadRequestException(
        'excludeBookingId must be a positive number',
      );
    }

    return this.consultationService.listAvailableSlotsForConsultantAndService(
      consultantId,
      serviceId,
      Number.isFinite(parsedExcludeBookingId) && parsedExcludeBookingId > 0
        ? parsedExcludeBookingId
        : undefined,
    );
  }

  @Get('master-services/:id')
  async getMasterServiceById(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.getMasterServiceById(id);
  }

  // ---------- ADMIN MASTER DATA ----------

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/categories')
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.consultationService.createCategory(dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/services')
  async createConsultationService(@Body() dto: CreateConsultationServiceDto) {
    return this.consultationService.createConsultationService(dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/services/:id')
  async updateMasterService(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultationServiceDto,
  ) {
    return this.consultationService.updateMasterService(id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Delete('admin/services/:id')
  async deleteMasterService(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.deleteMasterService(id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/services/:serviceId/enrolled-consultants')
  async listAllConsultantsForServiceAdmin(
    @Param('serviceId', ParseIntPipe) serviceId: number,
  ) {
    return this.consultationService.listAllConsultantServicesForServiceAdmin(
      serviceId,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/consultant-services/:id/status')
  async updateConsultantServiceStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      status?: ConsultantServiceStatus;
      isActive?: boolean;
    },
  ) {
    const normalizedStatus =
      typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';

    if (
      normalizedStatus === 'PENDING' ||
      normalizedStatus === 'APPROVED' ||
      normalizedStatus === 'REJECTED'
    ) {
      return this.consultationService.updateConsultantServiceStatus(
        id,
        normalizedStatus as ConsultantServiceStatus,
      );
    }

    if (typeof body?.isActive === 'boolean') {
      return this.consultationService.updateConsultantServiceStatus(
        id,
        body.isActive ? 'APPROVED' : 'REJECTED',
      );
    }

    throw new BadRequestException(
      'status must be one of PENDING, APPROVED, REJECTED',
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Delete('admin/consultant-services/:id')
  async deleteConsultantService(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.deleteConsultantService(id);
  }

  // ---------- CONSULTANT PROFILE ----------

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('consultant/profile')
  async upsertProfile(
    @Req() req: any,
    @Body() dto: CreateConsultantProfileDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.upsertConsultantProfile(user.id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/profile')
  async getProfile(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultantProfile(user.id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('consultant/availability')
  async updateAvailability(
    @Req() req: any,
    @Body() dto: UpdateConsultantAvailabilityDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateConsultantAvailability(user.id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('consultant/services')
  async createConsultantServiceEndpoint(
    @Req() req: any,
    @Body() dto: CreateConsultantServiceDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.createConsultantService(user.id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/services')
  async listConsultantOwnServices(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.listConsultantOwnServices(user.id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Patch('consultant/services/:id')
  async updateConsultantOwnService(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultantServiceDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateConsultantOwnService(
      user.id,
      id,
      dto,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/sessions')
  async getConsultantSessions(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultantConsultations(user.id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/sessions/:id')
  async getConsultantSessionById(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultantConsultationById(user.id, id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Patch('consultant/sessions/:id/status')
  async updateConsultationStatusAsConsultant(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultationStatusDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateConsultationStatusAsConsultant(
      user.id,
      id,
      dto,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Patch('consultant/sessions/:id/note')
  async uploadConsultantNote(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('noteUrl') noteUrl: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateConsultantNote(user.id, id, noteUrl);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Patch('consultant/sessions/:id/message')
  async sendConsultantMessage(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('message') message: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateConsultantMessage(
      user.id,
      id,
      message,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/feedback')
  async getConsultantFeedback(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultantFeedback(user.id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Patch('consultant/feedback/:id/respond')
  async respondToConsultantFeedback(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('response') response: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.respondToFeedbackAsConsultant(
      user.id,
      id,
      response,
    );
  }

  // ---------- JOB SEEKER ----------

  @UseGuards(ClerkAuthGuard)
  @Post('book')
  async bookConsultation(@Req() req: any, @Body() dto: BookConsultationDto) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.bookConsultation(user.id, dto);
  }

  @UseGuards(ClerkAuthGuard)
  @Post('book/checkout-session')
  async createCheckoutSession(
    @Req() req: any,
    @Body() dto: BookConsultationDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    const origin = req.headers.origin || 'http://localhost:5173';
    return this.consultationService.createCheckoutSession(user.id, dto, origin);
  }

  @UseGuards(ClerkAuthGuard)
  @Post('book/verify-payment')
  async verifyPayment(
    @Req() req: any,
    @Body() body: { bookingId: number; sessionId: string },
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.verifyPayment(
      user.id,
      body.bookingId,
      body.sessionId,
    );
  }

  @UseGuards(ClerkAuthGuard)
  @Get('my-sessions/:id')
  async getMySessionById(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultationByIdForUser(user.id, id);
  }

  @UseGuards(ClerkAuthGuard)
  @Get('my-sessions/:id/invoice-link')
  async getMySessionInvoiceLink(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultationInvoiceLink(user.id, id);
  }

  @UseGuards(ClerkAuthGuard)
  @Get('my-sessions')
  async getMySessions(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getUserConsultations(user.id);
  }

  @UseGuards(ClerkAuthGuard)
  @Get('user/sessions')
  async getUserSessionsAlias(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getUserConsultations(user.id);
  }

  @UseGuards(ClerkAuthGuard)
  @Post('user/reschedule')
  async rescheduleUserSession(@Req() req: any, @Body() dto: UserRescheduleDto) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.requestRescheduleAsUser(
      user.id,
      dto.consultation_booking_id,
      dto.reason,
      dto.scheduled_at,
    );
  }

  @UseGuards(ClerkAuthGuard)
  @Post('user/request-refund')
  async requestRefundAlias(@Req() req: any, @Body() dto: UserRequestRefundDto) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    return this.consultationService.requestRefund(
      user.id,
      dto.consultation_booking_id,
      {
        refund_reason: dto.refund_reason,
        refund_type: 'REFUND',
      },
    );
  }

  @UseGuards(ClerkAuthGuard)
  @Patch('my-sessions/:id/reschedule-request')
  async requestReschedule(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('reason') reason?: string,
    @Body('scheduled_at') scheduled_at?: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.requestRescheduleAsUser(
      user.id,
      id,
      reason,
      scheduled_at,
    );
  }

  @UseGuards(ClerkAuthGuard)
  @Patch('my-sessions/:id/cancel')
  async cancelMySession(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Query('reason') reason?: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.cancelConsultationAsUser(
      user.id,
      id,
      reason,
    );
  }

  @UseGuards(ClerkAuthGuard)
  @Patch('my-sessions/:id/note')
  async uploadUserNote(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('noteUrl') noteUrl: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateUserNote(user.id, id, noteUrl);
  }

  @UseGuards(ClerkAuthGuard)
  @Patch('my-sessions/:id/resume')
  async uploadUserResume(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('resumeUrl') resumeUrl: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateUserResumeUrl(user.id, id, resumeUrl);
  }

  @UseGuards(ClerkAuthGuard)
  @Patch('my-sessions/:id/admin-request')
  async submitUserAdminRequest(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('message') message: string,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateUserAdminRequest(
      user.id,
      id,
      message,
    );
  }

  // ---------- FEEDBACK ----------

  @UseGuards(ClerkAuthGuard)
  @Post('my-sessions/:id/feedback')
  async leaveFeedback(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFeedbackDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.leaveFeedback(user.id, id, dto);
  }

  // ---------- REFUND & WITHDRAWAL ----------

  @UseGuards(ClerkAuthGuard)
  @Post('my-sessions/:id/refund-request')
  async requestRefund(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateRefundRequestDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.requestRefund(user.id, id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('withdrawals')
  async createWithdrawalRequest(
    @Req() req: any,
    @Body() dto: CreateWithdrawalRequestDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.createWithdrawalRequest(user.id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/withdrawals')
  async getWithdrawalHistory(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getWithdrawalHistory(user.id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/withdrawals')
  async listAllWithdrawalRequestsForAdmin(
    @Query('search') search?: string,
    @Query('status', new ParseIntPipe({ optional: true })) status?: number,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.consultationService.listAllWithdrawalRequestsForAdmin({
      search,
      status,
      page,
      limit,
    });
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/withdrawals/:id')
  async updateWithdrawalStatus(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.updateWithdrawalStatus(user.id, id, status);
  }

  // ---------- ADMIN CONSOLE: CONSULTATION MANAGE ----------

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/sessions')
  async listAllSessionsAdmin(
    @Query('search') search?: string,
    @Query('status', new ParseIntPipe({ optional: true })) status?: number,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.consultationService.listAllSessionsAdmin({
      search,
      status,
      page,
      limit,
      startDate,
      endDate,
    });
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/sessions/:id')
  async getSessionAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.getSessionByIdAdmin(id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/refund-requests')
  async listRefundRequestsAdmin(
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('search') search?: string,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.consultationService.listAdminRefundRequests({
      status,
      date,
      search,
      page,
      limit,
    });
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/refund/approve')
  async approveRefundRequestAdmin(
    @Req() req: any,
    @Body() dto: AdminRefundActionDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    return this.consultationService.approveRefundRequest(
      user.id,
      dto.request_id,
      dto.reason,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/refund/deny')
  async denyRefundRequestAdmin(
    @Req() req: any,
    @Body() dto: AdminRefundActionDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    return this.consultationService.denyRefundRequest(
      user.id,
      dto.request_id,
      dto.reason,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/refund/reschedule')
  async rescheduleRefundRequestAdmin(
    @Req() req: any,
    @Body() dto: AdminRefundRescheduleDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');

    return this.consultationService.rescheduleRefundRequest(
      user.id,
      dto.request_id,
      dto.scheduled_at,
      dto.reason,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/stats')
  async getAdminStats() {
    return this.consultationService.getAdminDashboardStats();
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/sessions/:id/process-refund')
  async processRefundAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultationStatusDto,
  ) {
    return this.consultationService.processRefundAdmin(id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/sessions/:id/process-reschedule')
  async processRescheduleAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultationStatusDto,
  ) {
    return this.consultationService.processRescheduleAdmin(id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/feedbacks')
  async listAllFeedbacksAdmin() {
    return this.consultationService.listAllFeedbacksAdmin();
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/feedbacks/:id/respond')
  async respondToFeedbackAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body('response') response: string,
  ) {
    return this.consultationService.respondToFeedbackAdmin(id, response);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/users/:id/sessions')
  async getUserSessionsAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.getSessionsForUserAdmin(id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/users/:id/profile')
  async getUserConsultantProfileAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.consultationService.getConsultantProfileForAdmin(id);
  }

  // ─────────────────────────────────────────────
  // STRIPE CONNECT — consultant bank onboarding
  // ─────────────────────────────────────────────

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('stripe-connect/onboard')
  async stripeConnectOnboard(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    return this.consultationService.initiateStripeOnboarding(
      user.id,
      frontendUrl,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('stripe-connect/status')
  async stripeConnectStatus(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getStripeConnectStatus(user.id);
  }

  @Post('stripe-connect/webhook')
  async stripeConnectWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string,
  ) {
    const rawBody: Buffer = req.rawBody;
    if (!rawBody || !signature) {
      throw new BadRequestException('Missing raw body or Stripe signature');
    }
    await this.consultationService.handleStripeConnectWebhook(
      rawBody,
      signature,
    );
    return { received: true };
  }

  // ─────────────────────────────────────────────
  // CONSULTANT BALANCE
  // ─────────────────────────────────────────────

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Get('consultant/balance')
  async getConsultantBalance(@Req() req: any) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.getConsultantBalance(user.id);
  }

  // ─────────────────────────────────────────────
  // WITHDRAWAL V2 — validates bank + min $200
  // ─────────────────────────────────────────────

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('consultant')
  @Post('withdrawals/v2')
  async createWithdrawalV2(
    @Req() req: any,
    @Body() dto: CreateWithdrawalRequestDto,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.createWithdrawalRequestV2(user.id, dto);
  }

  // ─────────────────────────────────────────────
  // ADMIN — FINANCE
  // ─────────────────────────────────────────────

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/finance/stats')
  async getAdminFinanceStats() {
    return this.consultationService.getAdminFinanceStats();
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/finance/payouts')
  async getAdminPayoutRows(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.consultationService.getAdminPayoutRows({
      search,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/finance/consultant/:userId')
  async getConsultantFinancialHistory(
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.consultationService.getConsultantFinancialHistory(userId);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Patch('admin/withdrawals/:id/release')
  async adminReleasePayment(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.adminReleasePayment(user.id, id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/finance/bulk-payout')
  async adminBulkPayout(@Req() req: any, @Body() dto: BulkReleasePaymentDto) {
    const user = await this.usersService.findByClerkId(req.user.sub);
    if (!user) throw new UnauthorizedException('User not found');
    return this.consultationService.adminBulkReleasePayments(user.id, dto);
  }
}
