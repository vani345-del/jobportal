import { NotificationTypeId } from '../entities/notification.entity';

/**
 * Generate redirect URL based on notification type and context
 */
export class NotificationRedirectUtil {
    /**
     * Generate redirect URL for consultation-related notifications
     */
    static forConsultation(
        type: NotificationTypeId,
        consultationId: number,
        userRole: 'student' | 'consultant',
    ): string {
        switch (type) {
            case NotificationTypeId.BOOKING_SUCCESS:
                return userRole === 'student'
                    ? `/consultations/${consultationId}`
                    : `/consultant/consultations/${consultationId}`;

            case NotificationTypeId.SESSION_COMPLETED:
            case NotificationTypeId.SESSION_CANCELLED:
            case NotificationTypeId.SESSION_RESCHEDULED:
                return userRole === 'student'
                    ? `/consultations/${consultationId}`
                    : `/consultant/consultations/${consultationId}`;

            case NotificationTypeId.CONSULTATION_REMINDER:
            case NotificationTypeId.CONSULTATION_STARTED:
                return userRole === 'student'
                    ? `/consultations/${consultationId}`
                    : `/consultant/consultations/${consultationId}`;

            default:
                return userRole === 'student' ? '/consultations' : '/consultant/consultations';
        }
    }

    /**
     * Generate redirect URL for refund-related notifications
     */
    static forRefund(type: NotificationTypeId, consultationId: number): string {
        switch (type) {
            case NotificationTypeId.REFUND_REQUESTED:
            case NotificationTypeId.REFUND_APPROVED:
            case NotificationTypeId.REFUND_DENIED:
                return `/consultations/${consultationId}`;

            default:
                return '/consultations';
        }
    }

    /**
     * Generate redirect URL for article/resource-related notifications
     */
    static forArticle(type: NotificationTypeId, articleId?: number): string {
        switch (type) {
            case NotificationTypeId.ARTICLE_SUBMITTED_FOR_REVIEW:
                return '/admin/resources'; // Admin view

            case NotificationTypeId.ARTICLE_APPROVED:
            case NotificationTypeId.ARTICLE_REJECTED:
                return articleId ? `/author/resources/${articleId}` : '/author/resources';

            case NotificationTypeId.RESOURCE_SUBMITTED:
                return '/admin/resources';

            default:
                return '/author/resources';
        }
    }

    /**
     * Generate redirect URL for withdrawal-related notifications
     */
    static forWithdrawal(type: NotificationTypeId, withdrawalId?: number): string {
        switch (type) {
            case NotificationTypeId.WITHDRAWAL_REQUESTED:
                return '/admin/withdrawals'; // Admin view

            case NotificationTypeId.WITHDRAWAL_APPROVED:
            case NotificationTypeId.WITHDRAWAL_PAID:
            case NotificationTypeId.WITHDRAWAL_FAILED:
                return '/consultant/wallet';

            case NotificationTypeId.BANK_VERIFIED:
                return '/consultant/wallet';

            default:
                return '/consultant/wallet';
        }
    }

    /**
     * Generate redirect URL for referral-related notifications
     */
    static forReferral(type: NotificationTypeId): string {
        switch (type) {
            case NotificationTypeId.REFERRAL_REQUEST_SUBMITTED:
                return '/admin/referrals';

            default:
                return '/referrals';
        }
    }

    /**
     * Generate redirect URL for subscription/plan-related notifications
     */
    static forSubscription(type: NotificationTypeId): string {
        switch (type) {
            case NotificationTypeId.PLAN_EXPIRY_REMINDER:
                return '/subscriptions';

            default:
                return '/profile';
        }
    }

    /**
     * Generate redirect URL for consultant profile notifications
     */
    static forConsultantProfile(type: NotificationTypeId): string {
        switch (type) {
            case NotificationTypeId.CONSULTANT_PROFILE_APPROVED:
                return '/consultant/profile';

            default:
                return '/consultant/profile';
        }
    }

    /**
     * Generate redirect URL for daily summary
     */
    static forDailySummary(): string {
        return '/dashboard';
    }

