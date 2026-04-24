import { JobApplication } from '../entities/job-application.entity';

export class ApplicationStatsDto {
  jobId: number;
  jobTitle: string;
  totalApplications: number;
  statusCounts: {
    pending: number;
    shortlisted: number;
    rejected: number;
  };
  applications: JobApplication[];
}

export class ApplicationSubmissionResponseDto {
  success: boolean;
  message: string;
  applicationId: number;
}
