export interface UsageStatsDto {
    resumes: {
        current: number;
        max: number;
        remaining: number;
    };
    coverLetters: {
        current: number;
        max: number;
        remaining: number;
    };
    atsRuns: {
        current: number;
        max: number;
        remaining: number;
    };
    jobMatches: {
        current: number;
        max: number;
        remaining: number;
    };
    jobApplies: {
        current: number;
        max: number;
        remaining: number;
    };
    jobTailor: {
        current: number;
        max: number;
        remaining: number;
    };
    resumesBuild: {
        current: number;
        max: number;
        remaining: number;
    };
    planName: string;
    planDurationDays: number;
    startDate: Date | null;
    endDate: Date | null;
    subscriptions: Array<{
        id: number;
        planName: string;
        isAddon: boolean;
        isTrial: boolean;
        startDate: Date;
        endDate: Date | null;
        price: number;
        expiringSoon: boolean; // TASK 17.4: Flag for subscriptions ending within 7 days
    }>;
    totalMonthlyCost: number;
    isTrialActive: boolean;
    daysRemaining: number;
    trialEndDate: Date | null;
}

export interface SubscriptionLimitCheckDto {
    allowed: boolean;
    message?: string;
    current?: number;
    max?: number;
    planName?: string;
}