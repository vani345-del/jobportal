export class UpdateExperienceDto {
  job_role_id?: number;
  company_name?: string;
  location?: string;
  start_date?: string; // ISO date string
  end_date?: string; // ISO date string
  is_current?: boolean;
  description?: string;
  skill_ids?: number[];
}
