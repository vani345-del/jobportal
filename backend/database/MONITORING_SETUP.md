# Subscription Timing Monitoring Setup

## Overview

This document describes the monitoring and alerting setup for detecting subscription timing mismatches. The monitoring system ensures that the subscription timing bug (where cover letters appear to be created before subscription start) does not reoccur.

**Related Spec**: `.kiro/specs/subscription-timing-fix/design.md`

**Requirements**: 2.3 (Bugfix Requirements)

## Monitoring Queries

### Query 1: Timing Mismatch Detection

**File**: `backend/database/monitor_subscription_timing_mismatch.sql`

**Purpose**: Detect users with cover letters created before subscription start date

**Query**:
```sql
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
```

**Expected Result**: 0 rows (no timing mismatches)

**Interpretation**:
- **0 rows**: System is healthy, no timing mismatches detected
- **> 0 rows**: Timing mismatch detected, immediate investigation required
- **time_difference > 1 hour**: Likely indicates JavaScript timezone conversion bug has reoccurred

### Query 2: Subscription Usage Tracking

**File**: `backend/database/monitor_subscription_usage_tracking.sql`

**Purpose**: Track cover letter usage by subscription plan and detect free plan limit violations

**Query 1 - Usage Summary by Plan**:
```sql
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
```

**Expected Result**: Summary statistics showing average and maximum cover letter usage per plan

**Interpretation**:
- **Free plan max_cover_letters = 1**: System is correctly enforcing free plan limit
- **Free plan max_cover_letters > 1**: Limit enforcement failure, investigation required
- **Paid plan avg_cover_letters**: Useful for capacity planning and feature usage analysis

**Query 2 - Free Plan Limit Violations**:
```sql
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
```

**Expected Result**: 0 rows (no free plan users exceeding 1 cover letter limit)

**Interpretation**:
- **0 rows**: Free plan limit enforcement is working correctly
- **> 0 rows**: Limit enforcement failure, indicates subscription timing bug or logic error
- **cover_letter_count > 3**: Severe limit bypass, requires immediate investigation

## Alert Configuration

### Alert Setup Options

#### Option 1: PostgreSQL Scheduled Job (pg_cron)

If your PostgreSQL instance supports `pg_cron`, you can schedule the monitoring query to run automatically:

```sql
-- Install pg_cron extension (requires superuser)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule daily monitoring check at 00:00 UTC
SELECT cron.schedule(
    'subscription-timing-check',
    '0 0 * * *',
    $$
    DO $$
    DECLARE
        mismatch_count INTEGER;
    BEGIN
        SELECT COUNT(*) INTO mismatch_count
        FROM cp.user_subscriptions us
        INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
        WHERE us.start_date > cl."createdOn" AND us.status = 'active';
        
        IF mismatch_count > 0 THEN
            RAISE WARNING 'Subscription timing mismatch detected: % affected users', mismatch_count;
        END IF;
    END $$;
    $$
);
```

**Alert 2: Free Plan Limit Violations**

```sql
-- Schedule daily usage tracking check at 01:00 UTC
SELECT cron.schedule(
    'subscription-usage-check',
    '0 1 * * *',
    $$
    DO $$
    DECLARE
        violation_count INTEGER;
    BEGIN
        SELECT COUNT(*) INTO violation_count
        FROM cp.user_subscriptions us
        INNER JOIN cp.subscriptions s ON s.id = us.subscription_id
        INNER JOIN cp.cover_letters cl ON cl."userId" = us.user_id
        WHERE us.status = 'active'
          AND s.name = 'Free'
        GROUP BY us.user_id
        HAVING COUNT(cl.id) > 1;
        
        IF violation_count > 0 THEN
            RAISE WARNING 'Free plan limit violations detected: % users exceeding 1 cover letter limit', violation_count;
        END IF;
    END $$;
    $$
);
```

#### Option 2: Application-Level Monitoring (NestJS Scheduled Task)

Create a scheduled task in the NestJS application:

```typescript
// backend/src/monitoring/subscription-timing-monitor.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSubscription } from '../users/entities/user-subscription.entity';

@Injectable()
export class SubscriptionTimingMonitorService {
  private readonly logger = new Logger(SubscriptionTimingMonitorService.name);

  constructor(
    @InjectRepository(UserSubscription)
    private subscriptionRepo: Repository<UserSubscription>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async checkSubscriptionTimingMismatches() {
    const query = `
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
    `;

    const results = await this.subscriptionRepo.query(query);

    if (results.length > 0) {
      this.logger.error(
        `Subscription timing mismatch detected: ${results.length} affected users`,
        { affectedUsers: results }
      );
      
      // Send alert notification (implement based on your notification system)
      await this.sendAlert(results);
    } else {
      this.logger.log('Subscription timing check passed: no mismatches detected');
    }
  }

  private async sendAlert(affectedUsers: any[]) {
    // Implement alert notification logic here
    // Options: Email, Slack, PagerDuty, etc.
  }
}
```

