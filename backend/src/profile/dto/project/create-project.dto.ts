export class CreateProjectDto {
  job_role_id: number;
  description?: string;
  project_url?: string;
  technologies?: string;
  start_date: Date;
  end_date?: Date;
  skill_ids?: number[];
}
