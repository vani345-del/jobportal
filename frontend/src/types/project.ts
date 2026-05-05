export interface Project {
    id: number;
    title: string;
    description?: string;
    projectUrl?: string;
    project_url?: string;
    pdf_url?: string;  // Backend returns snake_case
    pdfUrl?: string;   // Redux stores camelCase
    startDate: string;
    endDate?: string;
    skills?: any[];
    skill_ids?: number[];
    createdOn: string;
    updatedOn?: string;
}

export interface ProjectState {
    projects: Project[];
    loading: boolean;
    error: string | null;
}
