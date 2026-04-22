import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Referral, ReferralStatus, ReferralStatusLabel } from '../users/entities/referral.entity';
import { User } from '../users/entities/user.entity';
import { NotificationService } from '../notifications/notification.service';
import { NotificationTypeId } from '../notifications/entities/notification.entity';
import { EmailNotificationService } from '../email/email-notification.service';
import { EmailCustomTags } from '../email/email-custom-tags';
import {
    ReferralRequest,
    ReferralRequestStatus,
} from './entities/referral-request.entity';
import { CreateReferralRequestDto } from './dto/create-referral-request.dto';
import { ReferralRequestAdminQueryDto } from './dto/referral-request-admin-query.dto';
import { UpdateReferralRequestDto } from './dto/update-referral-request.dto';

type ReferralRequestListMeta = {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
};

@Injectable()
export class ReferralsService {
    private readonly logger = new Logger(ReferralsService.name);

    constructor(
        @InjectRepository(Referral)
        private referralRepo: Repository<Referral>,
        @InjectRepository(User)
        private userRepo: Repository<User>,
        @InjectRepository(ReferralRequest)
        private referralRequestRepo: Repository<ReferralRequest>,
        private readonly notificationService: NotificationService,
        private readonly emailNotificationService: EmailNotificationService,
    ) {}

    private normalizeNullableString(value: unknown): string | null {
        if (typeof value !== 'string') {
            return null;
        }

        const normalized = value.trim();
        return normalized ? normalized : null;
    }

    private toNullableNumericString(value: unknown): string | null {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) {
            return null;
        }

