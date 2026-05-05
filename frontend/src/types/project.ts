export interface Project {
    id: number;
    title: string;
    description?: string;
    projectUrl?: string;
    pdfUrl?: string;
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
