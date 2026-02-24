-- First, let's check what job_role_id values exist in raw_jobs
SELECT DISTINCT job_role_id 
FROM api.raw_jobs 
WHERE job_role_id IS NOT NULL
ORDER BY job_role_id;

-- Check what IDs exist in md.job_roles
SELECT id, name, industry_id 
FROM md.job_roles 
ORDER BY id;

-- Check the current state of raw_jobs with their job_role_id
SELECT 
    rj.id,
    rj.our_company_id,
    c.company_name,
    rj.role as role_text,
    rj.job_role_id,
    jr.name as job_role_name
FROM api.raw_jobs rj
LEFT JOIN api.companies c ON rj.our_company_id = c.id
LEFT JOIN md.job_roles jr ON rj.job_role_id = jr.id
ORDER BY rj.id;

-- Fix: Update all Software Engineer jobs to use job_role_id = 2 (which exists in md.job_roles)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE role ILIKE '%software engineer%' OR role ILIKE '%full stack%';

-- Verify the fix
SELECT 
    rj.id,
    rj.our_company_id,
    c.company_name,
    rj.role as role_text,
    rj.job_role_id,
    jr.name as job_role_name
FROM api.raw_jobs rj
LEFT JOIN api.companies c ON rj.our_company_id = c.id
LEFT JOIN md.job_roles jr ON rj.job_role_id = jr.id
WHERE rj.job_role_id IS NOT NULL
ORDER BY rj.id;
