// Dashboard-specific TypeScript interfaces
// Normalized types used by dashboard components - camelCase, decoupled from API shapes.

export interface DashboardJob {
    id: number;
    title: string;
    company: string;
    companyLogo?: string;
    location?: string;
    employmentType?: string;
    workMode?: string;
    experienceRequired?: string;
    salaryMin?: number;
    salaryMax?: number;
    applicantCount?: number;
    rating?: number;
}

export interface DashboardCompany {
    id: number;
    name: string;
    aboutCompany?: string;
    logoUrl?: string;
    industry?: string;
    companySize?: number;
    website?: string;
    jobCount?: number;
    jobCategories?: { name: string; count: number }[];
    featured?: boolean;
}

export interface DashboardArticle {
    slug: string;
    title: string;
    coverImage?: string;
    category?: string;
    authorName?: string;
    publishedDate?: string;
}

export interface DashboardCareerDoc {
    id: number;
    name: string;
    type: 'resume' | 'cover-letter';
    updatedAt?: string;
    isDefault?: boolean;
    atsScore?: number;
    previewText?: string;
    isUploaded?: boolean;
    resumeStatus?: string;
    resumeOrigin?: string;
    completenessPercent?: number;
    pdfPath?: string; // Cloudinary URL for uploaded resumes
}

export type FetchStatus = 'idle' | 'loading' | 'succeeded' | 'failed';
