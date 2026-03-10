export interface User {
    id: number;
    email: string;
    name: string;
    firstName: string;
    lastName: string;
    preferredName?: string;
    pronoun?: string;
    currentPosition?: string;
    currentCompany?: string;
    currentCompanyStartDate?: string;
    university?: string;
    industry?: string;
    location?: string;
    currentlyActiveOn?: string;
    websiteUrl?: string;
    websiteLabel?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    about?: string;
    avatar?: string;
    role: string;
    subscription: string;
    subscriptionDetails?: {
        name: string;
        startDate: string;
        endDate: string;
        status: string;
        features: Record<string, boolean>;
    };
    onboardingCompleted: boolean;
    contactNumber?: string;
    city?: string;
    state?: string;
    country?: string;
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
}
