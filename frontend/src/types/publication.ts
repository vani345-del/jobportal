export interface Publication {
    id?: number;
    resume_id?: number;
    type?: string;
    title: string;
    authors?: string;
    journal?: string;
    volume?: string;
    issue?: string;
    issue_date?: string;
    url?: string;
    abstract?: string;
    created_on?: string;
    updated_on?: string;
}

export interface PublicationState {
    publications: Publication[];
    loading: boolean;
    error: string | null;
}
