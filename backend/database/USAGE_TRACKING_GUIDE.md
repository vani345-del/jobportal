# Subscription Usage Tracking Guide

## Overview

This guide explains how to use the subscription usage tracking queries to monitor cover letter usage across subscription plans and detect free plan limit violations.

**Related Files**:
- Query File: `backend/database/monitor_subscription_usage_tracking.sql`
- Monitoring Setup: `backend/database/MONITORING_SETUP.md`
- Bugfix Spec: `.kiro/specs/subscription-timing-fix/bugfix.md`

**Requirements**: Validates Requirement 2.4 (Free plan limit enforcement)

## Queries

### Query 1: Usage Summary by Plan

**Purpose**: Track average and maximum cover letter usage across all subscription plans

**Usage**:
```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "
SELECT 
    s.name AS plan_name,
    COUNT(DISTINCT us.user_id) AS user_count,
    AVG(COALESCE(cover_letter_count, 0)) AS avg_cover_letters,
    MAX(COALESCE(cover_letter_count, 0)) AS max_cover_letters
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
LEFT JOIN (
    SELECT \"userId\", COUNT(*) AS cover_letter_count
    FROM cp.cover_letters 
    GROUP BY \"userId\"
) cl ON cl.\"userId\" = us.user_id
WHERE us.status = 'active'
GROUP BY s.name
ORDER BY s.name;
"
```

**Expected Output**:
```
 plan_name | user_count | avg_cover_letters | max_cover_letters
-----------+------------+-------------------+-------------------
 Free      |        150 |              0.85 |                 1
 Pro       |         45 |              8.20 |                25
 Premium   |         12 |             15.50 |                50
```

**Interpretation**:
- **Free plan max_cover_letters = 1**: ✅ Limit enforcement working correctly
- **Free plan max_cover_letters > 1**: ❌ Limit enforcement failure - investigate immediately
- **Paid plan averages**: Use for capacity planning and feature usage analysis

### Query 2: Free Plan Limit Violations

**Purpose**: Detect free plan users who have exceeded the 1 cover letter limit

**Usage**:
```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "
SELECT 
    us.user_id,
    s.name AS plan_name,
    COUNT(cl.id) AS cover_letter_count,
    us.start_date AS subscription_start,
    MIN(cl.\"createdOn\") AS earliest_cover_letter,
    MAX(cl.\"createdOn\") AS latest_cover_letter
FROM cp.user_subscriptions us
INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
INNER JOIN cp.cover_letters cl ON cl.\"userId\" = us.user_id
WHERE us.status = 'active'
  AND s.name = 'Free'
GROUP BY us.user_id, s.name, us.start_date
HAVING COUNT(cl.id) > 1
ORDER BY cover_letter_count DESC;
"
```

**Expected Output**: 0 rows (no violations)

**If Violations Found**:
```
 user_id | plan_name | cover_letter_count | subscription_start  | earliest_cover_letter | latest_cover_letter
---------+-----------+--------------------+---------------------+-----------------------+---------------------
    1234 | Free      |                  3 | 2024-01-15 09:10:00 | 2024-01-15 09:15:00   | 2024-01-15 10:30:00
    5678 | Free      |                  2 | 2024-01-16 14:20:00 | 2024-01-16 14:25:00   | 2024-01-16 15:00:00
```

**Action Required**:
1. Check if subscription timing mismatch is causing the violation
2. Investigate subscription limit enforcement logic
3. Review application logs for affected users
4. Follow alert response procedure in MONITORING_SETUP.md

## Running Queries

### Manual Execution

**Run all queries from file**:
```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/monitor_subscription_usage_tracking.sql
```

**Run specific query**:
```bash
# Usage summary
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT s.name AS plan_name, COUNT(DISTINCT us.user_id) AS user_count, AVG(COALESCE(cover_letter_count, 0)) AS avg_cover_letters, MAX(COALESCE(cover_letter_count, 0)) AS max_cover_letters FROM cp.user_subscriptions us INNER JOIN cp.subscriptions s ON s.id = us.subscription_id LEFT JOIN (SELECT \"userId\", COUNT(*) AS cover_letter_count FROM cp.cover_letters GROUP BY \"userId\") cl ON cl.\"userId\" = us.user_id WHERE us.status = 'active' GROUP BY s.name ORDER BY s.name;"

# Free plan violations
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT us.user_id, s.name AS plan_name, COUNT(cl.id) AS cover_letter_count, us.start_date AS subscription_start, MIN(cl.\"createdOn\") AS earliest_cover_letter, MAX(cl.\"createdOn\") AS latest_cover_letter FROM cp.user_subscriptions us INNER JOIN cp.subscriptions s ON s.id = us.subscription_id INNER JOIN cp.cover_letters cl ON cl.\"userId\" = us.user_id WHERE us.status = 'active' AND s.name = 'Free' GROUP BY us.user_id, s.name, us.start_date HAVING COUNT(cl.id) > 1 ORDER BY cover_letter_count DESC;"
```

