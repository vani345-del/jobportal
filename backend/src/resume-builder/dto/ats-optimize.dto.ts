import { IsNumber, IsNotEmpty, IsOptional } from 'class-validator';

/**
 * AtsOptimizeDto
 *
 * Input for POST /api/ats/optimize
 * Triggers a new ATS-focused AI optimization run that reads the existing
 * ATS report (from cp.ats_runs) and produces an improved resume stored
 * as a new row in cp.resumes.
 */
export class AtsOptimizeDto {
  /** The resume to optimize */
  @IsNumber()
  @IsNotEmpty()
  resume_id: number;

  /** The template to render the optimized resume with */
  @IsNumber()
  @IsNotEmpty()
  template_id: number;

  /**
   * The specific ATS run whose report JSON should drive the optimization.
   * If omitted, the latest run for the resume is used.
   */
  @IsOptional()
  @IsNumber()
  ats_run_id?: number;
}
