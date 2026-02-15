export interface Experience {
    id?: number;
    title: string;
    companyName: string;
    location?: string;
    startDate: string;
    endDate?: string;
    isCurrent?: boolean;
    description?: string;
    skills?: any[];
    skill_ids?: number[];
    createdOn?: string;
    updatedOn?: string;
}

export interface ExperienceState {
    experiences: Experience[];
    loading: boolean;
    error: string | null;
}
