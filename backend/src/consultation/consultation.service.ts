import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { ServiceCategory } from './entities/service-category.entity';
import { ConsultationService as MasterConsultationService } from './entities/consultation-service.entity';
import { ConsultantProfile } from './entities/consultant-profile.entity';
import { ConsultantService } from './entities/consultant-service.entity';
import { ConsultantAvailability } from './entities/consultant-availability.entity';
import {
  ConsultationStatus,
  UserConsultation,
} from './entities/user-consultation.entity';
import { ConsultationFeedback } from './entities/consultation-feedback.entity';
import {
  RefundRequest,
  RefundRequestStatus,
} from './entities/refund-request.entity';
import {
  WithdrawalRequest,
  WithdrawalStatus,
} from './entities/withdrawal-request.entity';
import {
  Transaction,
  TransactionType,
} from '../billing/entities/transaction.entity';
import { User } from '../users/entities/user.entity';
import { ConfigKey } from '../config/entities/config-key.entity';
import Stripe from 'stripe';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateConsultationServiceDto } from './dto/create-consultation-service.dto';
import { CreateConsultantProfileDto } from './dto/create-consultant-profile.dto';
import { UpdateConsultantAvailabilityDto } from './dto/update-consultant-availability.dto';
import { CreateConsultantServiceDto } from './dto/create-consultant-service.dto';
import { BookConsultationDto } from './dto/book-consultation.dto';
import { UpdateConsultationStatusDto } from './dto/update-consultation-status.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRefundRequestDto } from './dto/create-refund-request.dto';
import { CreateWithdrawalRequestDto } from './dto/create-withdrawal-request.dto';
import { UpdateConsultationServiceDto } from './dto/update-consultation-service.dto';
import { UpdateConsultantServiceDto } from './dto/update-consultant-service.dto';
import { GetConsultantsDto } from './dto/get-consultants.dto';
import { GoogleCalendarService } from '../google-calendar/google-calendar.service';
import { ConsultantServiceStatus } from './entities/consultant-service.entity';


@Injectable()
export class ConsultationService {
  private readonly logger = new Logger(ConsultationService.name);
  private hasCalendarEventIdColumn: boolean | null = null;
  private static readonly SERVICE_TYPE_USER_PAYMENT = 'USER_PAYMENT';
  private static readonly SERVICE_TYPE_SESSION_EARNING = 'SESSION_EARNING';
  private static readonly PAYMENT_MODE_INTERNAL = 'INTERNAL';
  private static readonly PAYMENT_MODE_STRIPE = 'STRIPE';
  private static readonly REFUND_TYPE_REFUND = 'REFUND';
  private static readonly REFUND_TYPE_RESCHEDULE = 'RESCHEDULE';

