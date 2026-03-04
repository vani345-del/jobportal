-- Adds columns expected by the NestJS Resume entity/controllers so that
-- /api/resume-builder/resumes and related endpoints stop failing with
-- "column ... does not exist" errors.

-- Adjust schema name if your resumes table lives somewhere else.

ALTER TABLE IF EXISTS cp.resumes
    ADD COLUMN IF NOT EXISTS template_id INT,
    ADD COLUMN IF NOT EXISTS file_name TEXT,
    ADD COLUMN IF NOT EXISTS pdf_path TEXT,
    ADD COLUMN IF NOT EXISTS parsed_text TEXT,
    ADD COLUMN IF NOT EXISTS is_manual BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS parsing_failed BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ats_score INT,
    ADD COLUMN IF NOT EXISTS ats_report TEXT,
    ADD COLUMN IF NOT EXISTS ats_last_scanned_on TIMESTAMPTZ;