        return parsed.toString();
    }

    private normalizeStatus(value: unknown): ReferralRequestStatus {
        const normalized = String(value || '').trim().toLowerCase();
        if (normalized === ReferralRequestStatus.ELIGIBLE) {
            return ReferralRequestStatus.ELIGIBLE;
        }
        if (normalized === ReferralRequestStatus.SHORTLISTED) {
            return ReferralRequestStatus.SHORTLISTED;
        }
        if (normalized === ReferralRequestStatus.PLACED) {
            return ReferralRequestStatus.PLACED;
        }
        if (normalized === ReferralRequestStatus.REJECTED) {
            return ReferralRequestStatus.REJECTED;
        }

        return ReferralRequestStatus.PENDING;
    }

    private mapReferralRequestRecord(request: ReferralRequest) {
        const userName = [request.user?.first_name, request.user?.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();

        return {
            id: request.id,
            user_id: request.user_id,
            name: request.name || userName || null,
            email: request.email || request.user?.email || null,
            mobile_no: request.mobile_no,
            city: request.city,
            state: request.state,
            country: request.country,
            appling_position: request.appling_position,
            target_companies: request.target_companies,
            job_link: request.job_link,
            linkedin_url: request.linkedin_url,
            git_hub_url: request.git_hub_url,
            resume: request.resume,
            skills: request.skills || [],
            extra_details: request.extra_details,
            currently_working: request.currently_working,
            current_company: request.current_company,
            current_role_name: request.current_role_name,
            current_salary:
                request.current_salary != null ? Number(request.current_salary) : null,
            y_refer: request.y_refer,
            terms_aggree: request.terms_aggree,
            previously_applied: request.previously_applied,
            notice_period: request.notice_period,
            is_placed: request.is_placed,
            placed_company: request.placed_company,
            placed_salary:
                request.placed_salary != null ? Number(request.placed_salary) : null,
            refered_by: request.refered_by,
            handled_by: request.handled_by,
            expected_salary:
                request.expected_salary != null ? Number(request.expected_salary) : null,
            commission_percentage:
                request.commission_percentage != null ? Number(request.commission_percentage) : null,
            commission_amount:
                request.commission_amount != null ? Number(request.commission_amount) : null,
            rejection_reason: request.rejection_reason,
            referral_attempt_number: request.referral_attempt_number || 1,
            status: this.normalizeStatus(request.status),
            created_at: request.created_at,
            updated_at: request.updated_at,
            user: request.user
                ? {
                        id: request.user.id,
                        first_name: request.user.first_name,
                        last_name: request.user.last_name,
                        email: request.user.email,
                    }
                : null,
        };
    }

    private isTransitionAllowed(
        currentStatus: ReferralRequestStatus,
        nextStatus: ReferralRequestStatus,
    ): boolean {
        if (currentStatus === nextStatus) {
            return true;
        }

        // Rejected and Placed are terminal states
        if (currentStatus === ReferralRequestStatus.REJECTED || currentStatus === ReferralRequestStatus.PLACED) {
            return false;
        }

        // From Shortlisted, can only go to Placed or Rejected
        if (currentStatus === ReferralRequestStatus.SHORTLISTED) {
            return nextStatus === ReferralRequestStatus.PLACED || nextStatus === ReferralRequestStatus.REJECTED;
        }

        // From Eligible, can go to Shortlisted or Rejected
        if (currentStatus === ReferralRequestStatus.ELIGIBLE) {
            return (
                nextStatus === ReferralRequestStatus.SHORTLISTED ||
                nextStatus === ReferralRequestStatus.REJECTED
            );
        }

        // From Pending, can go to Eligible, Shortlisted, or Rejected
        return (
            nextStatus === ReferralRequestStatus.ELIGIBLE ||
            nextStatus === ReferralRequestStatus.SHORTLISTED ||
            nextStatus === ReferralRequestStatus.REJECTED
        );
    }

    private async getAdminRecipientIds(): Promise<number[]> {
        const rows: Array<{ id: number | string }> = await this.userRepo
            .createQueryBuilder('user')
            .innerJoin('user.role', 'role')
            .select('DISTINCT user.id', 'id')
            .where('LOWER(role.name) IN (:...roleNames)', {
                roleNames: ['admin', 'super admin', 'super_admin'],
            })
            .getRawMany();

        return rows
            .map((row) => Number(row.id))
            .filter((id) => Number.isFinite(id) && id > 0);
    }

    private async notifyAdminsReferralRequestSubmitted(
        request: Pick<ReferralRequest, 'name' | 'appling_position'>,
        sender: Pick<User, 'id' | 'first_name' | 'last_name' | 'email'>,
    ): Promise<void> {
        try {
            const adminRecipientIds = await this.getAdminRecipientIds();
            if (adminRecipientIds.length === 0) {
                return;
            }

            const senderName = [sender.first_name, sender.last_name]
                .filter(Boolean)
                .join(' ')
                .trim();
            const candidateName = request.name?.trim() || senderName || sender.email || 'A user';
            const requestedRole = request.appling_position?.trim() || 'an open role';

            await Promise.all(
                adminRecipientIds.map((adminUserId) =>
                    this.notificationService.createForUser({
                        userId: adminUserId,
                        senderId: sender.id,
                        type: NotificationTypeId.REFERRAL_REQUEST_SUBMITTED,
                        subject: 'New referral request submitted',
                        message: `${candidateName} submitted a referral request for ${requestedRole}.`,
                    }),
                ),
            );

            await this.emailNotificationService.sendToAdminsByTag({
                customTag: EmailCustomTags.ADMIN_REFERRAL_REQUEST_SUBMITTED,
                role: 'ADMIN',
                variables: {
                    candidate_name: candidateName,
                    requested_role: requestedRole,
                    sender_email: sender.email || '',
                },
                eventName: 'referral_request_submitted',
                entityId: `${(request as any).id || ''}`,
                featureFlagKey: 'EMAIL_FEATURE_REFERRALS_ENABLED',
            });
        } catch (error) {
            this.logger.error(
                'Failed to notify admins about referral request submission',
                error?.stack ?? error,
            );
        }
    }

    async getReferralLink(userId: number) {
        let user = await this.userRepo.findOne({
            where: { id: userId },
        });

        if (!user) throw new NotFoundException('User not found');

        if (!user.referral_code) {
            user.referral_code =
                'REF-' + Math.random().toString(36).substring(2, 8).toUpperCase() + '-' + userId;
            user = await this.userRepo.save(user);
            console.log(
                '[Referral] Generated new referral code:',
                user.referral_code,
                'for user:',
                userId,
            );
        }

        const result = {
            code: user.referral_code,
            link: `${process.env.FRONTEND_URL || 'https://careerpanda.com'}/register?ref=${user.referral_code}`,
        };
        console.log('[Referral] Returning link data:', JSON.stringify(result));
        return result;
    }

    async getAnalytics(userId: number) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        const referrals = await this.referralRepo.find({ where: { referrer_id: userId } });

        // UI "Active Referrals" should reflect referred users tracked in cp.referrals
        // (both trialing and subscribed, excluding explicitly inactive entries).
        const activeReferrals = referrals.filter(
            (r) => r.status !== ReferralStatus.INACTIVE,
        ).length;
        const subscribedReferrals = referrals.filter(
            (r) => r.status === ReferralStatus.ACTIVE,
        ).length;

        // Use referral_click_count from users table instead of referral_clicks table
        const clicks = user.referral_click_count || 0;

        // Conversion Rate = (Active Referrals / Total Clicks) × 100
        // Conversion uses subscribed referrals only.
        const conversionRate = clicks > 0 ? (subscribedReferrals / clicks) * 100 : 0;
        const bonusTierProgress = activeReferrals % 50;
        const nextBonusAt = 50 - bonusTierProgress;

        return {
            totalEarnings: Number(user.commission_balance) || 0,
            activeReferrals,
            conversionRate: Number(conversionRate.toFixed(1)),
            bonusTierProgress,
            nextBonusAt,
            totalClicks: clicks,
        };
    }

    async getHistory(userId: number) {
        const referrals = await this.referralRepo.find({
            where: { referrer_id: userId },
            relations: ['referred_user'],
            order: { created_on: 'DESC' },
        });

        // Map status enum to string labels for frontend
        return referrals.map((ref) => ({
            ...ref,
            status: ReferralStatusLabel[ref.status] || 'unknown',
            commission_amount: Number(ref.commission_amount) || 0,
            subscription_id: ref.subscription_id ?? null,
        }));
    }

    async createReferralRequest(
        clerkUserId: string,
        dto: CreateReferralRequestDto,
    ) {
        const user = await this.userRepo.findOne({
            where: { clerk_user_id: clerkUserId },
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }

        if (!dto.terms_aggree) {
            throw new BadRequestException('Please agree to terms before submitting.');
        }

        const payload = this.referralRequestRepo.create({
            user_id: user.id,
            name: this.normalizeNullableString(dto.name),
            email: this.normalizeNullableString(dto.email),
            mobile_no: this.normalizeNullableString(dto.mobile_no),
            city: this.normalizeNullableString(dto.city),
            state: this.normalizeNullableString(dto.state),
            country: this.normalizeNullableString(dto.country),
            appling_position: this.normalizeNullableString(dto.appling_position),
            target_companies: this.normalizeNullableString(dto.target_companies),
            job_link: this.normalizeNullableString(dto.job_link),
            linkedin_url: this.normalizeNullableString(dto.linkedin_url),
            git_hub_url: this.normalizeNullableString(dto.git_hub_url),
            resume: this.normalizeNullableString(dto.resume),
            skills: (dto.skills || []).filter((item) => String(item || '').trim().length > 0),
            extra_details: this.normalizeNullableString(dto.extra_details),
            currently_working: dto.currently_working ?? null,
            current_company: this.normalizeNullableString(dto.current_company),
            current_role_name: this.normalizeNullableString(dto.current_role_name),
            current_salary: this.toNullableNumericString(dto.current_salary),
            y_refer: this.normalizeNullableString(dto.y_refer),
            terms_aggree: dto.terms_aggree,
            previously_applied: dto.previously_applied ?? null,
            notice_period:
                Number.isFinite(dto.notice_period) && dto.notice_period != null
                    ? dto.notice_period
                    : null,
            expected_salary: this.toNullableNumericString(dto.expected_salary),
            status: ReferralRequestStatus.PENDING,
        });

        const savedRequest = await this.referralRequestRepo.save(payload);
        await this.notifyAdminsReferralRequestSubmitted(savedRequest, user);

        await this.emailNotificationService.sendToUserByTag({
            userId: user.id,
            customTag: EmailCustomTags.STUDENT_REFERRAL_REQUEST_RECEIVED,
            role: 'STUDENT',
            variables: {
                requested_role: savedRequest.appling_position || '',
            },
            eventName: 'referral_request_submitted',
            entityId: `${savedRequest.id}`,
            featureFlagKey: 'EMAIL_FEATURE_REFERRALS_ENABLED',
        });

        return {
            success: true,
            message: 'Referral request submitted successfully.',
            data: {
                id: savedRequest.id,
                status: this.normalizeStatus(savedRequest.status),
                created_at: savedRequest.created_at,
            },
        };
    }

    async getAdminReferralRequests(query: ReferralRequestAdminQueryDto): Promise<{
        success: boolean;
        data: Array<ReturnType<ReferralsService['mapReferralRequestRecord']>>;
        meta: ReferralRequestListMeta;
    }> {
        const page = Math.max(1, Number(query.page || 1));
        const limit = Math.min(100, Math.max(1, Number(query.limit || 10)));
        const search = this.normalizeNullableString(query.search);
        const status = query.status ? this.normalizeStatus(query.status) : null;

        const requestQueryBuilder = this.referralRequestRepo
            .createQueryBuilder('request')
            .leftJoinAndSelect('request.user', 'user')
            .orderBy('request.created_at', 'DESC')
            .skip((page - 1) * limit)
            .take(limit);

        if (status) {
            requestQueryBuilder.andWhere(
                'LOWER(COALESCE(request.status, :fallbackStatus)) = :status',
                {
                    fallbackStatus: ReferralRequestStatus.PENDING,
                    status,
                },
            );
        }

        if (search) {
            requestQueryBuilder.andWhere(
                `(
                    COALESCE(request.name, '') ILIKE :search
                    OR COALESCE(request.email, '') ILIKE :search
                    OR COALESCE(request.mobile_no, '') ILIKE :search
                    OR COALESCE(request.appling_position, '') ILIKE :search
                    OR COALESCE(request.target_companies, '') ILIKE :search
                    OR COALESCE(user.first_name, '') ILIKE :search
                    OR COALESCE(user.last_name, '') ILIKE :search
                    OR COALESCE(user.email, '') ILIKE :search
                )`,
                { search: `%${search}%` },
            );
        }

        const [requests, total] = await requestQueryBuilder.getManyAndCount();
        const totalPages = Math.max(1, Math.ceil(total / limit));

        return {
            success: true,
            data: requests.map((request) => this.mapReferralRequestRecord(request)),
            meta: {
                page,
                limit,
                total,
                totalPages,
            },
        };
    }

    async updateReferralRequestByAdmin(
        id: number,
        dto: UpdateReferralRequestDto,
        handledBy: string,
    ) {
        const request = await this.referralRequestRepo.findOne({
            where: { id },
            relations: ['user'],
        });

        if (!request) {
            throw new NotFoundException('Referral request not found.');
        }

        const currentStatus = this.normalizeStatus(request.status);
        const nextStatus = dto.status ? this.normalizeStatus(dto.status) : currentStatus;

        if (dto.status && !this.isTransitionAllowed(currentStatus, nextStatus)) {
            throw new BadRequestException(
                `Invalid status transition from ${currentStatus} to ${nextStatus}.`,
            );
        }

        request.status = nextStatus;

        if (dto.placed_company !== undefined) {
            request.placed_company = this.normalizeNullableString(dto.placed_company);
        }

        if (dto.refered_by !== undefined) {
            request.refered_by = this.normalizeNullableString(dto.refered_by);
        }

        if (dto.placed_salary !== undefined) {
            request.placed_salary = this.toNullableNumericString(dto.placed_salary);
        }

        if (dto.is_placed !== undefined) {
            request.is_placed = dto.is_placed;
        } else if (nextStatus === ReferralRequestStatus.PLACED) {
            request.is_placed = true;
        }

        if (dto.commission_percentage !== undefined) {
            request.commission_percentage = this.toNullableNumericString(dto.commission_percentage);
        }

        if (dto.commission_amount !== undefined) {
            request.commission_amount = this.toNullableNumericString(dto.commission_amount);
        }

        if (dto.rejection_reason !== undefined) {
            request.rejection_reason = this.normalizeNullableString(dto.rejection_reason);
        }

        if (dto.referral_attempt_number !== undefined) {
            request.referral_attempt_number = dto.referral_attempt_number;
        }

        request.handled_by =
            this.normalizeNullableString(dto.handled_by) ||
            this.normalizeNullableString(handledBy);

        const savedRequest = await this.referralRequestRepo.save(request);

        return {
            success: true,
            message: 'Referral request updated successfully.',
            data: this.mapReferralRequestRecord(savedRequest),
        };
    }

    async retryReferralRequest(
        id: number,
        handledBy: string,
    ) {
        const request = await this.referralRequestRepo.findOne({
            where: { id },
            relations: ['user'],
        });

        if (!request) {
            throw new NotFoundException('Referral request not found.');
        }

        const currentStatus = this.normalizeStatus(request.status);

        // Only allow retry from rejected or placed status
        if (currentStatus !== ReferralRequestStatus.REJECTED && currentStatus !== ReferralRequestStatus.PLACED) {
            throw new BadRequestException(
                'Can only retry referrals that are rejected or placed.',
            );
        }

        // Reset to pending and increment attempt number
        request.status = ReferralRequestStatus.PENDING;
        request.referral_attempt_number = (request.referral_attempt_number || 1) + 1;
        
        // Clear shortlisting and placement details for fresh start
        request.placed_company = null;
        request.refered_by = null;
        request.placed_salary = null;
        request.is_placed = false;
        request.commission_percentage = null;
        request.commission_amount = null;
        request.rejection_reason = null;
        
        request.handled_by = this.normalizeNullableString(handledBy);

        const savedRequest = await this.referralRequestRepo.save(request);

        return {
            success: true,
            message: `Referral request reset to pending. This is attempt #${savedRequest.referral_attempt_number}.`,
            data: this.mapReferralRequestRecord(savedRequest),
        };
    }

    // Referral click tracking removed - using referral_click_count in users table instead
    // Click count is incremented when user successfully completes registration (in createReferralAttribution)
    async trackClick(refCode: string, ip: string, userAgent: string) {
        void refCode;
        void ip;
        void userAgent;
        // This endpoint is deprecated - cp.referral_clicks table has been removed
        // Click tracking now happens automatically during user registration
        return {
            success: true,
            message: 'Click tracking deprecated - handled during registration',
        };
    }
}
