import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';

import api from '../../config/axios';
import { API_ENDPOINTS } from '../../config/api';

export interface Company {
    id: number;
    company_name: string;
    logo_url: string;
    industry: string;
    company_type: string;
    about_company: string;
    website: string;
    career_page: string;
    company_size: number;
    featured: boolean;
    job_count?: number;
    job_categories?: { name: string; count: number }[];
    created_on: Date;
    image_urls?: string[];
}

export interface CompanyReview {
    id: number;
    user_id: number;
    company_id: number;
    review_title: string;
    employment_status: string;
    overall_rating: number;
    pros: string;
    cons: string;
    created_on: string;
    // Add other fields as needed for display
    rating_culture?: number;
    rating_compensation_benefits?: number;
    rating_work_life_balance?: number;
    rating_management?: number;
    rating_career_growth?: number;
    rating_job_security?: number;
    diversity_inclusion?: number;
    recommend_company?: number;
    is_anonymous?: boolean;
    job_title?: string;
    tenure?: string;
    work_location?: string;
    helpful_count?: number;
    comment_count?: number;
    report_count?: number;
}

export interface CompaniesState {
    companies: Company[];
    featuredCompanies: Company[];
    selectedCompany: Company | null;
    companyJobs: any[];
    companyReviews: CompanyReview[];
    companySalaries: {
        topPayingRoles: any[];
        allRoles: any[];
        userSubmitted: any[];
    };
    companyBenefits: {
        submissions: any[];
        summary: {
            averageRating: number;
            totalSubmissions: number;
            benefits: Record<string, { yes: number; no: number; notSure: number; total: number }>;
        } | null;
    };
    industries: string[];
    statistics: {
        totalCompanies: number;
        industryCount: number;
        averageJobsPerCompany: number;
        topIndustries: Array<{ industry: string; count: number }>;
    } | null;
    pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    searchQuery: string;
    selectedIndustry: string | null;
    sortBy: 'name' | 'recent' | 'hiring';
    locationQuery: string;
    jobTitleQuery: string;
    selectedJobFunctions: string[];
    isFollowingCompany: boolean;
}

const initialState: CompaniesState = {
    companies: [],
    featuredCompanies: [],
    selectedCompany: null,
    companyJobs: [],
    companyReviews: [],
    companySalaries: {
        topPayingRoles: [],
        allRoles: [],
        userSubmitted: [],
    },
    companyBenefits: { submissions: [], summary: null },
    industries: [],
    statistics: null,
    pagination: {
        page: 1,
        limit: 12,
        total: 0,
        pages: 0,
    },
    status: 'idle',
    error: null,
    searchQuery: '',
    selectedIndustry: null,
    sortBy: 'recent',
    locationQuery: '',
    jobTitleQuery: '',
    selectedJobFunctions: [],
    isFollowingCompany: false,
};

// Async Thunks

/**
 * Fetch all companies with pagination and filters
 */
export const fetchCompanies = createAsyncThunk(
    'companies/fetchCompanies',
    async (
        params: {
            page?: number;
            limit?: number;
            searchQuery?: string;
            industry?: string;
            featured?: boolean;
            sortBy?: 'name' | 'recent' | 'hiring';
            location?: string;
            jobTitle?: string;
            jobDomains?: string[];
        } = {},
        { rejectWithValue, getState }
    ) => {
        try {
            const state = getState() as any;
            const userId = state.user?.profile?.id;

            const queryParams = new URLSearchParams();
            if (params.page) queryParams.append('page', params.page.toString());
            if (params.limit) queryParams.append('limit', params.limit.toString());
            if (params.searchQuery) queryParams.append('search', params.searchQuery);
            if (params.industry) queryParams.append('industry', params.industry);
            if (params.featured !== undefined) queryParams.append('featured', params.featured.toString());
            if (params.sortBy) queryParams.append('sortBy', params.sortBy);
            if (params.location) queryParams.append('location', params.location);
            if (params.jobTitle) queryParams.append('jobTitle', params.jobTitle);
            if (params.jobDomains?.length) queryParams.append('jobDomains', params.jobDomains.join(','));
            if (userId) queryParams.append('userId', userId.toString());

            const response = await api.get(
                `${API_ENDPOINTS.companies.all.replace("/api", "")}?${queryParams.toString()}`
            );

            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch companies');
        }
    }
);

/**
 * Fetch featured companies
 */
export const fetchFeaturedCompanies = createAsyncThunk(
    'companies/fetchFeatured',
    async ({ limit = 6 }: { limit?: number } = {}, { rejectWithValue, getState }) => {
        try {
            const state = getState() as any;
            const userId = state.user?.profile?.id;

            const queryParams = new URLSearchParams();
            queryParams.append('limit', limit.toString());
            if (userId) queryParams.append('userId', userId.toString());

            const response = await api.get(
                `${API_ENDPOINTS.companies.featured.replace("/api", "")}?${queryParams.toString()}`
            );
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch featured companies');
        }
    }
);

