export interface UsageStatsDto {
    resumes: {
        current: number;
        max: number;
    };
    coverLetters: {
        current: number;
        max: number;
    };
    atsRuns: {
        current: number;
        max: number;
    };
    jobMatches: {
        current: number;
        max: number;
    };
    jobApplies: {
        current: number;
        max: number;
    };
    planName: string;
    planDurationDays: number;
    startDate: Date;
    endDate: Date | null;  // Allow null for subscriptions without end date
}

export interface SubscriptionLimitCheckDto {
    allowed: boolean;
    message?: string;
    current?: number;
    max?: number;
    planName?: string;
}