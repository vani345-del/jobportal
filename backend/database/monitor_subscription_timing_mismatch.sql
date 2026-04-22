-- Monitoring Query: Subscription Timing Mismatch Detection
-- Purpose: Detect users with cover letters created before subscription start date
-- This query should return 0 rows after the subscription timing fix is applied
-- If any rows are returned, it indicates a timing mismatch bug has reoccurred
--
-- Usage:
--   Run this query periodically (e.g., daily) as a monitoring check
--   Set up an alert to trigger if the query returns any rows
--   Configure alert notification channel (email, Slack, etc.)
--
-- Related: .kiro/specs/subscription-timing-fix/design.md
-- Requirements: 2.3

SELECT 
    us.user_id,
    us.start_date AS subscription_start,
    MIN(cl."createdOn") AS earliest_cover_letter,
    us.start_date - MIN(cl."createdOn") AS time_difference
FROM cp.user_subscriptions us
INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
WHERE us.start_date > cl."createdOn" 
  AND us.status = 'active'
GROUP BY us.user_id, us.start_date
ORDER BY time_difference DESC;

-- Expected Result: 0 rows (no timing mismatches)
-- If rows are returned:
--   1. Investigate the affected user_id(s)
--   2. Check if the subscription was created using JavaScript new Date() instead of database CURRENT_TIMESTAMP
--   3. Review recent code changes to subscription creation logic
--   4. Run the fix_subscription_timing.sql migration for affected users
--
-- Alert Configuration:
--   - Trigger: Query returns > 0 rows
--   - Severity: High (indicates subscription limit checks may fail)
--   - Notification: Email to engineering team, Slack #alerts channel
--   - Frequency: Daily at 00:00 UTC
--   - Escalation: If > 10 affected users, page on-call engineer
