export interface SalaryFormData {
    // Step 1 - Role Details
    jobTitle: string;
    jobRoleId?: number | null;
    designation: string;
    employmentStatus?: 'Current' | 'Former';
    startDate: string; // ISO string (UTC)
    endDate: string;   // ISO string (UTC) or empty
    companyExperience?: number; // decimal years, e.g. 3.5
    experienceYears: number;
    location: string;
    department: string;
    gender: string;
    employmentType: string;

    // Step 2 - Compensation
    fixedAmount: string;
    fixedPeriod: 'Year' | 'Month' | 'Hour';
    fixedCurrency: string;
    variableAmount: string;
    variablePeriod: 'Year' | 'Month' | 'Hour';
    variableCurrency: string;
    additionalPay: { type: string; amount: string }[];
    salaryYear?: string;

    // Step 3 - Privacy & Consent
    isAnonymous: boolean;
    displayPreference: 'total_value' | 'breakdown';
    isConsent: boolean;
}
