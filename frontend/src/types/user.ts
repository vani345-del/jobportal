export interface WorkAuthorization {
    id: number;
    wa_type_id: number;
    start_date?: string;
    end_date?: string;
    is_active: boolean;
    type_name?: string;
    created_on?: string;
    updated_on?: string;
}

export interface User {
    id: number;
    email: string;
    name: string;
    first_name: string;
    last_name: string;
    preferred_name?: string;
    firstName?: string;
    lastName?: string;
    preferredName?: string;
    pronoun?: string;
    current_position?: string;
    current_company?: string;
    current_company_start_date?: string;
    currentPosition?: string;
    currentCompany?: string;
    currentCompanyStartDate?: string;
    university?: string;
    industry?: string;
    city?: string;
    state?: string;
    country?: string;
    location?: string;
    currently_active_on?: string;
    website_url?: string;
    website_label?: string;
    github_url?: string;
    linkedin_url?: string;
    currentlyActiveOn?: string;
    websiteUrl?: string;
    websiteLabel?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    about?: string;
    avatar?: string;
    role: string;
    consultant_account_enabled?: boolean;
    consultantAccountEnabled?: boolean;
    subscription: string;
    subscriptionDetails?: {
        name: string;
        startDate: string;
        endDate: string;
        status: string;
        features: Record<string, boolean>;
    };
    onboardingCompleted: boolean;
    contact_number?: string;
    phone_number?: string;
    is_google?: boolean;
    is_linkedin?: boolean;
    isGoogle?: boolean;
    isLinkedin?: boolean;
    isLinked?: boolean;
    default_resume_template_id?: number | null;
    defaultResumeTemplateId?: number | null;
    resumes?: any[];
    work_authorizations?: WorkAuthorization[];
}

// Partial update data interface
export interface UpdateProfileData {
    first_name?: string;
    last_name?: string;
    preferred_name?: string;
    pronoun?: string;
    current_position?: string;
    current_company?: string;
    current_company_start_date?: string;
    university?: string;
    industry?: string;
    location?: string;
    currently_active_on?: string;
    website_url?: string;
    website_label?: string;
    github_url?: string;
    linkedin_url?: string;
    about?: string;
    avatar?: string;
    phone_number?: string;
    city?: string;
    state?: string;
    country?: string;
    default_resume_template_id?: number | null;
}