/**
 * Search companies
 */
export const searchCompanies = createAsyncThunk(
    'companies/search',
    async (
        params: { keyword: string; page?: number; limit?: number },
        { rejectWithValue, getState }
    ) => {
        try {
            const state = getState() as any;
            const userId = state.user?.profile?.id;

            const queryParams = new URLSearchParams();
            queryParams.append('keyword', params.keyword);
            if (params.page) queryParams.append('page', params.page.toString());
            if (params.limit) queryParams.append('limit', params.limit.toString());
            if (userId) queryParams.append('userId', userId.toString());

            const response = await api.get(
                `${API_ENDPOINTS.companies.search.replace("/api", "")}?${queryParams.toString()}`
            );
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to search companies');
        }
    }
);

/**
 * Fetch industries
 */
export const fetchIndustries = createAsyncThunk(
    'companies/fetchIndustries',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get(API_ENDPOINTS.companies.industries.replace("/api", ""));
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch industries');
        }
    }
);

/**
 * Fetch companies by industry
 */
export const fetchCompaniesByIndustry = createAsyncThunk(
    'companies/fetchByIndustry',
    async (
        params: { industry: string; page?: number; limit?: number },
        { rejectWithValue }
    ) => {
        try {
            const queryParams = new URLSearchParams();
            if (params.page) queryParams.append('page', params.page.toString());
            if (params.limit) queryParams.append('limit', params.limit.toString());

            const response = await api.get(
                `${API_ENDPOINTS.companies.byIndustry.replace("/api", "")}/${params.industry}?${queryParams.toString()}`
            );
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch companies by industry');
        }
    }
);

/**
 * Fetch company statistics
 */
export const fetchCompanyStatistics = createAsyncThunk(
    'companies/fetchStatistics',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get(API_ENDPOINTS.companies.statistics.replace("/api", ""));
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch statistics');
        }
    }
);

/**
 * Fetch company details
 */
export const fetchCompanyDetails = createAsyncThunk(
    'companies/fetchDetails',
    async ({ companyId }: { companyId: string | number }, { rejectWithValue, getState }) => {
        try {
            const state = getState() as any;
            const userId = state.user?.profile?.id;

            const queryParams = new URLSearchParams();
            if (userId) queryParams.append('userId', userId.toString());

            const response = await api.get(
                `${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}?${queryParams.toString()}`
            );
            const company = response.data.data;
            if (company && response.data.jobCount != null) {
                company.job_count = response.data.jobCount;
            }
            return company;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company details');
        }
    }
);

export const fetchCompanyJobs = createAsyncThunk(
    'companies/fetchCompanyJobs',
    async ({ companyId, page = 1, limit = 10 }: { companyId: number; page?: number; limit?: number }, { rejectWithValue }) => {
        try {
            const offset = (page - 1) * limit;
            const response = await api.get(
                `${API_ENDPOINTS.jobs.all.replace("/api", "")}/company/${companyId}?limit=${limit}&offset=${offset}`
            );
            return response.data.jobs;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company jobs');
        }
    }
);

/**
 * Fetch reviews for a specific company
 */
export const fetchCompanyReviews = createAsyncThunk(
    'companies/fetchCompanyReviews',
    async (companyId: number, { rejectWithValue }) => {
        try {
            const response = await api.get(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/reviews`);
            return response.data.data;
        } catch (error: any) {
            // Fallback or specific error handling
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company reviews');
        }
    }
);

/**
 * Submit a company review
 */
export const submitCompanyReview = createAsyncThunk(
    'companies/submitCompanyReview',
    async ({ companyId, reviewData }: { companyId: number; reviewData: any }, { rejectWithValue }) => {
        try {
            const response = await api.post(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/reviews`, reviewData);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to submit review');
        }
    }
);

/**
 * Fetch company salaries
 */
export const fetchCompanySalaries = createAsyncThunk(
    'companies/fetchCompanySalaries',
    async (companyId: number, { rejectWithValue }) => {
        try {
            const response = await api.get(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/salaries`);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company salaries');
        }
    }
);

/**
 * Submit a company salary
 */
export const submitCompanySalary = createAsyncThunk(
    'companies/submitCompanySalary',
    async ({ companyId, salaryData }: { companyId: number; salaryData: any }, { rejectWithValue }) => {
        try {
            const response = await api.post(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/salaries`, salaryData);
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to submit salary');
        }
    }
);

/**
 * Fetch benefits submissions for a company
 */
