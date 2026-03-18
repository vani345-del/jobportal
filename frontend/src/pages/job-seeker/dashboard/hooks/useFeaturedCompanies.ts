import { useSelector } from 'react-redux';
import { useDashboardApi } from './useDashboardApi';
import type { UseDashboardApiResult } from './useDashboardApi';
import type { DashboardCompany } from '../types';
import type { RootState } from '../../../../store';

interface CompanyApiItem {
    id: number;
    company_name: string;
    logo_url?: string;
    industry?: string;
    company_type?: string;
    about_company?: string;
    website?: string;
    company_size?: number;
    featured?: boolean;
    job_count?: number;
    job_categories?: { name: string; count: number }[];
}

interface CompaniesApiResponse {
    success: boolean;
    data: CompanyApiItem[];
    count: number;
}

export function transformCompanies(response: CompaniesApiResponse): DashboardCompany[] {
    const companies = response?.data ?? [];
    return companies.map((company) => ({
        id: company.id,
        name: company.company_name ?? '',
        aboutCompany: company.about_company,
        logoUrl: company.logo_url,
        industry: company.company_type || company.industry,
        companySize: company.company_size,
        website: company.website,
        jobCount: company.job_count,
        jobCategories: company.job_categories,
        featured: true, // This hook is exclusively for featured companies
    }));
}

export function useFeaturedCompanies(): UseDashboardApiResult<DashboardCompany[]> {
    const userId = useSelector((state: RootState) => state.user?.profile?.id);

    return useDashboardApi<DashboardCompany[]>({
        url: '/api/companies/featured',
        params: { limit: 6, ...(userId ? { userId } : {}) },
        transform: transformCompanies,
        enabled: !!userId, // wait for user profile before fetching
    });
}
