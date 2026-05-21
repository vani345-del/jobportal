import {
  BadRequestException,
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
import { StripeConnectService } from './stripe-connect.service';
import { ConsultationBenefitService } from './consultation-benefit.service';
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
import { BulkReleasePaymentDto } from './dto/bulk-release-payment.dto';
import { GoogleCalendarService } from '../google-calendar/google-calendar.service';
import { ConsultantServiceStatus } from './entities/consultant-service.entity';
import { NotificationService } from '../notifications/notification.service';
import { NotificationTypeId } from '../notifications/entities/notification.entity';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CONSULTATION_EVENTS } from '../consultation-reminders/constants';

@Injectable()
export class ConsultationService {
  private readonly logger = new Logger(ConsultationService.name);
  private hasCalendarEventIdColumn: boolean | null = null;
  private hasConsultationMessageColumns: boolean | null = null;
  private hasConsultantProfileCommissionColumns: boolean | null = null;
  private hasConsultationCommissionLockColumns: boolean | null = null;
  private static readonly SERVICE_TYPE_USER_PAYMENT = 'USER_PAYMENT';
  private static readonly SERVICE_TYPE_SESSION_EARNING = 'SESSION_EARNING';
  private static readonly PAYMENT_MODE_INTERNAL = 'INTERNAL';
  private static readonly PAYMENT_MODE_STRIPE = 'STRIPE';
  private static readonly REFUND_TYPE_REFUND = 'REFUND';
  private static readonly REFUND_TYPE_RESCHEDULE = 'RESCHEDULE';