**Service 2: Usage Tracking Monitor**

```typescript
// backend/src/monitoring/subscription-usage-monitor.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSubscription } from '../users/entities/user-subscription.entity';

@Injectable()
export class SubscriptionUsageMonitorService {
  private readonly logger = new Logger(SubscriptionUsageMonitorService.name);

  constructor(
    @InjectRepository(UserSubscription)
    private subscriptionRepo: Repository<UserSubscription>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async checkFreePlanLimitViolations() {
    const query = `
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
      ORDER BY cover_letter_count DESC
    `;

    const violations = await this.subscriptionRepo.query(query);

    if (violations.length > 0) {
      this.logger.error(
        `Free plan limit violations detected: ${violations.length} users exceeding 1 cover letter limit`,
        { violatingUsers: violations }
      );
      
      // Send alert notification
      await this.sendAlert(violations);
    } else {
      this.logger.log('Free plan usage check passed: no limit violations detected');
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async generateDailyUsageReport() {
    const query = `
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
      ORDER BY s.name
    `;

    const usageStats = await this.subscriptionRepo.query(query);

    this.logger.log('Daily subscription usage report generated', { usageStats });
    
    // Send daily report (implement based on your reporting system)
    await this.sendDailyReport(usageStats);
  }

  private async sendAlert(violatingUsers: any[]) {
    // Implement alert notification logic here
    // Options: Email, Slack, PagerDuty, etc.
  }

  private async sendDailyReport(usageStats: any[]) {
    // Implement daily report delivery logic here
    // Options: Email, Slack, Dashboard, etc.
  }
}
```

#### Option 3: External Monitoring Service

Use an external monitoring service like Datadog, New Relic, or custom monitoring:

1. **Datadog**: Create a custom metric query in Datadog PostgreSQL integration
2. **New Relic**: Set up a custom SQL query monitor
3. **Grafana**: Create a dashboard with PostgreSQL data source
4. **Custom Script**: Run the query via cron job and send alerts

Example cron job script:

```bash
#!/bin/bash
# /opt/monitoring/check_subscription_timing.sh

QUERY="SELECT COUNT(*) FROM cp.user_subscriptions us INNER JOIN cp.cover_letters cl ON cl.\"userId\" = us.user_id WHERE us.start_date > cl.\"createdOn\" AND us.status = 'active';"

RESULT=$(psql -h $DB_HOST -U $DB_USER -d $DB_NAME -t -c "$QUERY")

if [ "$RESULT" -gt 0 ]; then
    echo "ALERT: Subscription timing mismatch detected: $RESULT affected users"
    # Send alert (e.g., via curl to Slack webhook)
    curl -X POST -H 'Content-type: application/json' \
        --data "{\"text\":\"🚨 Subscription timing mismatch: $RESULT users affected\"}" \
        $SLACK_WEBHOOK_URL
fi
```

Add to crontab:
```
0 0 * * * /opt/monitoring/check_subscription_timing.sh
0 1 * * * /opt/monitoring/check_subscription_usage.sh
```

**Script 2: Usage Tracking Check**