    /**
     * Generate redirect URL for resume-related notifications
     */
    static forResume(type: NotificationTypeId, resumeId?: number): string {
        switch (type) {
            case NotificationTypeId.RESUME_DOWNLOADED:
                return resumeId ? `/resume-builder/editor/${resumeId}` : '/resume-builder/directory';

            case NotificationTypeId.RESUME_ATS_CHECK_COMPLETED:
                return resumeId ? `/ats-check/report/${resumeId}` : '/ats-check';

            case NotificationTypeId.RESUME_JOB_MATCH_COMPLETED:
                return '/job-match/history';

            case NotificationTypeId.RESUME_TAILORED_COMPLETED:
                return resumeId ? `/resume-builder/editor/${resumeId}` : '/resume-builder/directory';

            default:
                return '/resume-builder/directory';
        }
    }

    /**
     * Main method to generate redirect URL based on notification type and context
     */
    static generate(params: {
        type: NotificationTypeId;
        consultationId?: number;
        articleId?: number;
        withdrawalId?: number;
        resumeId?: number;
        userRole?: 'student' | 'consultant' | 'admin';
    }): string | null {
        const { type, consultationId, articleId, withdrawalId, resumeId, userRole } = params;

        // Consultation-related
        if (
            [
                NotificationTypeId.BOOKING_SUCCESS,
                NotificationTypeId.SESSION_COMPLETED,
                NotificationTypeId.SESSION_CANCELLED,
                NotificationTypeId.SESSION_RESCHEDULED,
                NotificationTypeId.CONSULTATION_REMINDER,
                NotificationTypeId.CONSULTATION_STARTED,
            ].includes(type)
        ) {
            if (consultationId && userRole && userRole !== 'admin') {
                return this.forConsultation(type, consultationId, userRole);
            }
        }

        // Refund-related
        if (
            [
                NotificationTypeId.REFUND_REQUESTED,
                NotificationTypeId.REFUND_APPROVED,
                NotificationTypeId.REFUND_DENIED,
            ].includes(type)
        ) {
            if (consultationId) {
                return this.forRefund(type, consultationId);
            }
        }

        // Article-related
        if (
            [
                NotificationTypeId.ARTICLE_SUBMITTED_FOR_REVIEW,
                NotificationTypeId.ARTICLE_APPROVED,
                NotificationTypeId.ARTICLE_REJECTED,
                NotificationTypeId.RESOURCE_SUBMITTED,
            ].includes(type)
        ) {
            return this.forArticle(type, articleId);
        }

        // Withdrawal-related
        if (
            [
                NotificationTypeId.WITHDRAWAL_REQUESTED,
                NotificationTypeId.WITHDRAWAL_APPROVED,
                NotificationTypeId.WITHDRAWAL_PAID,
                NotificationTypeId.WITHDRAWAL_FAILED,
                NotificationTypeId.BANK_VERIFIED,
            ].includes(type)
        ) {
            return this.forWithdrawal(type, withdrawalId);
        }

        // Referral-related
        if (type === NotificationTypeId.REFERRAL_REQUEST_SUBMITTED) {
            return this.forReferral(type);
        }

        // Subscription-related
        if (type === NotificationTypeId.PLAN_EXPIRY_REMINDER) {
            return this.forSubscription(type);
        }

        // Consultant profile
        if (type === NotificationTypeId.CONSULTANT_PROFILE_APPROVED) {
            return this.forConsultantProfile(type);
        }

        // Daily summary
        if (type === NotificationTypeId.DAILY_SUMMARY) {
            return this.forDailySummary();
        }

        // Resume-related
        if (
            [
                NotificationTypeId.RESUME_DOWNLOADED,
                NotificationTypeId.RESUME_ATS_CHECK_COMPLETED,
                NotificationTypeId.RESUME_JOB_MATCH_COMPLETED,
                NotificationTypeId.RESUME_TAILORED_COMPLETED,
            ].includes(type)
        ) {
            return this.forResume(type, resumeId);
        }

        // No redirect for unknown types
        return null;
    }
}
