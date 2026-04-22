-- Subscription Usage Tracking Query
-- Purpose: Track cover letter usage by subscription plan to detect limit violations
-- Related Spec: .kiro/specs/subscription-timing-fix/design.md
-- Requirements: 2.4 (Bugfix Requirements)

-- Query to track cover letter usage by plan
SELECT 
    s.name AS plan_name,
    COUNT(DISTINCT us.user_id) AS user_count,
    AVG(COALESCE(cover_letter_count, 0)) AS avg_cover_letters,
    MAX(COALESCE(cover_letter_count, 0)) AS max_cover_letters
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
LEFT JOIN (
    SELECT "userId", COUNT(*) AS cover_letter_count
    FROM cp.cover_letters 
    GROUP BY "userId"
) cl ON cl."userId" = us.user_id
WHERE us.status = 'active'
GROUP BY s.name
ORDER BY s.name;

-- Query to detect free plan users exceeding 1 cover letter limit
SELECT 
    us.user_id,
    s.name AS plan_name,
    COUNT(cl.id) AS cover_letter_count,
    us.start_date AS subscription_start,
    MIN(cl."createdOn") AS earliest_cover_letter,
    MAX(cl."createdOn") AS latest_cover_letter
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
WHERE us.status = 'active'
  AND s.name = 'Free'
GROUP BY us.user_id, s.name, us.start_date
HAVING COUNT(cl.id) > 1
ORDER BY cover_letter_count DESC;
