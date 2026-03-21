export interface Experience {
    id?: number;
    title: string;
    job_role_id?: number;
    job_role?: { id: number; name: string };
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
