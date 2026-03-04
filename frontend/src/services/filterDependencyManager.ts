/**
 * Filter Dependency Manager
 * 
 * Manages hierarchical relationships and cascading resets between filters.
 * Handles Industry → Job Role and Industry → Company dependencies.
 * 
 * This manager works with filtered master data from the backend API.
 * When industries change, it validates that selected job roles and companies
 * are still valid by checking against the filtered master data.
 */

// Import types from jobsSlice
import type { JobFilters, JobRole, CompanyMaster } from '../store/slices/jobsSlice';

/**
 * FilterDependencyManager class
 * 
 * Provides methods to:
 * - Handle industry filter changes with cascading resets
 * - Validate job roles belong to selected industries (using filtered master data)
 * - Validate companies belong to selected industries (using filtered master data)
 */
class FilterDependencyManager {
    /**
     * Handles industry filter changes and cascades dependent resets
     * 
     * When industries change:
     * - Removes job roles that don't belong to any selected industry
     * - Removes companies that don't belong to any selected industry
     * 
     * The validation is done by checking if the selected IDs exist in the
     * filtered master data (which is already filtered by the backend API).
     * 
     * @param newIndustries - Selected industry IDs
     * @param currentFilters - Current filter state
     * @param filteredJobRoles - Job roles filtered by selected industries (from API)
     * @param filteredCompanies - Companies filtered by selected industries (from API)
     * @returns Updated filters with cascaded resets
     */
    handleIndustryChange(
        newIndustries: number[],
        currentFilters: JobFilters,
        filteredJobRoles: JobRole[],
        filteredCompanies: CompanyMaster[]
    ): JobFilters {
        // If no industries selected, clear dependent filters
        if (newIndustries.length === 0) {
            return {
                ...currentFilters,
                industries: newIndustries,
                jobRoles: [],
                companies: []
            };
        }

        // Validate and filter job roles against the filtered master data
        const validJobRoles = this.validateJobRoles(
            currentFilters.jobRoles || [],
            newIndustries,
            filteredJobRoles
        );

        // Validate and filter companies against the filtered master data
        const validCompanies = this.validateCompanies(
            currentFilters.companies || [],
            newIndustries,
            filteredCompanies
        );

        // Return updated filters with cascaded resets
        return {
            ...currentFilters,
            industries: newIndustries,
            jobRoles: validJobRoles,
            companies: validCompanies
        };
    }

    /**
     * Validates job role IDs belong to selected industries
     * 
     * Checks if the selected job role IDs exist in the filtered master data.
     * The filtered master data is already filtered by the backend to only
     * include job roles that belong to the selected industries.
     * 
     * @param jobRoleIds - Job role IDs to validate
     * @param industryIds - Selected industry IDs (for context, not used in validation)
     * @param filteredJobRoles - Job roles filtered by selected industries (from API)
     * @returns Array of valid job role IDs
     */
    validateJobRoles(
        jobRoleIds: number[],
        industryIds: number[],
        filteredJobRoles: JobRole[]
    ): number[] {
        // If no industries selected, no job roles are valid
        if (industryIds.length === 0) {
            return [];
        }

        // If no job roles to validate, return empty array
        if (jobRoleIds.length === 0) {
            return [];
        }

        // Create a Set of valid job role IDs from the filtered master data
        const validJobRoleIds = new Set<number>(
            filteredJobRoles.map(role => role.id)
        );

        // Filter job role IDs to only include those that exist in filtered data
        return jobRoleIds.filter(roleId => validJobRoleIds.has(roleId));
    }

    /**
     * Validates company IDs belong to selected industries
     * 
     * Checks if the selected company IDs exist in the filtered master data.
     * The filtered master data is already filtered by the backend to only
     * include companies that belong to the selected industries.
     * 
     * @param companyIds - Company IDs to validate
     * @param industryIds - Selected industry IDs (for context, not used in validation)
     * @param filteredCompanies - Companies filtered by selected industries (from API)
     * @returns Array of valid company IDs
     */
    validateCompanies(
        companyIds: number[],
        industryIds: number[],
        filteredCompanies: CompanyMaster[]
    ): number[] {
        // If no industries selected, no companies are valid
        if (industryIds.length === 0) {
            return [];
        }

        // If no companies to validate, return empty array
        if (companyIds.length === 0) {
            return [];
        }

        // Create a Set of valid company IDs from the filtered master data
        const validCompanyIds = new Set<number>(
            filteredCompanies.map(company => company.id)
        );

        // Filter company IDs to only include those that exist in filtered data
        return companyIds.filter(companyId => validCompanyIds.has(companyId));
    }
}

// Export singleton instance
export default new FilterDependencyManager();
