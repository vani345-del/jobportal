export class CreateEducationDto {
    school_name: string;
    degree: string;
    field_of_study?: string;
    start_date: string; // ISO date string
    end_date?: string; // ISO date string
    gpa?: number;
    location?: string;

    description?: string;
}
