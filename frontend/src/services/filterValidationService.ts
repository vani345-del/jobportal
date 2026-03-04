import type { JobFilters, JobRole, CompanyMaster } from '../store/slices/jobsSlice';

/**
 * Represents a validation error for a specific field
 */
export interface ValidationError {
    field: string;
    message: string;
}

/**
 * Represents the result of a validation operation
 */
export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}

/**
 * Service for validating filter combinations before API submission
 * Validates numeric ranges, prevents negative values, and validates hierarchical dependencies
 */
class FilterValidationService {
    /**
     * Validates all filter constraints
     * @param filters - Current filter state
     * @param masterData - Master data for dependency validation
     * @returns Validation result with errors
     */
    validateFilters(
        filters: JobFilters,
        masterData: {
            jobRoles: JobRole[];
            companies: CompanyMaster[];
        }
    ): ValidationResult {
        const errors: ValidationError[] = [];

        // Validate numeric ranges
        const salaryRangeError = this.validateRange(
            filters.salaryMin,
            filters.salaryMax,
            'salary'
        );
        if (salaryRangeError) {
            errors.push(salaryRangeError);
        }

        const experienceRangeError = this.validateRange(
            filters.experienceMin,
            filters.experienceMax,
            'experience'
        );
        if (experienceRangeError) {
            errors.push(experienceRangeError);
        }

        const companySizeRangeError = this.validateRange(
            filters.companySizeMin,
            filters.companySizeMax,
            'companySize'
        );
        if (companySizeRangeError) {
            errors.push(companySizeRangeError);
        }

        // Validate hierarchical dependencies
        const dependencyErrors = this.validateDependencies(filters, masterData);
        errors.push(...dependencyErrors);

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    /**
     * Validates numeric range constraints
     * @param min - Minimum value
     * @param max - Maximum value
     * @param fieldName - Field name for error messages
     * @returns Validation error or null
     */
    validateRange(
        min: number | undefined | null,
        max: number | undefined | null,
        fieldName: string
    ): ValidationError | null {
        // Check for negative values
        if (min !== undefined && min !== null && min < 0) {
            return {
                field: `${fieldName}Min`,
                message: `Minimum ${fieldName} cannot be negative`
            };
        }

        if (max !== undefined && max !== null && max < 0) {
            return {
                field: `${fieldName}Max`,
                message: `Maximum ${fieldName} cannot be negative`
            };
        }

        // Check if min > max
        if (min !== undefined && min !== null && max !== undefined && max !== null && min > max) {
            return {
                field: fieldName,
                message: `Minimum ${fieldName} cannot be greater than maximum ${fieldName}`
            };
        }

        return null;
    }

    /**
     * Validates hierarchical dependencies
     * @param filters - Current filter state
     * @param masterData - Master data for validation
     * @returns Array of validation errors
     */
    validateDependencies(
        filters: JobFilters,
        masterData: { jobRoles: JobRole[]; companies: CompanyMaster[] }
    ): ValidationError[] {
        const errors: ValidationError[] = [];

        // Only validate dependencies if industries are selected
        if (!filters.industries || filters.industries.length === 0) {
            return errors;
        }

        // Validate job roles belong to selected industries
        if (filters.jobRoles && filters.jobRoles.length > 0) {
            const invalidJobRoles = filters.jobRoles.filter(roleId => {
                const role = masterData.jobRoles.find(r => r.id === roleId);
                if (!role) return true; // Role not found in master data

                // Check if role's industry is in selected industries
                // Note: Assuming JobRole has industry_id property based on design doc
                const roleWithIndustry = role as JobRole & { industry_id?: number };
                return roleWithIndustry.industry_id &&
                    !filters.industries?.includes(roleWithIndustry.industry_id);
            });

            if (invalidJobRoles.length > 0) {
                errors.push({
                    field: 'jobRoles',
                    message: 'Selected job roles must belong to the selected industries'
                });
            }
        }

        // Validate companies belong to selected industries
        if (filters.companies && filters.companies.length > 0) {
            const invalidCompanies = filters.companies.filter(companyId => {
                const company = masterData.companies.find(c => c.id === companyId);
                if (!company) return true; // Company not found in master data

                // Check if company's industry is in selected industries
                // Note: Assuming CompanyMaster has industry_id property based on design doc
                const companyWithIndustry = company as CompanyMaster & { industry_id?: number };
                return companyWithIndustry.industry_id &&
                    !filters.industries?.includes(companyWithIndustry.industry_id);
            });

            if (invalidCompanies.length > 0) {
                errors.push({
                    field: 'companies',
                    message: 'Selected companies must belong to the selected industries'
                });
            }
        }

        return errors;
    }
}

// Export as default singleton
const filterValidationService = new FilterValidationService();
export default filterValidationService;
