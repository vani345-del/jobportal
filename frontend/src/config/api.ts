/**
 * API Configuration
 * Centralized API URL configuration using environment variables
 */

// Get the base API URL from environment variable, fallback to localhost for development
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

// API endpoint helpers
export const getApiUrl = (path: string): string => {
    // Ensure path starts with /
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE_URL}${normalizedPath}`;
};

// Common API endpoints
export const API_ENDPOINTS = {
    users: {
        me: '/api/users/me',
    },
    profile: {
        base: '/api/profile',
        experiences: '/api/profile/experiences',
        educations: '/api/profile/educations',
        certifications: '/api/profile/certifications',
        projects: '/api/profile/projects',
        publications: '/api/profile/publications',
        skills: '/api/profile/skills',
        skillsList: '/api/profile/skills/list',
        skillsSearch: '/api/profile/skills/search',
        masterDegrees: '/api/profile/master/degrees',
        masterFieldsOfStudy: '/api/profile/master/fields-of-study',
        about: '/api/profile/about',
        masterIndustries: '/api/profile/master/industries',
        masterJobRolesSearch: '/api/profile/master/job-roles/search',
    },
    companies: {
        all: '/api/companies',
        featured: '/api/companies/featured',
        search: '/api/companies/search',
        industries: '/api/companies/industries/list',
        byIndustry: '/api/companies/industry',
        statistics: '/api/companies/statistics',
        details: '/api/companies',
        jobRolesSearch: '/api/companies/job-roles/search',
        suggestNames: '/api/companies/suggest/names',
        suggestLocations: '/api/companies/suggest/locations',
        suggestJobTitles: '/api/companies/suggest/job-titles',
        jobFunctions: '/api/companies/filter-options/job-functions',
        filterIndustries: '/api/companies/filter-options/industries',
    },
    jobs: {
        all: '/api/jobs',
        recent: '/api/jobs/recent',
        statistics: '/api/jobs/statistics',
        fetchNow: '/api/jobs/fetch-now',
        fetchStatus: '/api/jobs/fetch-status',
    },
    admin: {
        consultantData: '/api/admin/consultant-data',
        consultationServices: '/api/admin/consultation-services',
        consultationServiceById: '/api/admin/consultation-services/:id',
        serviceCategories: '/api/admin/service-categories',
        inviteConsultant: '/api/admin/invite-consultant',
        consultantCommission: '/api/admin/consultants/:id/commission',
        consultantCommissionHistory: '/api/admin/consultants/:id/commission-history',
        consultantAvailability: '/api/admin/consultants/:id/availability',
        consultantApplications: '/api/admin/consultant-applications',
        consultantApplicationApprove: '/api/admin/consultant-applications/:id/approve',
        consultantApplicationReject: '/api/admin/consultant-applications/:id/reject',
        consultantApplicationNotes: '/api/admin/consultant-applications/:id/notes',
        articleReviewQueue: '/api/admin/articles',
        articleReviewDetail: '/api/admin/articles/:id',
        articleReviewApprove: '/api/admin/articles/:id/approve',
        articleReviewReject: '/api/admin/articles/:id/reject',
    },
    consultations: {
        categories: '/api/consultations/categories',
        consultants: '/api/consultations/consultants',
        userSessions: '/api/consultations/user/sessions',
        userReschedule: '/api/consultations/user/reschedule',
        userRequestRefund: '/api/consultations/user/request-refund',
        consultantProfile: '/api/consultations/consultant/profile',
        consultantSessions: '/api/consultations/consultant/sessions',
        popularServices: '/api/consultations/popular-services',
        masterServices: '/api/consultations/master-services',
        masterServiceDetails: '/api/consultations/master-services/:id',
        consultantsForService: '/api/consultations/services/:serviceId/consultants',
        createMasterService: '/api/consultations/admin/services',
        updateMasterService: '/api/consultations/admin/services/:id',
        deleteMasterService: '/api/consultations/admin/services/:id',
        consultantServices: '/api/consultations/consultant/services',
        adminEnrolledConsultants: '/api/consultations/admin/services/:serviceId/enrolled-consultants',
        updateConsultantServiceStatus: '/api/consultations/admin/consultant-services/:id/status',
        deleteConsultantService: '/api/consultations/admin/consultant-services/:id',
        createCategory: '/api/consultations/admin/categories',
        withdrawals: '/api/consultations/consultant/withdrawals',
        createWithdrawal: '/api/consultations/withdrawals',
        adminWithdrawals: '/api/consultations/admin/withdrawals',
        updateWithdrawalStatus: '/api/consultations/admin/withdrawals/:id',
        adminSessions: '/api/consultations/admin/sessions',
        adminRefundRequests: '/api/consultations/admin/refund-requests',
        adminRefundApprove: '/api/consultations/admin/refund/approve',
        adminRefundDeny: '/api/consultations/admin/refund/deny',
        adminRefundReschedule: '/api/consultations/admin/refund/reschedule',
        adminStats: '/api/consultations/admin/stats',
        adminUserSessions: '/api/consultations/admin/users/:id/sessions',
        adminUserProfile: '/api/consultations/admin/users/:id/profile',
        adminFeedbacks: '/api/consultations/admin/feedbacks',
        adminFeedbackRespond: '/api/consultations/admin/feedbacks/:id/respond',
    },
    googleCalendar: {
        adminStatus: '/api/google-calendar/admin/status',
        adminConnectUrl: '/api/google-calendar/admin/connect-url',
        adminDisconnect: '/api/google-calendar/admin/disconnect',
    },
    notifications: {
        list: '/api/notifications',
        unreadCount: '/api/notifications/unread-count',
        markRead: '/api/notifications/:id/read',
        markAllRead: '/api/notifications/mark-all-read',
    },
} as const;
