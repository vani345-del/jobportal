-- =========================================================================
-- UPDATE: api.get_jobs Stored Procedure Logic
-- Purpose: Support "Nurse at Amazon" case by checking industries at both 
--          Job and Company levels.
-- =========================================================================

-- IMPORTANT: This is the updated WHERE clause logic for the industry filter.
-- Find the line in your api.get_jobs procedure where p_industries is checked,
-- and update it to look like this:

/*
...
WHERE 
    (p_industries IS NULL OR r.industry_id = ANY(p_industries) OR c.industry_id = ANY(p_industries))
    AND (p_companies IS NULL OR r.our_company_id = ANY(p_companies))
    -- ... other filters
...
*/

-- FULL CONCEPTUAL LOGIC:
-- If a user filters by "Healthcare", we return:
-- 1. Jobs explicitly tagged as "Healthcare" (Functional Context).
-- 2. Any job at a company tagged as "Healthcare" (Vertical Context).

-- Note: The SP already handles p_companies which we added to SearchJobsDto.