### Automated Monitoring

See `backend/database/MONITORING_SETUP.md` for:
- PostgreSQL scheduled jobs (pg_cron)
- NestJS scheduled tasks
- External monitoring service integration
- Cron job scripts

## Alert Configuration

### Daily Usage Report

**Schedule**: Every day at 02:00 UTC

**Purpose**: Track usage trends and detect anomalies

**Delivery**: Email, Slack, or dashboard

**Report Format**:
```
📊 Daily Subscription Usage Report - 2024-01-20

Plan Summary:
- Free: 150 users, avg 0.85 cover letters, max 1
- Pro: 45 users, avg 8.20 cover letters, max 25
- Premium: 12 users, avg 15.50 cover letters, max 50

Status: ✅ All limits enforced correctly
```

### Free Plan Violation Alert

**Schedule**: Every day at 01:00 UTC

**Trigger**: Any free plan user with > 1 cover letter

**Severity**: High (indicates limit enforcement failure)

**Alert Format**:
```
⚠️ Free Plan Limit Violations Detected

Affected Users: 2
Time: 2024-01-20 01:00:00 UTC
Query: backend/database/monitor_subscription_usage_tracking.sql

Action Required: Investigate subscription limit enforcement logic

Details:
- User 1234: 3 cover letters
- User 5678: 2 cover letters
```

## Troubleshooting

### No Data Returned

**Possible Causes**:
1. No active subscriptions in database
2. No cover letters created yet
3. Database connection issue

**Solution**:
```sql
-- Verify active subscriptions exist
SELECT COUNT(*) FROM cp.user_subscriptions WHERE status = 'active';

-- Verify cover letters exist
SELECT COUNT(*) FROM cp.cover_letters;

-- Verify subscriptions table has data
SELECT * FROM cp.subscriptions;
```

### Query Performance Issues

**Symptoms**:
- Query takes > 5 seconds to execute
- Database CPU usage spikes during query

**Solution**:
```sql
-- Check index health
ANALYZE cp.user_subscriptions;
ANALYZE cp.cover_letters;
ANALYZE cp.subscriptions;

-- Review query execution plan
EXPLAIN ANALYZE <query>;

-- Consider adding composite index
CREATE INDEX idx_user_subscriptions_status_subscription_id 
ON cp.user_subscriptions(status, subscription_id);
```

### Unexpected Violations

**Symptoms**:
- Free plan users showing > 1 cover letter
- Usage summary shows max > 1 for Free plan

**Investigation Steps**:
1. Check for subscription timing mismatch:
   ```bash
   psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/monitor_subscription_timing_mismatch.sql
   ```

2. Review application logs for affected users:
   ```bash
   grep "Cover Letter Limit Check" logs/application.log | grep "user_id: 1234"
   ```

3. Verify subscription plan configuration:
   ```sql
   SELECT * FROM cp.subscriptions WHERE name = 'Free';
   ```

4. Check if limit enforcement is bypassed:
   ```sql
   -- Review cover letter creation timestamps
   SELECT * FROM cp.cover_letters WHERE "userId" = 1234 ORDER BY "createdOn";
   ```

## Best Practices

1. **Run Daily**: Execute usage summary query daily to track trends
2. **Monitor Alerts**: Set up automated alerts for free plan violations
3. **Review Trends**: Compare daily reports to detect anomalies
4. **Investigate Immediately**: Any free plan violation requires immediate investigation
5. **Document Findings**: Keep incident reports for all violations
6. **Update Thresholds**: Adjust alert thresholds based on usage patterns

## Related Documentation

- **Monitoring Setup**: `backend/database/MONITORING_SETUP.md`
- **Timing Mismatch Query**: `backend/database/monitor_subscription_timing_mismatch.sql`
- **Migration Script**: `backend/database/fix_subscription_timing.sql`
- **Bugfix Spec**: `.kiro/specs/subscription-timing-fix/bugfix.md`
- **Design Document**: `.kiro/specs/subscription-timing-fix/design.md`

## Contact

For questions or issues:
- Engineering Team: [engineering@careerpanda.ai]
- DevOps Team: [devops@careerpanda.ai]
- On-Call: [PagerDuty rotation]