  private isTransientDbDisconnectError(error: any): boolean {
    const message = String(error?.message || '').toLowerCase();
    return (
      message.includes('connection terminated unexpectedly') ||
      message.includes('connection terminated') ||
      message.includes('ecconnreset') ||
      message.includes('server closed the connection unexpectedly')
    );
  }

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
    private readonly notificationService: NotificationService,
    private readonly emailNotificationService: EmailNotificationService,
    private readonly stripeConnectService: StripeConnectService,
    private readonly eventEmitter: EventEmitter2,
    private readonly consultationBenefitService: ConsultationBenefitService,
  ) {}

  private roundMoney(value: number): number {
    const parsed = Number(value || 0);
    return Number(parsed.toFixed(2));
  }

  private normalizeConsultantCommissionType(
    value: unknown,
  ): 'service' | 'consultant_profile' {
    const normalized = String(value || '')
      .trim()
      .toLowerCase();
    if (normalized === 'consultant_profile') {
      return 'consultant_profile';
    }

    return 'service';
  }

  private normalizeCommissionPercentage(value: unknown): number | null {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      return null;
    }

    return this.roundMoney(parsed);
  }

  private resolveEffectiveCommissionPercentage(
    commissionType: 'service' | 'consultant_profile',
    consultantProfileCommissionPercentage: number | null,
    serviceCommissionPercentage: number,
  ): number {
    const safeServiceCommission = this.normalizeCommissionPercentage(
      serviceCommissionPercentage,
    );
    const fallbackServiceCommission = safeServiceCommission ?? 0;

    if (commissionType === 'consultant_profile') {
      return consultantProfileCommissionPercentage ?? 20;
    }

    return fallbackServiceCommission;
  }

  private async checkConsultantProfileCommissionColumns(): Promise<boolean> {
    if (this.hasConsultantProfileCommissionColumns !== null) {
      return this.hasConsultantProfileCommissionColumns;
    }

    try {
      const rows = await this.consultantProfileRepo.query(
        `
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'cp'
          AND table_name = 'consultant_profiles'
          AND column_name IN ('commission_type', 'consultant_profile_commission_percentage')
        `,
      );

      const columnSet = new Set(
        rows
          .map((row: any) =>
            String(row?.column_name || '')
              .trim()
              .toLowerCase(),
          )
          .filter(Boolean),
      );

      this.hasConsultantProfileCommissionColumns =
        columnSet.has('commission_type') &&
        columnSet.has('consultant_profile_commission_percentage');

      return this.hasConsultantProfileCommissionColumns;
    } catch {
      this.hasConsultantProfileCommissionColumns = false;
      return false;
    }
  }

  private async getConsultantProfileCommissionConfig(
    consultantProfileId: number,
  ): Promise<{
    commissionType: 'service' | 'consultant_profile';
    consultantProfileCommissionPercentage: number | null;
  }> {
    const hasColumns = await this.checkConsultantProfileCommissionColumns();
    if (!hasColumns) {
      return {
        commissionType: 'service',
        consultantProfileCommissionPercentage: null,
      };
    }

    try {
      const rows = await this.consultantProfileRepo.query(
        `
        SELECT
          commission_type,
          consultant_profile_commission_percentage
        FROM cp.consultant_profiles
        WHERE id = $1
        LIMIT 1
        `,
        [consultantProfileId],
      );

      const row = rows?.[0] || null;
      const commissionType = this.normalizeConsultantCommissionType(
        row?.commission_type,
      );
      let consultantProfileCommissionPercentage =
        this.normalizeCommissionPercentage(
          row?.consultant_profile_commission_percentage,
        );

      if (
        commissionType === 'consultant_profile' &&
        consultantProfileCommissionPercentage === null
      ) {
        consultantProfileCommissionPercentage = 20;
      }

      return {
        commissionType,
        consultantProfileCommissionPercentage,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.warn(
        `Failed to read consultant commission override for profile #${consultantProfileId}. Falling back to service commission. reason=${reason}`,
      );
      this.hasConsultantProfileCommissionColumns = false;

      return {
        commissionType: 'service',
        consultantProfileCommissionPercentage: null,
      };
    }
  }

  private async resolveServiceCommissionPercentage(
    consultantProfileId: number,
    serviceId?: number,
  ): Promise<number> {
    // TypeORM returns bigint columns as strings at runtime despite TypeScript typing them as
    // number. Number.isFinite() does NOT coerce strings (Number.isFinite('13') === false),
    // so we must explicitly cast with Number() before any isFinite guard.
    const safeServiceId = Number(serviceId);
    const safeProfileId = Number(consultantProfileId);

    if (Number.isFinite(safeServiceId) && safeServiceId > 0) {
      const directServiceRows = await this.consultationServiceRepo.query(
        `
        SELECT default_commision_percentage
        FROM md.consultation_services
        WHERE id = $1
        LIMIT 1
        `,
        [safeServiceId],
      );

      const directServiceCommission = this.normalizeCommissionPercentage(
        directServiceRows?.[0]?.default_commision_percentage,
      );
      if (directServiceCommission !== null) {
        return directServiceCommission;
      }
    }

    if (!Number.isFinite(safeProfileId) || safeProfileId <= 0) {
      return 0;
    }

    const consultantServiceRows = await this.consultantServiceRepo.query(
      `
      SELECT
        COALESCE(ms.default_commision_percentage, cs.commision_percentage, 0) AS commission_percentage
      FROM cp.consultant_service cs
      LEFT JOIN md.consultation_services ms ON ms.id = cs.service_id
      WHERE cs.consultant_id = $1
      ORDER BY cs.is_active DESC, cs.updated_on DESC NULLS LAST, cs.id DESC
      LIMIT 1
      `,
      [safeProfileId],
    );

    const commission = this.normalizeCommissionPercentage(
      consultantServiceRows?.[0]?.commission_percentage,
    );

    return commission ?? 0;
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
    const normalized = String(mode || '')
      .trim()
      .toUpperCase();
    return normalized || fallback;
  }

  private normalizeRefundType(
    refundType: string | null | undefined,
    fallback = ConsultationService.REFUND_TYPE_REFUND,
  ): string {
    const normalized = String(refundType || '')
      .trim()
      .toUpperCase();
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

  private mapRefundRequestStatusToCode(
    status: number | null | undefined,
  ): number {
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
    const normalized = String(status || '')
      .trim()
      .toUpperCase();
    if (!normalized) {
      return undefined;
    }

    if (normalized === 'PENDING' || normalized === '0') {
      return [RefundRequestStatus.PENDING];
    }

    if (normalized === 'APPROVED' || normalized === '1') {
      return [RefundRequestStatus.APPROVED];
    }

    if (
      normalized === 'REJECTED' ||
      normalized === '2' ||
      normalized === 'DENIED'
    ) {
      return [RefundRequestStatus.REJECTED];
    }

    if (
      normalized === 'RESCHEDULED' ||
      normalized === '3' ||
      normalized === 'RESCHEDULE'
    ) {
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

    const studentName =
      `${student?.first_name || ''} ${student?.last_name || ''}`.trim();
    const consultantName =
      `${consultantUser?.first_name || ''} ${consultantUser?.last_name || ''}`.trim();
    const statusLabel = this.mapRefundRequestStatusToLabel(request.status);
    const cancelledBy = Number(consultation?.cancelled_by || 0);
    const studentId = Number(student?.id || 0);
    const consultantId = Number(consultantUser?.id || 0);

    let cancellationActorRole: 'USER' | 'CONSULTANT' | 'ADMIN' | 'UNKNOWN' =
      'UNKNOWN';
    let cancellationActorName: string | null = null;

    if (cancelledBy > 0 && cancelledBy === studentId) {
      cancellationActorRole = 'USER';
      cancellationActorName = studentName || 'User';
    } else if (cancelledBy > 0 && cancelledBy === consultantId) {
      cancellationActorRole = 'CONSULTANT';
      cancellationActorName = consultantName || 'Consultant';
    } else if (cancelledBy > 0) {
      const cancelledByUser = consultation?.cancelled_by_user;
      const cancelledByName =
        `${cancelledByUser?.first_name || ''} ${cancelledByUser?.last_name || ''}`.trim();
      cancellationActorRole = 'ADMIN';
      cancellationActorName = cancelledByName || `User #${cancelledBy}`;
    }

    const actorForTimeline =
      cancellationActorRole === 'UNKNOWN'
        ? 'an unknown actor'
        : `the ${cancellationActorRole.toLowerCase()}`;

    const timeline = [
      {
        key: 'request-submitted',
        label: 'Request submitted',
        timestamp: request.requested_on || request.created_on,
        description: `${this.normalizeRefundType(request.refund_type)} request was submitted by ${actorForTimeline}.`,
      },
      {
        key: 'session-created',
        label: 'Session scheduled',
        timestamp: consultation?.scheduled_at || null,
        description:
          'Original consultation slot currently attached to this request.',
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
      refund_reason:
        request.refund_reason || consultation?.cancelled_reason || '',
      requested_on: request.requested_on,
      created_on: request.created_on,
      updated_on: request.updated_on,
      requested_by: Number(request.requested_by || 0),
      cancellation_actor_id: cancelledBy || null,
      cancellation_actor_role: cancellationActorRole,
      cancellation_actor_name: cancellationActorName,
      refunded_by: request.refunded_by ? Number(request.refunded_by) : null,
      consultation: consultation
        ? {
            id: Number(consultation.id),
            scheduled_at: consultation.scheduled_at,
            duration_min: consultation.duration_min,
            status: Number(consultation.status),
            paid_amount: Number(consultation.paid_amount || 0),
            currency: consultation.currency,
            cancelled_by: cancelledBy || null,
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
        message:
          'Payment is not a Stripe payment intent. Automatic refund skipped.',
      };
    }

    try {
      const secretKey = await this.getStripeSecretKey();
      const stripe = new Stripe(secretKey);

      const refund = await stripe.refunds.create({
        payment_intent: paymentId,
        reason: 'requested_by_customer',
      });

      return {
        attempted: true,
        succeeded: true,
        stripeRefundId: refund.id,
        message: 'Stripe refund triggered successfully.',
      };
    } catch (error: any) {
      // charge_already_refunded means Stripe already returned the money —
      // treat as success so we don't leave the DB in a wrong state.
      if (error?.code === 'charge_already_refunded') {
        this.logger.warn(
          `Stripe refund for transaction #${transactionId} was already processed. Treating as success.`,
        );
        return {
          attempted: true,
          succeeded: true,
          stripeRefundId: null,
          message: 'Payment was already refunded in Stripe.',
        };
      }

      this.logger.error(
        `Failed to trigger Stripe refund for transaction #${transactionId}: ${error?.message || 'Unknown error'}`,
      );

      return {
        attempted: true,
        succeeded: false,
        stripeRefundId: null,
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
    const normalizedDefault = this.getSafeDurationMinutes(
      defaultDuration,
      fallback,
    );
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
    const normalizedDefault = this.getSafeBufferMinutes(
      defaultBuffer,
      fallback,
    );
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

      if (
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        endMs <= startMs
      ) {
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
    skipPastCheck?: boolean; // Skip past check during payment verification
  }): Promise<void> {
    const scheduledStart = new Date(options.scheduledAt);
    const scheduledStartMs = scheduledStart.getTime();

    if (!Number.isFinite(scheduledStartMs)) {
      throw new BadRequestException('Invalid scheduled_at value');
    }

    // Only check for past slots if not skipping (e.g., during initial booking, not payment verification)
    if (!options.skipPastCheck && scheduledStartMs < Date.now()) {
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
      throw new BadRequestException(
        'This consultant has no available slots configured.',
      );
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

    const scheduledEndMs = scheduledStartMs + safeDuration * 60 * 1000;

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
    if (excludeBookingId && Number(booking.id) === Number(excludeBookingId)) {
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

  private async getPotentiallyBlockingBookingsByConsultantProfileId(
    consultantProfileId: number,
  ): Promise<
    Array<
      Pick<
        UserConsultation,
        'id' | 'status' | 'transaction_id' | 'scheduled_at' | 'duration_min'
      >
    >
  > {
    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.status,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min
      FROM cp.user_consultations uc
      WHERE uc.consultant_id = $1
        AND uc.status IN ($2, $3, $4, $5)
      `,
      [
        consultantProfileId,
        ConsultationStatus.ACCEPTED,
        ConsultationStatus.PENDING,
        ConsultationStatus.RESCHEDULED,
        ConsultationStatus.RESCHEDULE_REQUESTED,
      ],
    );

    return rows.map((row: any) => ({
      id: Number(row.id),
      status: Number(row.status),
      transaction_id:
        row.transaction_id === null || row.transaction_id === undefined
          ? null
          : Number(row.transaction_id),
      scheduled_at: row.scheduled_at,
      duration_min: Number(row.duration_min || 0),
    }));
  }

  private async getPotentiallyBlockingBookingsByUserId(
    userId: number,
  ): Promise<
    Array<
      Pick<
        UserConsultation,
        'id' | 'status' | 'transaction_id' | 'scheduled_at' | 'duration_min'
      >
    >
  > {
    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.status,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min
      FROM cp.user_consultations uc
      WHERE uc.user_id = $1
        AND uc.status IN ($2, $3, $4, $5)
      `,
      [
        userId,
        ConsultationStatus.ACCEPTED,
        ConsultationStatus.PENDING,
        ConsultationStatus.RESCHEDULED,
        ConsultationStatus.RESCHEDULE_REQUESTED,
      ],
    );

    return rows.map((row: any) => ({
      id: Number(row.id),
      status: Number(row.status),
      transaction_id:
        row.transaction_id === null || row.transaction_id === undefined
          ? null
          : Number(row.transaction_id),
      scheduled_at: row.scheduled_at,
      duration_min: Number(row.duration_min || 0),
    }));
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

    const existingBookingsRaw =
      await this.getPotentiallyBlockingBookingsByConsultantProfileId(
        options.consultantProfileId,
      );

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    return existingBookings.some((booking) => {
      const bookingStart = new Date(booking.scheduled_at).getTime();
      const bookingEnd =
        bookingStart +
        this.getSafeDurationMinutes(booking.duration_min, 50) * 60 * 1000;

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

    const existingBookingsRaw =
      await this.getPotentiallyBlockingBookingsByUserId(options.userId);

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    return existingBookings.some((booking) => {
      const bookingStart = new Date(booking.scheduled_at).getTime();
      const bookingEnd =
        bookingStart +
        this.getSafeDurationMinutes(booking.duration_min, 50) * 60 * 1000;

      return newStart < bookingEnd && newEnd > bookingStart;
    });
  }

  private async resolveConsultantServiceForBooking(
    consultantProfileId: number,
    masterServiceId: number,
  ): Promise<ConsultantService | null> {
    return this.consultantServiceRepo.findOne({
      where: {
        consultant_id: consultantProfileId,
        service_id: masterServiceId,
      },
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

    const existingBookingsRaw =
      await this.getPotentiallyBlockingBookingsByConsultantProfileId(
        options.consultantProfileId,
      );

    const existingBookings = existingBookingsRaw.filter((booking) =>
      this.isBookingSlotBlocked(booking, options.excludeBookingId),
    );

    const nowMs = Date.now();
    const slots = windows.filter((window) => {
      const startMs = window.start.getTime();
      const endMs = window.end.getTime();

      if (
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        startMs <= nowMs
      ) {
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

    const timeZone =
      availabilityRows.find((row) => row.time_zone)?.time_zone ?? null;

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

    if (!consultantService.service?.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot be booked.',
      );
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

    if (!masterService.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot be booked.',
      );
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
          AND column_name = 'event_id'
        LIMIT 1
        `,
      );
      this.hasCalendarEventIdColumn = rows.length > 0;
    } catch {
      this.hasCalendarEventIdColumn = false;
    }

    return this.hasCalendarEventIdColumn;
  }

  private async supportsConsultationMessageColumns(
    forceRefresh = false,
  ): Promise<boolean> {
    if (!forceRefresh && this.hasConsultationMessageColumns !== null) {
      return this.hasConsultationMessageColumns;
    }

    try {
      const rows = await this.userConsultationRepo.query(
        `
        SELECT COUNT(*)::int AS total
        FROM information_schema.columns
        WHERE table_schema = 'cp'
          AND table_name = 'user_consultations'
          AND column_name IN ('resume_url', 'consultant_message', 'user_admin_request')
        `,
      );
      this.hasConsultationMessageColumns = Number(rows?.[0]?.total || 0) === 3;
    } catch {
      this.hasConsultationMessageColumns = false;
    }

    return this.hasConsultationMessageColumns;
  }

  private async supportsConsultationCommissionLockColumns(
    forceRefresh = false,
  ): Promise<boolean> {
    if (!forceRefresh && this.hasConsultationCommissionLockColumns !== null) {
      return this.hasConsultationCommissionLockColumns;
    }

    try {
      const rows = await this.userConsultationRepo.query(
        `
        SELECT COUNT(*)::int AS total
        FROM information_schema.columns
        WHERE table_schema = 'cp'
          AND table_name = 'user_consultations'
          AND column_name IN (
            'locked_commission_source',
            'locked_commission_percentage',
            'locked_admin_commission_amount',
            'locked_consultant_payout_amount',
            'commission_locked_on',
            'commission_lock_version'
          )
        `,
      );
      this.hasConsultationCommissionLockColumns =
        Number(rows?.[0]?.total || 0) === 6;
    } catch {
      this.hasConsultationCommissionLockColumns = false;
    }

    return this.hasConsultationCommissionLockColumns;
  }

  private normalizeLockedCommissionSource(
    value: unknown,
  ): 'service' | 'consultant_profile' | null {
    const normalized = String(value || '')
      .trim()
      .toLowerCase();
    if (normalized === 'service' || normalized === 'consultant_profile') {
      return normalized;
    }

    return null;
  }

  private async getLockedCommissionBreakdownIfSupported(
    consultationId: number,
  ): Promise<{
    commissionSource: 'service' | 'consultant_profile';
    commissionPercentage: number;
    adminCommissionAmount: number;
    consultantPayoutAmount: number;
  } | null> {
    let supportsColumns =
      await this.supportsConsultationCommissionLockColumns();
    if (!supportsColumns) {
      // Self-heal in long-running processes where migration may have been applied
      // after this service cached a "false" capability check.
      supportsColumns =
        await this.supportsConsultationCommissionLockColumns(true);
    }

    if (!supportsColumns) {
      return null;
    }

    try {
      const rows = await this.userConsultationRepo.query(
        `
        SELECT
          locked_commission_source,
          locked_commission_percentage,
          locked_admin_commission_amount,
          locked_consultant_payout_amount
        FROM cp.user_consultations
        WHERE id = $1
        LIMIT 1
        `,
        [consultationId],
      );

      const row = rows?.[0] || null;
      const commissionSource = this.normalizeLockedCommissionSource(
        row?.locked_commission_source,
      );
      const commissionPercentage = this.normalizeCommissionPercentage(
        row?.locked_commission_percentage,
      );
      const adminCommissionAmount = this.roundMoney(
        Number(row?.locked_admin_commission_amount || 0),
      );
      const consultantPayoutAmount = this.roundMoney(
        Number(row?.locked_consultant_payout_amount || 0),
      );

      if (
        !commissionSource ||
        commissionPercentage === null ||
        !Number.isFinite(adminCommissionAmount) ||
        !Number.isFinite(consultantPayoutAmount) ||
        adminCommissionAmount < 0 ||
        consultantPayoutAmount < 0
      ) {
        return null;
      }

      return {
        commissionSource,
        commissionPercentage,
        adminCommissionAmount,
        consultantPayoutAmount,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.warn(
        `Failed to read commission lock for consultation #${consultationId}. Falling back to dynamic resolver. reason=${reason}`,
      );
      return null;
    }
  }

  private async persistCommissionLockIfSupported(
    consultationId: number,
    lock: {
      commissionSource: 'service' | 'consultant_profile';
      commissionPercentage: number;
      adminCommissionAmount: number;
      consultantPayoutAmount: number;
      commissionLockVersion?: number;
    },
    executor: {
      query: (query: string, parameters?: any[]) => Promise<any>;
    } = this.userConsultationRepo,
  ): Promise<void> {
    let supportsColumns =
      await this.supportsConsultationCommissionLockColumns();
    if (!supportsColumns) {
      // Force one refresh to recover from stale capability cache in hot services.
      supportsColumns =
        await this.supportsConsultationCommissionLockColumns(true);
    }

    if (!supportsColumns) {
      return;
    }

    const commissionPercentage = this.normalizeCommissionPercentage(
      lock.commissionPercentage,
    );
    if (commissionPercentage === null) {
      throw new BadRequestException('Invalid commission percentage for lock.');
    }

    const adminCommissionAmount = this.roundMoney(
      Math.max(Number(lock.adminCommissionAmount || 0), 0),
    );
    const consultantPayoutAmount = this.roundMoney(
      Math.max(Number(lock.consultantPayoutAmount || 0), 0),
    );
    const commissionLockVersion = Math.max(
      1,
      Number(lock.commissionLockVersion || 1),
    );

    try {
      await executor.query(
        `
        UPDATE cp.user_consultations
        SET
          locked_commission_source = $2,
          locked_commission_percentage = $3,
          locked_admin_commission_amount = $4,
          locked_consultant_payout_amount = $5,
          commission_locked_on = NOW(),
          commission_lock_version = $6
        WHERE id = $1
          AND (
            locked_commission_source IS NULL
            OR locked_commission_percentage IS NULL
            OR locked_admin_commission_amount IS NULL
            OR locked_consultant_payout_amount IS NULL
          )
        `,
        [
          consultationId,
          lock.commissionSource,
          commissionPercentage,
          adminCommissionAmount,
          consultantPayoutAmount,
          commissionLockVersion,
        ],
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.warn(
        `Failed to persist commission lock for consultation #${consultationId}. Continuing with dynamic fallback. reason=${reason}`,
      );
    }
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
        SET event_id = $2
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

  private async getCalendarDetailsForConsultation(
    consultationId: number,
  ): Promise<{ calendarEventId: string; consultantUserId: number } | null> {
    const supportsColumn = await this.supportsCalendarEventIdColumn();
    if (!supportsColumn) {
      return null;
    }

    try {
      const rows = await this.userConsultationRepo.query(
        `
        SELECT uc.event_id, cp.consultant_id AS consultant_user_id
        FROM cp.user_consultations uc
        JOIN cp.consultant_profiles cp ON cp.id = uc.consultant_id
        WHERE uc.id = $1
        LIMIT 1
        `,
        [consultationId],
      );

      if (!rows?.length) return null;

      const calendarEventId = (rows[0].event_id || '').trim();
      const consultantUserId = Number(rows[0].consultant_user_id);

      if (!calendarEventId || !consultantUserId) return null;

      return { calendarEventId, consultantUserId };
    } catch (err: any) {
      this.logger.warn(
        `Failed to fetch calendar details for consultation #${consultationId}: ${err?.message}`,
      );
      return null;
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
      const invoiceUrl =
        invoice.hosted_invoice_url || invoice.invoice_pdf || null;
      if (invoiceUrl) {
        return invoiceUrl;
      }
    }

    if (paymentIntentId) {
      const paymentIntent = await stripe.paymentIntents.retrieve(
        paymentIntentId,
        {
          expand: ['latest_charge'],
        },
      );

      const latestCharge = paymentIntent.latest_charge;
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
      throw new NotFoundException(
        'Invoice is not available for this consultation yet.',
      );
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
      throw new NotFoundException(
        'Stripe invoice/receipt is not available yet.',
      );
    }

    if (invoiceUrl.length <= 100 && consultation.invoice_url !== invoiceUrl) {
      consultation.invoice_url = invoiceUrl;
      await this.userConsultationRepo.save(consultation);
    }

    return { invoice_url: invoiceUrl };
  }

  private async computeDynamicCommissionBreakdown(
    consultation: UserConsultation,
  ): Promise<{
    grossAmount: number;
    commissionSource: 'service' | 'consultant_profile';
    commissionPercentage: number;
    adminCommissionAmount: number;
    consultantPayoutAmount: number;
  }> {
    const grossAmount = this.roundMoney(Number(consultation.paid_amount) || 0);

    const [commissionConfig, serviceCommissionByMaster] = await Promise.all([
      this.getConsultantProfileCommissionConfig(consultation.consultant_id),
      this.resolveServiceCommissionPercentage(
        consultation.consultant_id,
        consultation.service_id,
      ),
    ]);

    // resolveServiceCommissionPercentage already falls back to cp.consultant_service when
    // the master service commission is null or the service_id is absent.
    // Do NOT apply a second fallback here — doing so would incorrectly override a master
    // commission of 0% (e.g. an intentional free/promotional service) with the stale
    // cp.consultant_service.commision_percentage from when the consultant was onboarded.
    const serviceCommissionPercentage = serviceCommissionByMaster;

    const commissionSource = commissionConfig.commissionType;

    const commissionPercentage = this.resolveEffectiveCommissionPercentage(
      commissionConfig.commissionType,
      commissionConfig.consultantProfileCommissionPercentage,
      serviceCommissionPercentage,
    );

    const adminCommissionAmount = this.roundMoney(
      (grossAmount * commissionPercentage) / 100,
    );
    const consultantPayoutAmount = this.roundMoney(
      Math.max(grossAmount - adminCommissionAmount, 0),
    );

    return {
      grossAmount,
      commissionSource,
      commissionPercentage,
      adminCommissionAmount,
      consultantPayoutAmount,
    };
  }

  private async getCommissionBreakdown(
    consultation: UserConsultation,
  ): Promise<{
    grossAmount: number;
    commissionSource: 'service' | 'consultant_profile';
    commissionPercentage: number;
    adminCommissionAmount: number;
    consultantPayoutAmount: number;
    pricingMode: 'locked' | 'dynamic';
  }> {
    const grossAmount = this.roundMoney(Number(consultation.paid_amount) || 0);
    const consultationId = Number(consultation.id || 0);

    if (Number.isFinite(consultationId) && consultationId > 0) {
      const locked =
        await this.getLockedCommissionBreakdownIfSupported(consultationId);
      if (locked) {
        return {
          grossAmount,
          commissionSource: locked.commissionSource,
          commissionPercentage: locked.commissionPercentage,
          adminCommissionAmount: locked.adminCommissionAmount,
          consultantPayoutAmount: locked.consultantPayoutAmount,
          pricingMode: 'locked',
        };
      }
    }

    const dynamic = await this.computeDynamicCommissionBreakdown(consultation);
    return {
      ...dynamic,
      pricingMode: 'dynamic',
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

    let {
      commissionSource,
      commissionPercentage,
      adminCommissionAmount,
      consultantPayoutAmount,
      pricingMode,
    } = await this.getCommissionBreakdown(consultation);

    if (pricingMode === 'dynamic') {
      await this.persistCommissionLockIfSupported(consultation.id, {
        commissionSource,
        commissionPercentage,
        adminCommissionAmount,
        consultantPayoutAmount,
        commissionLockVersion: 1,
      });

      const lockedBreakdown =
        await this.getLockedCommissionBreakdownIfSupported(consultation.id);
      if (lockedBreakdown) {
        commissionSource = lockedBreakdown.commissionSource;
        commissionPercentage = lockedBreakdown.commissionPercentage;
        adminCommissionAmount = lockedBreakdown.adminCommissionAmount;
        consultantPayoutAmount = lockedBreakdown.consultantPayoutAmount;
        pricingMode = 'locked';
      }
    }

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
      `Consultation #${consultation.id} payout distributed. gross=${consultation.paid_amount}, source=${commissionSource}, mode=${pricingMode}, commission%=${commissionPercentage}, admin_cut=${adminCommissionAmount}, consultant_net=${consultantPayoutAmount}`,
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
    const masterService = await this.consultationServiceRepo.findOne({
      where: { id: serviceId },
      select: ['id', 'status'],
    });

    if (!masterService || !masterService.status) {
      return [];
    }

    const services = await this.consultantServiceRepo.find({
      where: { service_id: serviceId, is_active: true },
      relations: ['consultant', 'consultant.consultant', 'service', 'category'],
      order: { pricing: 'ASC' },
    });

    return services
      .filter((s) => Boolean(s.service?.status))
      .map((s) => ({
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

      const loadProfiles = () =>
        this.consultantProfileRepo.find({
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

      let profiles = [] as ConsultantProfile[];

      try {
        profiles = await loadProfiles();
      } catch (initialError) {
        if (!this.isTransientDbDisconnectError(initialError)) {
          throw initialError;
        }

        this.logger.warn(
          'Transient DB disconnect while listing consultants. Retrying once.',
        );
        profiles = await loadProfiles();
      }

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
          ?.filter((s) => s.is_active && Boolean(s.service?.status))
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

          if (availability.includes('Available Today') && !hasToday)
            return false;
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
      this.logger.error(
        `Error listing consultants: ${error.message}`,
        error.stack,
      );
      return { data: [], meta: { total: 0, page: 1, limit: 1, totalPages: 0 } };
    }
  }

  async getTopConsultants() {
    const profiles = await this.consultantProfileRepo.find({
      where: { is_top_consultant: true },
      relations: [
        'consultant',
        'services',
        'services.service',
        'services.category',
        'feedback',
        'feedback.user',
      ],
      order: {
        top_consultant_sort_order: 'ASC',
      },
    });

    return profiles
      .filter((p) => p.services && p.services.some((s) => s.is_active && s.service?.status))
      .map((p) => ({
        id: p.id,
        consultant_id: p.consultant_id,
        about_me: p.about_me,
        is_available: p.is_available,
        is_top_consultant: p.is_top_consultant,
        top_consultant_sort_order: p.top_consultant_sort_order,
        rating: p.rating,
        first_name: p.consultant?.first_name,
        last_name: p.consultant?.last_name,
        avatar: p.consultant?.avatar,
        location: p.consultant?.location,
        current_position: p.consultant?.current_position,
        current_company: p.consultant?.current_company,
        linkedin_url: p.consultant?.linkedin_url,
        services: p.services
          ?.filter((s) => s.is_active && Boolean(s.service?.status))
          .map((s) => ({
            id: s.id,
            title: s.title,
            description: s.description,
            pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
            currency: s.currency,
            duration_min: s.duration_min,
            service: s.service?.service,
            category: s.category?.category,
          })),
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
  }

  async getConsultantById(id: number) {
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

    const allConsultations =
      await this.getConsultationSessionsByConsultantProfileId(profile.id);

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
        ?.filter((s) => s.is_active && Boolean(s.service?.status))
        .map((s) => ({
          id: s.id,
          service_id: s.service_id,
          category_id: s.service?.category_id,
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

  private mapAdminSessionRow(row: any): any {
    const hasPendingRefundReview =
      row.pending_refund_review === true ||
      row.pending_refund_review === 'true' ||
      row.pending_refund_review === 't' ||
      row.pending_refund_review === 1 ||
      row.pending_refund_review === '1';

    const rawStatus = Number(row.status || 0);
    const normalizedStatus =
      hasPendingRefundReview && rawStatus === ConsultationStatus.CANCELLED
        ? ConsultationStatus.REFUND_REQUESTED
        : rawStatus;

    const userId = row.user_id ? Number(row.user_id) : null;
    const consultantProfileId = row.consultant_profile_id
      ? Number(row.consultant_profile_id)
      : null;
    const consultantUserId = row.consultant_user_id
      ? Number(row.consultant_user_id)
      : null;

    return {
      id: Number(row.id),
      user_id: userId,
      consultant_id:
        row.consultant_id !== null && row.consultant_id !== undefined
          ? Number(row.consultant_id)
          : null,
      service_id:
        row.service_id !== null && row.service_id !== undefined
          ? Number(row.service_id)
          : null,
      transaction_id:
        row.transaction_id !== null && row.transaction_id !== undefined
          ? Number(row.transaction_id)
          : null,
      scheduled_at: row.scheduled_at,
      duration_min: Number(row.duration_min || 0),
      paid_amount: Number(row.paid_amount || 0),
      currency: row.currency || null,
      time_zone: row.time_zone || null,
      status: normalizedStatus,
      invoice_url: row.invoice_url || null,
      meeting_link: row.meeting_link || null,
      notes_from_user: row.notes_from_user || null,
      notes_for_consultant: row.notes_for_consultant || null,
      resume_url: row.resume_url || null,
      consultant_message: row.consultant_message || null,
      user_admin_request: row.user_admin_request || null,
      cancelled_by:
        row.cancelled_by !== null && row.cancelled_by !== undefined
          ? Number(row.cancelled_by)
          : null,
      cancelled_reason: row.cancelled_reason || null,
      rescheduled_reason: row.rescheduled_reason || null,
      is_free_consultation:
        row.is_free_consultation === true ||
        row.is_free_consultation === 'true' ||
        row.is_free_consultation === 't' ||
        row.is_free_consultation === 1 ||
        row.is_free_consultation === '1',
      user: userId
        ? {
            id: userId,
            first_name: row.user_first_name,
            last_name: row.user_last_name,
            avatar: row.user_avatar,
            email: row.user_email,
          }
        : null,
      service:
        row.service_id !== null && row.service_id !== undefined
          ? {
              id: Number(row.service_id),
              service: row.service_name,
              title: row.service_name,
            }
          : null,
      consultant: consultantProfileId
        ? {
            id: consultantProfileId,
            consultant_id: consultantUserId,
            avatar: row.consultant_avatar || null,
            current_position: row.consultant_current_position || null,
            current_company: row.consultant_current_company || null,
            consultant: consultantUserId
              ? {
                  id: consultantUserId,
                  first_name: row.consultant_first_name,
                  last_name: row.consultant_last_name,
                  avatar: row.consultant_avatar,
                  email: row.consultant_email,
                }
              : null,
          }
        : null,
    };
  }

  private async getConsultationSessionsByConsultantProfileId(
    consultantProfileId: number,
  ): Promise<any[]> {
    const optionalColumnsSelect =
      (await this.supportsConsultationMessageColumns())
        ? `
        uc.resume_url,
        uc.consultant_message,
        uc.user_admin_request,
        `
        : `
        NULL::text AS resume_url,
        NULL::text AS consultant_message,
        NULL::text AS user_admin_request,
        `;

    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.user_id,
        uc.consultant_id,
        uc.service_id,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min,
        uc.paid_amount,
        uc.currency,
        uc.status,
        uc.meeting_link,
        uc.notes_from_user,
        uc.notes_for_consultant,
        ${optionalColumnsSelect}
        uc.cancelled_reason,
        uc.rescheduled_reason,
        COALESCE(uc.is_free_consultation, false) AS is_free_consultation,
        u.first_name AS user_first_name,
        u.last_name AS user_last_name,
        u.avatar AS user_avatar,
        u.email AS user_email,
        s.service AS service_name
      FROM cp.user_consultations uc
      LEFT JOIN cp.users u ON u.id = uc.user_id
      LEFT JOIN md.consultation_services s ON s.id = uc.service_id
      WHERE uc.consultant_id = $1
      ORDER BY uc.scheduled_at DESC
      `,
      [consultantProfileId],
    );

    return rows.map((row: any) => this.mapAdminSessionRow(row));
  }

  private async getConsultationSessionByIdForConsultantProfileId(
    consultantProfileId: number,
    consultationId: number,
  ): Promise<any | null> {
    const optionalColumnsSelect =
      (await this.supportsConsultationMessageColumns())
        ? `
        uc.resume_url,
        uc.consultant_message,
        uc.user_admin_request,
        `
        : `
        NULL::text AS resume_url,
        NULL::text AS consultant_message,
        NULL::text AS user_admin_request,
        `;

    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.user_id,
        uc.consultant_id,
        uc.service_id,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min,
        uc.paid_amount,
        uc.currency,
        uc.status,
        uc.meeting_link,
        uc.notes_from_user,
        uc.notes_for_consultant,
        ${optionalColumnsSelect}
        uc.cancelled_reason,
        uc.rescheduled_reason,
        COALESCE(uc.is_free_consultation, false) AS is_free_consultation,
        u.first_name AS user_first_name,
        u.last_name AS user_last_name,
        u.avatar AS user_avatar,
        u.email AS user_email,
        s.service AS service_name
      FROM cp.user_consultations uc
      LEFT JOIN cp.users u ON u.id = uc.user_id
      LEFT JOIN md.consultation_services s ON s.id = uc.service_id
      WHERE uc.consultant_id = $1
        AND uc.id = $2
      LIMIT 1
      `,
      [consultantProfileId, consultationId],
    );

    if (!rows?.length) {
      return null;
    }

    return this.mapAdminSessionRow(rows[0]);
  }

  private async getConsultationSessionsByUserId(
    userId: number,
  ): Promise<any[]> {
    const optionalColumnsSelect =
      (await this.supportsConsultationMessageColumns())
        ? `
        uc.resume_url,
        uc.consultant_message,
        uc.user_admin_request,
        `
        : `
        NULL::text AS resume_url,
        NULL::text AS consultant_message,
        NULL::text AS user_admin_request,
        `;

    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.user_id,
        uc.consultant_id,
        uc.service_id,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min,
        uc.paid_amount,
        uc.time_zone,
        uc.currency,
        uc.status,
        EXISTS (
          SELECT 1
          FROM cp.refund_requests rr
          WHERE rr.consultation_booking_id = uc.id
            AND rr.status = ${RefundRequestStatus.PENDING}
        ) AS pending_refund_review,
        uc.invoice_url,
        uc.meeting_link,
        uc.notes_from_user,
        uc.notes_for_consultant,
        ${optionalColumnsSelect}
        uc.cancelled_by,
        uc.cancelled_reason,
        uc.rescheduled_reason,
        cp.id AS consultant_profile_id,
        cu.id AS consultant_user_id,
        cu.first_name AS consultant_first_name,
        cu.last_name AS consultant_last_name,
        cu.avatar AS consultant_avatar,
        cu.email AS consultant_email,
        cu.current_position AS consultant_current_position,
        cu.current_company AS consultant_current_company,
        s.service AS service_name
      FROM cp.user_consultations uc
      LEFT JOIN cp.consultant_profiles cp ON cp.id = uc.consultant_id
      LEFT JOIN cp.users cu ON cu.id = cp.consultant_id
      LEFT JOIN md.consultation_services s ON s.id = uc.service_id
      WHERE uc.user_id = $1
      ORDER BY uc.scheduled_at DESC
      `,
      [userId],
    );

    return rows.map((row: any) => this.mapAdminSessionRow(row));
  }

  private async getConsultationSessionByIdForUserId(
    userId: number,
    consultationId: number,
  ): Promise<any | null> {
    const optionalColumnsSelect =
      (await this.supportsConsultationMessageColumns())
        ? `
        uc.resume_url,
        uc.consultant_message,
        uc.user_admin_request,
        `
        : `
        NULL::text AS resume_url,
        NULL::text AS consultant_message,
        NULL::text AS user_admin_request,
        `;

    const rows = await this.userConsultationRepo.query(
      `
      SELECT
        uc.id,
        uc.user_id,
        uc.consultant_id,
        uc.service_id,
        uc.transaction_id,
        uc.scheduled_at,
        uc.duration_min,
        uc.paid_amount,
        uc.time_zone,
        uc.currency,
        uc.status,
        EXISTS (
          SELECT 1
          FROM cp.refund_requests rr
          WHERE rr.consultation_booking_id = uc.id
            AND rr.status = ${RefundRequestStatus.PENDING}
        ) AS pending_refund_review,
        uc.invoice_url,
        uc.meeting_link,
        uc.notes_from_user,
        uc.notes_for_consultant,
        ${optionalColumnsSelect}
        uc.cancelled_by,
        uc.cancelled_reason,
        uc.rescheduled_reason,
        cp.id AS consultant_profile_id,
        cu.id AS consultant_user_id,
        cu.first_name AS consultant_first_name,
        cu.last_name AS consultant_last_name,
        cu.avatar AS consultant_avatar,
        cu.email AS consultant_email,
        cu.current_position AS consultant_current_position,
        cu.current_company AS consultant_current_company,
        s.service AS service_name
      FROM cp.user_consultations uc
      LEFT JOIN cp.consultant_profiles cp ON cp.id = uc.consultant_id
      LEFT JOIN cp.users cu ON cu.id = cp.consultant_id
      LEFT JOIN md.consultation_services s ON s.id = uc.service_id
      WHERE uc.user_id = $1
        AND uc.id = $2
      LIMIT 1
      `,
      [userId, consultationId],
    );

    if (!rows?.length) {
      return null;
    }

    return this.mapAdminSessionRow(rows[0]);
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
    throw new BadRequestException(
      'Deleting services is disabled. Deactivate the service instead.',
    );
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

      if (
        !Number.isFinite(startTime.getTime()) ||
        !Number.isFinite(endTime.getTime())
      ) {
        throw new BadRequestException(
          'One or more availability slots contain invalid date/time values.',
        );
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

    // Keep historical rows for past dates so consultant calendar can display slot history.
    // Replace only current/future availability from now onward.
    await this.availabilityRepo
      .createQueryBuilder()
      .delete()
      .from(ConsultantAvailability)
      .where('consultant_id = :consultantId', { consultantId: profile.id })
      .andWhere('(start_time >= :now OR start_time IS NULL)', {
        now: now.toISOString(),
      })
      .execute();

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
    if (!masterService.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot accept consultant requests.',
      );
    }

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

  async getTopConsultants() {
    const profiles = await this.consultantProfileRepo.find({
      where: { is_top_consultant: true },
      relations: [
        'consultant',
        'services',
        'services.service',
        'services.category',
        'feedback',
      ],
      order: {
        top_consultant_sort_order: 'ASC',
        rating: 'DESC',
      },
    });

    const nowTs = Date.now();

    return profiles.map((p) => ({
      id: p.id,
      consultant_id: p.consultant_id,
      about_me: p.about_me,
      carrer_journey: p.carrer_journey,
      journey_through_resume: p.journey_through_resume,
      is_available: p.is_available,
      is_top_consultant: p.is_top_consultant,
      top_consultant_sort_order: p.top_consultant_sort_order,
      rating: p.rating,
      first_name: p.consultant?.first_name,
      last_name: p.consultant?.last_name,
      avatar: p.consultant?.avatar,
      location: p.consultant?.location,
      current_position: p.consultant?.current_position,
      current_company: p.consultant?.current_company,
      linkedin_url: p.consultant?.linkedin_url,
      services: p.services
        ?.filter((s) => s.is_active && Boolean(s.service?.status))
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
  }

  async listAllConsultantServicesForServiceAdmin(serviceId: number) {
    try {
      const services = await this.consultantServiceRepo.find({
        where: { service_id: serviceId },
        relations: [
          'consultant',
          'consultant.consultant',
          'service',
          'category',
        ],
        order: { created_on: 'DESC' },
      });

      return services.map((s) => ({
        ...s,
        pricing: Number(s.pricing) || Number(s.service?.default_price) || 0,
      }));
    } catch (error) {
      this.logger.error(
        `Error listing consultants for service ${serviceId}: ${error.message}`,
        error.stack,
      );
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

    if (status === 'APPROVED') {
      const masterService = await this.consultationServiceRepo.findOne({
        where: { id: cs.service_id },
        select: ['id', 'status'],
      });

      if (!masterService || !masterService.status) {
        throw new BadRequestException(
          'Cannot approve consultant request for an inactive service.',
        );
      }
    }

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

  private async resolveAdminWalletEmail(
    adminWalletUserId: number,
  ): Promise<string | null> {
    const adminUser = await this.userRepo.findOne({
      where: { id: adminWalletUserId },
      select: ['id', 'email'],
    });

    const email = String(adminUser?.email || '')
      .trim()
      .toLowerCase();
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

    if (!consultantService.service?.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot be booked.',
      );
    }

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

    // TASK 10.2: Check eligibility for consultation benefits
    let isFreeConsultation = false;
    let discountApplied = 0;
    let finalPaidAmount = dto.paid_amount;
    let benefitSubscriptionId: number | undefined;

    try {
      const eligibility =
        await this.consultationBenefitService.checkEligibility(
          userId,
          consultantService.service_id,
        );

      if (eligibility.eligible && eligibility.benefitType === 'FREE') {
        // Mark as free consultation (will apply benefit after saving)
        isFreeConsultation = true;
        finalPaidAmount = 0;
        benefitSubscriptionId = eligibility.subscriptionId;

        this.logger.log({
          event: 'free_consultation_marked',
          userId,
          serviceId: consultantService.service_id,
          subscriptionId: benefitSubscriptionId,
        });
      } else if (
        eligibility.eligible &&
        eligibility.benefitType === 'DISCOUNT'
      ) {
        // Apply discount
        const discountDetails =
          await this.consultationBenefitService.calculateDiscount(
            userId,
            consultantService.service_id,
            dto.paid_amount,
          );

        discountApplied = discountDetails.discountPercentage;
        finalPaidAmount = discountDetails.finalPrice;
        benefitSubscriptionId = discountDetails.subscriptionId;

        this.logger.log({
          event: 'discount_applied',
          userId,
          serviceId: consultantService.service_id,
          originalPrice: dto.paid_amount,
          discountPercentage: discountApplied,
          finalPrice: finalPaidAmount,
          subscriptionId: benefitSubscriptionId,
        });
      }
    } catch (error) {
      // If benefit application fails, proceed with full price
      this.logger.warn({
        event: 'benefit_application_failed',
        userId,
        serviceId: consultantService.service_id,
        error: error.message,
      });
    }

    let transaction: Transaction | null = null;
    if (finalPaidAmount > 0) {
      transaction = this.transactionRepo.create({
        user_id: adminWalletUserId,
        payment_id: dto.payment_id,
        transaction_type: TransactionType.CREDIT,
        service_type: ConsultationService.SERVICE_TYPE_USER_PAYMENT,
        payment_mode: this.normalizePaymentMode(
          dto.payment_mode,
          ConsultationService.PAYMENT_MODE_INTERNAL,
        ),
        payment_amount: finalPaidAmount,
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
      paid_amount: finalPaidAmount,
      time_zone: dto.time_zone,
      currency: dto.currency,
      status: ConsultationStatus.PENDING,
      notes_from_user: dto.notes_from_user,
      requested_on: new Date(),
      // TASK 10.2: Store benefit details
      is_free_consultation: isFreeConsultation,
      discount_applied: discountApplied,
      category_id: consultantService.service?.category_id,
    });

    const savedBooking = await this.userConsultationRepo.save(booking);

    // TASK 10.2: Apply benefits after consultation is saved (for credit tracking)
    try {
      if (isFreeConsultation) {
        // Apply free consultation benefit with consultationId for tracking
        await this.consultationBenefitService.applyFreeConsultation(
          userId,
          consultantService.service_id,
          savedBooking.id,
        );

        this.logger.log({
          event: 'free_consultation_applied',
          userId,
          consultationId: savedBooking.id,
          serviceId: consultantService.service_id,
          subscriptionId: benefitSubscriptionId,
        });
      } else if (discountApplied > 0) {
        // Track discount usage
        await this.consultationBenefitService.trackDiscountUsage(
          userId,
          savedBooking.id,
        );

        this.logger.log({
          event: 'discount_usage_tracked',
          userId,
          consultationId: savedBooking.id,
          serviceId: consultantService.service_id,
          discountPercentage: discountApplied,
          subscriptionId: benefitSubscriptionId,
        });
      }
    } catch (error) {
      // If benefit tracking fails, log but don't fail the booking
      this.logger.warn({
        event: 'benefit_tracking_failed',
        userId,
        consultationId: savedBooking.id,
        serviceId: consultantService.service_id,
        error: error.message,
      });
    }

    return savedBooking;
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
    const adminWalletUserId = await this.resolveAdminWalletUserId();

    const consultantService = await this.consultantServiceRepo.findOne({
      where: { id: dto.consultant_service_id, is_active: true },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
    if (!consultantService)
      throw new NotFoundException('Consultant service not found');

    if (!consultantService.service?.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot be booked.',
      );
    }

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

    // Check eligibility for consultation benefits BEFORE creating Stripe session
    let isFreeConsultation = false;
    let discountApplied = 0;
    let finalPaidAmount = dto.paid_amount;
    let benefitSubscriptionId: number | undefined;

    try {
      const eligibility =
        await this.consultationBenefitService.checkEligibility(
          userId,
          consultantService.service_id,
        );

      if (eligibility.eligible && eligibility.benefitType === 'FREE') {
        // Mark as free consultation - will skip Stripe entirely
        isFreeConsultation = true;
        finalPaidAmount = 0;
        benefitSubscriptionId = eligibility.subscriptionId;

        this.logger.log({
          event: 'free_consultation_checkout_eligible',
          userId,
          serviceId: consultantService.service_id,
          subscriptionId: benefitSubscriptionId,
        });
      } else if (
        eligibility.eligible &&
        eligibility.benefitType === 'DISCOUNT'
      ) {
        // Apply discount to the payment amount
        const discountDetails =
          await this.consultationBenefitService.calculateDiscount(
            userId,
            consultantService.service_id,
            dto.paid_amount,
          );

        discountApplied = discountDetails.discountPercentage;
        finalPaidAmount = discountDetails.finalPrice;
        benefitSubscriptionId = discountDetails.subscriptionId;

        this.logger.log({
          event: 'discount_checkout_applied',
          userId,
          serviceId: consultantService.service_id,
          originalPrice: dto.paid_amount,
          discountPercentage: discountApplied,
          finalPrice: finalPaidAmount,
          subscriptionId: benefitSubscriptionId,
        });
      }
    } catch (error) {
      // If benefit check fails, proceed with full price
      this.logger.warn({
        event: 'benefit_check_failed_checkout',
        userId,
        serviceId: consultantService.service_id,
        error: error.message,
      });
    }

    // If FREE consultation, skip Stripe and book directly
    if (isFreeConsultation) {
      // Create booking with free consultation flag
      const booking = this.userConsultationRepo.create({
        user_id: user.id,
        consultant_id: consultantService.consultant_id,
        service_id: consultantService.service_id,
        scheduled_at: scheduledAt,
        duration_min: effectiveDurationMin,
        paid_amount: 0,
        time_zone: dto.time_zone,
        currency: dto.currency,
        status: ConsultationStatus.ACCEPTED, // Auto-accept free consultations
        notes_from_user: dto.notes_from_user,
        requested_on: new Date(),
        accepted_on: new Date(),
        is_free_consultation: true,
        discount_applied: 0,
        category_id: consultantService.service?.category_id,
      });

      const savedBooking = await this.userConsultationRepo.save(booking);

      // Apply free consultation benefit (decrement remaining count and track)
      try {
        await this.consultationBenefitService.applyFreeConsultation(
          userId,
          consultantService.service_id,
          savedBooking.id,
        );

        this.logger.log({
          event: 'free_consultation_booked_directly',
          userId,
          consultationId: savedBooking.id,
          serviceId: consultantService.service_id,
          subscriptionId: benefitSubscriptionId,
        });
      } catch (error) {
        // If benefit application fails, log but don't fail the booking
        this.logger.warn({
          event: 'free_consultation_benefit_tracking_failed',
          userId,
          consultationId: savedBooking.id,
          serviceId: consultantService.service_id,
          error: error.message,
        });
      }

      // Lock commission breakdown for free consultation (0 amounts)
      await this.persistCommissionLockIfSupported(savedBooking.id, {
        commissionSource: 'service',
        commissionPercentage: 0,
        adminCommissionAmount: 0,
        consultantPayoutAmount: 0,
        commissionLockVersion: 1,
      });

      // Generate Google Meet link for free consultation (same as paid flow)
      try {
        const consultantUser = consultantService.consultant?.consultant;
        const attendeeEmails: string[] = [];
        if (user.email) attendeeEmails.push(user.email);
        if (consultantUser?.email) attendeeEmails.push(consultantUser.email);
        const adminWalletEmail =
          await this.resolveAdminWalletEmail(adminWalletUserId);
        if (adminWalletEmail) attendeeEmails.push(adminWalletEmail);

        const meetResult =
          await this.googleCalendarService.createMeetingForBooking({
            consultantUserId: consultantService.consultant?.consultant_id,
            bookingId: savedBooking.id,
            title: `CareerPanda: ${consultantService.service?.service || consultantService.title || 'Consultation Session'}`,
            description: [
              `Free consultation booking #${savedBooking.id} via CareerPanda.`,
              `Job Seeker: ${user.first_name ?? ''} ${user.last_name ?? ''}`.trim(),
              savedBooking.notes_from_user
                ? `Notes from client: ${savedBooking.notes_from_user}`
                : '',
            ]
              .filter(Boolean)
              .join('\n'),
            scheduledAt: savedBooking.scheduled_at,
            durationMin: savedBooking.duration_min,
            attendeeEmails,
            timeZone: savedBooking.time_zone ?? 'UTC',
          });

        if (meetResult?.meetLink) {
          savedBooking.meeting_link = meetResult.meetLink;
          await this.userConsultationRepo.save(savedBooking);
          this.logger.debug(
            `Google Meet link generated for free booking #${savedBooking.id}: ${meetResult.meetLink}`,
          );
        }
      } catch (error) {
        this.logger.warn({
          event: 'free_consultation_meet_link_failed',
          consultationId: savedBooking.id,
          error: error.message,
        });
      }

      // Emit consultation booked event for reminders and email notifications
      this.eventEmitter.emit(CONSULTATION_EVENTS.BOOKED, {
        consultationId: savedBooking.id,
        userId: user.id,
        consultantId: consultantService.consultant_id,
        scheduledAt: savedBooking.scheduled_at,
      });

      // Reload booking with all relations for the response
      const fullBooking = await this.userConsultationRepo.findOne({
        where: { id: savedBooking.id },
        relations: ['consultant', 'consultant.consultant', 'service'],
      });

      // Notify user and consultant about successful booking
      try {
        const consultantUserId = fullBooking?.consultant?.consultant_id
          ? Number(fullBooking.consultant.consultant_id)
          : null;
        if (consultantUserId && userId) {
          await this.notificationService.createPair({
            userId,
            consultantUserId,
            type: NotificationTypeId.BOOKING_SUCCESS,
            userSubject: 'Session Confirmed',
            userMessage:
              'Your session has been booked successfully! Check your email for the meeting link.',
            consultantSubject: 'New Session Booked',
            consultantMessage:
              'A new session has been booked with you. Please check your schedule.',
            userRedirectUrl: `/consultation/session/${savedBooking.id}`,
            consultantRedirectUrl: '/consultant/profile/calendar',
          });
        }
      } catch (notifErr) {
        this.logger.error(
          'Failed to send booking notifications',
          notifErr?.stack ?? notifErr,
        );
      }

      // Notify admin about new booking
      try {
        const adminUserId = await this.resolveAdminWalletUserId().catch(
          () => null,
        );
        const consultantUserId = fullBooking?.consultant?.consultant_id
          ? Number(fullBooking.consultant.consultant_id)
          : null;
        if (adminUserId) {
          await this.notificationService.createForUser({
            userId: adminUserId,
            senderId: userId,
            type: NotificationTypeId.BOOKING_SUCCESS,
            subject: 'New Session Booked',
            message: 'A consultation has been booked by a user.',
            redirectUrl: consultantUserId
              ? `/admin/users/${consultantUserId}`
              : '/admin/users',
          });
        }
      } catch (notifErr) {
        this.logger.error(
          'Failed to send admin booking notification',
          notifErr?.stack ?? notifErr,
        );
      }

      try {
        const consultantUserId = fullBooking?.consultant?.consultant_id
          ? Number(fullBooking.consultant.consultant_id)
          : null;
        const consultationDate = new Date(savedBooking.scheduled_at);

        await this.emailNotificationService.sendToUserByTag({
          userId,
          customTag: EmailCustomTags.STUDENT_CONSULTATION_BOOKED,
          role: 'STUDENT',
          variables: {
            consultation_date: consultationDate.toISOString(),
            consultation_time: consultationDate.toISOString(),
            consultant_name: [
              fullBooking?.consultant?.consultant?.first_name,
              fullBooking?.consultant?.consultant?.last_name,
            ]
              .filter(Boolean)
              .join(' ')
              .trim(),
          },
          eventName: 'consultation_booked',
          entityId: `${savedBooking.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });

        if ((savedBooking.paid_amount || 0) > 0 || savedBooking.invoice_url) {
          await this.emailNotificationService.sendToUserByTag({
            userId,
            customTag: EmailCustomTags.STUDENT_CONSULTATION_PAYMENT_DETAILS,
            role: 'STUDENT',
            variables: {
              paid_amount: Number(savedBooking.paid_amount || 0),
              currency: savedBooking.currency || 'USD',
              invoice_url: savedBooking.invoice_url || '',
            },
            eventName: 'consultation_payment_processed',
            entityId: `${savedBooking.id}`,
            featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
          });
        }

        if (consultantUserId) {
          await this.emailNotificationService.sendToUserByTag({
            userId: consultantUserId,
            customTag: EmailCustomTags.CONSULTANT_NEW_BOOKING,
            role: 'CONSULTANT',
            variables: {
              consultation_date: consultationDate.toISOString(),
              consultation_time: consultationDate.toISOString(),
            },
            eventName: 'consultation_booked',
            entityId: `${savedBooking.id}`,
            featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
          });
        }

        await this.emailNotificationService.sendToAdminsByTag({
          customTag: EmailCustomTags.ADMIN_NEW_CONSULTATION_BOOKED,
          role: 'ADMIN',
          variables: {
            consultation_id: savedBooking.id,
            paid_amount: Number(savedBooking.paid_amount || 0),
            currency: savedBooking.currency || 'USD',
          },
          eventName: 'consultation_booked',
          entityId: `${savedBooking.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      } catch (emailErr) {
        this.logger.warn(
          `Failed to enqueue consultation booking emails for booking #${savedBooking.id}: ${emailErr?.message || emailErr}`,
        );
      }

      // Return success response with full booking data
      return {
        isFreeConsultation: true,
        bookingId: savedBooking.id,
        booking: fullBooking,
        message: 'Free consultation booked successfully!',
        redirectUrl: `${frontendUrl}/consultation/payment-success?booking_id=${savedBooking.id}&free=true`,
      };
    }

    // For paid consultations (with or without discount), create Stripe session
    const booking = this.userConsultationRepo.create({
      user_id: user.id,
      consultant_id: consultantService.consultant_id,
      service_id: consultantService.service_id,
      scheduled_at: scheduledAt,
      duration_min: effectiveDurationMin,
      paid_amount: finalPaidAmount,
      time_zone: dto.time_zone,
      currency: dto.currency,
      status: ConsultationStatus.PENDING,
      notes_from_user: dto.notes_from_user,
      requested_on: new Date(),
      is_free_consultation: false,
      discount_applied: discountApplied,
      category_id: consultantService.service?.category_id,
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
      // Build product description with discount info if applicable
      let productDescription = `With ${consultantService.consultant?.consultant?.first_name || 'Consultant'}`;
      if (discountApplied > 0) {
        productDescription += ` (${discountApplied}% subscription discount applied)`;
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: user.email ?? undefined,
        invoice_creation: {
          enabled: true,
        },
        line_items: [
          {
            price_data: {
              currency: dto.currency.toLowerCase() || 'usd',
              product_data: {
                name: `Consultation: ${consultantService.title}`,
                description: productDescription,
              },
              unit_amount: Math.round(finalPaidAmount * 100),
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
        discountApplied: discountApplied > 0 ? discountApplied : undefined,
        originalPrice: discountApplied > 0 ? dto.paid_amount : undefined,
        finalPrice: discountApplied > 0 ? finalPaidAmount : undefined,
      };
    } catch (error) {
      console.error('Error creating Stripe checkout session:', error);
      throw new BadRequestException(
        `Failed to initialize payment: ${error.message}`,
      );
    }
  }

  async verifyPayment(userId: number, bookingId: number, sessionId: string) {
    // Retry up to 3 times for transient DB connection errors
    const maxRetries = 3;
    let lastError: any;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.verifyPaymentInternal(userId, bookingId, sessionId);
      } catch (error) {
        lastError = error;
        if (this.isTransientDbDisconnectError(error) && attempt < maxRetries) {
          this.logger.warn(
            `verifyPayment attempt ${attempt} failed with transient DB error, retrying... bookingId=${bookingId}`,
          );
          // Wait a bit before retrying (exponential backoff)
          await new Promise((resolve) => setTimeout(resolve, 100 * attempt));
          continue;
        }
        throw error;
      }
    }

    throw lastError;
  }

  private async verifyPaymentInternal(
    userId: number,
    bookingId: number,
    sessionId: string,
  ) {
    await this.ensureUser(userId);
    const adminWalletUserId = await this.resolveAdminWalletUserId();

    const booking = await this.userConsultationRepo.findOne({
      where: { id: bookingId, user_id: userId },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });
    if (!booking) throw new NotFoundException('Booking not found');

    if (!booking.service?.status) {
      throw new BadRequestException(
        'This service is currently inactive and cannot be booked. Please contact support for a refund.',
      );
    }

    if (
      booking.status === ConsultationStatus.ACCEPTED &&
      booking.transaction_id
    ) {
      const existingCommissionLock =
        await this.getLockedCommissionBreakdownIfSupported(booking.id);
      if (!existingCommissionLock) {
        const fallbackCommission =
          await this.computeDynamicCommissionBreakdown(booking);
        await this.persistCommissionLockIfSupported(booking.id, {
          commissionSource: fallbackCommission.commissionSource,
          commissionPercentage: fallbackCommission.commissionPercentage,
          adminCommissionAmount: fallbackCommission.adminCommissionAmount,
          consultantPayoutAmount: fallbackCommission.consultantPayoutAmount,
          commissionLockVersion: 1,
        });
      }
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
      throw new BadRequestException(
        'Stripe payment intent is missing for this session.',
      );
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
      skipPastCheck: true, // Skip past check during payment verification - slot was valid when booking was created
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

    const lockedCommissionAtAcceptance =
      await this.computeDynamicCommissionBreakdown(booking);

    booking.duration_min = effectiveDurationMin;
    booking.transaction_id = transaction.id;
    booking.status = ConsultationStatus.ACCEPTED;
    booking.accepted_on = new Date();

    const savedBooking = await this.userConsultationRepo.save(booking);

    await this.persistCommissionLockIfSupported(savedBooking.id, {
      commissionSource: lockedCommissionAtAcceptance.commissionSource,
      commissionPercentage: lockedCommissionAtAcceptance.commissionPercentage,
      adminCommissionAmount: lockedCommissionAtAcceptance.adminCommissionAmount,
      consultantPayoutAmount:
        lockedCommissionAtAcceptance.consultantPayoutAmount,
      commissionLockVersion: 1,
    });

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
      const adminWalletEmail =
        await this.resolveAdminWalletEmail(adminWalletUserId);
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

    // Notify user and consultant about successful booking
    try {
      const consultantProfile = booking.consultant;
      const consultantUserId = consultantProfile?.consultant_id;
      if (consultantUserId && userId) {
        await this.notificationService.createPair({
          userId,
          consultantUserId,
          type: NotificationTypeId.BOOKING_SUCCESS,
          userSubject: 'Session Confirmed',
          userMessage:
            'Your session has been booked successfully! Check your email for the meeting link.',
          consultantSubject: 'New Session Booked',
          consultantMessage:
            'A new session has been booked with you. Please check your schedule.',
          userRedirectUrl: `/consultation/session/${booking.id}`,
          consultantRedirectUrl: '/consultant/profile/calendar',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send booking notifications',
        notifErr?.stack ?? notifErr,
      );
    }

    // Notify admin about new booking
    try {
      const adminUserId = await this.resolveAdminWalletUserId().catch(
        () => null,
      );
      const consultantUserId = booking.consultant?.consultant_id
        ? Number(booking.consultant.consultant_id)
        : null;
      if (adminUserId) {
        await this.notificationService.createForUser({
          userId: adminUserId,
          senderId: userId,
          type: NotificationTypeId.BOOKING_SUCCESS,
          subject: 'New Session Booked',
          message: 'A consultation has been booked by a user.',
          redirectUrl: consultantUserId
            ? `/admin/users/${consultantUserId}`
            : '/admin/users',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send admin booking notification',
        notifErr?.stack ?? notifErr,
      );
    }

    try {
      const consultantUserId = booking.consultant?.consultant_id
        ? Number(booking.consultant.consultant_id)
        : null;
      const consultationDate = new Date(savedBooking.scheduled_at);

      await this.emailNotificationService.sendToUserByTag({
        userId,
        customTag: EmailCustomTags.STUDENT_CONSULTATION_BOOKED,
        role: 'STUDENT',
        variables: {
          consultation_date: consultationDate.toISOString(),
          consultation_time: consultationDate.toISOString(),
          consultant_name: [
            booking.consultant?.consultant?.first_name,
            booking.consultant?.consultant?.last_name,
          ]
            .filter(Boolean)
            .join(' ')
            .trim(),
        },
        eventName: 'consultation_booked',
        entityId: `${savedBooking.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });

      await this.emailNotificationService.sendToUserByTag({
        userId,
        customTag: EmailCustomTags.STUDENT_CONSULTATION_PAYMENT_DETAILS,
        role: 'STUDENT',
        variables: {
          paid_amount: Number(savedBooking.paid_amount || 0),
          currency: savedBooking.currency || 'USD',
          invoice_url: savedBooking.invoice_url || '',
        },
        eventName: 'consultation_payment_processed',
        entityId: `${savedBooking.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });

      if (consultantUserId) {
        await this.emailNotificationService.sendToUserByTag({
          userId: consultantUserId,
          customTag: EmailCustomTags.CONSULTANT_NEW_BOOKING,
          role: 'CONSULTANT',
          variables: {
            consultation_date: consultationDate.toISOString(),
            consultation_time: consultationDate.toISOString(),
          },
          eventName: 'consultation_booked',
          entityId: `${savedBooking.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      }

      await this.emailNotificationService.sendToAdminsByTag({
        customTag: EmailCustomTags.ADMIN_NEW_CONSULTATION_BOOKED,
        role: 'ADMIN',
        variables: {
          consultation_id: savedBooking.id,
          paid_amount: Number(savedBooking.paid_amount || 0),
          currency: savedBooking.currency || 'USD',
        },
        eventName: 'consultation_booked',
        entityId: `${savedBooking.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });
    } catch (emailErr) {
      this.logger.warn(
        `Failed to enqueue consultation booking emails for booking #${savedBooking.id}: ${emailErr?.message || emailErr}`,
      );
    }

    // Re-fetch with all relations so the response includes meeting_link
    const finalBooking = await this.userConsultationRepo.findOne({
      where: { id: savedBooking.id },
      relations: ['consultant', 'consultant.consultant', 'service'],
    });

    // Emit consultation.booked event for reminder scheduling
    try {
      const consultantUserId = booking.consultant?.consultant_id
        ? Number(booking.consultant.consultant_id)
        : null;
      const consultantProfileId = Number(
        savedBooking.consultant_id || booking.consultant?.id,
      );

      if (consultantUserId) {
        this.eventEmitter.emit(CONSULTATION_EVENTS.BOOKED, {
          consultationId: Number(savedBooking.id),
          studentUserId: userId,
          consultantUserId,
          consultantProfileId,
          scheduledAt: new Date(savedBooking.scheduled_at),
          serviceName: booking.service?.service || 'Consultation',
          meetingLink: savedBooking.meeting_link || undefined,
        });
        this.logger.debug(
          `Emitted consultation.booked for consultation ${savedBooking.id}`,
        );
      }
    } catch (eventErr) {
      this.logger.error(
        `Failed to emit consultation.booked: ${eventErr?.message || eventErr}`,
      );
    }

    return finalBooking;
  }

  async getUserConsultations(userId: number) {
    await this.ensureUser(userId);
    const consultations = await this.getConsultationSessionsByUserId(userId);

    return this.attachFeedbackStateForUserConsultations(userId, consultations);
  }

  async getConsultationByIdForUser(userId: number, id: number) {
    await this.ensureUser(userId);
    const consultation = await this.getConsultationSessionByIdForUserId(
      userId,
      id,
    );
    if (!consultation) throw new NotFoundException('Consultation not found');

    return this.attachFeedbackStateForUserConsultation(userId, consultation);
  }

  private async attachFeedbackStateForUserConsultations(
    userId: number,
    consultations: any[],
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
      feedbackByConsultationId.set(
        Number(feedback.user_consultation_id),
        feedback,
      );
    });

    return consultations.map((consultation) => {
      const review =
        feedbackByConsultationId.get(Number(consultation.id)) || null;
      return {
        ...consultation,
        has_feedback: Boolean(review),
        user_feedback: review,
      };
    });
  }

  private async attachFeedbackStateForUserConsultation(
    userId: number,
    consultation: any,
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

  async updateUserResumeUrl(
    userId: number,
    consultationId: number,
    resumeUrl: string,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    const supportsColumns = await this.supportsConsultationMessageColumns(true);
    if (!supportsColumns) {
      throw new BadRequestException(
        'Resume storage is not configured in database. Run migration to add resume_url, consultant_message, and user_admin_request columns.',
      );
    }

    await this.userConsultationRepo.query(
      `
      UPDATE cp.user_consultations
      SET resume_url = $3,
          updated_on = NOW()
      WHERE id = $1
        AND user_id = $2
      `,
      [consultationId, userId, resumeUrl],
    );

    return this.getConsultationByIdForUser(userId, consultationId);
  }

  async updateConsultantMessage(
    consultantUserId: number,
    consultationId: number,
    message: string,
  ) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, consultant_id: profile.id },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    const supportsColumns = await this.supportsConsultationMessageColumns(true);
    if (!supportsColumns) {
      throw new BadRequestException(
        'Consultation message storage is not configured in database. Run migration to add resume_url, consultant_message, and user_admin_request columns.',
      );
    }

    await this.userConsultationRepo.query(
      `
      UPDATE cp.user_consultations
      SET consultant_message = $3,
          updated_on = NOW()
      WHERE id = $1
        AND consultant_id = $2
      `,
      [consultationId, profile.id, message],
    );

    return this.getConsultantConsultationById(consultantUserId, consultationId);
  }

  async updateUserAdminRequest(
    userId: number,
    consultationId: number,
    message: string,
  ) {
    await this.ensureUser(userId);
    const consultation = await this.userConsultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('Consultation not found');

    const supportsColumns = await this.supportsConsultationMessageColumns(true);
    if (!supportsColumns) {
      throw new BadRequestException(
        'Admin request storage is not configured in database. Run migration to add resume_url, consultant_message, and user_admin_request columns.',
      );
    }

    const existingRows = await this.userConsultationRepo.query(
      `
      SELECT user_admin_request
      FROM cp.user_consultations
      WHERE id = $1
        AND user_id = $2
      LIMIT 1
      `,
      [consultationId, userId],
    );

    if (existingRows?.length && existingRows[0]?.user_admin_request) {
      throw new BadRequestException(
        'An admin request has already been submitted for this consultation.',
      );
    }

    await this.userConsultationRepo.query(
      `
      UPDATE cp.user_consultations
      SET user_admin_request = $3,
          updated_on = NOW()
      WHERE id = $1
        AND user_id = $2
      `,
      [consultationId, userId, message],
    );

    return this.getConsultationByIdForUser(userId, consultationId);
  }

  async getConsultantConsultations(consultantUserId: number) {
    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });
    if (!profile) throw new NotFoundException('Consultant profile not found');

    const consultations =
      await this.getConsultationSessionsByConsultantProfileId(profile.id);

    return Promise.all(
      consultations.map((consultation) =>
        this.attachConsultationFinancials(consultation as UserConsultation),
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

    const consultation =
      await this.getConsultationSessionByIdForConsultantProfileId(
        profile.id,
        consultationId,
      );

    if (!consultation) throw new NotFoundException('Consultation not found');
    return this.attachConsultationFinancials(consultation as UserConsultation);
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
        dto.reason ??
        consultation.cancelled_reason ??
        'Consultant rejected the request';

      // If rejecting a reschedule request, the requirement says "amount will be refunded"
      // This implies it should be treated as a cancellation that triggers refund.
      consultation.status = ConsultationStatus.CANCELLED;
      consultation.cancelled_on = now;
      consultation.cancelled_by = consultantUserId;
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

    let savedConsultation = await this.userConsultationRepo.save(consultation);

    if (savedConsultation.status === ConsultationStatus.COMPLETED) {
      await this.distributeConsultantPayoutIfEligible(savedConsultation);
      // Notify both parties about session completion
      try {
        await this.notificationService.createPair({
          userId: savedConsultation.user_id,
          consultantUserId,
          type: NotificationTypeId.SESSION_COMPLETED,
          userSubject: 'Session Completed',
          userMessage:
            'Your consultation session has been marked as completed. Thank you for using CareerPanda!',
          consultantSubject: 'Session Completed',
          consultantMessage:
            'Your consultation session has been marked as completed. Your earnings will be credited shortly.',
        });
      } catch (notifErr) {
        this.logger.error(
          'Failed to send session-completed notifications',
          notifErr?.stack ?? notifErr,
        );
      }

      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: savedConsultation.user_id,
          customTag:
            EmailCustomTags.STUDENT_CONSULTATION_COMPLETED_FEEDBACK_THANKS,
          role: 'STUDENT',
          eventName: 'consultation_completed',
          entityId: `${savedConsultation.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      } catch (emailErr) {
        this.logger.warn(
          `Failed to enqueue completion email for consultation #${savedConsultation.id}: ${emailErr?.message || emailErr}`,
        );
      }
    }

    if (savedConsultation.status === ConsultationStatus.RESCHEDULED) {
      // Update Google Calendar event so attendees receive updated time email
      try {
        const calendarDetails = await this.getCalendarDetailsForConsultation(
          savedConsultation.id,
        );
        if (calendarDetails) {
          await this.googleCalendarService.updateCalendarEventForBooking({
            consultantUserId: calendarDetails.consultantUserId,
            eventId: calendarDetails.calendarEventId,
            scheduledAt: savedConsultation.scheduled_at,
            durationMin: savedConsultation.duration_min,
            timeZone: (savedConsultation as any).time_zone ?? 'UTC',
          });
        }
      } catch (calErr: any) {
        this.logger.error(
          `Failed to update Google Calendar event after consultant reschedule for consultation #${savedConsultation.id}: ${calErr?.message}`,
        );
      }
    }

    if (
      savedConsultation.status === ConsultationStatus.CANCELLED ||
      savedConsultation.status === ConsultationStatus.REFUND_REQUESTED
    ) {
      let hasPendingRefundReview = false;
      const shouldCreateRefundRequest =
        Boolean(savedConsultation.transaction_id) ||
        Number(savedConsultation.paid_amount || 0) > 0;

      // Paid cancellations should stay in REFUND_REQUESTED while admin review is pending.
      if (shouldCreateRefundRequest) {
        try {
          const latestRefund = await this.refundRequestRepo.findOne({
            where: {
              consultation_booking_id: savedConsultation.id,
            },
            order: { created_on: 'DESC' },
          });

          const latestStatus = Number(
            latestRefund?.status || 0,
          ) as RefundRequestStatus;
          const hasOpenRefund =
            latestRefund &&
            [
              RefundRequestStatus.PENDING,
              RefundRequestStatus.APPROVED,
              RefundRequestStatus.RESCHEDULED,
            ].includes(latestStatus);

          if (!hasOpenRefund) {
            const cancelReason =
              String(
                dto.reason || savedConsultation.cancelled_reason || '',
              ).trim() || 'Consultant cancelled the session';

            const refundEntry = this.refundRequestRepo.create({
              consultation_booking_id: savedConsultation.id,
              transaction_id: savedConsultation.transaction_id,
              requested_by: savedConsultation.user_id,
              refund_reason: cancelReason,
              status: RefundRequestStatus.PENDING,
              refund_type: ConsultationService.REFUND_TYPE_REFUND,
              requested_on: new Date(),
            });
            await this.refundRequestRepo.save(refundEntry);
            hasPendingRefundReview = true;
          } else if (latestStatus === RefundRequestStatus.PENDING) {
            hasPendingRefundReview = true;
          }

          if (
            hasPendingRefundReview &&
            savedConsultation.status !== ConsultationStatus.REFUND_REQUESTED
          ) {
            savedConsultation.status = ConsultationStatus.REFUND_REQUESTED;
            savedConsultation =
              await this.userConsultationRepo.save(savedConsultation);
          }
        } catch (refundErr: any) {
          this.logger.error(
            `Failed to create/update refund review state after consultant cancellation for consultation #${savedConsultation.id}: ${refundErr?.message}`,
          );
        }
      }

      // Notify user when consultant cancels or rejects
      try {
        await this.notificationService.createPair({
          userId: savedConsultation.user_id,
          consultantUserId,
          type: NotificationTypeId.SESSION_CANCELLED,
          userSubject: 'Session Cancelled',
          userMessage: hasPendingRefundReview
            ? 'Your consultant cancelled this session. Your refund request is now in admin review.'
            : 'Your consultation session has been cancelled.',
          consultantSubject: 'Session Cancelled',
          consultantMessage: 'You have cancelled a consultation session.',
        });
      } catch (notifErr) {
        this.logger.error(
          'Failed to send session-cancelled notifications',
          notifErr?.stack ?? notifErr,
        );
      }

      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: savedConsultation.user_id,
          customTag: EmailCustomTags.STUDENT_CONSULTATION_CANCELLED,
          role: 'STUDENT',
          variables: {
            cancellation_reason: savedConsultation.cancelled_reason || '',
          },
          eventName: 'consultation_cancelled',
          entityId: `${savedConsultation.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      } catch (emailErr) {
        this.logger.warn(
          `Failed to enqueue cancellation email for consultation #${savedConsultation.id}: ${emailErr?.message || emailErr}`,
        );
      }

      // Delete Google Calendar event so attendees receive cancellation email
      try {
        const calendarDetails = await this.getCalendarDetailsForConsultation(
          savedConsultation.id,
        );
        if (calendarDetails) {
          await this.googleCalendarService.deleteCalendarEventForBooking({
            consultantUserId: calendarDetails.consultantUserId,
            eventId: calendarDetails.calendarEventId,
          });
        }
      } catch (calErr: any) {
        this.logger.error(
          `Failed to delete Google Calendar event after consultant cancellation for consultation #${savedConsultation.id}: ${calErr?.message}`,
        );
      }

      // Notify admin only when there is a pending refund to review.
      if (hasPendingRefundReview) {
        try {
          const adminUserId = await this.resolveAdminWalletUserId().catch(
            () => null,
          );
          if (adminUserId) {
            await this.notificationService.createForUser({
              userId: adminUserId,
              senderId: consultantUserId,
              type: NotificationTypeId.REFUND_REQUESTED,
              subject: 'Consultant Cancelled Session – Refund Required',
              message:
                'A consultant has cancelled a consultation. A refund request is pending your review.',
            });

            await this.emailNotificationService.sendToAdminsByTag({
              customTag: EmailCustomTags.ADMIN_REFUND_REQUEST_RECEIVED,
              role: 'ADMIN',
              variables: {
                consultation_id: savedConsultation.id,
                refund_reason: savedConsultation.cancelled_reason || '',
              },
              eventName: 'consultation_refund_requested',
              entityId: `${savedConsultation.id}`,
              featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
            });
          }
        } catch (notifErr) {
          this.logger.error(
            'Failed to send admin notification after consultant cancellation',
            notifErr?.stack ?? notifErr,
          );
        }
      }
    }

    // Emit reminder events based on final status
    try {
      const consultantProfileId = Number(savedConsultation.consultant_id);
      const studentUserId = Number(savedConsultation.user_id);

      if (
        savedConsultation.status === ConsultationStatus.CANCELLED ||
        savedConsultation.status === ConsultationStatus.REFUND_REQUESTED
      ) {
        this.eventEmitter.emit(CONSULTATION_EVENTS.CANCELLED, {
          consultationId: Number(savedConsultation.id),
          studentUserId,
          consultantUserId,
          reason: savedConsultation.cancelled_reason || undefined,
        });
        this.logger.debug(
          `Emitted consultation.cancelled for consultation ${savedConsultation.id}`,
        );
      } else if (savedConsultation.status === ConsultationStatus.RESCHEDULED) {
        this.eventEmitter.emit(CONSULTATION_EVENTS.RESCHEDULED, {
          consultationId: Number(savedConsultation.id),
          studentUserId,
          consultantUserId,
          consultantProfileId,
          oldScheduledAt: new Date(consultation.scheduled_at),
          newScheduledAt: new Date(savedConsultation.scheduled_at),
          serviceName: 'Consultation',
          meetingLink: savedConsultation.meeting_link || undefined,
        });
        this.logger.debug(
          `Emitted consultation.rescheduled for consultation ${savedConsultation.id}`,
        );
      } else if (savedConsultation.status === ConsultationStatus.ACCEPTED) {
        this.eventEmitter.emit(CONSULTATION_EVENTS.BOOKED, {
          consultationId: Number(savedConsultation.id),
          studentUserId,
          consultantUserId,
          consultantProfileId,
          scheduledAt: new Date(savedConsultation.scheduled_at),
          serviceName: 'Consultation',
          meetingLink: savedConsultation.meeting_link || undefined,
        });
        this.logger.debug(
          `Emitted consultation.booked for consultation ${savedConsultation.id}`,
        );
      }
    } catch (eventErr) {
      this.logger.error(
        `Failed to emit consultation event: ${eventErr?.message || eventErr}`,
      );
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
      throw new BadRequestException(
        'scheduled_at is required for rescheduling.',
      );
    }

    const disallowedStatuses = [
      ConsultationStatus.CANCELLED,
      ConsultationStatus.COMPLETED,
      ConsultationStatus.REJECTED,
    ];

    if (
      disallowedStatuses.includes(
        Number(consultation.status) as ConsultationStatus,
      )
    ) {
      throw new BadRequestException(
        'This consultation can no longer be rescheduled.',
      );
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
      throw new BadRequestException(
        'The selected time slot is already booked.',
      );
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

    if (
      pendingRefundRequest &&
      this.normalizeRefundType(pendingRefundRequest.refund_type) ===
        ConsultationService.REFUND_TYPE_REFUND
    ) {
      throw new BadRequestException(
        'This consultation has a pending refund request and cannot be rescheduled.',
      );
    }

    consultation.scheduled_at = nextScheduledAt;
    consultation.status = ConsultationStatus.RESCHEDULED;
    consultation.rescheduled_on = new Date();
    consultation.rescheduled_reason =
      reason?.trim() || 'Session rescheduled by the student';

    const savedConsultation =
      await this.userConsultationRepo.save(consultation);

    // Update Google Calendar event so attendees receive updated time email
    try {
      const calendarDetails = await this.getCalendarDetailsForConsultation(
        savedConsultation.id,
      );
      if (calendarDetails) {
        await this.googleCalendarService.updateCalendarEventForBooking({
          consultantUserId: calendarDetails.consultantUserId,
          eventId: calendarDetails.calendarEventId,
          scheduledAt: savedConsultation.scheduled_at,
          durationMin: savedConsultation.duration_min,
          timeZone: (savedConsultation as any).time_zone ?? 'UTC',
        });
      }
    } catch (calErr: any) {
      this.logger.error(
        `Failed to update Google Calendar event after user reschedule for consultation #${savedConsultation.id}: ${calErr?.message}`,
      );
    }

    // Send notifications to user, consultant, and admin
    try {
      const consultantProfile = await this.consultantProfileRepo.findOne({
        where: { id: savedConsultation.consultant_id },
      });
      const consultantUserId = consultantProfile?.consultant_id;
      if (consultantUserId) {
        await this.notificationService.createForUser({
          userId: consultantUserId,
          senderId: userId,
          type: NotificationTypeId.SESSION_RESCHEDULED,
          subject: 'Session Rescheduled by User',
          message:
            'A user has rescheduled their consultation session with you.',
        });
      }
      const adminUserId = await this.resolveAdminWalletUserId().catch(
        () => null,
      );
      if (adminUserId) {
        await this.notificationService.createForUser({
          userId: adminUserId,
          senderId: userId,
          type: NotificationTypeId.SESSION_RESCHEDULED,
          subject: 'Session Rescheduled by User',
          message: 'A consultation has been rescheduled by the user.',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send reschedule notifications',
        notifErr?.stack ?? notifErr,
      );
    }

    // Emit consultation.rescheduled event for reminder rescheduling
    try {
      const consultantProfile2 = await this.consultantProfileRepo.findOne({
        where: { id: savedConsultation.consultant_id },
      });
      const consultantUserId2 = consultantProfile2?.consultant_id
        ? Number(consultantProfile2.consultant_id)
        : 0;

      this.eventEmitter.emit(CONSULTATION_EVENTS.RESCHEDULED, {
        consultationId: Number(savedConsultation.id),
        studentUserId: userId,
        consultantUserId: consultantUserId2,
        consultantProfileId: Number(savedConsultation.consultant_id),
        oldScheduledAt: new Date(consultation.scheduled_at),
        newScheduledAt: new Date(savedConsultation.scheduled_at),
        serviceName: 'Consultation',
        meetingLink: savedConsultation.meeting_link || undefined,
      });
      this.logger.debug(
        `Emitted consultation.rescheduled for consultation ${savedConsultation.id}`,
      );
    } catch (eventErr) {
      this.logger.error(
        `Failed to emit consultation.rescheduled: ${eventErr?.message || eventErr}`,
      );
    }

    return { consultation: savedConsultation };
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

    const normalizedReason =
      String(reason || consultation.cancelled_reason || '').trim() ||
      'Session cancelled by user';

    consultation.status = ConsultationStatus.CANCELLED;
    consultation.cancelled_on = new Date();
    consultation.cancelled_by = userId;
    consultation.cancelled_reason = normalizedReason;

    let createdRefundRequest = false;
    const shouldCreateRefundRequest =
      Boolean(consultation.transaction_id) ||
      Number(consultation.paid_amount || 0) > 0;

    if (shouldCreateRefundRequest) {
      const existingRefund = await this.refundRequestRepo.findOne({
        where: {
          consultation_booking_id: consultation.id,
          requested_by: userId,
          refund_type: ConsultationService.REFUND_TYPE_REFUND,
        },
        order: { created_on: 'DESC' },
      });

      const hasOpenRefund =
        existingRefund &&
        [
          RefundRequestStatus.PENDING,
          RefundRequestStatus.APPROVED,
          RefundRequestStatus.RESCHEDULED,
        ].includes(Number(existingRefund.status) as RefundRequestStatus);

      if (!hasOpenRefund) {
        const refundEntity = this.refundRequestRepo.create({
          consultation_booking_id: consultation.id,
          transaction_id: consultation.transaction_id,
          requested_by: userId,
          refund_reason: normalizedReason,
          status: RefundRequestStatus.PENDING,
          refund_type: ConsultationService.REFUND_TYPE_REFUND,
          requested_on: new Date(),
        });
        await this.refundRequestRepo.save(refundEntity);
        createdRefundRequest = true;
      }

      consultation.status = ConsultationStatus.REFUND_REQUESTED;
    }

    const saved = await this.userConsultationRepo.save(consultation);

    // Notify user confirmation and consultant about user cancellation
    try {
      const consultantProfile = await this.consultantProfileRepo.findOne({
        where: { id: consultation.consultant_id },
      });
      const consultantUserId = consultantProfile?.consultant_id;
      if (consultantUserId) {
        await this.notificationService.createPair({
          userId,
          consultantUserId,
          type: NotificationTypeId.SESSION_CANCELLED,
          userSubject: 'Session Cancelled',
          userMessage:
            'Your consultation session has been cancelled successfully.',
          consultantSubject: 'Session Cancelled by User',
          consultantMessage:
            'A user has cancelled their consultation session with you.',
        });
      }

      await this.emailNotificationService.sendToUserByTag({
        userId,
        customTag: EmailCustomTags.STUDENT_CONSULTATION_CANCELLED,
        role: 'STUDENT',
        variables: {
          cancellation_reason: normalizedReason,
        },
        eventName: 'consultation_cancelled',
        entityId: `${saved.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });

      if (consultantUserId) {
        await this.emailNotificationService.sendToUserByTag({
          userId: consultantUserId,
          customTag: EmailCustomTags.CONSULTANT_BOOKING_CANCELLED,
          role: 'CONSULTANT',
          variables: {
            cancellation_reason: normalizedReason,
          },
          eventName: 'consultation_cancelled',
          entityId: `${saved.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send cancel notifications',
        notifErr?.stack ?? notifErr,
      );
    }

    // Notify admin only when a new refund request is created from cancellation.
    if (createdRefundRequest) {
      try {
        const adminUserId = await this.resolveAdminWalletUserId().catch(
          () => null,
        );
        if (adminUserId) {
          await this.notificationService.createForUser({
            userId: adminUserId,
            senderId: userId,
            type: NotificationTypeId.REFUND_REQUESTED,
            subject: 'New Refund Request Submitted',
            message:
              'A user has cancelled a consultation and a refund request is pending review.',
          });

          await this.emailNotificationService.sendToAdminsByTag({
            customTag: EmailCustomTags.ADMIN_REFUND_REQUEST_RECEIVED,
            role: 'ADMIN',
            variables: {
              consultation_id: saved.id,
              refund_reason: normalizedReason,
            },
            eventName: 'consultation_refund_requested',
            entityId: `${saved.id}`,
            featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
          });
        }
      } catch (notifErr) {
        this.logger.error(
          'Failed to send admin refund-requested notification from cancellation flow',
          notifErr?.stack ?? notifErr,
        );
      }
    }

    // Delete Google Calendar event so attendees receive cancellation email
    try {
      const calendarDetails = await this.getCalendarDetailsForConsultation(
        saved.id,
      );
      if (calendarDetails) {
        await this.googleCalendarService.deleteCalendarEventForBooking({
          consultantUserId: calendarDetails.consultantUserId,
          eventId: calendarDetails.calendarEventId,
        });
      }
    } catch (calErr: any) {
      this.logger.error(
        `Failed to delete Google Calendar event after user cancellation for consultation #${saved.id}: ${calErr?.message}`,
      );
    }

    // Emit consultation.cancelled event for reminder cancellation
    try {
      const consultantProfile = await this.consultantProfileRepo.findOne({
        where: { id: consultation.consultant_id },
      });
      const consultantUserId = consultantProfile?.consultant_id
        ? Number(consultantProfile.consultant_id)
        : 0;

      this.eventEmitter.emit(CONSULTATION_EVENTS.CANCELLED, {
        consultationId: Number(saved.id),
        studentUserId: userId,
        consultantUserId,
        reason: normalizedReason,
      });
      this.logger.debug(
        `Emitted consultation.cancelled for consultation ${saved.id}`,
      );
    } catch (eventErr) {
      this.logger.error(
        `Failed to emit consultation.cancelled: ${eventErr?.message || eventErr}`,
      );
    }

    // TASK 10.3: Restore free consultation credit if applicable
    try {
      await this.consultationBenefitService.restoreFreeConsultation(saved.id);
    } catch (restoreErr) {
      this.logger.error(
        `Failed to restore free consultation credit for consultation #${saved.id}: ${restoreErr?.message || restoreErr}`,
      );
    }

    return saved;
  }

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

    // Note: Thank you email is sent when consultation is marked as COMPLETED
    // (in updateConsultationStatusAsConsultant), not when feedback is submitted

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
    consultation.cancelled_by = userId;
    consultation.cancelled_reason =
      normalizedReason || consultation.cancelled_reason;
    await this.userConsultationRepo.save(consultation);

    // Notify admin that a new refund request needs review
    try {
      const adminUserId = await this.resolveAdminWalletUserId().catch(
        () => null,
      );
      if (adminUserId) {
        await this.notificationService.createForUser({
          userId: adminUserId,
          senderId: userId,
          type: NotificationTypeId.REFUND_REQUESTED,
          subject: 'New Refund Request Submitted',
          message:
            'A user has submitted a refund request for a consultation. Please review it in the Pending Requests section.',
        });

        await this.emailNotificationService.sendToAdminsByTag({
          customTag: EmailCustomTags.ADMIN_REFUND_REQUEST_RECEIVED,
          role: 'ADMIN',
          variables: {
            consultation_id: consultation.id,
            refund_reason: normalizedReason,
          },
          eventName: 'consultation_refund_requested',
          entityId: `${result.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send admin refund-requested notification',
        notifErr?.stack ?? notifErr,
      );
    }

    // Delete Google Calendar event so attendees receive cancellation email
    try {
      const calendarDetails = await this.getCalendarDetailsForConsultation(
        consultation.id,
      );
      if (calendarDetails) {
        await this.googleCalendarService.deleteCalendarEventForBooking({
          consultantUserId: calendarDetails.consultantUserId,
          eventId: calendarDetails.calendarEventId,
        });
      }
    } catch (calErr: any) {
      this.logger.error(
        `Failed to delete Google Calendar event after user refund request for consultation #${consultation.id}: ${calErr?.message}`,
      );
    }

    return {
      ...result,
      status_code: this.mapRefundRequestStatusToCode(result.status),
      status_label: this.mapRefundRequestStatusToLabel(result.status),
      refund_type: normalizedRefundType,
    };
  }

  private async getRefundRequestForAdminById(
    requestId: number,
  ): Promise<RefundRequest> {
    const request = await this.refundRequestRepo.findOne({
      where: { id: requestId },
      relations: [
        'consultation_booking',
        'consultation_booking.user',
        'consultation_booking.cancelled_by_user',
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
      .leftJoinAndSelect('booking.cancelled_by_user', 'cancelled_by_user')
      .leftJoinAndSelect('booking.consultant', 'consultant_profile')
      .leftJoinAndSelect('consultant_profile.consultant', 'consultant_user')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('rr.requested_by_user', 'requested_by_user')
      .leftJoinAndSelect('rr.refunded_by_user', 'refunded_by_user')
      .orderBy('rr.requested_on', 'DESC')
      .addOrderBy('rr.created_on', 'DESC')
      .skip(skip)
      .take(safeLimit);

    // Never show RESCHEDULE-type records in the admin approval queues —
    // these are slot changes, not financial requests.
    queryBuilder.andWhere('rr.refund_type != :rescheduleType', {
      rescheduleType: ConsultationService.REFUND_TYPE_RESCHEDULE,
    });

    const statusFilters = this.resolveRefundStatusFilters(status);
    if (statusFilters?.length) {
      queryBuilder.andWhere('rr.status IN (:...statusFilters)', {
        statusFilters,
      });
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

  async approveRefundRequest(
    adminUserId: number,
    requestId: number,
    reason?: string,
  ) {
    const refundRequest = await this.getRefundRequestForAdminById(requestId);

    if (Number(refundRequest.status) !== RefundRequestStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be approved.');
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException(
        'Consultation booking was not found for this request.',
      );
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

    // Record the Stripe refund as a CREDIT transaction for audit trail.
    // Only written when Stripe actually succeeded — never on failure.
    if (paymentRefund.succeeded) {
      const txId = refundRequest.transaction_id || consultation.transaction_id;
      if (txId) {
        try {
          const originalTx = await this.transactionRepo.findOne({
            where: { id: txId },
          });
          if (originalTx) {
            const refundMarker =
              paymentRefund.stripeRefundId ?? `refund-for-tx:${txId}`;
            const existing = await this.transactionRepo.findOne({
              where: {
                payment_id: refundMarker,
                user_id: refundRequest.requested_by,
              },
            });
            if (!existing) {
              const refundTx = this.transactionRepo.create({
                user_id: refundRequest.requested_by,
                payment_id: refundMarker,
                transaction_type: TransactionType.CREDIT,
                service_type: 'CONSULTATION_REFUND',
                payment_mode: originalTx.payment_mode ?? 'online',
                payment_amount: originalTx.payment_amount,
                currency: originalTx.currency,
                time_zone: originalTx.time_zone,
              });
              await this.transactionRepo.save(refundTx);
            }
          }
        } catch (refundTxErr: any) {
          this.logger.error(
            `Failed to record refund transaction for tx #${txId}: ${refundTxErr?.message}`,
          );
        }
      }
    }

    const saved = await this.getRefundRequestForAdminById(requestId);

    // Notify the user that their refund has been approved
    try {
      const userId = refundRequest.requested_by;
      if (userId) {
        await this.notificationService.createForUser({
          userId,
          senderId: adminUserId,
          type: NotificationTypeId.REFUND_APPROVED,
          subject: 'Refund Approved',
          message:
            'Great news! Your refund request has been approved. The amount will be credited to your original payment method.',
        });

        await this.emailNotificationService.sendToUserByTag({
          userId,
          customTag: EmailCustomTags.STUDENT_REFUND_PROCESSED,
          role: 'STUDENT',
          variables: {
            refund_amount: Number(consultation.paid_amount || 0),
            currency: consultation.currency || 'USD',
          },
          eventName: 'consultation_refund_processed',
          entityId: `${refundRequest.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });

        await this.emailNotificationService.sendToAdminsByTag({
          customTag: EmailCustomTags.ADMIN_REFUND_PROCESSED,
          role: 'ADMIN',
          variables: {
            refund_amount: Number(consultation.paid_amount || 0),
            currency: consultation.currency || 'USD',
            consultation_id: consultation.id,
          },
          eventName: 'consultation_refund_processed',
          entityId: `${refundRequest.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send refund-approved notification',
        notifErr?.stack ?? notifErr,
      );
    }

    return {
      request: this.formatAdminRefundRequest(saved),
      payment_refund: paymentRefund,
    };
  }

  async denyRefundRequest(
    adminUserId: number,
    requestId: number,
    reason?: string,
  ) {
    const refundRequest = await this.getRefundRequestForAdminById(requestId);

    if (Number(refundRequest.status) !== RefundRequestStatus.PENDING) {
      throw new BadRequestException('Only pending requests can be denied.');
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException(
        'Consultation booking was not found for this request.',
      );
    }

    const normalizedReason = String(reason || '').trim();

    refundRequest.status = RefundRequestStatus.REJECTED;
    refundRequest.refunded_by = adminUserId;
    if (normalizedReason) {
      refundRequest.refund_reason = normalizedReason;
    }

    if (consultation.status === ConsultationStatus.REFUND_REQUESTED) {
      consultation.status = ConsultationStatus.ACCEPTED;
      consultation.cancelled_reason =
        normalizedReason || consultation.cancelled_reason;
      await this.userConsultationRepo.save(consultation);
    }

    await this.refundRequestRepo.save(refundRequest);

    // Notify the user that their refund was denied
    try {
      const userId = refundRequest.requested_by;
      if (userId) {
        await this.notificationService.createForUser({
          userId,
          senderId: adminUserId,
          type: NotificationTypeId.REFUND_DENIED,
          subject: 'Refund Request Declined',
          message: normalizedReason
            ? `Your refund request has been declined. Reason: ${normalizedReason}`
            : 'Your refund request has been reviewed and unfortunately could not be approved at this time.',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send refund-denied notification',
        notifErr?.stack ?? notifErr,
      );
    }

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
      throw new BadRequestException(
        'Only pending requests can be rescheduled.',
      );
    }

    const consultation = refundRequest.consultation_booking;
    if (!consultation) {
      throw new NotFoundException(
        'Consultation booking was not found for this request.',
      );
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
    const saved = await this.withdrawalRequestRepo.save(entity);

    try {
      await this.emailNotificationService.sendToAdminsByTag({
        customTag: EmailCustomTags.ADMIN_WITHDRAWAL_REQUESTED,
        role: 'ADMIN',
        variables: {
          withdrawal_amount: Number(saved.withdrawal_amount || 0),
          currency: saved.currency || 'USD',
        },
        eventName: 'withdrawal_requested',
        entityId: `${saved.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });
    } catch (emailErr) {
      this.logger.warn(
        `Failed to enqueue withdrawal-requested email for request #${saved.id}: ${emailErr?.message || emailErr}`,
      );
    }

    return saved;
  }

  async getWithdrawalHistory(userId: number) {
    await this.ensureUser(userId);
    return this.withdrawalRequestRepo.find({
      where: { requested_user_id: userId },
      order: { created_on: 'DESC' },
    });
  }

  async listAllWithdrawalRequestsForAdmin(
    query: {
      search?: string;
      status?: number;
      page?: number;
      limit?: number;
    } = {},
  ) {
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

      const savedSessions =
        await this.userConsultationRepo.save(sessionsToUpdate);
      for (const session of savedSessions) {
        await this.distributeConsultantPayoutIfEligible(session);
      }
    }
  }

  // ---------- ADMIN CONSOLE: CONSULTATION MANAGE ----------

  async listAllSessionsAdmin(
    query: {
      search?: string;
      status?: number;
      page?: number;
      limit?: number;
      startDate?: string;
      endDate?: string;
    } = {},
  ) {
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
      data: data.map((session) => ({
        ...session,
        amount: Number(session.paid_amount), // Mapping paid_amount to amount for frontend compatibility
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getSessionByIdAdmin(sessionId: number) {
    const session = await this.userConsultationRepo.findOne({
      where: { id: sessionId },
      relations: ['user', 'consultant', 'consultant.consultant', 'service'],
    });

    if (!session) {
      throw new NotFoundException('Consultation session not found');
    }

    return {
      ...session,
      amount: Number(session.paid_amount),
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
      where: { is_available: false }, // Assuming is_available means approved/active profile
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
      avgRating,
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
    if (dto.reason) {
      consultation.rescheduled_reason = dto.reason;
      consultation.cancelled_reason = dto.reason; // Backup
    }

    const saved = await this.userConsultationRepo.save(consultation);

    // Update Google Calendar event so attendees receive updated time email
    if (dto.scheduled_at) {
      try {
        const calendarDetails = await this.getCalendarDetailsForConsultation(
          saved.id,
        );
        if (calendarDetails) {
          await this.googleCalendarService.updateCalendarEventForBooking({
            consultantUserId: calendarDetails.consultantUserId,
            eventId: calendarDetails.calendarEventId,
            scheduledAt: saved.scheduled_at,
            durationMin: saved.duration_min,
            timeZone: (saved as any).time_zone ?? 'UTC',
          });
        }
      } catch (calErr: any) {
        this.logger.error(
          `Failed to update Google Calendar event after admin reschedule for consultation #${saved.id}: ${calErr?.message}`,
        );
      }
    }

    // Send notifications to user, consultant, and admin
    try {
      const consultantProfile = await this.consultantProfileRepo.findOne({
        where: { id: saved.consultant_id },
      });
      const consultantUserId = consultantProfile?.consultant_id;
      if (consultantUserId) {
        await this.notificationService.createPair({
          userId: saved.user_id,
          consultantUserId,
          type: NotificationTypeId.SESSION_RESCHEDULED,
          userSubject: 'Session Rescheduled',
          userMessage:
            'Your consultation session has been rescheduled by admin.',
          consultantSubject: 'Session Rescheduled by Admin',
          consultantMessage:
            'A consultation session has been rescheduled by admin.',
        });
      }
    } catch (notifErr) {
      this.logger.error(
        'Failed to send admin reschedule notifications',
        notifErr?.stack ?? notifErr,
      );
    }

    return saved;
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

    const sessionsAsStudent =
      await this.getConsultationSessionsByUserId(userId);

    let sessionsAsConsultant: UserConsultation[] = [];
    if (profile) {
      sessionsAsConsultant =
        (await this.getConsultationSessionsByConsultantProfileId(
          profile.id,
        )) as UserConsultation[];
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

    const commissionConfig = await this.getConsultantProfileCommissionConfig(
      profile.id,
    );
    const serviceCommissionValues = allServices
      .map((service) =>
        this.normalizeCommissionPercentage(
          service.service?.default_commision_percentage ??
            service.commision_percentage,
        ),
      )
      .filter((value): value is number => value !== null);

    const serviceCommissionPercentage =
      serviceCommissionValues[0] ??
      (await this.resolveServiceCommissionPercentage(profile.id));

    const serviceCommissionVaries =
      new Set(serviceCommissionValues.map((value) => value.toFixed(2))).size >
      1;

    const effectiveCommissionPercentage =
      this.resolveEffectiveCommissionPercentage(
        commissionConfig.commissionType,
        commissionConfig.consultantProfileCommissionPercentage,
        serviceCommissionPercentage,
      );

    return {
      ...baseProfile,
      id: profile.id,
      consultant_id: profile.consultant_id,
      commission_type: commissionConfig.commissionType,
      consultant_profile_commission_percentage:
        commissionConfig.consultantProfileCommissionPercentage,
      service_commission_percentage: serviceCommissionPercentage,
      service_commission_varies: serviceCommissionVaries,
      effective_commission_percentage: effectiveCommissionPercentage,
      commission_percentage: effectiveCommissionPercentage,
      services: allServices.map((service) => ({
        id: service.id,
        title: service.title,
        description: service.description,
        pricing:
          Number(service.pricing) ||
          Number(service.service?.default_price) ||
          0,
        currency: service.currency,
        duration_min: service.duration_min,
        buffer_min: service.buffer_min,
        service: service.service?.service,
        category: service.category?.category,
        default_commision_percentage:
          this.normalizeCommissionPercentage(
            service.service?.default_commision_percentage,
          ) ?? 0,
        commision_percentage: service.commision_percentage,
        is_active: service.is_active,
      })),
    };
  }

  // ─────────────────────────────────────────────
  // STRIPE CONNECT — consultant bank account
  // ─────────────────────────────────────────────

  async initiateStripeOnboarding(
    userId: number,
    frontendUrl: string,
  ): Promise<{ url: string; onboarding_url: string }> {
    const accountId =
      await this.stripeConnectService.createExpressAccount(userId);
    const returnUrl = `${frontendUrl}/consultant/settings?tab=payment&stripe_return=1`;
    const refreshUrl = `${frontendUrl}/consultant/settings?tab=payment&stripe_refresh=1`;
    const url = await this.stripeConnectService.generateOnboardingLink(
      accountId,
      returnUrl,
      refreshUrl,
    );
    return { url, onboarding_url: url };
  }

  async getStripeConnectStatus(userId: number) {
    return this.stripeConnectService.syncAccountStatus(userId);
  }

  async handleStripeConnectWebhook(
    rawBody: Buffer,
    signature: string,
  ): Promise<void> {
    const config = await this.configKeyRepo.findOne({
      where: { key: 'STRIPE_CONNECT_WEBHOOK_SECRET' },
    });
    const secret = String(config?.value || '').trim();
    if (!secret) {
      this.logger.warn(
        'STRIPE_CONNECT_WEBHOOK_SECRET not configured — skipping webhook verification',
      );
      return;
    }
    await this.stripeConnectService.handleWebhookEvent(
      rawBody,
      signature,
      secret,
    );
  }

  // ─────────────────────────────────────────────
  // CONSULTANT BALANCE (consultation earnings only)
  // ─────────────────────────────────────────────

  async getConsultantBalance(userId: number): Promise<{
    consultation_balance: number;
    total_earned: number;
    pending_withdrawal: number;
    paid_withdrawal: number;
  }> {
    await this.ensureUser(userId);

    // Sum all SESSION_EARNING CREDIT transactions for this user
    const earningsRows = await this.transactionRepo.query(
      `
      SELECT COALESCE(SUM(payment_amount), 0) AS total
      FROM cp.transactions
      WHERE user_id = $1
        AND service_type = 'SESSION_EARNING'
        AND transaction_type = 0
      `,
      [userId],
    );
    const totalEarned = Number(earningsRows?.[0]?.total || 0);

    // Sum pending withdrawals (PENDING + PROCESSING)
    const pendingRows = await this.withdrawalRequestRepo.query(
      `
      SELECT COALESCE(SUM(withdrawal_amount), 0) AS total
      FROM cp.withdrawal_requests
      WHERE requested_user_id = $1
        AND status IN (1, 4)
      `,
      [userId],
    );
    const pendingWithdrawal = Number(pendingRows?.[0]?.total || 0);

    // Sum paid withdrawals (APPROVED + PAID)
    const paidRows = await this.withdrawalRequestRepo.query(
      `
      SELECT COALESCE(SUM(withdrawal_amount), 0) AS total
      FROM cp.withdrawal_requests
      WHERE requested_user_id = $1
        AND status IN (2, 5)
      `,
      [userId],
    );
    const paidWithdrawal = Number(paidRows?.[0]?.total || 0);

    const availableBalance = Math.max(
      totalEarned - pendingWithdrawal - paidWithdrawal,
      0,
    );

    return {
      consultation_balance: this.roundMoney(availableBalance),
      total_earned: this.roundMoney(totalEarned),
      pending_withdrawal: this.roundMoney(pendingWithdrawal),
      paid_withdrawal: this.roundMoney(paidWithdrawal),
    };
  }

  // ─────────────────────────────────────────────
  // WITHDRAWAL REQUEST V2 — validates bank & min amount
  // ─────────────────────────────────────────────

  async createWithdrawalRequestV2(
    userId: number,
    dto: CreateWithdrawalRequestDto,
  ) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // Enforce CASE B / C bank checks
    if (user.stripe_account_status === 'not_connected') {
      throw new BadRequestException(
        'No bank account connected. Please add a bank account first.',
      );
    }
    if (user.stripe_account_status !== 'verified') {
      throw new BadRequestException(
        'Bank account verification is still underway. Please wait 24–48 hours.',
      );
    }

    const { consultation_balance } = await this.getConsultantBalance(userId);

    // Enforce minimum
    if (consultation_balance < 200) {
      throw new BadRequestException(
        `Minimum withdrawal amount is $200. Your available balance is $${consultation_balance.toFixed(2)}.`,
      );
    }

    // Prevent duplicate pending
    const existingPending = await this.withdrawalRequestRepo.findOne({
      where: { requested_user_id: userId, status: WithdrawalStatus.PENDING },
    });
    if (existingPending) {
      throw new BadRequestException(
        'You already have a pending withdrawal request. Please wait for it to be processed.',
      );
    }

    const entity = this.withdrawalRequestRepo.create({
      requested_user_id: userId,
      withdrawal_type: 1, // CONSULTATION
      status: WithdrawalStatus.PENDING,
      current_amount: consultation_balance,
      withdrawal_amount: consultation_balance, // always withdraw full balance
      currency: dto.currency || 'USD',
      timezone: dto.timezone || 'UTC',
    });
    const saved = await this.withdrawalRequestRepo.save(entity);

    // Notifications (non-fatal)
    try {
      const adminId = await this.resolveAdminWalletUserId();
      await this.notificationService.createForUser({
        userId: userId,
        senderId: adminId,
        type: NotificationTypeId.WITHDRAWAL_REQUESTED,
        subject: 'Withdrawal Request Submitted',
        message: `Your withdrawal request of $${consultation_balance.toFixed(2)} has been submitted and is pending admin review.`,
      });
    } catch (notifErr) {
      this.logger.warn(
        'Failed to send withdrawal-requested notification',
        notifErr,
      );
    }

    try {
      await this.emailNotificationService.sendToAdminsByTag({
        customTag: EmailCustomTags.ADMIN_WITHDRAWAL_REQUESTED,
        role: 'ADMIN',
        variables: {
          withdrawal_amount: Number(saved.withdrawal_amount || 0),
          currency: saved.currency || 'USD',
        },
        eventName: 'withdrawal_requested',
        entityId: `${saved.id}`,
        featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
      });
    } catch (emailErr) {
      this.logger.warn(
        `Failed to enqueue withdrawal-requested admin email for request #${saved.id}: ${emailErr?.message || emailErr}`,
      );
    }

    return saved;
  }

  // ─────────────────────────────────────────────
  // ADMIN — RELEASE PAYMENT (single)
  // ─────────────────────────────────────────────

  async adminReleasePayment(adminUserId: number, withdrawalId: number) {
    const request = await this.withdrawalRequestRepo.findOne({
      where: { id: withdrawalId },
      relations: ['requested_user'],
    });
    if (!request) throw new NotFoundException('Withdrawal request not found');

    if (request.status === WithdrawalStatus.PAID) {
      return { success: true, message: 'Already paid', withdrawal: request };
    }
    if (request.status === WithdrawalStatus.PROCESSING) {
      throw new BadRequestException('Payment already in progress');
    }
    if (
      request.status !== WithdrawalStatus.PENDING &&
      request.status !== WithdrawalStatus.APPROVED
    ) {
      throw new BadRequestException(
        `Cannot release payment with status ${request.status}`,
      );
    }

    const user = request.requested_user;
    if (!user?.stripe_account_id) {
      throw new BadRequestException(
        'Consultant has no Stripe Connect account linked',
      );
    }
    if (user.stripe_account_status !== 'verified') {
      throw new BadRequestException(
        "Consultant's bank account is not verified in Stripe",
      );
    }

    // Mark processing first (idempotency guard)
    request.status = WithdrawalStatus.PROCESSING;
    request.reviewed_by = adminUserId;
    await this.withdrawalRequestRepo.save(request);

    const currency = (request.currency || 'USD').toLowerCase();
    const amountCents = Math.round(Number(request.withdrawal_amount) * 100);
    const idempotencyKey = `withdrawal-${request.id}`;

    try {
      const transferId =
        await this.stripeConnectService.transferToConnectedAccount(
          user.stripe_account_id,
          amountCents,
          currency,
          idempotencyKey,
        );

      request.status = WithdrawalStatus.PAID;
      request.stripe_transfer_id = transferId;
      await this.withdrawalRequestRepo.save(request);

      // Create DEBIT transaction for the consultant (ledger)
      const debitTx = this.transactionRepo.create({
        payment_id: transferId,
        user_id: user.id,
        transaction_type: 1, // DEBIT
        service_type: 'SESSION_EARNING_WITHDRAWAL',
        payment_mode: 'STRIPE',
        payment_amount: request.withdrawal_amount,
        currency: request.currency || 'USD',
        time_zone: request.timezone || 'UTC',
      });
      await this.transactionRepo.save(debitTx);

      // Notification
      try {
        await this.notificationService.createForUser({
          userId: user.id,
          senderId: adminUserId,
          type: NotificationTypeId.WITHDRAWAL_PAID,
          subject: 'Payout Completed',
          message: `Your payout of $${Number(request.withdrawal_amount).toFixed(2)} has been sent to your bank account.`,
        });
      } catch {
        /* non-fatal */
      }

      try {
        await this.emailNotificationService.sendToUserByTag({
          userId: user.id,
          customTag: EmailCustomTags.CONSULTANT_WITHDRAWAL_PROCESSED,
          role: 'CONSULTANT',
          variables: {
            withdrawal_amount: Number(request.withdrawal_amount || 0),
            currency: request.currency || 'USD',
          },
          eventName: 'withdrawal_processed',
          entityId: `${request.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });

        await this.emailNotificationService.sendToAdminsByTag({
          customTag: EmailCustomTags.ADMIN_WITHDRAWAL_PROCESSED,
          role: 'ADMIN',
          variables: {
            withdrawal_amount: Number(request.withdrawal_amount || 0),
            currency: request.currency || 'USD',
            consultant_user_id: user.id,
          },
          eventName: 'withdrawal_processed',
          entityId: `${request.id}`,
          featureFlagKey: 'EMAIL_FEATURE_CONSULTATION_ENABLED',
        });
      } catch (emailErr) {
        this.logger.warn(
          `Failed to enqueue withdrawal processed emails for request #${request.id}: ${emailErr?.message || emailErr}`,
        );
      }

      return { success: true, withdrawal: request, transfer_id: transferId };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.error(
        `Stripe payout failed for withdrawal #${withdrawalId}: ${reason}`,
      );

      request.status = WithdrawalStatus.FAILED;
      request.failure_reason = reason;
      await this.withdrawalRequestRepo.save(request);

      // Notification
      try {
        await this.notificationService.createForUser({
          userId: user.id,
          senderId: adminUserId,
          type: NotificationTypeId.WITHDRAWAL_FAILED,
          subject: 'Payout Failed',
          message: `Your payout of $${Number(request.withdrawal_amount).toFixed(2)} failed: ${reason}. Please contact support.`,
        });
      } catch {
        /* non-fatal */
      }

      throw new BadRequestException(`Stripe payout failed: ${reason}`);
    }
  }

  // ─────────────────────────────────────────────
  // ADMIN — BULK RELEASE PAYMENTS
  // ─────────────────────────────────────────────

  async adminBulkReleasePayments(
    adminUserId: number,
    dto: BulkReleasePaymentDto,
  ) {
    const results: Array<{ id: number; success: boolean; message?: string }> =
      [];

    for (const id of dto.withdrawal_ids) {
      try {
        await this.adminReleasePayment(adminUserId, id);
        results.push({ id, success: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'unknown error';
        results.push({ id, success: false, message: msg });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.length - successCount;
    return { results, successCount, failCount };
  }

  // ─────────────────────────────────────────────
  // ADMIN — FINANCE STATS
  // ─────────────────────────────────────────────

  async getAdminFinanceStats() {
    // Weekly revenue: sum of consultant-paid session transactions in last 7 days
    const weeklyRows = await this.transactionRepo.query(
      `
      SELECT COALESCE(SUM(payment_amount), 0) AS total
      FROM cp.transactions
      WHERE service_type = 'USER_PAYMENT'
        AND transaction_type = 0
        AND created_on >= NOW() - INTERVAL '7 days'
      `,
    );
    const weeklyRevenue = Number(weeklyRows?.[0]?.total || 0);

    // Average rating across all completed sessions
    const ratingRows = await this.feedbackRepo.query(
      `SELECT COALESCE(AVG(rating), 0) AS avg FROM cp.consultation_feedback`,
    );
    const avgRating = Number(ratingRows?.[0]?.avg || 0);

    // Pending payouts total
    const pendingRows = await this.withdrawalRequestRepo.query(
      `SELECT COALESCE(SUM(withdrawal_amount), 0) AS total FROM cp.withdrawal_requests WHERE status IN (1, 4)`,
    );
    const pendingPayouts = Number(pendingRows?.[0]?.total || 0);

    // Total completed sessions
    const sessionRows = await this.userConsultationRepo.query(
      `SELECT COUNT(*) AS total FROM cp.user_consultations WHERE status = 6`,
    );
    const totalSessions = Number(sessionRows?.[0]?.total || 0);

    // Pending payouts count
    const pendingCountRows = await this.withdrawalRequestRepo.query(
      `SELECT COUNT(*) AS total FROM cp.withdrawal_requests WHERE status IN (1, 4)`,
    );
    const pendingPayoutsCount = Number(pendingCountRows?.[0]?.total || 0);

    return {
      weekly_revenue: this.roundMoney(weeklyRevenue),
      avg_rating: Number(avgRating.toFixed(1)),
      pending_payouts: this.roundMoney(pendingPayouts),
      pending_payouts_count: pendingPayoutsCount,
      total_sessions: totalSessions,
    };
  }

  // ─────────────────────────────────────────────
  // ADMIN — PAYMENT PAYOUTS TABLE
  // ─────────────────────────────────────────────

  async getAdminPayoutRows(
    query: {
      search?: string;
      status?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const { search, status, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    let statusFilter = '';
    const params: any[] = [];
    let paramIdx = 1;

    if (status === 'Pending') {
      statusFilter = `AND wr.status IN (1, 4)`;
    } else if (status === 'Paid') {
      statusFilter = `AND wr.status = 5`;
    }

    let searchFilter = '';
    if (search) {
      params.push(`%${search}%`);
      searchFilter = `AND (u.first_name ILIKE $${paramIdx} OR u.last_name ILIKE $${paramIdx} OR u.email ILIKE $${paramIdx})`;
      paramIdx++;
    }

    params.push(limit, skip);

    const rows = await this.withdrawalRequestRepo.query(
      `
      SELECT
        wr.id,
        wr.status,
        wr.withdrawal_amount,
        wr.current_amount,
        wr.currency,
        wr.created_on,
        wr.stripe_transfer_id,
        wr.failure_reason,
        u.id AS user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.avatar,
        u.stripe_account_status,
        cp.id AS consultant_profile_id,
        COALESCE(cp.commission_type, 'service') AS commission_type,
        COALESCE(cp.consultant_profile_commission_percentage, 20) AS commission_percentage,
        COALESCE(
          (SELECT SUM(t.payment_amount)
           FROM cp.transactions t
           WHERE t.user_id = u.id AND t.service_type = 'SESSION_EARNING' AND t.transaction_type = 0),
          0
        ) AS total_revenue
      FROM cp.withdrawal_requests wr
      JOIN cp.users u ON u.id = wr.requested_user_id
      LEFT JOIN cp.consultant_profiles cp ON cp.consultant_id = u.id
      WHERE wr.withdrawal_type = 1
        ${statusFilter}
        ${searchFilter}
      ORDER BY wr.created_on DESC
      LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
      `,
      params,
    );

    const countRows = await this.withdrawalRequestRepo.query(
      `
      SELECT COUNT(*) AS total
      FROM cp.withdrawal_requests wr
      JOIN cp.users u ON u.id = wr.requested_user_id
      WHERE wr.withdrawal_type = 1
        ${statusFilter}
        ${searchFilter}
      `,
      params.slice(0, params.length - 2),
    );
    const total = Number(countRows?.[0]?.total || 0);

    const data = rows.map((row: any) => {
      const totalRevenue = Number(row.total_revenue || 0);
      const commissionPct = Number(row.commission_percentage || 20);
      const adminCut = this.roundMoney((totalRevenue * commissionPct) / 100);
      const netPayable = this.roundMoney(totalRevenue - adminCut);

      return {
        id: Number(row.id),
        status: Number(row.status),
        withdrawal_amount: Number(row.withdrawal_amount),
        currency: row.currency || 'USD',
        created_on: row.created_on,
        stripe_transfer_id: row.stripe_transfer_id || null,
        failure_reason: row.failure_reason || null,
        consultant: {
          user_id: Number(row.user_id),
          first_name: row.first_name || '',
          last_name: row.last_name || '',
          email: row.email || '',
          avatar: row.avatar || null,
          stripe_account_status: row.stripe_account_status || 'not_connected',
          consultant_profile_id: row.consultant_profile_id
            ? Number(row.consultant_profile_id)
            : null,
        },
        total_revenue: totalRevenue,
        commission_percentage: commissionPct,
        admin_cut: adminCut,
        net_payable: netPayable,
      };
    });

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

  // ─────────────────────────────────────────────
  // ADMIN — CONSULTANT FINANCIAL HISTORY
  // ─────────────────────────────────────────────

  async getConsultantFinancialHistory(consultantUserId: number) {
    const user = await this.userRepo.findOne({
      where: { id: consultantUserId },
    });
    if (!user) throw new NotFoundException('Consultant user not found');

    const profile = await this.consultantProfileRepo.findOne({
      where: { consultant_id: consultantUserId },
    });

    // Stats
    const sessionCountRows = await this.userConsultationRepo.query(
      `SELECT COUNT(*) AS total FROM cp.user_consultations WHERE consultant_id = $1 AND status = 6`,
      [profile?.id],
    );
    const totalSessions = Number(sessionCountRows?.[0]?.total || 0);

    const ratingRows = await this.feedbackRepo.query(
      `SELECT COALESCE(AVG(rating), 0) AS avg FROM cp.consultation_feedback WHERE consultant_id = $1`,
      [profile?.id],
    );
    const avgRating = Number(Number(ratingRows?.[0]?.avg || 0).toFixed(2));

    const revenueRows = await this.transactionRepo.query(
      `SELECT COALESCE(SUM(payment_amount), 0) AS total FROM cp.transactions WHERE user_id = $1 AND service_type = 'SESSION_EARNING' AND transaction_type = 0`,
      [consultantUserId],
    );
    const totalRevenue = Number(revenueRows?.[0]?.total || 0);

    // Transactions (most recent 20)
    const transactions = await this.transactionRepo.query(
      `
      SELECT
        t.id, t.created_on, t.payment_amount, t.currency, t.payment_mode, t.payment_id,
        CASE
          WHEN t.transaction_type = 0 THEN 'CREDIT'
          ELSE 'DEBIT'
        END AS direction
      FROM cp.transactions t
      WHERE t.user_id = $1
        AND t.service_type IN ('SESSION_EARNING', 'SESSION_EARNING_WITHDRAWAL')
      ORDER BY t.created_on DESC
      LIMIT 20
      `,
      [consultantUserId],
    );

    // Withdrawal requests
    const withdrawals = await this.withdrawalRequestRepo.find({
      where: { requested_user_id: consultantUserId },
      order: { created_on: 'DESC' },
      take: 10,
    });

    // Bank account info from Stripe
    let paymentMethods: any[] = [];
    try {
      if (user.stripe_account_id && user.stripe_account_status === 'verified') {
        const status =
          await this.stripeConnectService.syncAccountStatus(consultantUserId);
        if (status.bank_account) {
          paymentMethods = [
            {
              type: 'bank_account',
              label: 'Main Bank Account',
              details: `${status.bank_account.bank_name} ···· ${status.bank_account.last4}`,
              currency: status.bank_account.currency,
            },
          ];
        }
      }
    } catch {
      /* non-fatal */
    }

    return {
      consultant: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        avatar: user.avatar,
        current_position: user.current_position,
        stripe_account_status: user.stripe_account_status || 'not_connected',
      },
      stats: {
        total_sessions: totalSessions,
        avg_rating: avgRating,
        total_revenue: this.roundMoney(totalRevenue),
      },
      transactions: transactions.map((t: any) => ({
        id: Number(t.id),
        date: t.created_on,
        amount: Number(t.payment_amount),
        currency: t.currency || 'USD',
        payment_mode: t.payment_mode || '--',
        payment_id: t.payment_id || null,
        direction: t.direction,
        status: t.direction === 'CREDIT' ? 'COMPLETED' : 'PROCESSING',
      })),
      withdrawals: withdrawals.map((w) => ({
        id: w.id,
        date: w.created_on,
        amount: Number(w.withdrawal_amount),
        currency: w.currency || 'USD',
        status: w.status,
        stripe_transfer_id: w.stripe_transfer_id || null,
      })),
      payment_methods: paymentMethods,
    };
  }
}