```bash
#!/bin/bash
# /opt/monitoring/check_subscription_usage.sh

# Check for free plan limit violations
VIOLATION_QUERY="SELECT COUNT(*) FROM (SELECT us.user_id FROM cp.user_subscriptions us INNER JOIN cp.subscriptions s ON s.id = us.subscription_id INNER JOIN cp.cover_letters cl ON cl.\"userId\" = us.user_id WHERE us.status = 'active' AND s.name = 'Free' GROUP BY us.user_id HAVING COUNT(cl.id) > 1) AS violations;"

VIOLATION_COUNT=$(psql -h $DB_HOST -U $DB_USER -d $DB_NAME -t -c "$VIOLATION_QUERY")

if [ "$VIOLATION_COUNT" -gt 0 ]; then
    echo "ALERT: Free plan limit violations detected: $VIOLATION_COUNT users"
    curl -X POST -H 'Content-type: application/json' \
        --data "{\"text\":\"⚠️ Free plan limit violations: $VIOLATION_COUNT users exceeding 1 cover letter limit\"}" \
        $SLACK_WEBHOOK_URL
fi

# Generate daily usage report
USAGE_QUERY="SELECT s.name AS plan_name, COUNT(DISTINCT us.user_id) AS user_count, AVG(COALESCE(cover_letter_count, 0)) AS avg_cover_letters, MAX(COALESCE(cover_letter_count, 0)) AS max_cover_letters FROM cp.user_subscriptions us INNER JOIN cp.subscriptions s ON s.id = us.subscription_id LEFT JOIN (SELECT \"userId\", COUNT(*) AS cover_letter_count FROM cp.cover_letters GROUP BY \"userId\") cl ON cl.\"userId\" = us.user_id WHERE us.status = 'active' GROUP BY s.name ORDER BY s.name;"

USAGE_REPORT=$(psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "$USAGE_QUERY")

echo "Daily Subscription Usage Report - $(date)"
echo "$USAGE_REPORT"

# Send daily report to Slack
curl -X POST -H 'Content-type: application/json' \
    --data "{\"text\":\"📊 Daily Subscription Usage Report\n\`\`\`$USAGE_REPORT\`\`\`\"}" \
    $SLACK_WEBHOOK_URL
```

## Notification Channels

### Recommended Notification Setup

1. **Email Alerts**
   - Recipients: Engineering team, DevOps team
   - **Timing Mismatch Alert**:
     - Subject: `[ALERT] Subscription Timing Mismatch Detected`
     - Body: Include affected user IDs and time differences
   - **Usage Violation Alert**:
     - Subject: `[ALERT] Free Plan Limit Violations Detected`
     - Body: Include user IDs and cover letter counts
   - **Daily Usage Report**:
     - Subject: `[REPORT] Daily Subscription Usage Summary`
     - Body: Include usage statistics by plan

2. **Slack Alerts**
   - Channel: `#alerts` or `#engineering-alerts`
   - **Timing Mismatch Message**:
     ```
     🚨 Subscription Timing Mismatch Detected
     Affected Users: {count}
     Time: {timestamp}
     Query: backend/database/monitor_subscription_timing_mismatch.sql
     Action Required: Investigate and run fix_subscription_timing.sql
     ```
   - **Usage Violation Message**:
     ```
     ⚠️ Free Plan Limit Violations Detected
     Affected Users: {count}
     Time: {timestamp}
     Query: backend/database/monitor_subscription_usage_tracking.sql
     Action Required: Investigate subscription limit enforcement logic
     ```
   - **Daily Usage Report Message**:
     ```
     📊 Daily Subscription Usage Report
     Free Plan: {user_count} users, avg {avg_cover_letters} cover letters
     Paid Plans: {user_count} users, avg {avg_cover_letters} cover letters
     Time: {timestamp}
     ```

3. **PagerDuty (for critical cases)**
   - **Timing Mismatch Trigger**: > 10 affected users
   - **Usage Violation Trigger**: > 5 free plan users exceeding limit
   - Severity: High
   - Escalation: Page on-call engineer

## Alert Response Procedures

### Procedure 1: Timing Mismatch Alert Response

**When Alert Triggers**:

1. **Immediate Actions**:
   - Run the monitoring query to get affected user IDs
   - Check recent code deployments for changes to subscription creation logic
   - Review application logs for errors or warnings

2. **Investigation**:
   - Verify if affected users can create cover letters beyond their limits
   - Check if `start_date` is being set by JavaScript `new Date()` instead of database default
   - Review recent changes to `UsersService.findOrCreateByClerkId()` or `SubscriptionsService.verifyPayment()`

3. **Remediation**:
   - If code regression detected: Revert the problematic deployment
   - Run `backend/database/fix_subscription_timing.sql` to correct affected users
   - Verify fix with validation query (should return 0 rows)

4. **Post-Incident**:
   - Document root cause in incident report
   - Update tests to prevent regression
   - Review code review process for subscription-related changes

### Procedure 2: Usage Violation Alert Response

**When Alert Triggers**:

1. **Immediate Actions**:
   - Run the free plan violation query to get affected user IDs and cover letter counts
   - Check if timing mismatch is causing the violation (run timing mismatch query)
   - Review recent changes to `canPerformAction()` or subscription limit enforcement logic

2. **Investigation**:
   - Verify if affected users have correct subscription `start_date` timestamps
   - Check if cover letter creation bypassed the `canPerformAction()` check
   - Review application logs for "Cover Letter Limit Check" entries for affected users
   - Verify subscription plan limits are correctly configured in database

