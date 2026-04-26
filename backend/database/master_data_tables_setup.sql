-- Master Data Tables Database Migration
-- File: backend/database/master_data_tables_setup.sql
-- Description: Sets up the master data tables for admin management
-- 
-- This migration:
-- 1. Creates md.degree table for degree types
-- 2. Creates md.field_of_study table (child of degree)
-- 3. Creates md.industries table for industry types
-- 4. Creates md.job_roles table (child of industries)
-- 5. Creates md.skills table with category support
-- 6. Creates cp.master_data_audit_log table for audit trail
-- 7. Adds necessary indexes for performance
-- 8. Adds unique constraints for slug fields
-- 9. Adds foreign key constraints for parent-child relationships

-- ============================================================================
-- PART 1: Create md.degree table
-- ============================================================================

CREATE TABLE IF NOT EXISTS md.degree (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    created_on TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')
);

-- Create indexes for md.degree
CREATE INDEX IF NOT EXISTS idx_degree_name ON md.degree (name);
CREATE INDEX IF NOT EXISTS idx_degree_slug ON md.degree (slug);
CREATE INDEX IF NOT EXISTS idx_degree_created_on ON md.degree (created_on);

-- ============================================================================
-- PART 2: Create md.field_of_study table (child of degree)
-- ============================================================================

CREATE TABLE IF NOT EXISTS md.field_of_study (
    id BIGSERIAL PRIMARY KEY,
    degree_id INTEGER,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    created_on TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
    
    CONSTRAINT fk_field_of_study_degree
        FOREIGN KEY (degree_id) REFERENCES md.degree(id) ON DELETE RESTRICT
);

-- Create indexes for md.field_of_study
CREATE INDEX IF NOT EXISTS idx_fos_degree_id ON md.field_of_study (degree_id);
CREATE INDEX IF NOT EXISTS idx_fos_name ON md.field_of_study (name);
CREATE INDEX IF NOT EXISTS idx_fos_slug ON md.field_of_study (slug);
CREATE INDEX IF NOT EXISTS idx_fos_created_on ON md.field_of_study (created_on);

-- ============================================================================
-- PART 3: Create md.industries table
-- ============================================================================

CREATE TABLE IF NOT EXISTS md.industries (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    created_on TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')
);

-- Create indexes for md.industries
CREATE INDEX IF NOT EXISTS idx_industries_name ON md.industries (name);
CREATE INDEX IF NOT EXISTS idx_industries_slug ON md.industries (slug);
CREATE INDEX IF NOT EXISTS idx_industries_created_on ON md.industries (created_on);

-- ============================================================================
-- PART 4: Create md.job_roles table (child of industries)
-- ============================================================================

CREATE TABLE IF NOT EXISTS md.job_roles (
    id BIGSERIAL PRIMARY KEY,
    industry_id INTEGER,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    created_on TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
    
    CONSTRAINT fk_job_roles_industry
        FOREIGN KEY (industry_id) REFERENCES md.industries(id) ON DELETE RESTRICT
);

-- Create indexes for md.job_roles
CREATE INDEX IF NOT EXISTS idx_job_roles_industry_id ON md.job_roles (industry_id);
CREATE INDEX IF NOT EXISTS idx_job_roles_name ON md.job_roles (name);
CREATE INDEX IF NOT EXISTS idx_job_roles_slug ON md.job_roles (slug);
CREATE INDEX IF NOT EXISTS idx_job_roles_created_on ON md.job_roles (created_on);

-- ============================================================================
-- PART 5: Create md.skills table
-- ============================================================================

CREATE TABLE IF NOT EXISTS md.skills (
    id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(100),
    created_on TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')
);

-- Create indexes for md.skills
CREATE INDEX IF NOT EXISTS idx_skills_name ON md.skills (name);
CREATE INDEX IF NOT EXISTS idx_skills_slug ON md.skills (slug);
CREATE INDEX IF NOT EXISTS idx_skills_category ON md.skills (category);
CREATE INDEX IF NOT EXISTS idx_skills_created_on ON md.skills (created_on);

