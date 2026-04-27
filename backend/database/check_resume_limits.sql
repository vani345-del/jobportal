-- Check user's current resume download limits
-- Replace USER_ID with your actual user ID

SELECT 
    us.id as subscription_id,
    us.user_id,
    s.name as plan_name,
    us.is_addon,
    us.status,
    us.max_resumes_download,
    us.remaining_resumes_download,
    us.max_jobs_tailor,
    us.remaining_jobs_tailor,
    us.start_date,
    us.end_date
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID  -- Replace with your user ID
  AND us.status = 'active'
ORDER BY us.is_addon ASC;

-- Check recent resumes created by user
SELECT 
    id,
    user_id,
    headline,
    resume_origin,
    status,
    created_on
FROM cp.resumes
WHERE user_id = YOUR_USER_ID  -- Replace with your user ID
ORDER BY created_on DESC
LIMIT 10;