export const fetchCompanyBenefits = createAsyncThunk(
    'companies/fetchCompanyBenefits',
    async (companyId: number, { rejectWithValue }) => {
        try {
            const response = await api.get(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/benefits`);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch company benefits');
        }
    }
);

/**
 * Submit a benefits review
 */
export const submitCompanyBenefits = createAsyncThunk(
    'companies/submitCompanyBenefits',
    async ({ companyId, benefitsData }: { companyId: number; benefitsData: any }, { rejectWithValue }) => {
        try {
            const response = await api.post(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/benefits`, benefitsData);
            return response.data.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to submit benefits review');
        }
    }
);

/**
 * Follow a company
 */
export const followCompany = createAsyncThunk(
    'companies/followCompany',
    async ({ companyId, userId }: { companyId: number; userId: number }, { rejectWithValue }) => {
        try {
            const response = await api.post(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/follow`, { user_id: userId });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to follow company');
        }
    }
);

/**
 * Unfollow a company
 */
export const unfollowCompany = createAsyncThunk(
    'companies/unfollowCompany',
    async ({ companyId, userId }: { companyId: number; userId: number }, { rejectWithValue }) => {
        try {
            const response = await api.post(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/unfollow`, { user_id: userId });
            return response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to unfollow company');
        }
    }
);

/**
 * Check if user is following a company
 */
export const checkIsFollowing = createAsyncThunk(
    'companies/checkIsFollowing',
    async ({ companyId, userId }: { companyId: number; userId: number }, { rejectWithValue }) => {
        try {
            const response = await api.get(`${API_ENDPOINTS.companies.details.replace("/api", "")}/${companyId}/is-following?userId=${userId}`);
            return response.data.isFollowing;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to check follow status');
        }
    }
);