3. **Remediation**:
   - If timing mismatch detected: Follow Procedure 1 (Timing Mismatch Alert Response)
   - If limit enforcement logic broken: Revert problematic deployment and fix code
   - If users manually bypassed limits: Review access controls and audit logs
   - Consider temporarily disabling cover letter creation for affected users until investigation complete

4. **Post-Incident**:
   - Document root cause and affected user count
   - Update limit enforcement tests to prevent regression
   - Review frontend upgrade modal display logic
   - Consider adding additional validation layers for subscription limits

### Procedure 3: Daily Usage Report Review

**Regular Review Process**:

1. **Check Report Metrics**:
   - Verify free plan max_cover_letters = 1 (no violations)
   - Review paid plan usage trends for capacity planning
   - Compare with previous day's report for anomalies

2. **Anomaly Detection**:
   - Sudden spike in free plan users: Investigate marketing campaigns or viral growth
   - Sudden drop in paid plan usage: Investigate service issues or user churn
   - Unusual max_cover_letters values: Investigate potential limit bypass

3. **Action Items**:
   - If anomalies detected: Escalate to engineering team for investigation
   - If trends indicate capacity issues: Escalate to infrastructure team
   - If usage patterns change significantly: Update monitoring thresholds

## Validation

### After Setup

**Validate Timing Mismatch Monitoring**:

Run the monitoring query manually to verify it works:

```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/monitor_subscription_timing_mismatch.sql
```

Expected output: 0 rows

**Validate Usage Tracking Monitoring**:

Run the usage tracking queries manually to verify they work:

```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f backend/database/monitor_subscription_usage_tracking.sql
```

Expected output:
- Query 1: Summary statistics by plan (should show Free plan max = 1)
- Query 2: 0 rows (no free plan violations)

### Testing Alert System

To test the alert system (in staging/development only):

**Test Timing Mismatch Alert**:
1. Manually create a test user with incorrect subscription timing
2. Verify the monitoring query detects the mismatch
3. Verify alert notification is sent
4. Clean up test data

**Test Usage Violation Alert**:
1. Manually create a test free plan user with 2+ cover letters (bypass limit check)
2. Verify the usage tracking query detects the violation
3. Verify alert notification is sent
4. Clean up test data

**Test Daily Usage Report**:
1. Trigger the daily report generation manually
2. Verify report includes all active subscription plans
3. Verify report is delivered to configured channels
4. Review report format and readability

## Maintenance

### Regular Reviews

- **Daily**: Review daily usage reports for anomalies
- **Weekly**: Review monitoring logs to ensure checks are running
- **Monthly**: Verify alert notification channels are working
- **Quarterly**: Review and update alert thresholds if needed

### Query Performance

**Timing Mismatch Query** uses indexes on:
- `cp.user_subscriptions.user_id`
- `cp.user_subscriptions.status`
- `cp.cover_letters.userId`
- `cp.cover_letters.createdOn`

**Usage Tracking Query** uses indexes on:
- `cp.user_subscriptions.subscription_id`
- `cp.user_subscriptions.status`
- `cp.subscriptions.id`
- `cp.cover_letters.userId`

If query performance degrades:
1. Check index health: `ANALYZE cp.user_subscriptions; ANALYZE cp.cover_letters; ANALYZE cp.subscriptions;`
2. Review query execution plan: `EXPLAIN ANALYZE <query>`
3. Consider adding composite index if needed

### Data Retention

**Daily Usage Reports**:
- Retain reports for 90 days for trend analysis
- Archive older reports to long-term storage
- Consider aggregating historical data for long-term analytics

## Related Documentation

- **Bugfix Spec**: `.kiro/specs/subscription-timing-fix/bugfix.md`
- **Design Document**: `.kiro/specs/subscription-timing-fix/design.md`
- **Migration Script**: `backend/database/fix_subscription_timing.sql`
- **Timing Mismatch Query**: `backend/database/monitor_subscription_timing_mismatch.sql`
- **Usage Tracking Query**: `backend/database/monitor_subscription_usage_tracking.sql`
- **Implementation Guide**: `.kiro/specs/subscription-timing-fix/IMPLEMENTATION_GUIDE.md`

## Contact

For questions or issues with monitoring setup:
- Engineering Team: [engineering@careerpanda.ai]
- DevOps Team: [devops@careerpanda.ai]
- On-Call: [PagerDuty rotation]
