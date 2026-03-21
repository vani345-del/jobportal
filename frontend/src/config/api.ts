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
} as const;
