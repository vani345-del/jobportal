-- Populate job_role_id in api.raw_jobs based on the role text field
-- This matches the role text to the appropriate job role in md.job_roles

-- Update Candid Health job (Software Engineer New Grad)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE id = 1 AND our_company_id = 1;

-- Update Robinhood job (Software Engineer, Backend)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE id = 3 AND our_company_id = 3;

-- Update DoorDash job (Software Engineer, Frontend)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE id = 4 AND our_company_id = 4;

-- Update PlayOn Sports job (Software Engineer, Full Stack)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE id = 5 AND our_company_id = 5;

-- Update OpenAI job (Full Stack Software Engineer, Growth)
UPDATE api.raw_jobs 
SET job_role_id = 2 
WHERE id = 7 AND our_company_id = 7;

-- Verify the updates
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
