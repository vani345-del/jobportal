-- Check the industry_id for all jobs in api.raw_jobs
-- This will show us which jobs have which industry_id

SELECT 
    rj.id,
    rj.job_title,
    c.company_name,
    rj.industry_id as job_industry_id,
    i.name as job_industry_name,
    c.industry_id as company_industry_id,
    ci.name as company_industry_name
FROM api.raw_jobs rj
LEFT JOIN api.companies c ON rj.our_company_id = c.id
LEFT JOIN md.industries i ON rj.industry_id = i.id
LEFT JOIN md.industries ci ON c.industry_id = ci.id
ORDER BY rj.id;

-- Expected results for Technology (industry_id = 1):
-- Should show ONLY 3 jobs with job_industry_id = 1
-- If you see 4 jobs, one of them has the wrong industry_id
