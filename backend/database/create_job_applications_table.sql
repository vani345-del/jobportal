-- Create job_applications table for storing job applications
CREATE TABLE IF NOT EXISTS cp.job_applications (
    id SERIAL PRIMARY KEY,
    job_id INTEGER NOT NULL REFERENCES cp.careerpage_jobs(id) ON DELETE CASCADE,
    applicant_name VARCHAR(255) NOT NULL,
    applicant_email VARCHAR(255) NOT NULL,
    applicant_phone VARCHAR(50),
    applicant_linkedin VARCHAR(500),
    resume_url VARCHAR(1000),
    cover_letter_url VARCHAR(1000),
    cover_letter_text TEXT,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'shortlisted', 'rejected')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_job_applications_job_id ON cp.job_applications(job_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_status ON cp.job_applications(status);
CREATE INDEX IF NOT EXISTS idx_job_applications_created_at ON cp.job_applications(created_at DESC);

-- Add table comment
COMMENT ON TABLE cp.job_applications IS 'Stores job applications submitted by users for career page job postings';

-- Add column comments
COMMENT ON COLUMN cp.job_applications.job_id IS 'Foreign key reference to the job posting';
COMMENT ON COLUMN cp.job_applications.status IS 'Application status: pending, shortlisted, or rejected';
COMMENT ON COLUMN cp.job_applications.resume_url IS 'Cloudinary URL for uploaded resume file';
COMMENT ON COLUMN cp.job_applications.cover_letter_url IS 'Cloudinary URL for uploaded cover letter file';
COMMENT ON COLUMN cp.job_applications.cover_letter_text IS 'Text content of cover letter if not uploaded as file';