const companiesSlice = createSlice({
    name: 'companies',
    initialState,
    reducers: {
        setSearchQuery(state, action: PayloadAction<string>) {
            state.searchQuery = action.payload;
        },
        setSelectedIndustry(state, action: PayloadAction<string | null>) {
            state.selectedIndustry = action.payload;
        },
        setSortBy(state, action: PayloadAction<'name' | 'recent' | 'hiring'>) {
            state.sortBy = action.payload;
        },
        setPage(state, action: PayloadAction<number>) {
            state.pagination.page = action.payload;
        },
        clearError(state) {
            state.error = null;
        },
        resetCompaniesState(state) {
            state.companies = [];
            state.featuredCompanies = [];
            state.selectedCompany = null;
            state.companySalaries = { topPayingRoles: [], allRoles: [], userSubmitted: [] };
            state.companyBenefits = { submissions: [], summary: null };
            state.status = 'idle';
            state.error = null;
        },
        setLocationQuery(state, action: PayloadAction<string>) {
            state.locationQuery = action.payload;
        },
        setJobTitleQuery(state, action: PayloadAction<string>) {
            state.jobTitleQuery = action.payload;
        },
        setSelectedJobFunctions(state, action: PayloadAction<string[]>) {
            state.selectedJobFunctions = action.payload;
        },
        clearAllFilters(state) {
            state.searchQuery = '';
            state.selectedIndustry = null;
            state.locationQuery = '';
            state.jobTitleQuery = '';
            state.selectedJobFunctions = [];
        },
    },
    extraReducers: (builder) => {
        // Fetch Companies
        builder.addCase(fetchCompanies.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(fetchCompanies.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.companies = action.payload.data || [];
            state.pagination = action.payload.pagination || {
                page: 1,
                limit: 12,
                total: 0,
                pages: 0,
            };
        });
        builder.addCase(fetchCompanies.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Featured Companies (don't override main status)
        builder.addCase(fetchFeaturedCompanies.pending, () => {
            // Don't set main status to loading - this is a secondary fetch
        });
        builder.addCase(fetchFeaturedCompanies.fulfilled, (state, action) => {
            state.featuredCompanies = (action.payload || []).map((company: any) => ({
                ...company,
                id: Number(company?.id ?? company?.company_id),
                job_count: Number(company?.job_count ?? company?.jobs_count ?? 0),
            }));
        });
        builder.addCase(fetchFeaturedCompanies.rejected, (_state, action) => {
            // Only log error, don't override main status
            console.warn('Failed to fetch featured companies:', action.payload);
        });

        // Search Companies
        builder.addCase(searchCompanies.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(searchCompanies.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.companies = action.payload.data || [];
        });
        builder.addCase(searchCompanies.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Industries (don't override main status)
        builder.addCase(fetchIndustries.pending, () => {
            // Don't set main status to loading - this is a secondary fetch
        });
        builder.addCase(fetchIndustries.fulfilled, (state, action) => {
            state.industries = action.payload || [];
        });
        builder.addCase(fetchIndustries.rejected, (_state, action) => {
            // Only log error, don't override main status
            console.warn('Failed to fetch industries:', action.payload);
        });

        // Fetch Companies by Industry
        builder.addCase(fetchCompaniesByIndustry.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(fetchCompaniesByIndustry.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.companies = action.payload.data || [];
        });
        builder.addCase(fetchCompaniesByIndustry.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Statistics
        builder.addCase(fetchCompanyStatistics.pending, (state) => {
            state.status = 'loading';
        });
        builder.addCase(fetchCompanyStatistics.fulfilled, (state, action) => {
            state.statistics = action.payload || null;
        });
        builder.addCase(fetchCompanyStatistics.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Company Details
        builder.addCase(fetchCompanyDetails.pending, (state) => {
            state.status = 'loading';
            state.error = null;
        });
        builder.addCase(fetchCompanyDetails.fulfilled, (state, action) => {
            state.status = 'succeeded';
            state.selectedCompany = action.payload || null;
        });
        builder.addCase(fetchCompanyDetails.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Company Jobs
        builder.addCase(fetchCompanyJobs.pending, () => {
            // Optional: add a specific status for jobs loading if needed, or share main status
        });
        builder.addCase(fetchCompanyJobs.fulfilled, (state, action) => {
            state.companyJobs = action.payload || [];
        });
        builder.addCase(fetchCompanyJobs.rejected, (_state, action) => {
            console.warn('Failed to fetch company jobs:', action.payload);
        });

        // Fetch Company Reviews
        builder.addCase(fetchCompanyReviews.pending, () => {
            // loading
        });
        builder.addCase(fetchCompanyReviews.fulfilled, (state, action) => {
            state.companyReviews = action.payload || [];
        });
        builder.addCase(fetchCompanyReviews.rejected, (_state, _action) => {
            // error
        });

        // Submit Company Review
        builder.addCase(submitCompanyReview.fulfilled, (state, action) => {
            if (state.companyReviews) {
                const existingIndex = state.companyReviews.findIndex((r: any) => r.id === action.payload.id);
                if (existingIndex !== -1) {
                    state.companyReviews[existingIndex] = action.payload;
                } else {
                    state.companyReviews.unshift(action.payload);
                }
            } else {
                state.companyReviews = [action.payload];
            }
        });

        // Fetch Company Salaries
        builder.addCase(fetchCompanySalaries.pending, (_state) => {
            // loading
        });
        builder.addCase(fetchCompanySalaries.fulfilled, (state, action) => {
            state.companySalaries = action.payload.data || { topPayingRoles: [], allRoles: [], userSubmitted: [] };
        });
        builder.addCase(fetchCompanySalaries.rejected, (_state, action) => {
            console.warn('Failed to fetch company salaries:', action.payload);
        });

        // Submit Company Salary
        builder.addCase(submitCompanySalary.pending, (state) => {
            state.status = 'loading';
        });
        builder.addCase(submitCompanySalary.fulfilled, (state, _action) => {
            state.status = 'succeeded';
            // Optionally add to list if needed, or rely on re-fetch
        });
        builder.addCase(submitCompanySalary.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Fetch Company Benefits
        builder.addCase(fetchCompanyBenefits.pending, (_state) => {
            // loading
        });
        builder.addCase(fetchCompanyBenefits.fulfilled, (state, action) => {
            state.companyBenefits = action.payload || { submissions: [], summary: null };
        });
        builder.addCase(fetchCompanyBenefits.rejected, (_state, action) => {
            console.warn('Failed to fetch company benefits:', action.payload);
        });

        // Submit Company Benefits
        builder.addCase(submitCompanyBenefits.pending, (state) => {
            state.status = 'loading';
        });
        builder.addCase(submitCompanyBenefits.fulfilled, (state, _action) => {
            state.status = 'succeeded';
        });
        builder.addCase(submitCompanyBenefits.rejected, (state, action) => {
            state.status = 'failed';
            state.error = action.payload as string;
        });

        // Follow Company
        builder.addCase(followCompany.fulfilled, (state) => {
            state.isFollowingCompany = true;
        });

        // Unfollow Company
        builder.addCase(unfollowCompany.fulfilled, (state) => {
            state.isFollowingCompany = false;
        });

        // Check Is Following
        builder.addCase(checkIsFollowing.fulfilled, (state, action) => {
            state.isFollowingCompany = action.payload;
        });
    },
});

export const {
    setSearchQuery,
    setSelectedIndustry,
    setSortBy,
    setPage,
    clearError,
    resetCompaniesState,
    setLocationQuery,
    setJobTitleQuery,
    setSelectedJobFunctions,
    clearAllFilters,
} = companiesSlice.actions;

export default companiesSlice.reducer;