-- ============================================================================
-- PART 6: Create cp.master_data_audit_log table
-- ============================================================================

CREATE TABLE IF NOT EXISTS cp.master_data_audit_log (
    id BIGSERIAL PRIMARY KEY,
    admin_id INTEGER NOT NULL,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    record_id BIGINT,
    payload JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
    
    CONSTRAINT fk_master_data_audit_log_admin
        FOREIGN KEY (admin_id) REFERENCES cp.users(id) ON DELETE CASCADE
);

-- Create indexes for cp.master_data_audit_log
CREATE INDEX IF NOT EXISTS idx_master_data_audit_log_admin_id 
    ON cp.master_data_audit_log (admin_id);
CREATE INDEX IF NOT EXISTS idx_master_data_audit_log_table_name 
    ON cp.master_data_audit_log (table_name);
CREATE INDEX IF NOT EXISTS idx_master_data_audit_log_created_at 
    ON cp.master_data_audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_master_data_audit_log_action 
    ON cp.master_data_audit_log (action);

-- ============================================================================
-- PART 7: Add CHECK constraints for action types
-- ============================================================================

-- Drop existing constraint if it exists (for idempotency)
ALTER TABLE cp.master_data_audit_log 
DROP CONSTRAINT IF EXISTS chk_master_data_audit_action;

-- Add constraint for audit log action values
ALTER TABLE cp.master_data_audit_log 
ADD CONSTRAINT chk_master_data_audit_action 
CHECK (
    action IN ('CREATE', 'UPDATE', 'DELETE', 'BULK_INSERT', 'BULK_DELETE')
);

-- ============================================================================
-- PART 8: Create helper function for audit log cleanup
-- ============================================================================

-- Function to cleanup old audit logs (1 year retention)
CREATE OR REPLACE FUNCTION cp.cleanup_old_master_data_audit_logs()
RETURNS INTEGER AS $
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM cp.master_data_audit_log 
    WHERE created_at < NOW() - INTERVAL '1 year';
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$ LANGUAGE plpgsql;

-- ============================================================================
-- PART 9: Insert sample data (optional - for development/testing)
-- ============================================================================

-- Sample degrees
INSERT INTO md.degree (slug, name, description) VALUES
    ('bachelor-of-science', 'Bachelor of Science', 'A 4-year undergraduate science degree'),
    ('bachelor-of-arts', 'Bachelor of Arts', 'A 4-year undergraduate arts degree'),
    ('master-of-science', 'Master of Science', 'A graduate science degree'),
    ('master-of-arts', 'Master of Arts', 'A graduate arts degree'),
    ('phd', 'Doctor of Philosophy', 'A doctoral research degree')
ON CONFLICT (slug) DO NOTHING;

-- Sample industries
INSERT INTO md.industries (slug, name, description) VALUES
    ('technology', 'Technology', 'Software, hardware, and IT services'),
    ('healthcare', 'Healthcare', 'Medical services and healthcare providers'),
    ('finance', 'Finance', 'Banking, investment, and financial services'),
    ('education', 'Education', 'Schools, universities, and educational services'),
    ('manufacturing', 'Manufacturing', 'Production and industrial manufacturing')
ON CONFLICT (slug) DO NOTHING;

-- Sample skills
INSERT INTO md.skills (slug, name, category) VALUES
    ('javascript', 'JavaScript', 'Programming Language'),
    ('python', 'Python', 'Programming Language'),
    ('react', 'React', 'Framework'),
    ('nodejs', 'Node.js', 'Runtime'),
    ('sql', 'SQL', 'Database')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Log migration completion
DO $
BEGIN
    RAISE NOTICE 'Master data tables migration completed successfully';
    RAISE NOTICE 'Tables created: md.degree, md.field_of_study, md.industries, md.job_roles, md.skills';
    RAISE NOTICE 'Audit table created: cp.master_data_audit_log';
    RAISE NOTICE 'All indexes and constraints added';
    RAISE NOTICE 'Sample data inserted for development/testing';
END $;
