export interface Education {
    id: number;
    resumeId: number;
    schoolName: string;
    degree: string;
    fieldOfStudy?: string;
    startDate: string;
    endDate?: string;
    gpa?: string;
    location?: string;
    description?: string;
    createdOn: string;
    updatedOn: string;
}

export interface EducationState {
    educations: Education[];
    loading: boolean;
    error: string | null;
}