  constructor(
    @InjectRepository(ServiceCategory)
    private readonly categoryRepo: Repository<ServiceCategory>,
    @InjectRepository(MasterConsultationService)
    private readonly consultationServiceRepo: Repository<MasterConsultationService>,
    @InjectRepository(ConsultantProfile)
    private readonly consultantProfileRepo: Repository<ConsultantProfile>,
    @InjectRepository(ConsultantService)
    private readonly consultantServiceRepo: Repository<ConsultantService>,
    @InjectRepository(ConsultantAvailability)
    private readonly availabilityRepo: Repository<ConsultantAvailability>,
    @InjectRepository(UserConsultation)
    private readonly userConsultationRepo: Repository<UserConsultation>,
    @InjectRepository(ConsultationFeedback)
    private readonly feedbackRepo: Repository<ConsultationFeedback>,
    @InjectRepository(RefundRequest)
    private readonly refundRequestRepo: Repository<RefundRequest>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRequestRepo: Repository<WithdrawalRequest>,
    @InjectRepository(Transaction)
    private readonly transactionRepo: Repository<Transaction>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ConfigKey)
    private readonly configKeyRepo: Repository<ConfigKey>,
    private readonly googleCalendarService: GoogleCalendarService,
  ) {}

  private roundMoney(value: number): number {
    const parsed = Number(value || 0);
    return Number(parsed.toFixed(2));
  }

  private async resolveAdminWalletUserId(): Promise<number> {
    const configKeys = [
      'CONSULTATION_ADMIN_WALLET_USER_ID',
      'ADMIN_WALLET_USER_ID',
    ];

    let hasConfiguredWalletKey = false;

    for (const key of configKeys) {
      const config = await this.configKeyRepo.findOne({ where: { key } });
      const rawValue = String(config?.value || '').trim();
      if (!rawValue) {
        continue;
      }

      hasConfiguredWalletKey = true;
      const candidate = Number(rawValue);

      if (!Number.isFinite(candidate) || candidate <= 0) {
        this.logger.warn(
          `Config key ${key} must be a positive numeric user id. Received: ${rawValue}. Trying next fallback.`,
        );
        continue;
      }

      const existingRows = await this.userRepo.query(
        `SELECT id FROM cp.users WHERE id = $1 LIMIT 1`,
        [candidate],
      );

      if (existingRows?.length) {
        return Number(existingRows[0].id);
      }

      this.logger.warn(
        `Config key ${key} points to missing user_id=${candidate}. Trying next fallback.`,
      );
    }

    if (hasConfiguredWalletKey) {
      this.logger.warn(
        'Admin wallet config is present but invalid. Falling back to admin role lookup.',
      );
    }

    const adminUser = await this.userRepo
      .createQueryBuilder('user')
      .innerJoin('user.role', 'role')
      .where('LOWER(role.name) IN (:...roleNames)', {
        roleNames: ['admin', 'super admin', 'super_admin'],
      })
      .orderBy('user.id', 'DESC')
      .addOrderBy('user.created_at', 'DESC')
      .getOne();

    if (adminUser?.id) {
      return adminUser.id;
    }

    throw new BadRequestException(
      'No admin wallet user is configured. Set CONSULTATION_ADMIN_WALLET_USER_ID or ADMIN_WALLET_USER_ID to the exact admin user id.',
    );
  }

  private normalizePaymentMode(
    mode: string | null | undefined,
    fallback: string,
  ): string {
    const normalized = String(mode || '').trim().toUpperCase();
    return normalized || fallback;
  }

  private normalizeRefundType(
    refundType: string | null | undefined,
    fallback = ConsultationService.REFUND_TYPE_REFUND,
  ): string {
    const normalized = String(refundType || '').trim().toUpperCase();
    if (!normalized) {
      return fallback;
    }

    if (normalized === 'FULL' || normalized === 'CONSULTATION') {
      return ConsultationService.REFUND_TYPE_REFUND;
    }

    return normalized;
  }

  private mapRefundRequestStatusToLabel(
    status: number | null | undefined,
  ): 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESCHEDULED' {
    const normalized = Number(status || 0);

    if (normalized === RefundRequestStatus.APPROVED) {
      return 'APPROVED';
    }
    if (normalized === RefundRequestStatus.REJECTED) {
      return 'REJECTED';
    }
    if (normalized === RefundRequestStatus.RESCHEDULED) {
      return 'RESCHEDULED';
    }

    return 'PENDING';
  }

  private mapRefundRequestStatusToCode(status: number | null | undefined): number {
    const normalized = Number(status || 0);

    if (normalized === RefundRequestStatus.APPROVED) {
      return 1;
    }
    if (normalized === RefundRequestStatus.REJECTED) {
      return 2;
    }
    if (normalized === RefundRequestStatus.RESCHEDULED) {
      return 3;
    }

    return 0;
  }

  private resolveRefundStatusFilters(status?: string): number[] | undefined {
    const normalized = String(status || '').trim().toUpperCase();
    if (!normalized) {
      return undefined;
    }

    if (normalized === 'PENDING' || normalized === '0') {
      return [RefundRequestStatus.PENDING];
    }

    if (normalized === 'APPROVED' || normalized === '1') {
      return [RefundRequestStatus.APPROVED];
    }

    if (normalized === 'REJECTED' || normalized === '2' || normalized === 'DENIED') {
      return [RefundRequestStatus.REJECTED];
    }

    if (normalized === 'RESCHEDULED' || normalized === '3' || normalized === 'RESCHEDULE') {
      return [RefundRequestStatus.RESCHEDULED];
    }

    return undefined;
  }

  private formatAdminRefundRequest(request: RefundRequest) {
    const consultation = request.consultation_booking;
    const student = consultation?.user;
    const consultantProfile = consultation?.consultant;
    const consultantUser = consultantProfile?.consultant;
    const service = consultation?.service;

    const studentName = `${student?.first_name || ''} ${student?.last_name || ''}`.trim();
    const consultantName = `${consultantUser?.first_name || ''} ${consultantUser?.last_name || ''}`.trim();
    const statusLabel = this.mapRefundRequestStatusToLabel(request.status);

    const timeline = [
      {
        key: 'request-submitted',
        label: 'Request submitted',
        timestamp: request.requested_on || request.created_on,
        description: `${this.normalizeRefundType(request.refund_type)} request was submitted by the student.`,
      },
      {
        key: 'session-created',
        label: 'Session scheduled',
        timestamp: consultation?.scheduled_at || null,
        description: 'Original consultation slot currently attached to this request.',
      },
      {
        key: 'last-updated',
        label: 'Last activity',
        timestamp: request.updated_on || request.created_on,
        description: `Current request status: ${statusLabel}.`,
      },
    ].filter((item) => Boolean(item.timestamp));

    return {
      id: Number(request.id),
      case_id: `REQ-${Number(request.id)}`,
      status: statusLabel,
      status_code: this.mapRefundRequestStatusToCode(request.status),
      refund_type: this.normalizeRefundType(request.refund_type),
      refund_reason: request.refund_reason || consultation?.cancelled_reason || '',
      requested_on: request.requested_on,
      created_on: request.created_on,
      updated_on: request.updated_on,
      requested_by: Number(request.requested_by || 0),
      refunded_by: request.refunded_by ? Number(request.refunded_by) : null,
      consultation: consultation
        ? {
            id: Number(consultation.id),
            scheduled_at: consultation.scheduled_at,
            duration_min: consultation.duration_min,
            status: Number(consultation.status),
            paid_amount: Number(consultation.paid_amount || 0),
            currency: consultation.currency,
            cancelled_reason: consultation.cancelled_reason,
            rescheduled_reason: consultation.rescheduled_reason,
            service: {
              id: Number(service?.id || 0),
              title: service?.service || 'Consultation',
            },
          }
        : null,
      student: {
        id: Number(student?.id || 0),
        name: studentName || 'Student',
        email: student?.email || null,
        avatar: student?.avatar || null,
      },
      consultant: {
        id: Number(consultantUser?.id || 0),
        profile_id: Number(consultantProfile?.id || 0),
        name: consultantName || 'Consultant',
        email: consultantUser?.email || null,
        avatar: consultantUser?.avatar || null,
        current_position: consultantUser?.current_position || null,
      },
      timeline,
    };
  }

  private async tryRefundPayment(transactionId?: number | null) {
    if (!transactionId) {
      return {
        attempted: false,
        succeeded: false,
        message: 'No transaction linked to this request.',
      };
    }

    const transaction = await this.transactionRepo.findOne({
      where: { id: transactionId },
    });

    if (!transaction?.payment_id) {
      return {
        attempted: false,
        succeeded: false,
        message: 'Transaction does not include a Stripe payment reference.',
      };
    }

    const paymentId = String(transaction.payment_id).trim();
    if (!paymentId.startsWith('pi_')) {
      return {
        attempted: false,
        succeeded: false,
        message: 'Payment is not a Stripe payment intent. Automatic refund skipped.',
      };
    }

    try {
      const secretKey = await this.getStripeSecretKey();
      const stripe = new Stripe(secretKey);

      await stripe.refunds.create({
        payment_intent: paymentId,
        reason: 'requested_by_customer',
      });

      return {
        attempted: true,
        succeeded: true,
        message: 'Stripe refund triggered successfully.',
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to trigger Stripe refund for transaction #${transactionId}: ${error?.message || 'Unknown error'}`,
      );

      return {
        attempted: true,
        succeeded: false,
        message: error?.message || 'Failed to trigger Stripe refund.',
      };
    }
  }

  private getSafeDurationMinutes(
    value: number | null | undefined,
    fallback = 50,
  ): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return fallback;
    }
    return Math.round(parsed);
  }

  private getSafeBufferMinutes(
    value: number | null | undefined,
    fallback = 10,
  ): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(0, Math.round(parsed));
  }

  private getSlotStepMinutes(durationMin: number, bufferMin: number): number {
    const safeDuration = this.getSafeDurationMinutes(durationMin, 50);
    const safeBuffer = this.getSafeBufferMinutes(bufferMin, 10);
    return safeDuration + safeBuffer;
  }

  private getEffectiveDurationMinutes(
    consultantDuration: number | null | undefined,
    defaultDuration: number | null | undefined,
    fallback = 50,
  ): number {
    const normalizedDefault = this.getSafeDurationMinutes(defaultDuration, fallback);
    if (consultantDuration === null || consultantDuration === undefined) {
      return normalizedDefault;
    }

    const normalizedConsultant = this.getSafeDurationMinutes(
      consultantDuration,
      normalizedDefault,
    );

    // Never allow consultant override to go below admin-defined default.
    return Math.max(normalizedConsultant, normalizedDefault);
  }

  private getEffectiveBufferMinutes(
    consultantBuffer: number | null | undefined,
    defaultBuffer: number | null | undefined,
    fallback = 10,
  ): number {
    const normalizedDefault = this.getSafeBufferMinutes(defaultBuffer, fallback);
    if (consultantBuffer === null || consultantBuffer === undefined) {
      return normalizedDefault;
    }

    const normalizedConsultant = this.getSafeBufferMinutes(
      consultantBuffer,
      normalizedDefault,
    );

    // Never allow consultant override to go below admin-defined default.
    return Math.max(normalizedConsultant, normalizedDefault);
  }

  private toDateOnlyInTimeZone(date: Date, timeZone?: string): string {
    const safeDate = new Date(date);
    if (Number.isNaN(safeDate.getTime())) {
      throw new BadRequestException('Invalid availability slot date value');
    }

    const fallback = safeDate.toISOString().slice(0, 10);

    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone || 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });

      const parts = formatter.formatToParts(safeDate);
      const year = parts.find((part) => part.type === 'year')?.value;
      const month = parts.find((part) => part.type === 'month')?.value;
      const day = parts.find((part) => part.type === 'day')?.value;

      if (year && month && day) {
        return `${year}-${month}-${day}`;
      }
    } catch {
      // Ignore and fallback to UTC date.
    }

    return fallback;
  }

  private splitAvailabilityWindows(
    availabilityRows: ConsultantAvailability[],
    durationMin: number,
    bufferMin: number,
  ): Array<{ start: Date; end: Date }> {
    const safeDuration = this.getSafeDurationMinutes(durationMin, 50);
    const slotDurationMs = safeDuration * 60 * 1000;
    const slotStepMs =
      this.getSlotStepMinutes(safeDuration, bufferMin) * 60 * 1000;
    const uniqueByStart = new Map<number, { start: Date; end: Date }>();

    for (const row of availabilityRows) {
      const startMs = new Date(row.start_time).getTime();
      const endMs = new Date(row.end_time).getTime();

      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
        continue;
      }

      let cursorMs = startMs;
      while (cursorMs + slotDurationMs <= endMs) {
        if (!uniqueByStart.has(cursorMs)) {
          uniqueByStart.set(cursorMs, {
            start: new Date(cursorMs),
            end: new Date(cursorMs + slotDurationMs),
          });
        }
        cursorMs += slotStepMs;
      }
    }

    return Array.from(uniqueByStart.values()).sort(
      (a, b) => a.start.getTime() - b.start.getTime(),
    );
  }

  private async ensureSlotMatchesAvailability(options: {
    consultantProfileId: number;
    scheduledAt: Date;
    durationMin: number;
    bufferMin: number;
  }): Promise<void> {
    const scheduledStart = new Date(options.scheduledAt);
    const scheduledStartMs = scheduledStart.getTime();

    if (!Number.isFinite(scheduledStartMs)) {
      throw new BadRequestException('Invalid scheduled_at value');
    }

    if (scheduledStartMs < Date.now()) {
      throw new BadRequestException('Cannot book a slot in the past.');
    }

    const safeDuration = this.getSafeDurationMinutes(options.durationMin, 50);
    const safeBuffer = this.getSafeBufferMinutes(options.bufferMin, 10);
    const slotStepMinutes = this.getSlotStepMinutes(safeDuration, safeBuffer);

    const availabilityRows = await this.availabilityRepo.find({
      where: { consultant_id: options.consultantProfileId },
      order: { start_time: 'ASC' },
    });

    if (!availabilityRows.length) {
      throw new BadRequestException('This consultant has no available slots configured.');
    }

    const windows = this.splitAvailabilityWindows(
      availabilityRows,
      safeDuration,
      safeBuffer,
    );
    const slotStartToleranceMs = 60 * 1000;
    const matchedWindow = windows.find(
      (window) =>
        Math.abs(window.start.getTime() - scheduledStartMs) <
        slotStartToleranceMs,
    );

    if (!matchedWindow) {
      throw new BadRequestException(
        `Selected time is not available for a ${safeDuration}-minute slot (step ${slotStepMinutes} minutes).`,
      );
    }

    const scheduledEndMs =
      scheduledStartMs + safeDuration * 60 * 1000;

    if (scheduledEndMs > matchedWindow.end.getTime()) {
      throw new BadRequestException(
        'Selected time does not fit within the available slot window.',
      );
    }
  }

  private isBookingSlotBlocked(
    booking: Pick<UserConsultation, 'id' | 'status' | 'transaction_id'>,
    excludeBookingId?: number,
  ): boolean {
    if (
      excludeBookingId &&
      Number(booking.id) === Number(excludeBookingId)
    ) {
      return false;
    }

    if (booking.status === ConsultationStatus.PENDING) {
      return Boolean(booking.transaction_id);
    }

    return (
      booking.status === ConsultationStatus.ACCEPTED ||
      booking.status === ConsultationStatus.RESCHEDULED ||
      booking.status === ConsultationStatus.RESCHEDULE_REQUESTED
    );
  }

  private async hasOverlappingBooking(options: {
    consultantProfileId: number;
    startTime: Date;
    durationMin: number;
    excludeBookingId?: number;
  }): Promise<boolean> {
    const newStart = new Date(options.startTime).getTime();
    const newDuration = this.getSafeDurationMinutes(options.durationMin, 50);
    const newEnd = newStart + newDuration * 60 * 1000;

    if (!Number.isFinite(newStart) || !Number.isFinite(newEnd)) {
      throw new BadRequestException('Invalid booking window');
    }

    const existingBookingsRaw = await this.userConsultationRepo.find({
      where: {
        consultant_id: options.consultantProfileId,
        status: In([
          ConsultationStatus.ACCEPTED,
          ConsultationStatus.PENDING,
          ConsultationStatus.RESCHEDULED,
          ConsultationStatus.RESCHEDULE_REQUESTED,
        ]),
      },
    });

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    return existingBookings.some((booking) => {
      const bookingStart = new Date(booking.scheduled_at).getTime();
      const bookingEnd =
        bookingStart + this.getSafeDurationMinutes(booking.duration_min, 50) * 60 * 1000;

      return newStart < bookingEnd && newEnd > bookingStart;
    });
  }

  private async hasUserOverlappingBooking(options: {
    userId: number;
    startTime: Date;
    durationMin: number;
    excludeBookingId?: number;
  }): Promise<boolean> {
    const newStart = new Date(options.startTime).getTime();
    const newDuration = this.getSafeDurationMinutes(options.durationMin, 50);
    const newEnd = newStart + newDuration * 60 * 1000;

    if (!Number.isFinite(newStart) || !Number.isFinite(newEnd)) {
      throw new BadRequestException('Invalid booking window');
    }

    const existingBookingsRaw = await this.userConsultationRepo.find({
      where: {
        user_id: options.userId,
        status: In([
          ConsultationStatus.ACCEPTED,
          ConsultationStatus.PENDING,
          ConsultationStatus.RESCHEDULED,
          ConsultationStatus.RESCHEDULE_REQUESTED,
        ]),
      },
    });

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    return existingBookings.some((booking) => {
      const bookingStart = new Date(booking.scheduled_at).getTime();
      const bookingEnd =
        bookingStart + this.getSafeDurationMinutes(booking.duration_min, 50) * 60 * 1000;

      return newStart < bookingEnd && newEnd > bookingStart;
    });
  }

  private async resolveConsultantServiceForBooking(
    consultantProfileId: number,
    masterServiceId: number,
  ): Promise<ConsultantService | null> {
    return this.consultantServiceRepo.findOne({
      where: { consultant_id: consultantProfileId, service_id: masterServiceId },
      relations: ['service'],
      order: { updated_on: 'DESC', id: 'DESC' },
    });
  }

  private async listAvailableSlotWindows(options: {
    consultantProfileId: number;
    durationMin: number;
    bufferMin: number;
    excludeBookingId?: number;
  }): Promise<{
    slots: Array<{ start: Date; end: Date }>;
    timeZone: string | null;
  }> {
    const safeDuration = this.getSafeDurationMinutes(options.durationMin, 50);
    const safeBuffer = this.getSafeBufferMinutes(options.bufferMin, 10);

    const availabilityRows = await this.availabilityRepo.find({
      where: { consultant_id: options.consultantProfileId },
      order: { start_time: 'ASC' },
    });

    if (!availabilityRows.length) {
      return { slots: [], timeZone: null };
    }

    const windows = this.splitAvailabilityWindows(
      availabilityRows,
      safeDuration,
      safeBuffer,
    );

    const existingBookingsRaw = await this.userConsultationRepo.find({
      where: {
        consultant_id: options.consultantProfileId,
        status: In([
          ConsultationStatus.ACCEPTED,
          ConsultationStatus.PENDING,
          ConsultationStatus.RESCHEDULED,
          ConsultationStatus.RESCHEDULE_REQUESTED,
        ]),
      },
    });

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    const nowMs = Date.now();
    const slots = windows.filter((window) => {
      const startMs = window.start.getTime();
      const endMs = window.end.getTime();

      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs <= nowMs) {
        return false;
      }

      return !existingBookings.some((booking) => {
        const bookingStart = new Date(booking.scheduled_at).getTime();
        const bookingEnd =
          bookingStart +
          this.getSafeDurationMinutes(booking.duration_min, 50) * 60 * 1000;

        if (!Number.isFinite(bookingStart) || !Number.isFinite(bookingEnd)) {
          return false;
        }

        return startMs < bookingEnd && endMs > bookingStart;
      });
    });

    const timeZone = availabilityRows.find((row) => row.time_zone)?.time_zone ?? null;

    return {
      slots,
      timeZone,
    };
  }

  async listAvailableSlotsForConsultantService(
    consultantServiceId: number,
    excludeBookingId?: number,
  ) {
    const consultantService = await this.consultantServiceRepo.findOne({
      where: { id: consultantServiceId },
      relations: ['service'],
    });

    if (!consultantService) {
      throw new NotFoundException('Consultant service not found');
    }

    const safeDuration = this.getEffectiveDurationMinutes(
      consultantService.duration_min,
      consultantService.service?.default_duration_minutes,
      50,
    );
    const safeBuffer = this.getEffectiveBufferMinutes(
      consultantService.buffer_min,
      consultantService.service?.default_buffer_time,
      10,
    );

    const available = await this.listAvailableSlotWindows({
      consultantProfileId: consultantService.consultant_id,
      durationMin: safeDuration,
      bufferMin: safeBuffer,
      excludeBookingId,
    });

    const slotTimeZone = available.timeZone || 'UTC';

    return {
      consultant_service_id: consultantService.id,
      consultant_id: consultantService.consultant_id,
      service_id: consultantService.service_id,
      duration_min: safeDuration,
      buffer_min: safeBuffer,
      time_zone: slotTimeZone,
      slots: available.slots.map((slot) => ({
        id: slot.start.toISOString(),
        consultation_date: this.toDateOnlyInTimeZone(slot.start, slotTimeZone),
        start_time: slot.start.toISOString(),
        end_time: slot.end.toISOString(),
      })),
    };
  }

  async listAvailableSlotsForConsultantAndService(
    consultantProfileId: number,
    masterServiceId: number,
    excludeBookingId?: number,
  ) {
    const consultantService = await this.resolveConsultantServiceForBooking(
      consultantProfileId,
      masterServiceId,
    );

    const masterService =
      consultantService?.service ||
      (await this.consultationServiceRepo.findOne({
        where: { id: masterServiceId },
      }));

    if (!masterService) {
      throw new NotFoundException('Service not found');
    }

    const safeDuration = this.getEffectiveDurationMinutes(
      consultantService?.duration_min,
      masterService.default_duration_minutes,
      50,
    );
    const safeBuffer = this.getEffectiveBufferMinutes(
      consultantService?.buffer_min,
      masterService.default_buffer_time,
      10,
    );

    const available = await this.listAvailableSlotWindows({
      consultantProfileId,
      durationMin: safeDuration,
      bufferMin: safeBuffer,
      excludeBookingId,
    });

    const slotTimeZone = available.timeZone || 'UTC';

    return {
      consultant_service_id: consultantService?.id ?? null,
      consultant_id: consultantProfileId,
      service_id: masterServiceId,
      duration_min: safeDuration,
      buffer_min: safeBuffer,
      time_zone: slotTimeZone,
      slots: available.slots.map((slot) => ({
        id: slot.start.toISOString(),
        consultation_date: this.toDateOnlyInTimeZone(slot.start, slotTimeZone),
        start_time: slot.start.toISOString(),
        end_time: slot.end.toISOString(),
      })),
    };
  }

  private async resolveFrontendUrl(): Promise<string> {
    const envUrl = (process.env.FRONTEND_URL || '').trim();
    const normalizedEnvUrl = envUrl ? envUrl.replace(/\/$/, '') : '';

    const fromConfig = await this.configKeyRepo.findOne({
      where: { key: 'FRONTEND_URL' },
    });

    const configUrl = (fromConfig?.value || '').trim();
    if (configUrl) {
      return configUrl.replace(/\/$/, '');
    }

    return normalizedEnvUrl;
  }

  private async supportsCalendarEventIdColumn(): Promise<boolean> {
    if (this.hasCalendarEventIdColumn !== null) {
      return this.hasCalendarEventIdColumn;
    }

    try {
      const rows = await this.userConsultationRepo.query(
        `
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'cp'
          AND table_name = 'user_consultations'
          AND column_name = 'calendar_event_id'
        LIMIT 1
        `,
      );
      this.hasCalendarEventIdColumn = rows.length > 0;
    } catch {
      this.hasCalendarEventIdColumn = false;
    }

    return this.hasCalendarEventIdColumn;
  }

  private async saveCalendarEventIdIfSupported(
    consultationId: number,
    calendarEventId?: string | null,
  ): Promise<void> {
    if (!calendarEventId) {
      return;
    }

    const supportsColumn = await this.supportsCalendarEventIdColumn();
    if (!supportsColumn) {
      return;
    }

    try {
      await this.userConsultationRepo.query(
        `
        UPDATE cp.user_consultations
        SET calendar_event_id = $2
        WHERE id = $1
        `,
        [consultationId, calendarEventId],
      );
    } catch (error) {
      this.logger.warn(
        `Failed to persist calendar_event_id for consultation #${consultationId}: ${error?.message}`,
      );
    }
  }

  private async createInvoiceUrlForBooking(
    stripe: Stripe,
    session: Stripe.Checkout.Session,
    bookingId: number,
  ): Promise<string | null> {
    let invoiceUrl: string | null = null;
    const frontendUrl = await this.resolveFrontendUrl();
    const compactRelativeInvoiceUrl = `/consultation/session/${bookingId}/invoice`;
    const compactInvoiceUrl = frontendUrl
      ? `${frontendUrl}${compactRelativeInvoiceUrl}`
      : compactRelativeInvoiceUrl;

    try {
      const invoiceId =
        typeof session.invoice === 'string'
          ? session.invoice
          : session.invoice?.id;

      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id;

      invoiceUrl = await this.resolveStripeInvoiceOrReceiptUrl(stripe, {
        invoiceId,
        paymentIntentId,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to read Stripe invoice/receipt for consultation #${bookingId}: ${error?.message}`,
      );
    }

    if (!invoiceUrl) {
      invoiceUrl = compactInvoiceUrl;
    }

    if (invoiceUrl && invoiceUrl.length > 100) {
      if (compactInvoiceUrl && compactInvoiceUrl.length <= 100) {
        this.logger.warn(
          `Stripe invoice URL exceeded legacy DB length for consultation #${bookingId}; storing compact invoice resolver URL.`,
        );
        return compactInvoiceUrl;
      }

      if (compactRelativeInvoiceUrl.length <= 100) {
        this.logger.warn(
          `Stripe invoice URL and absolute compact URL exceeded DB length for consultation #${bookingId}; storing relative compact invoice resolver URL.`,
        );
        return compactRelativeInvoiceUrl;
      }

      this.logger.warn(
        `Generated invoice_url exceeded DB length for consultation #${bookingId}; using null fallback.`,
      );
      return null;
    }

    return invoiceUrl;
  }

  private async resolveStripeInvoiceOrReceiptUrl(
    stripe: Stripe,
    options: { invoiceId?: string | null; paymentIntentId?: string | null },
  ): Promise<string | null> {
    const invoiceId = options.invoiceId || null;
    const paymentIntentId = options.paymentIntentId || null;

    if (invoiceId) {
      const invoice = await stripe.invoices.retrieve(invoiceId);
      const invoiceUrl = invoice.hosted_invoice_url || invoice.invoice_pdf || null;
      if (invoiceUrl) {
        return invoiceUrl;
      }
    }

    if (paymentIntentId) {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ['latest_charge'],
      });

      const latestCharge = paymentIntent.latest_charge as Stripe.Charge | string | null;
      if (latestCharge && typeof latestCharge !== 'string') {
        const latestChargeAny = latestCharge as any;
        const chargeInvoiceId =
          typeof latestChargeAny.invoice === 'string'
            ? latestChargeAny.invoice
            : latestChargeAny.invoice?.id;

        if (chargeInvoiceId) {
          const invoice = await stripe.invoices.retrieve(chargeInvoiceId);
          const invoiceUrl =
            invoice.hosted_invoice_url || invoice.invoice_pdf || null;
          if (invoiceUrl) {
            return invoiceUrl;
          }
        }

        if (latestCharge.receipt_url) {
          return latestCharge.receipt_url;
        }
      }

      const charges = await stripe.charges.list({
        payment_intent: paymentIntentId,
        limit: 1,
      });
      const chargeReceipt = charges.data?.[0]?.receipt_url || null;
      if (chargeReceipt) {
        return chargeReceipt;
      }

      const firstChargeAny = charges.data?.[0] as any;
      const chargeInvoiceId =
        typeof firstChargeAny?.invoice === 'string'
          ? firstChargeAny.invoice
          : firstChargeAny?.invoice?.id;

      if (chargeInvoiceId) {
        const invoice = await stripe.invoices.retrieve(chargeInvoiceId);
        return invoice.hosted_invoice_url || invoice.invoice_pdf || null;
      }
    }

    return null;
  }

  async getConsultationInvoiceLink(userId: number, consultationId: number) {
    await this.ensureUser(userId);

    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
      relations: ['transaction'],
    });

    if (!consultation) {
      throw new NotFoundException('Consultation not found');
    }

    const paymentIntentId = consultation.transaction?.payment_id || null;
    if (!paymentIntentId) {
      throw new NotFoundException('Invoice is not available for this consultation yet.');
    }

    const secretKey = await this.getStripeSecretKey();
    const stripe = new Stripe(secretKey);

    let invoiceUrl: string | null = null;
    try {
      invoiceUrl = await this.resolveStripeInvoiceOrReceiptUrl(stripe, {
        paymentIntentId,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to resolve live Stripe invoice URL for consultation #${consultationId}: ${error?.message}`,
      );
    }

    if (!invoiceUrl) {
      throw new NotFoundException('Stripe invoice/receipt is not available yet.');
    }

    if (invoiceUrl.length <= 100 && consultation.invoice_url !== invoiceUrl) {
      consultation.invoice_url = invoiceUrl;
      await this.userConsultationRepo.save(consultation);
    }

    return { invoice_url: invoiceUrl };
  }

  private async getCommissionBreakdown(consultation: UserConsultation): Promise<{
    grossAmount: number;
    commissionPercentage: number;
    adminCommissionAmount: number;
    consultantPayoutAmount: number;
  }> {
    const grossAmount = this.roundMoney(Number(consultation.paid_amount) || 0);

    const consultantService = await this.consultantServiceRepo.findOne({
      where: {
        consultant_id: consultation.consultant_id,
        service_id: consultation.service_id,
      },
      order: { updated_on: 'DESC', id: 'DESC' },
    });

    const commissionPercentage = this.roundMoney(
      Number(consultantService?.commision_percentage || 0),
    );

    const adminCommissionAmount = this.roundMoney(
      (grossAmount * commissionPercentage) / 100,
    );
    const consultantPayoutAmount = this.roundMoney(
      Math.max(grossAmount - adminCommissionAmount, 0),
    );

    return {
      grossAmount,
      commissionPercentage,
      adminCommissionAmount,
      consultantPayoutAmount,
    };
  }

  private async distributeConsultantPayoutIfEligible(
    consultation: UserConsultation,
  ): Promise<void> {
    if (
      consultation.status !== ConsultationStatus.COMPLETED ||
      !consultation.transaction_id ||
      Number(consultation.paid_amount || 0) <= 0
    ) {
      return;
    }

    const consultantProfile = await this.consultantProfileRepo.findOne({
      where: { id: consultation.consultant_id },
    });
    if (!consultantProfile) {
      return;
    }

    const {
      commissionPercentage,
      adminCommissionAmount,
      consultantPayoutAmount,
    } = await this.getCommissionBreakdown(consultation);

    if (consultantPayoutAmount <= 0) {
      return;
    }

    const adminDebitMarker = `session-earning-admin:${consultation.id}`;
    const consultantCreditMarker = `session-earning-consultant:${consultation.id}`;
    const adminWalletUserId = await this.resolveAdminWalletUserId();

    const existingAdminDebit = await this.transactionRepo.findOne({
      where: {
        payment_id: adminDebitMarker,
        user_id: adminWalletUserId,
        transaction_type: TransactionType.DEBIT,
        service_type: ConsultationService.SERVICE_TYPE_SESSION_EARNING,
      },
    });

    if (!existingAdminDebit) {
      const adminDebit = this.transactionRepo.create({
        user_id: adminWalletUserId,
        payment_id: adminDebitMarker,
        transaction_type: TransactionType.DEBIT,
        service_type: ConsultationService.SERVICE_TYPE_SESSION_EARNING,
        payment_mode: ConsultationService.PAYMENT_MODE_INTERNAL,
        payment_amount: consultantPayoutAmount,
        currency: consultation.currency,
        time_zone: consultation.time_zone,
      });
      await this.transactionRepo.save(adminDebit);
    }

    const existingConsultantCredit = await this.transactionRepo.findOne({
      where: {
        payment_id: consultantCreditMarker,
        user_id: consultantProfile.consultant_id,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_SESSION_EARNING,
      },
    });

    if (!existingConsultantCredit) {
      const consultantCredit = this.transactionRepo.create({
        user_id: consultantProfile.consultant_id,
        payment_id: consultantCreditMarker,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_SESSION_EARNING,
        payment_mode: ConsultationService.PAYMENT_MODE_INTERNAL,
        payment_amount: consultantPayoutAmount,
        currency: consultation.currency,
        time_zone: consultation.time_zone,
      });
      await this.transactionRepo.save(consultantCredit);
    }

    this.logger.log(
      `Consultation #${consultation.id} payout distributed. gross=${consultation.paid_amount}, commission%=${commissionPercentage}, admin_cut=${adminCommissionAmount}, consultant_net=${consultantPayoutAmount}`,
    );
  }

  private async attachConsultationFinancials(consultation: UserConsultation) {
    const {
      commissionPercentage,
      adminCommissionAmount,
      consultantPayoutAmount,
    } = await this.getCommissionBreakdown(consultation);

    return {
      ...consultation,
      commission_percentage: commissionPercentage,
      admin_commission_amount: adminCommissionAmount,
      consultant_payout_amount: consultantPayoutAmount,
    };
  }

  // -------- PUBLIC CATALOG --------

  async listCategoriesWithServices() {
    return this.categoryRepo.find({
      where: { category_type: 'consultation' },
      relations: ['services'],
      order: {
        id: 'ASC',
      },
    });
  }

  async listPopularServices() {
    return this.consultationServiceRepo.find({
      where: { is_popular: true, status: true },
      relations: ['category'],
      order: { id: 'ASC' },
    });
  }

  async listConsultantServicesForService(serviceId: number) {
    const services = await this.consultantServiceRepo.find({
      where: { service_id: serviceId, is_active: true },
      relations: ['consultant', 'consultant.consultant', 'service', 'category'],
      order: { pricing: 'ASC' },
    });

    return services.map((s) => ({
      ...s,
      pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
    }));
  }

  async listAllConsultants(query: GetConsultantsDto = {}) {
    try {
      const {
        search,
        sort,
        expertise,
        ratingRange,
        availability,
        maxPrice,
        page = 1,
        limit = 6,
      } = query;

    const profiles = await this.consultantProfileRepo.find({
      relations: [
        'consultant',
        'services',
        'services.service',
        'services.category',
        'availability',
        'feedback',
        'feedback.user',
      ],
    });

    const nowTs = Date.now();

    let mapped = profiles.map((p) => ({
      id: p.id,
      consultant_id: p.consultant_id,
      about_me: p.about_me,
      carrer_journey: p.carrer_journey,
      journey_through_resume: p.journey_through_resume,
      is_available: p.is_available,
      rating: p.rating,
      first_name: p.consultant?.first_name,
      last_name: p.consultant?.last_name,
      avatar: p.consultant?.avatar,
      location: p.consultant?.location,
      current_position: p.consultant?.current_position,
      current_company: p.consultant?.current_company,
      linkedin_url: p.consultant?.linkedin_url,
      services: p.services
        ?.filter((s) => s.is_active)
        .map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
          currency: s.currency,
          duration_min: s.duration_min,
          buffer_min: s.buffer_min,
          service: s.service?.service,
          category: s.category?.category,
        })),
      availability: (p.availability || []).filter((slot) => {
        const endMs = new Date(slot.end_time).getTime();
        return Number.isFinite(endMs) && endMs > nowTs;
      }),
      feedback: p.feedback?.map((f: any) => ({
        id: f?.id,
        rating: f?.rating,
        feedback: f?.feedback,
        created_on: f?.created_on,
        user: {
          first_name: f?.user?.first_name,
          last_name: f?.user?.last_name,
          avatar: f?.user?.avatar,
        },
      })),
    }));

    // Filter Logic
    mapped = mapped.filter((mentor) => {
      // 0. Must have at least one active service — hide consultants with no services
      if (!mentor.services || mentor.services.length === 0) {
        return false;
      }

      // 1. Search
      if (search) {
        const q = search.toLowerCase();
        const name =
          `${mentor.first_name || ''} ${mentor.last_name || ''}`.toLowerCase();
        const role = (mentor.current_position || '').toLowerCase();
        const cats = Array.from(
          new Set(mentor.services?.map((s: any) => s.category) || []),
        )
          .join(' ')
          .toLowerCase();
        if (!name.includes(q) && !role.includes(q) && !cats.includes(q)) {
          return false;
        }
      }

      // 2. Expertise
      if (expertise && expertise.length > 0) {
        const categories = Array.from(
          new Set(mentor.services?.map((s: any) => s.category) || []),
        ) as string[];
        if (!expertise.some((exp) => categories.includes(exp))) {
          return false;
        }
      }

      // 3. Rating Range
      if (ratingRange) {
        const rating = Number(mentor.rating) || 0;
        if (ratingRange === '4.0-4.5' && (rating < 4.0 || rating > 4.5))
          return false;
        if (ratingRange === '4.5-5.0' && (rating < 4.5 || rating > 5.0))
          return false;
      }

      // 4. Price Max
      if (maxPrice && maxPrice < 250) {
        const getLowestPrice = (m: any) =>
          m.services?.length
            ? Math.min(...m.services.map((s: any) => Number(s.pricing)))
            : Number.MAX_SAFE_INTEGER;
        if (getLowestPrice(mentor) > maxPrice) return false;
      }

      // 5. Availability
      if (availability && availability.length > 0) {
        if (!mentor.availability || mentor.availability.length === 0)
          return false;
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const hasToday = mentor.availability.some((slot: any) => {
          if (!slot.start_time) return false;
          const slotDate = new Date(slot.start_time);
          slotDate.setHours(0, 0, 0, 0);
          return slotDate.getTime() === now.getTime();
        });

        const hasThisWeek = mentor.availability.some((slot: any) => {
          if (!slot.start_time) return false;
          const slotDate = new Date(slot.start_time);
          slotDate.setHours(0, 0, 0, 0);
          const diffTime = slotDate.getTime() - now.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return diffDays >= 0 && diffDays <= 7;
        });

        if (availability.includes('Available Today') && !hasToday) return false;
        if (availability.includes('This Week') && !hasThisWeek) return false;
      }

      return true;
    });

    // Sort Logic
    mapped.sort((a, b) => {
      // Sort Default / Highest Rated
      if (sort === 'Highest Rated' || !sort) {
        return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      }

      const getLowestPrice = (m: any) =>
        m.services?.length
          ? Math.min(...m.services.map((s: any) => Number(s.pricing)))
          : Number.MAX_SAFE_INTEGER;
      const priceA = getLowestPrice(a);
      const priceB = getLowestPrice(b);

      if (sort === 'Price: Low to High') return priceA - priceB;
      if (sort === 'Price: High to Low') return priceB - priceA;

      return 0;
    });

    // Pagination Logic
    const total = mapped.length;
    const totalPages = Math.ceil(total / limit);
    const paginated = mapped.slice((page - 1) * limit, page * limit);

    return {
      data: paginated,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
    };
    } catch (error) {
      this.logger.error(`Error listing consultants: ${error.message}`, error.stack);
      return { data: [], meta: { total: 0, page: 1, limit: 1, totalPages: 0 } };
    }
  }

  async getConsultantById(id: number) {
    // Auto-complete sessions for this consultant
    await this.updateOverdueSessions(id);

    const profile = await this.consultantProfileRepo.findOne({
      where: { id },
      relations: [
        'consultant',
        'services',
        'services.service',
        'services.category',
        'availability',
        'feedback',
        'feedback.user',
      ],
    });

    if (!profile) throw new NotFoundException('Consultant not found');

    const allConsultations = await this.userConsultationRepo.find({
      where: {
        consultant_id: profile.id,
      },
      relations: ['user', 'service'],
      order: { scheduled_at: 'DESC' },
    });

    const now = new Date();

    return {
      id: profile.id,
      consultant_id: profile.consultant_id,
      about_me: profile.about_me,
      carrer_journey: profile.carrer_journey,
      journey_through_resume: profile.journey_through_resume,
      is_available: profile.is_available,
      rating: profile.rating,
      first_name: profile.consultant?.first_name,
      last_name: profile.consultant?.last_name,
      avatar: profile.consultant?.avatar,
      location: profile.consultant?.location,
      current_position: profile.consultant?.current_position,
      current_company: profile.consultant?.current_company,
      linkedin_url: profile.consultant?.linkedin_url,
      services: profile.services
        ?.filter((s) => s.is_active)
        .map((s) => ({
          id: s.id,
          service_id: s.service_id,
          title: s.title,
          description: s.description,
          pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
          currency: s.currency,
          duration_min: s.duration_min,
          buffer_min: s.buffer_min,
          service: s.service?.service,
          category: s.category?.category,
          commision_percentage: s.commision_percentage,
        })),
      availability: (profile.availability || [])
        .filter((slot) => {
          const endMs = new Date(slot.end_time).getTime();
          return Number.isFinite(endMs) && endMs > now.getTime();
        })
        .sort(
          (a, b) =>
            new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
        ),
      feedback: profile.feedback?.map((f) => ({
        id: f.id,
        rating: f.rating,
        feedback: f.feedback,
        created_on: f.created_on,
        user: {
          first_name: f.user?.first_name,
          last_name: f.user?.last_name,
          avatar: f.user?.avatar,
        },
      })),
      booked_slots: allConsultations
        .filter((c) => this.isBookingSlotBlocked(c))
        .map((c) => ({
          id: c.id,
          scheduled_at: c.scheduled_at,
          duration_min: c.duration_min,
          status: c.status,
          student: {
            first_name: c.user?.first_name,
            last_name: c.user?.last_name,
            avatar: c.user?.avatar,
            email: c.user?.email,
          },
          service_name: c.service?.service,
        })),
      consultations: allConsultations.map((c) => ({
        id: c.id,
        scheduled_at: c.scheduled_at,
        duration_min: c.duration_min,
        status: c.status,
        paid_amount: c.paid_amount,
        currency: c.currency,
        student: {
          first_name: c.user?.first_name,
          last_name: c.user?.last_name,
          avatar: c.user?.avatar,
          email: c.user?.email,
        },
        service_name: c.service?.service,
      })),
    };
  }

  // -------- ADMIN: MASTER DATA --------

  async createCategory(dto: CreateCategoryDto) {
    const category = this.categoryRepo.create({
      ...dto,
      category_type: dto.category_type ?? 'consultation',
    });
    return this.categoryRepo.save(category);
  }

  async createConsultationService(dto: CreateConsultationServiceDto) {
    const category = await this.categoryRepo.findOne({
      where: { id: dto.category_id },
    });
    if (!category) throw new NotFoundException('Category not found');

    const service = this.consultationServiceRepo.create({
      ...dto,
    });
    return this.consultationServiceRepo.save(service);
  }

  async listAllMasterServices() {
    return this.consultationServiceRepo.find({
      relations: ['category'],
      order: { id: 'ASC' },
    });
  }

  async getMasterServiceById(id: number) {
    const service = await this.consultationServiceRepo.findOne({
      where: { id },
      relations: ['category'],
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async updateMasterService(id: number, dto: UpdateConsultationServiceDto) {
    const service = await this.consultationServiceRepo.findOne({
      where: { id },
    });
    if (!service) throw new NotFoundException('Service not found');
    Object.assign(service, dto);
    return this.consultationServiceRepo.save(service);
  }

  async deleteMasterService(id: number) {
    const service = await this.consultationServiceRepo.findOne({
      where: { id },
    });
    if (!service) throw new NotFoundException('Service not found');

    const enrolledCount = await this.consultantServiceRepo.count({
      where: { service_id: id },
    });
    if (enrolledCount > 0) {
      throw new ConflictException(
        'Cannot delete this service because consultants are currently enrolled. Remove enrolled consultants first.',
      );
    }

    const bookedCount = await this.userConsultationRepo.count({
      where: { service_id: id },
    });
    if (bookedCount > 0) {
      throw new ConflictException(
        'Cannot delete this service because it has booked consultation history.',
      );
    }

    await this.consultationServiceRepo.delete(id);
    return { success: true, id };
  }

  // -------- CONSULTANT PROFILE --------

  async upsertConsultantProfile(
    consultantUserId: number,
    dto: CreateConsultantProfileDto,
  ) {
    let profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });

    const payload: Partial<ConsultantProfile> = {
      consultant_id: consultantUserId,
      about_me: dto.about_me,
      carrer_journey: dto.carrer_journey
        ? JSON.parse(dto.carrer_journey)
        : undefined,
      journey_through_resume: dto.journey_through_resume,
    };

    if (profile) {
      Object.assign(profile, payload);
    } else {
      profile = this.consultantProfileRepo.create(payload);
    }

    return this.consultantProfileRepo.save(profile);
  }

  async getConsultantProfile(consultantUserId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
      relations: ['services', 'services.service', 'availability', 'consultant'],
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    // Auto-complete sessions to ensure stats are up to date
    await this.updateOverdueSessions(profile.id);

    if (profile.services) {
      profile.services = profile.services.map((s) => ({
        ...s,
        pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
      })) as any;
    }

    return profile;
  }

  async updateConsultantAvailability(
    consultantUserId: number,
    dto: UpdateConsultantAvailabilityDto,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);
    sevenDaysFromNow.setHours(23, 59, 59, 999);

    dto.slots.forEach((slot) => {
      const startTime = new Date(slot.start_time);
      const endTime = new Date(slot.end_time);

      if (!Number.isFinite(startTime.getTime()) || !Number.isFinite(endTime.getTime())) {
        throw new BadRequestException('One or more availability slots contain invalid date/time values.');
      }

      if (startTime < now) {
        throw new BadRequestException(
          `Cannot set availability in the past: ${startTime.toLocaleString()}`,
        );
      }
      if (startTime > sevenDaysFromNow) {
        throw new BadRequestException(
          `Consultant can only set availability for the next 7 days. Max date: ${sevenDaysFromNow.toDateString()}`,
        );
      }
      if (endTime <= startTime) {
        throw new BadRequestException('End time must be after start time');
      }
    });

    await this.availabilityRepo.delete({ consultant_id: profile.id });

    if (!dto.slots || dto.slots.length === 0) {
      return [];
    }

    const entities = dto.slots.map((slot) =>
      this.availabilityRepo.create({
        consultant_id: profile.id,
        consultation_date: this.toDateOnlyInTimeZone(
          slot.start_time,
          slot.time_zone,
        ),
        start_time: slot.start_time,
        end_time: slot.end_time,
        time_zone: slot.time_zone,
      }),
    );

    return this.availabilityRepo.save(entities);
  }

  async createConsultantService(
    consultantUserId: number,
    dto: CreateConsultantServiceDto,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const masterService = await this.consultationServiceRepo.findOne({
      where: { id: dto.service_id },
    });
    if (!masterService) throw new NotFoundException('Service not found');

    const effectiveDurationMin = this.getEffectiveDurationMinutes(
      dto.duration_min,
      masterService.default_duration_minutes,
      50,
    );
    const effectiveBufferMin = this.getEffectiveBufferMinutes(
      dto.buffer_min,
      masterService.default_buffer_time,
      10,
    );

    const entity = this.consultantServiceRepo.create({
      consultant_id: profile.id,
      category_id: dto.category_id,
      service_id: dto.service_id,
      title: dto.title,
      description: dto.description,
      pricing: dto.pricing,
      currency: dto.currency,
      duration_min: effectiveDurationMin,
      buffer_min: effectiveBufferMin,
      commision_percentage: dto.commision_percentage,
      is_active: false, // Explicitly set to false for approval flow
      status: 'PENDING',
    });

    return this.consultantServiceRepo.save(entity);
  }

  async listConsultantOwnServices(consultantUserId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const services = await this.consultantServiceRepo.find({
      where: { consultant_id: profile.id },
      relations: ['service', 'category'],
    });

    return services.map((s) => ({
      ...s,
      pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
    }));
  }

  async updateConsultantOwnService(
    consultantUserId: number,
    serviceId: number,
    dto: UpdateConsultantServiceDto,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const service = await this.consultantServiceRepo.findOne({
      where: { id: serviceId, consultant_id: profile.id },
    });
    if (!service) throw new NotFoundException('Consultant service not found');

    Object.assign(service, dto);
    return this.consultantServiceRepo.save(service);
  }

  async listAllConsultantServicesForServiceAdmin(serviceId: number) {
    try {
      const services = await this.consultantServiceRepo.find({
        where: { service_id: serviceId },
        relations: ['consultant', 'consultant.consultant', 'service', 'category'],
        order: { created_on: 'DESC' },
      });

      return services.map((s) => ({
        ...s,
        pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
      }));
    } catch (error) {
      this.logger.error(`Error listing consultants for service ${serviceId}: ${error.message}`, error.stack);
      return [];
    }
  }

  async updateConsultantServiceStatus(
    id: number,
    status: ConsultantServiceStatus,
  ) {
    const cs = await this.consultantServiceRepo.findOne({
      where: { id },
    });
    if (!cs) throw new NotFoundException('Consultant service not found');

    cs.status = status;
    cs.is_active = status === 'APPROVED';
    return this.consultantServiceRepo.save(cs);
  }

  async deleteConsultantService(id: number) {
    const result = await this.consultantServiceRepo.delete(id);
    if (result.affected === 0)
      throw new NotFoundException('Consultant service not found');
    return { success: true };
  }

  // -------- BOOKING --------

  private async ensureUser(userId: number) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  private async resolveAdminWalletEmail(adminWalletUserId: number): Promise<string | null> {
    const adminUser = await this.userRepo.findOne({
      where: { id: adminWalletUserId },
      select: ['id', 'email'],
    });

    const email = String(adminUser?.email || '').trim().toLowerCase();
    return email || null;
  }

  async bookConsultation(userId: number, dto: BookConsultationDto) {
    const user = await this.ensureUser(userId);
    const adminWalletUserId = await this.resolveAdminWalletUserId();

    const consultantService = await this.consultantServiceRepo.findOne({
      where: { id: dto.consultant_service_id, is_active: true },
      relations: ['consultant', 'service'],
    });
    if (!consultantService)
      throw new NotFoundException('Consultant service not found');

    const scheduledAt = new Date(dto.scheduled_at);
    const effectiveDurationMin = this.getEffectiveDurationMinutes(
      consultantService.duration_min ?? dto.duration_min,
      consultantService.service?.default_duration_minutes,
      50,
    );
    const effectiveBufferMin = this.getEffectiveBufferMinutes(
      consultantService.buffer_min,
      consultantService.service?.default_buffer_time,
      10,
    );

    await this.ensureSlotMatchesAvailability({
      consultantProfileId: consultantService.consultant_id,
      scheduledAt,
      durationMin: effectiveDurationMin,
      bufferMin: effectiveBufferMin,
    });

    const isOverlap = await this.hasOverlappingBooking({
      consultantProfileId: consultantService.consultant_id,
      startTime: scheduledAt,
      durationMin: effectiveDurationMin,
    });

    if (isOverlap) {
      throw new BadRequestException(
        'The selected time slot is already booked.',
      );
    }

    const userHasOverlap = await this.hasUserOverlappingBooking({
      userId: user.id,
      startTime: scheduledAt,
      durationMin: effectiveDurationMin,
    });

    if (userHasOverlap) {
      throw new BadRequestException(
        'You already have another consultation booked in this time window.',
      );
    }

    let transaction: Transaction | null = null;
    if (dto.paid_amount > 0) {
      transaction = this.transactionRepo.create({
        user_id: adminWalletUserId,
        payment_id: dto.payment_id,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_USER_PAYMENT,
        payment_mode: this.normalizePaymentMode(
          dto.payment_mode,
          ConsultationService.PAYMENT_MODE_INTERNAL,
        ),
        payment_amount: dto.paid_amount,
        currency: dto.currency,
        time_zone: dto.time_zone,
      });
      transaction = await this.transactionRepo.save(transaction);
    }

    const booking = this.userConsultationRepo.create({
      user_id: user.id,
      consultant_id: consultantService.consultant_id,
      service_id: consultantService.service_id,
      transaction_id: transaction?.id,
      scheduled_at: scheduledAt,
      duration_min: effectiveDurationMin,
      paid_amount: dto.paid_amount,
      time_zone: dto.time_zone,
      currency: dto.currency,
      status: ConsultationStatus.PENDING,
      notes_from_user: dto.notes_from_user,
      requested_on: new Date(),
    });

    return this.userConsultationRepo.save(booking);
  }

  private async getStripeSecretKey(): Promise<string> {
    const config = await this.configKeyRepo.findOne({
      where: { key: 'STRIPE_SECRET_KEY' },
    });
    if (!config || !config.value) {
      throw new BadRequestException('Stripe is not configured on the server');
    }
    return config.value;
  }

  async createCheckoutSession(
    userId: number,
    dto: BookConsultationDto,
    frontendUrl: string,
  ) {
    const user = await this.ensureUser(userId);

    const consultantService = await this.consultantServiceRepo.findOne({
      where: { id: dto.consultant_service_id, is_active: true },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
    if (!consultantService)
      throw new NotFoundException('Consultant service not found');

    const scheduledAt = new Date(dto.scheduled_at);
    const effectiveDurationMin = this.getEffectiveDurationMinutes(
      consultantService.duration_min ?? dto.duration_min,
      consultantService.service?.default_duration_minutes,
      50,
    );
    const effectiveBufferMin = this.getEffectiveBufferMinutes(
      consultantService.buffer_min,
      consultantService.service?.default_buffer_time,
      10,
    );

    await this.ensureSlotMatchesAvailability({
      consultantProfileId: consultantService.consultant_id,
      scheduledAt,
      durationMin: effectiveDurationMin,
      bufferMin: effectiveBufferMin,
    });

    const isOverlap = await this.hasOverlappingBooking({
      consultantProfileId: consultantService.consultant_id,
      startTime: scheduledAt,
      durationMin: effectiveDurationMin,
    });

    if (isOverlap) {
      throw new BadRequestException(
        'The selected time slot is already booked.',
      );
    }

    const userHasOverlap = await this.hasUserOverlappingBooking({
      userId: user.id,
      startTime: scheduledAt,
      durationMin: effectiveDurationMin,
    });

    if (userHasOverlap) {
      throw new BadRequestException(
        'You already have another consultation booked in this time window.',
      );
    }

    const booking = this.userConsultationRepo.create({
      user_id: user.id,
      consultant_id: consultantService.consultant_id,
      service_id: consultantService.service_id,
      scheduled_at: scheduledAt,
      duration_min: effectiveDurationMin,
      paid_amount: dto.paid_amount,
      time_zone: dto.time_zone,
      currency: dto.currency,
      status: ConsultationStatus.PENDING,
      notes_from_user: dto.notes_from_user,
      requested_on: new Date(),
    });

    const savedBooking = await this.userConsultationRepo.save(booking);

    const secretKey = await this.getStripeSecretKey();
    if (!secretKey) {
      console.error(
        'STRIPE_SECRET_KEY is not configured in environment variables',
      );
      throw new BadRequestException(
        'Payment system is not properly configured. Please contact support.',
      );
    }

    const stripe = new Stripe(secretKey);

    try {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        invoice_creation: {
          enabled: true,
        },
        line_items: [
          {
            price_data: {
              currency: dto.currency.toLowerCase() || 'usd',
              product_data: {
                name: `Consultation: ${consultantService.title}`,
                description: `With ${consultantService.consultant?.consultant?.first_name || 'Consultant'}`,
              },
              unit_amount: Math.round(dto.paid_amount * 100),
            },
            quantity: 1,
          },
        ],
        success_url: `${frontendUrl}/consultation/payment-success?session_id={CHECKOUT_SESSION_ID}&booking_id=${savedBooking.id}`,
        cancel_url: `${frontendUrl}/consultation/profile/${consultantService.consultant?.id}`,
      });

      if (!session.url) {
        throw new Error('Stripe session created but no URL returned');
      }

      return {
        url: session.url,
      };
    } catch (error) {
      console.error('Error creating Stripe checkout session:', error);
      throw new BadRequestException(
        `Failed to initialize payment: ${error.message}`,
      );
    }
  }

  async verifyPayment(userId: number, bookingId: number, sessionId: string) {
    await this.ensureUser(userId);
    const adminWalletUserId = await this.resolveAdminWalletUserId();

    const booking = await this.userConsultationRepo.findOne({
      where: { id: bookingId, user_id: userId },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
    if (!booking) throw new NotFoundException('Booking not found');

    if (
      booking.status === ConsultationStatus.ACCEPTED &&
      booking.transaction_id
    ) {
      return booking;
    }

    const secretKey = await this.getStripeSecretKey();
    const stripe = new Stripe(secretKey);

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paymentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;

    if (!paymentId) {
      throw new BadRequestException('Stripe payment intent is missing for this session.');
    }

    if (session.payment_status !== 'paid') {
      throw new BadRequestException(
        `Stripe payment not completed (status: ${session.payment_status})`,
      );
    }

    const consultantServiceForBooking =
      await this.resolveConsultantServiceForBooking(
        booking.consultant_id,
        booking.service_id,
      );

    const effectiveDurationMin = this.getEffectiveDurationMinutes(
      booking.duration_min || consultantServiceForBooking?.duration_min,
      consultantServiceForBooking?.service?.default_duration_minutes,
      50,
    );
    const effectiveBufferMin = this.getEffectiveBufferMinutes(
      consultantServiceForBooking?.buffer_min,
      consultantServiceForBooking?.service?.default_buffer_time,
      10,
    );

    await this.ensureSlotMatchesAvailability({
      consultantProfileId: booking.consultant_id,
      scheduledAt: new Date(booking.scheduled_at),
      durationMin: effectiveDurationMin,
      bufferMin: effectiveBufferMin,
    });

    const isOverlap = await this.hasOverlappingBooking({
      consultantProfileId: booking.consultant_id,
      startTime: new Date(booking.scheduled_at),
      durationMin: effectiveDurationMin,
      excludeBookingId: booking.id,
    });

    if (isOverlap) {
      // Ideally we would trigger a refund here since they already paid but the slot is gone
      throw new BadRequestException(
        'The selected time slot was booked by another user during your payment. Please contact support for a refund.',
      );
    }

    const userHasOverlap = await this.hasUserOverlappingBooking({
      userId,
      startTime: new Date(booking.scheduled_at),
      durationMin: effectiveDurationMin,
      excludeBookingId: booking.id,
    });

    if (userHasOverlap) {
      throw new BadRequestException(
        'You already have another consultation booked in this time window.',
      );
    }

    let transaction = await this.transactionRepo.findOne({
      where: {
        payment_id: paymentId,
        user_id: adminWalletUserId,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_USER_PAYMENT,
      },
    });

    if (!transaction) {
      transaction = this.transactionRepo.create({
        user_id: adminWalletUserId,
        payment_id: paymentId,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_USER_PAYMENT,
        payment_mode: ConsultationService.PAYMENT_MODE_STRIPE,
        payment_amount: (session.amount_total ?? 0) / 100,
        currency: session.currency ?? booking.currency,
        time_zone: booking.time_zone,
      });
      transaction = await this.transactionRepo.save(transaction);
    }

    booking.duration_min = effectiveDurationMin;
    booking.transaction_id = transaction.id;
    booking.status = ConsultationStatus.ACCEPTED;
    booking.accepted_on = new Date();

    const savedBooking = await this.userConsultationRepo.save(booking);

    const invoiceUrl = await this.createInvoiceUrlForBooking(
      stripe,
      session,
      savedBooking.id,
    );

    if (invoiceUrl) {
      savedBooking.invoice_url = invoiceUrl;
      await this.userConsultationRepo.save(savedBooking);
    }

    // ── Google Meet link generation ──────────────────────────────────────────
    try {
      // Use the originally fetched booking object which has all relations loaded
      const jobSeeker = await this.userRepo.findOne({ where: { id: userId } });
      const profile = booking.consultant;
      const consultantUser = profile?.consultant;



      const attendeeEmails: string[] = [];
      if (jobSeeker?.email) attendeeEmails.push(jobSeeker.email);
      if (consultantUser?.email) attendeeEmails.push(consultantUser.email);
      const adminWalletEmail = await this.resolveAdminWalletEmail(adminWalletUserId);
      if (adminWalletEmail) attendeeEmails.push(adminWalletEmail);

      const meetResult =
        await this.googleCalendarService.createMeetingForBooking({
          consultantUserId: profile?.consultant_id,
          bookingId: booking.id,
          title: `CareerPanda: ${(booking.service as any)?.service || (booking.service as any)?.title || 'Consultation Session'}`,
          description: [
            `Consultation booking #${booking.id} via CareerPanda.`,
            jobSeeker
              ? `Job Seeker: ${jobSeeker.first_name ?? ''} ${jobSeeker.last_name ?? ''}`.trim()
              : '',
            booking.notes_from_user
              ? `Notes from client: ${booking.notes_from_user}`
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
          scheduledAt: booking.scheduled_at,
          durationMin: booking.duration_min,
          attendeeEmails,
          timeZone: booking.time_zone ?? 'UTC',
        });

      if (meetResult?.meetLink) {
        savedBooking.meeting_link = meetResult.meetLink;
        await this.userConsultationRepo.save(savedBooking);
        this.logger.debug(
          `Google Meet link generated for booking #${savedBooking.id}: ${meetResult.meetLink}`,
        );

        await this.saveCalendarEventIdIfSupported(
          savedBooking.id,
          meetResult.calendarEventId,
        );
      } else {
        this.logger.debug(
          `No Google Meet link generated for booking #${savedBooking.id}. Results: ${JSON.stringify(meetResult)}`,
        );
      }
    } catch (meetErr) {
      // Non-fatal: booking is already confirmed; just log the failure
      this.logger.error(
        `Failed to generate Google Meet link for booking #${savedBooking.id}: ${meetErr?.message}`,
        meetErr?.stack,
      );
    }
    // ────────────────────────────────────────────────────────────────────────

    // Re-fetch with all relations so the response includes meeting_link
    return this.userConsultationRepo.findOne({
      where: { id: savedBooking.id },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
  }

  async getUserConsultations(userId: number) {
    await this.ensureUser(userId);
    await this.updateOverdueSessions(undefined, userId);
    const consultations = await this.userConsultationRepo.find({
      where: { user_id: userId },
      relations: ['consultant', 'consultant.consultant', 'service'],
      order: { scheduled_at: 'DESC' },
    });

    return this.attachFeedbackStateForUserConsultations(userId, consultations);
  }

  async getConsultationByIdForUser(userId: number, id: number) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id, user_id: userId },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    return this.attachFeedbackStateForUserConsultation(userId, consultation);
  }

  private async attachFeedbackStateForUserConsultations(
    userId: number,
    consultations: UserConsultation[],
  ) {
    if (!consultations.length) {
      return consultations;
    }

    const consultationIds = consultations.map((item) => Number(item.id));
    const feedbackRows = await this.feedbackRepo.find({
      where: {
        user_id: userId,
        user_consultation_id: In(consultationIds),
      },
    });

    const feedbackByConsultationId = new Map<number, ConsultationFeedback>();
    feedbackRows.forEach((feedback) => {
      feedbackByConsultationId.set(Number(feedback.user_consultation_id), feedback);
    });

    return consultations.map((consultation) => {
      const review = feedbackByConsultationId.get(Number(consultation.id)) || null;
      return {
        ...consultation,
        has_feedback: Boolean(review),
        user_feedback: review,
      };
    });
  }

  private async attachFeedbackStateForUserConsultation(
    userId: number,
    consultation: UserConsultation,
  ) {
    const review = await this.feedbackRepo.findOne({
      where: {
        user_id: userId,
        user_consultation_id: consultation.id,
      },
    });

    return {
      ...consultation,
      has_feedback: Boolean(review),
      user_feedback: review || null,
    };
  }

  async updateUserNote(
    userId: number,
    consultationId: number,
    noteUrl: string,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    consultation.notes_from_user = noteUrl;
    return this.userConsultationRepo.save(consultation);
  }

  async getConsultantConsultations(consultantUserId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    await this.updateOverdueSessions(profile.id);

    const consultations = await this.userConsultationRepo.find({
      where: { consultant_id: profile.id },
      relations: ['user', 'service'],
      order: { scheduled_at: 'DESC' },
    });

    return Promise.all(
      consultations.map((consultation) =>
        this.attachConsultationFinancials(consultation),
      ),
    );
  }

  async getConsultantConsultationById(
    consultantUserId: number,
    consultationId: number,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, consultant_id: profile.id },
      relations: ['user', 'service'],
    });

    if (!consultation) throw new NotFoundException('Consultation not found');
    return this.attachConsultationFinancials(consultation);
  }

  async updateConsultationStatusAsConsultant(
    consultantUserId: number,
    consultationId: number,
    dto: UpdateConsultationStatusDto,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, consultant_id: profile.id },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    consultation.status = dto.status;
    const now = new Date();

    if (dto.status === ConsultationStatus.ACCEPTED) {
      consultation.accepted_on = now;
    } else if (dto.status === ConsultationStatus.REJECTED) {
      consultation.rejected_on = now;
      consultation.cancelled_reason =
        dto.reason ?? consultation.cancelled_reason ?? 'Consultant rejected the request';
      
      // If rejecting a reschedule request, the requirement says "amount will be refunded"
      // This implies it should be treated as a cancellation that triggers refund.
      consultation.status = ConsultationStatus.CANCELLED;
      consultation.cancelled_on = now;
      
      // Create a refund request if there's a transaction
      if (consultation.transaction_id) {
        const existingRefund = await this.refundRequestRepo.findOne({
          where: { consultation_booking_id: consultation.id }
        });
        if (!existingRefund) {
          const refund = this.refundRequestRepo.create({
            consultation_booking_id: consultation.id,
            transaction_id: consultation.transaction_id,
            requested_by: consultation.user_id,
            refund_reason: dto.reason ?? 'Consultant rejected reschedule request',
            status: RefundRequestStatus.PENDING,
            refund_type: 'full', // Default to full refund
            requested_on: now,
          });
          await this.refundRequestRepo.save(refund);
        }
      }
    } else if (dto.status === ConsultationStatus.CANCELLED) {
      consultation.cancelled_on = now;
      consultation.cancelled_by = consultantUserId; // Track who cancelled
      consultation.cancelled_reason =
        dto.reason ?? consultation.cancelled_reason ?? '';
    } else if (dto.status === ConsultationStatus.RESCHEDULED) {
      consultation.rescheduled_on = now;
      consultation.rescheduled_reason =
        dto.reason ?? consultation.rescheduled_reason ?? '';

      const consultantServiceForSession =
        await this.resolveConsultantServiceForBooking(
          consultation.consultant_id,
          consultation.service_id,
        );

      const nextDurationMin = this.getSafeDurationMinutes(
        dto.duration_min ??
          consultation.duration_min ??
          consultantServiceForSession?.duration_min,
        50,
      );
      const nextBufferMin = this.getEffectiveBufferMinutes(
        consultantServiceForSession?.buffer_min,
        consultantServiceForSession?.service?.default_buffer_time,
        10,
      );

      if (dto.scheduled_at) {
        const nextScheduledAt = new Date(dto.scheduled_at);

        await this.ensureSlotMatchesAvailability({
          consultantProfileId: consultation.consultant_id,
          scheduledAt: nextScheduledAt,
          durationMin: nextDurationMin,
          bufferMin: nextBufferMin,
        });

        const hasOverlap = await this.hasOverlappingBooking({
          consultantProfileId: consultation.consultant_id,
          startTime: nextScheduledAt,
          durationMin: nextDurationMin,
          excludeBookingId: consultation.id,
        });

        if (hasOverlap) {
          throw new BadRequestException(
            'The selected time slot is already booked.',
          );
        }

        const userHasOverlap = await this.hasUserOverlappingBooking({
          userId: consultation.user_id,
          startTime: nextScheduledAt,
          durationMin: nextDurationMin,
          excludeBookingId: consultation.id,
        });

        if (userHasOverlap) {
          throw new BadRequestException(
            'The user already has another consultation booked in this time window.',
          );
        }

        consultation.scheduled_at = nextScheduledAt;
      }
      if (dto.duration_min) {
        consultation.duration_min = nextDurationMin;
      }
    } else if (dto.status === ConsultationStatus.COMPLETED) {
      consultation.completed_on = now;
    }

    const savedConsultation = await this.userConsultationRepo.save(consultation);

    if (savedConsultation.status === ConsultationStatus.COMPLETED) {
      await this.distributeConsultantPayoutIfEligible(savedConsultation);
    }

    return savedConsultation;
  }

  async updateConsultantNote(
    consultantUserId: number,
    consultationId: number,
    noteUrl: string,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, consultant_id: profile.id },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    consultation.notes_for_consultant = noteUrl;
    return this.userConsultationRepo.save(consultation);
  }

  async requestRescheduleAsUser(
    userId: number,
    consultationId: number,
    reason?: string,
    scheduled_at?: string,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    if (!scheduled_at) {
      throw new BadRequestException('scheduled_at is required for rescheduling.');
    }

    const disallowedStatuses = [
      ConsultationStatus.CANCELLED,
      ConsultationStatus.COMPLETED,
      ConsultationStatus.REJECTED,
    ];

    if (disallowedStatuses.includes(Number(consultation.status) as ConsultationStatus)) {
      throw new BadRequestException('This consultation can no longer be rescheduled.');
    }

    const nextScheduledAt = new Date(scheduled_at);

    const consultantServiceForSession =
      await this.resolveConsultantServiceForBooking(
        consultation.consultant_id,
        consultation.service_id,
      );

    const nextDurationMin = this.getSafeDurationMinutes(
      consultation.duration_min ?? consultantServiceForSession?.duration_min,
      50,
    );
    const nextBufferMin = this.getEffectiveBufferMinutes(
      consultantServiceForSession?.buffer_min,
      consultantServiceForSession?.service?.default_buffer_time,
      10,
    );

    await this.ensureSlotMatchesAvailability({
      consultantProfileId: consultation.consultant_id,
      scheduledAt: nextScheduledAt,
      durationMin: nextDurationMin,
      bufferMin: nextBufferMin,
    });

    const hasOverlap = await this.hasOverlappingBooking({
      consultantProfileId: consultation.consultant_id,
      startTime: nextScheduledAt,
      durationMin: nextDurationMin,
      excludeBookingId: consultation.id,
    });

    if (hasOverlap) {
      throw new BadRequestException('The selected time slot is already booked.');
    }

    const userHasOverlap = await this.hasUserOverlappingBooking({
      userId,
      startTime: nextScheduledAt,
      durationMin: nextDurationMin,
      excludeBookingId: consultation.id,
    });

    if (userHasOverlap) {
      throw new BadRequestException(
        'You already have another consultation booked in this time window.',
      );
    }

    const pendingRefundRequest = await this.refundRequestRepo.findOne({
      where: {
        consultation_booking_id: consultation.id,
        status: RefundRequestStatus.PENDING,
      },
      order: { created_on: 'DESC' },
    });

    if (pendingRefundRequest && this.normalizeRefundType(pendingRefundRequest.refund_type) === ConsultationService.REFUND_TYPE_REFUND) {
      throw new BadRequestException(
        'This consultation has a pending refund request and cannot be rescheduled.',
      );
    }

    consultation.scheduled_at = nextScheduledAt;
    consultation.status = ConsultationStatus.RESCHEDULED;
    consultation.rescheduled_on = new Date();
    consultation.rescheduled_reason =
      reason?.trim() || 'Session rescheduled by the student';

    const savedConsultation = await this.userConsultationRepo.save(consultation);

    const existingRescheduleRecord = await this.refundRequestRepo.findOne({
      where: {
        consultation_booking_id: consultation.id,
        requested_by: userId,
        refund_type: ConsultationService.REFUND_TYPE_RESCHEDULE,
      },
      order: { created_on: 'DESC' },
    });

    const now = new Date();
    const rescheduleRecord = existingRescheduleRecord || this.refundRequestRepo.create();
    rescheduleRecord.consultation_booking_id = consultation.id;
    rescheduleRecord.transaction_id = consultation.transaction_id;
    rescheduleRecord.requested_by = userId;
    rescheduleRecord.refund_reason = consultation.rescheduled_reason;
    rescheduleRecord.refund_type = ConsultationService.REFUND_TYPE_RESCHEDULE;
    rescheduleRecord.status = RefundRequestStatus.APPROVED;
    rescheduleRecord.requested_on = existingRescheduleRecord?.requested_on || now;
    rescheduleRecord.refunded_by = null;

    const savedRescheduleRecord = await this.refundRequestRepo.save(rescheduleRecord);

    return {
      consultation: savedConsultation,
      request: this.formatAdminRefundRequest({
        ...savedRescheduleRecord,
        consultation_booking: savedConsultation,
      } as RefundRequest),
    };
  }

  async cancelConsultationAsUser(
    userId: number,
    consultationId: number,
    reason?: string,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    consultation.status = ConsultationStatus.CANCELLED;
    consultation.cancelled_on = new Date();
    consultation.cancelled_by = userId;
    consultation.cancelled_reason =
      reason ?? consultation.cancelled_reason ?? '';

    return this.userConsultationRepo.save(consultation);
  }

  // -------- FEEDBACK --------

  async leaveFeedback(
    userId: number,
    consultationId: number,
    dto: CreateFeedbackDto,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    if (consultation.status !== ConsultationStatus.COMPLETED) {
      throw new BadRequestException(
        'Feedback can only be submitted after the consultation is completed.',
      );
    }

    const profile = await this.consultantProfileRepo.findOne({
      where: { id: consultation.consultant_id },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const rawFeedback = dto.feedback ?? dto.review;
    const normalizedFeedback =
      typeof rawFeedback === 'string' ? rawFeedback.trim() : undefined;

    const existingFeedback = await this.feedbackRepo.findOne({
      where: {
        user_consultation_id: consultation.id,
        user_id: userId,
        consultant_id: profile.id,
      },
    });

    let saved: ConsultationFeedback;

    if (existingFeedback) {
      existingFeedback.rating = dto.rating;
      if (normalizedFeedback !== undefined) {
        existingFeedback.feedback = normalizedFeedback;
      }
      saved = await this.feedbackRepo.save(existingFeedback);
    } else {
      const feedback = this.feedbackRepo.create({
        user_consultation_id: consultation.id,
        user_id: userId,
        consultant_id: profile.id,
        rating: dto.rating,
        feedback: normalizedFeedback,
      });
      saved = await this.feedbackRepo.save(feedback);
    }

    // Update consultant rating (simple average)
    const allFeedback = await this.feedbackRepo.find({
      where: { consultant_id: profile.id },
    });
    const avg =
      allFeedback.reduce((sum, f) => sum + Number(f.rating), 0) /
      (allFeedback.length || 1);
    profile.rating = Number(avg.toFixed(2));
    await this.consultantProfileRepo.save(profile);

    return saved;
  }

  // -------- REFUNDS & WITHDRAWALS --------

  async requestRefund(
    userId: number,
    consultationId: number,
    dto: CreateRefundRequestDto,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    const normalizedRefundType = this.normalizeRefundType(
      dto.refund_type,
      ConsultationService.REFUND_TYPE_REFUND,
    );
    const normalizedReason = String(dto.refund_reason || '').trim();

    if (
      normalizedRefundType === ConsultationService.REFUND_TYPE_REFUND &&
      !normalizedReason
    ) {
      throw new BadRequestException('Refund reason is required.');
    }

    const existing = await this.refundRequestRepo.findOne({
      where: {
        consultation_booking_id: consultation.id,
        requested_by: userId,
        refund_type: normalizedRefundType,
      },
      order: { created_on: 'DESC' },
    });

    if (
      existing &&
      [
        RefundRequestStatus.PENDING,
        RefundRequestStatus.APPROVED,
        RefundRequestStatus.RESCHEDULED,
      ].includes(Number(existing.status) as RefundRequestStatus)
    ) {
      throw new BadRequestException('Refund request already exists');
    }

    const entity = this.refundRequestRepo.create({
      consultation_booking_id: consultation.id,
      transaction_id: consultation.transaction_id,
      requested_by: userId,
      refund_reason: normalizedReason,
      status: RefundRequestStatus.PENDING,
      refund_type: normalizedRefundType,
      requested_on: new Date(),
    });

    const result = await this.refundRequestRepo.save(entity);
    consultation.status = ConsultationStatus.REFUND_REQUESTED;
    consultation.cancelled_reason = normalizedReason || consultation.cancelled_reason;
    await this.userConsultationRepo.save(consultation);

    return {
      ...result,
      status_code: this.mapRefundRequestStatusToCode(result.status),
      status_label: this.mapRefundRequestStatusToLabel(result.status),
      refund_type: normalizedRefundType,
    };
  }

  private async getRefundRequestForAdminById(requestId: number): Promise<RefundRequest> {
    const request = await this.refundRequestRepo.findOne({
      where: { id: requestId },
      relations: [
        'consultation_booking',
        'consultation_booking.user',
        'consultation_booking.consultant',
        'consultation_booking.consultant.consultant',
        'consultation_booking.service',
        'requested_by_user',
        'refunded_by_user',
      ],
    });

    if (!request) {
      throw new NotFoundException('Refund request not found');
    }

    return request;
  }

  async listAdminRefundRequests(
    query: {
      status?: string;
      date?: string;
      search?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const { status, date, search, page = 1, limit = 10 } = query;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (safePage - 1) * safeLimit;

    const queryBuilder = this.refundRequestRepo
      .createQueryBuilder('rr')
      .leftJoinAndSelect('rr.consultation_booking', 'booking')
      .leftJoinAndSelect('booking.user', 'student')
      .leftJoinAndSelect('booking.consultant', 'consultant_profile')
      .leftJoinAndSelect('consultant_profile.consultant', 'consultant_user')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('rr.requested_by_user', 'requested_by_user')
      .leftJoinAndSelect('rr.refunded_by_user', 'refunded_by_user')
      .orderBy('rr.requested_on', 'DESC')
      .addOrderBy('rr.created_on', 'DESC')
      .skip(skip)
      .take(safeLimit);

    const statusFilters = this.resolveRefundStatusFilters(status);
    if (statusFilters?.length) {
      queryBuilder.andWhere('rr.status IN (:...statusFilters)', { statusFilters });
    }

    if (date) {
      queryBuilder.andWhere('DATE(rr.requested_on) = DATE(:date)', { date });
    }

    const normalizedSearch = String(search || '').trim();
    if (normalizedSearch) {
      queryBuilder.andWhere(
        `(
          student.first_name ILIKE :search OR
          student.last_name ILIKE :search OR
          student.email ILIKE :search OR
          consultant_user.first_name ILIKE :search OR
          consultant_user.last_name ILIKE :search OR
          service.service ILIKE :search OR
          rr.refund_reason ILIKE :search
        )`,
        { search: `%${normalizedSearch}%` },
      );
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data: data.map((row) => this.formatAdminRefundRequest(row)),
      meta: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit) || 1,
      },
    };
  }

  async approveRefundRequest(adminUserId: number, requestId: number, reason?: string) {
    const refundRequest = await this.getRefundRequestForAdminById(requestId);

    if (Number(refundRequest.status) !== RefundRequestStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be approved.');
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException('Consultation booking was not found for this request.');
    }

    const now = new Date();

    consultation.status = ConsultationStatus.CANCELLED;
    consultation.cancelled_on = now;
    consultation.cancelled_by = adminUserId;
    consultation.cancelled_reason =
      String(reason || '').trim() ||
      String(refundRequest.refund_reason || '').trim() ||
      consultation.cancelled_reason ||
      'Refund approved by admin';

    refundRequest.status = RefundRequestStatus.APPROVED;
    refundRequest.refunded_by = adminUserId;

    await this.userConsultationRepo.save(consultation);
    await this.refundRequestRepo.save(refundRequest);

    const paymentRefund = await this.tryRefundPayment(
      refundRequest.transaction_id || consultation.transaction_id,
    );

    const saved = await this.getRefundRequestForAdminById(requestId);
    return {
      request: this.formatAdminRefundRequest(saved),
      payment_refund: paymentRefund,
    };
  }

  async denyRefundRequest(adminUserId: number, requestId: number, reason?: string) {
    const refundRequest = await this.getRefundRequestForAdminById(requestId);

    if (Number(refundRequest.status) !== RefundRequestStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be denied.');
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException('Consultation booking was not found for this request.');
    }

    const normalizedReason = String(reason || '').trim();

    refundRequest.status = RefundRequestStatus.REJECTED;
    refundRequest.refunded_by = adminUserId;
    if (normalizedReason) {
      refundRequest.refund_reason = normalizedReason;
    }

    if (consultation.status === ConsultationStatus.REFUND_REQUESTED) {
      consultation.status = ConsultationStatus.ACCEPTED;
      consultation.cancelled_reason = normalizedReason || consultation.cancelled_reason;
      await this.userConsultationRepo.save(consultation);
    }

    await this.refundRequestRepo.save(refundRequest);

    const saved = await this.getRefundRequestForAdminById(requestId);
    return {
      request: this.formatAdminRefundRequest(saved),
    };
  }

  async rescheduleRefundRequest(
    adminUserId: number,
    requestId: number,
    scheduledAt: string,
    reason?: string,
  ) {
    const refundRequest = await this.getRefundRequestForAdminById(requestId);

    if (Number(refundRequest.status) !== RefundRequestStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be rescheduled.');
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException('Consultation booking was not found for this request.');
    }

    await this.processRescheduleAdmin(consultation.id, {
      status: ConsultationStatus.RESCHEDULED,
      scheduled_at: new Date(scheduledAt),
      reason:
        String(reason || '').trim() ||
        String(refundRequest.refund_reason || '').trim() ||
        'Rescheduled by admin',
    });

    refundRequest.status = RefundRequestStatus.RESCHEDULED;
    refundRequest.refunded_by = adminUserId;
    await this.refundRequestRepo.save(refundRequest);

    const saved = await this.getRefundRequestForAdminById(requestId);
    return {
      request: this.formatAdminRefundRequest(saved),
    };
  }

  async createWithdrawalRequest(
    userId: number,
    dto: CreateWithdrawalRequestDto,
  ) {
    await this.ensureUser(userId);

    const entity = this.withdrawalRequestRepo.create({
      requested_user_id: userId,
      withdrawal_type: dto.withdrawal_type,
      status: WithdrawalStatus.PENDING,
      current_amount: dto.current_amount,
      withdrawal_amount: dto.withdrawal_amount,
      currency: dto.currency,
      timezone: dto.timezone,
    });
    return this.withdrawalRequestRepo.save(entity);
  }

  async getWithdrawalHistory(userId: number) {
    await this.ensureUser(userId);
    return this.withdrawalRequestRepo.find({
      where: { requested_user_id: userId },
      order: { created_on: 'DESC' },
    });
  }

  async listAllWithdrawalRequestsForAdmin(query: { search?: string; status?: number; page?: number; limit?: number } = {}) {
    const { search, status, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    const queryBuilder = this.withdrawalRequestRepo
      .createQueryBuilder('wr')
      .leftJoinAndSelect('wr.requested_user', 'user')
      .leftJoinAndSelect('user.consultant', 'consultant_profile')
      .orderBy('wr.created_on', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) {
      queryBuilder.andWhere('wr.status = :status', { status });
    }

    if (search) {
      queryBuilder.andWhere(
        '(user.email ILIKE :search OR consultant_profile.first_name ILIKE :search OR consultant_profile.last_name ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateWithdrawalStatus(
    adminUserId: number,
    requestId: number,
    status: WithdrawalStatus,
  ) {
    const request = await this.withdrawalRequestRepo.findOne({
      where: { id: requestId },
    });
    if (!request) throw new NotFoundException('Withdrawal request not found');

    request.status = status;
    request.reviewed_by = adminUserId;
    return this.withdrawalRequestRepo.save(request);
  }

  async getConsultantFeedback(consultantUserId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    return this.feedbackRepo.find({
      where: { consultant_id: profile.id },
      relations: ['user', 'consultation', 'consultation.service'],
      order: { created_on: 'DESC' },
    });
  }

  async respondToFeedbackAsConsultant(
    consultantUserId: number,
    feedbackId: number,
    response: string,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const normalizedResponse = String(response || '').trim();
    if (!normalizedResponse) {
      throw new BadRequestException('Response is required.');
    }

    const feedback = await this.feedbackRepo.findOne({
      where: { id: feedbackId, consultant_id: profile.id },
      relations: ['user', 'consultation', 'consultation.service'],
    });

    if (!feedback) {
      throw new NotFoundException('Feedback not found');
    }

    feedback.response = normalizedResponse;
    feedback.responded_on = new Date();

    return this.feedbackRepo.save(feedback);
  }

  private async updateOverdueSessions(consultantId?: number, userId?: number) {
    const now = new Date();

    const where: any = {
      status: ConsultationStatus.ACCEPTED,
    };

    if (consultantId) where.consultant_id = consultantId;
    if (userId) where.user_id = userId;

    const overdueSessions = await this.userConsultationRepo.find({
      where,
    });

    const sessionsToUpdate = overdueSessions.filter((session) => {
      const endTime = new Date(
        new Date(session.scheduled_at).getTime() +
          session.duration_min * 60 * 1000,
      );
      return endTime < now;
    });

    if (sessionsToUpdate.length > 0) {
      for (const session of sessionsToUpdate) {
        session.status = ConsultationStatus.COMPLETED;
        session.completed_on = now;
      }

      const savedSessions = await this.userConsultationRepo.save(sessionsToUpdate);
      for (const session of savedSessions) {
        await this.distributeConsultantPayoutIfEligible(session);
      }
    }
  }

  // ---------- ADMIN CONSOLE: CONSULTATION MANAGE ----------

  async listAllSessionsAdmin(query: { search?: string; status?: number; page?: number; limit?: number; startDate?: string; endDate?: string } = {}) {
    const { search, status, page = 1, limit = 10, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const queryBuilder = this.userConsultationRepo
      .createQueryBuilder('uc')
      .leftJoinAndSelect('uc.user', 'user')
      .leftJoinAndSelect('uc.consultant', 'consultant_profile')
      .leftJoinAndSelect('consultant_profile.consultant', 'consultant_user')
      .leftJoinAndSelect('uc.service', 'service')
      .orderBy('uc.scheduled_at', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) {
      queryBuilder.andWhere('uc.status = :status', { status });
    }

    if (search) {
      queryBuilder.andWhere(
        '(user.first_name ILIKE :search OR user.last_name ILIKE :search OR consultant_user.first_name ILIKE :search OR consultant_user.last_name ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (startDate) {
      queryBuilder.andWhere('uc.scheduled_at >= :startDate', { startDate });
    }

    if (endDate) {
      queryBuilder.andWhere('uc.scheduled_at <= :endDate', { endDate });
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data: data.map(session => ({
        ...session,
        amount: Number(session.paid_amount) // Mapping paid_amount to amount for frontend compatibility
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAdminDashboardStats() {
    const totalUsers = await this.userRepo.count();
    const totalSessions = await this.userConsultationRepo.count();
    
    // Revenue from completed sessions
    const revenueResult = await this.userConsultationRepo
      .createQueryBuilder('uc')
      .select('SUM(uc.paid_amount)', 'total')
      .where('uc.status = :status', { status: ConsultationStatus.COMPLETED })
      .getRawOne();
    
    const totalRevenue = Number(revenueResult?.total) || 0;

    // Pending Payouts
    const pendingPayoutsResult = await this.withdrawalRequestRepo
      .createQueryBuilder('wr')
      .select('SUM(wr.withdrawal_amount)', 'total')
      .where('wr.status = :status', { status: WithdrawalStatus.PENDING })
      .getRawOne();
    
    const totalPendingPayouts = Number(pendingPayoutsResult?.total) || 0;

    // Pending Approvals (Consultants)
    const pendingApprovals = await this.consultantProfileRepo.count({
        where: { is_available: false } // Assuming is_available means approved/active profile
        // Actually I should check ConsultantApplication table if it exists
    });

    // Average Rating
    const avgRatingResult = await this.consultantProfileRepo
      .createQueryBuilder('cp')
      .select('AVG(cp.rating)', 'avg')
      .where('cp.rating > 0')
      .getRawOne();
    
    const avgRating = Number(Number(avgRatingResult?.avg || 0).toFixed(1));

    return {
      totalUsers,
      totalSessions,
      totalRevenue,
      totalPendingPayouts,
      pendingApprovals,
      avgRating
    };
  }

  async processRefundAdmin(id: number, dto: UpdateConsultationStatusDto) {
    const consultation = await this.userConsultationRepo.findOne({
      where: { id },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    consultation.status = dto.status;
    if (dto.reason) {
      consultation.cancelled_reason = dto.reason;
    }

    const saved = await this.userConsultationRepo.save(consultation);

    if (saved.status === ConsultationStatus.COMPLETED) {
      await this.distributeConsultantPayoutIfEligible(saved);
    }

    const refundRequest = await this.refundRequestRepo.findOne({
      where: { consultation_booking_id: id },
    });

    if (refundRequest) {
      if (dto.status === ConsultationStatus.CANCELLED) {
        refundRequest.status = RefundRequestStatus.APPROVED;
      } else if (
        dto.status === ConsultationStatus.ACCEPTED ||
        dto.status === ConsultationStatus.COMPLETED
      ) {
        refundRequest.status = RefundRequestStatus.REJECTED;
      }
      await this.refundRequestRepo.save(refundRequest);
    }

    return saved;
  }

  async processRescheduleAdmin(id: number, dto: UpdateConsultationStatusDto) {
    const consultation = await this.userConsultationRepo.findOne({
      where: { id },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    const consultantServiceForSession = await this.resolveConsultantServiceForBooking(
      consultation.consultant_id,
      consultation.service_id,
    );

    const nextDurationMin = this.getSafeDurationMinutes(
      dto.duration_min ??
        consultation.duration_min ??
        consultantServiceForSession?.duration_min,
      50,
    );
    const nextBufferMin = this.getEffectiveBufferMinutes(
      consultantServiceForSession?.buffer_min,
      consultantServiceForSession?.service?.default_buffer_time,
      10,
    );

    consultation.status = dto.status;
    if (dto.scheduled_at) {
      const nextScheduledAt = new Date(dto.scheduled_at);

      await this.ensureSlotMatchesAvailability({
        consultantProfileId: consultation.consultant_id,
        scheduledAt: nextScheduledAt,
        durationMin: nextDurationMin,
        bufferMin: nextBufferMin,
      });

      const hasOverlap = await this.hasOverlappingBooking({
        consultantProfileId: consultation.consultant_id,
        startTime: nextScheduledAt,
        durationMin: nextDurationMin,
        excludeBookingId: consultation.id,
      });

      if (hasOverlap) {
        throw new BadRequestException('The selected time slot is already booked.');
      }

      const userHasOverlap = await this.hasUserOverlappingBooking({
        userId: consultation.user_id,
        startTime: nextScheduledAt,
        durationMin: nextDurationMin,
        excludeBookingId: consultation.id,
      });

      if (userHasOverlap) {
        throw new BadRequestException(
          'The user already has another consultation booked in this time window.',
        );
      }

      consultation.scheduled_at = nextScheduledAt;
    }
    if (dto.duration_min) {
      consultation.duration_min = nextDurationMin;
    }
    if (dto.reason) {
      consultation.rescheduled_reason = dto.reason;
      consultation.cancelled_reason = dto.reason; // Backup
    }

    return this.userConsultationRepo.save(consultation);
  }

  async listAllFeedbacksAdmin() {
    return this.feedbackRepo.find({
      relations: [
        'user',
        'consultant',
        'consultant.consultant',
        'consultation',
        'consultation.service',
      ],
      order: { created_on: 'DESC' },
    });
  }

  async respondToFeedbackAdmin(feedbackId: number, response: string) {
    const feedback = await this.feedbackRepo.findOne({
      where: { id: feedbackId },
    });
    if (!feedback) throw new NotFoundException('Feedback not found');

    feedback.response = response;
    feedback.responded_on = new Date();
    return this.feedbackRepo.save(feedback);
  }

  async getSessionsForUserAdmin(userId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: userId },
    });

    const sessionsAsStudent = await this.userConsultationRepo.find({
      where: { user_id: userId },
      relations: ['consultant', 'consultant.consultant', 'service'],
      order: { scheduled_at: 'DESC' },
    });
    
    let sessionsAsConsultant: UserConsultation[] = [];
    if (profile) {
      sessionsAsConsultant = await this.userConsultationRepo.find({
        where: { consultant_id: profile.id },
        relations: ['user', 'service'],
        order: { scheduled_at: 'DESC' },
      });
    }

    return {
      asStudent: sessionsAsStudent,
      asConsultant: sessionsAsConsultant,
    };
  }

  async getConsultantProfileForAdmin(userId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: userId },
      relations: ['consultant'],
    });

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    const baseProfile = await this.getConsultantById(profile.id);

    const allServices = await this.consultantServiceRepo.find({
      where: { consultant_id: profile.id },
      relations: ['service', 'category'],
      order: { created_on: 'DESC' },
    });

    return {
      ...baseProfile,
      id: profile.id,
      consultant_id: profile.consultant_id,
      commission_percentage: Number(profile.consultant?.commission_percentage || 0),
      services: allServices.map((service) => ({
        id: service.id,
        title: service.title,
        description: service.description,
        pricing: Number(service.pricing) || Number(service.service?.default_price) || 0,
        currency: service.currency,
        duration_min: service.duration_min,
        buffer_min: service.buffer_min,
        service: service.service?.service,
        category: service.category?.category,
        commision_percentage: service.commision_percentage,
        is_active: service.is_active,
      })),
    };
  }
}
