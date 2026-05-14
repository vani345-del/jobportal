export interface Certification {
    id?: number;
    resume_id?: number;
    name: string;
    issuer: string;
    issue_date: string;
    expiry_date?: string;
    credential_id?: string;
    credential_url?: string;
    pdf_url?: string;  // Backend returns snake_case
    pdfUrl?: string;   // Redux stores camelCase
    description?: string;
    created_on?: string;
    updated_on?: string;
}

export interface CertificationState {
    certifications: Certification[];
    loading: boolean;
    error: string | null;
}
