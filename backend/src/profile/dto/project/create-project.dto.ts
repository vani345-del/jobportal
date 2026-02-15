export class CreateProjectDto {
    title: string;
    description?: string;
    project_url?: string;
    technologies?: string;
    start_date: Date;
    end_date?: Date;
    skill_ids?: number[];
}
