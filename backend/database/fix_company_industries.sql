-- Check current state of companies and their industry_id
SELECT id, company_name, industry_id 
FROM api.companies 
ORDER BY id;

-- Update companies to assign them to the Technology industry (id = 1)
-- Candid Health - Healthcare technology
UPDATE api.companies SET industry_id = 2 WHERE id = 1;

-- Robinhood - Financial technology
UPDATE api.companies SET industry_id = 3 WHERE id = 3;

-- DoorDash - Technology
UPDATE api.companies SET industry_id = 1 WHERE id = 4;

-- PlayOn Sports - Technology/Media
UPDATE api.companies SET industry_id = 1 WHERE id = 5;

-- OpenAI - Technology
UPDATE api.companies SET industry_id = 1 WHERE id = 7;

-- Verify the updates
SELECT 
    c.id,
    c.company_name,
    c.industry_id,
    i.name as industry_name
FROM api.companies c
LEFT JOIN md.industries i ON c.industry_id = i.id
ORDER BY c.id;

-- Also update the raw_jobs to have matching industry_id
UPDATE api.raw_jobs SET industry_id = 2 WHERE our_company_id = 1;
UPDATE api.raw_jobs SET industry_id = 3 WHERE our_company_id = 3;
UPDATE api.raw_jobs SET industry_id = 1 WHERE our_company_id = 4;
UPDATE api.raw_jobs SET industry_id = 1 WHERE our_company_id = 5;
UPDATE api.raw_jobs SET industry_id = 1 WHERE our_company_id = 7;

-- Verify raw_jobs updates
SELECT 
    rj.id,
    c.company_name,
    rj.industry_id,
    i.name as industry_name,
    rj.job_role_id,
    jr.name as job_role_name
FROM api.raw_jobs rj
LEFT JOIN api.companies c ON rj.our_company_id = c.id
LEFT JOIN md.industries i ON rj.industry_id = i.id
LEFT JOIN md.job_roles jr ON rj.job_role_id = jr.id
ORDER BY rj.id;
