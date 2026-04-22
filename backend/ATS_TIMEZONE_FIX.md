# ATS Runs Timezone Fix - Production Ready

## Problem Description

Users with `max_ats_runs_per_month = 1` were seeing blurred sections on the ATS report page even after creating only 1 ATS check. This was caused by a **timezone mismatch** between:

1. **Subscription `start_date`** - Created when user subscribes
2. **ATS Run `created_on`** - Created when user runs ATS check

The TypeORM `MoreThanOrEqual()` operator was comparing these timestamps without explicit UTC timezone handling, leading to incorrect counts.

## Root Cause

The issue is identical to the cover letter timing bug that was previously fixed:

- Database stores timestamps in one timezone
- Application compares timestamps in another timezone
- Result: ATS runs created AFTER subscription start are incorrectly counted as BEFORE
- This causes the system to think the user has exceeded their limit when they haven't

## Solution

Applied the same UTC timezone fix that was used for cover letters:

### Before (Broken):
```typescript
const atsCount = await this.atsRunRepo.count({ 
    where: { 
        user_id: userId, 
        created_on: MoreThanOrEqual(subscriptionStartDate) 
    } 
});
```

### After (Fixed):
```typescript
const atsRunQuery = `
    SELECT ar.id, ar.created_on, ar.user_id
    FROM cp.ats_runs ar
    WHERE ar.user_id = $1 
    AND ar.created_on AT TIME ZONE 'UTC' >= $2 AT TIME ZONE 'UTC'
    ORDER BY ar.created_on ASC
`;

const atsRunResults = await this.atsRunRepo.query(atsRunQuery, [
    userId,
    subscriptionStartDate.toISOString()
]);

const atsCount = atsRunResults.length;
```

## Files Changed

1. **backend/src/subscriptions/subscriptions.service.ts**
   - Updated `canPerformAction()` method - ATS case
   - Updated `getUsageStats()` method - ATS counting
   - Added comprehensive logging for debugging

2. **frontend/src/pages/job-seeker/ats/AtsReportPage.tsx**
   - Created `AtsLimitLockedFeature` component
   - Updated sections to check `atsLimitReached` instead of plan tier
   - Sections affected:
     - Content Quality
     - Work Experience Quality
     - Achievements & Metrics
     - Action Verbs
     - Buzzword Detection
     - Panda subscription image card

3. **backend/database/fix_ats_runs_timezone_production.sql**
   - Verification queries for production
   - Monitoring queries for ongoing health checks

## Testing Checklist

### Backend Testing

1. **Create test user with subscription**
   ```sql
   -- Check user's subscription
   SELECT * FROM cp.user_subscriptions 
   WHERE user_id = :user_id AND status = 'active';
   ```

2. **Create ATS run**
   - User creates 1 ATS check
   - Verify `created_on` timestamp in `cp.ats_runs`

3. **Check usage stats**
   ```bash
   # Call GET /subscriptions/usage endpoint
   # Should return: atsRuns: { current: 1, max: 1 }
   ```

4. **Verify limit check**
   ```bash
   # Call POST /subscriptions/check-limit with action: 'ats'
   # Should return: { allowed: false } (limit reached)
   ```

5. **Check logs**
   ```
   [Subscriptions] ATS Run Limit Check - User: X
   [Subscriptions]   Subscription Start Date: 2024-XX-XXTXX:XX:XX.XXXZ
   [Subscriptions]   ATS Runs Found: 1/1
   ```

### Frontend Testing

1. **User with remaining ATS runs** (e.g., 0/1 used)
   - All sections should show content normally
   - NO blur effect
   - NO "Upgrade to Premium" button

2. **User who reached ATS limit** (e.g., 1/1 used)
   - These sections should show blur + upgrade button:
     - Content Quality
     - Work Experience Quality
     - Achievements & Metrics
     - Action Verbs
     - Buzzword Detection
   - Panda subscription image card should appear

3. **User with unlimited ATS runs** (e.g., premium plan)
   - All sections should show content normally
   - NO restrictions

## Production Deployment Steps

### 1. Pre-Deployment Verification

```sql
-- Run these queries BEFORE deployment to establish baseline

-- Count users with active subscriptions
SELECT COUNT(*) FROM cp.user_subscriptions WHERE status = 'active';

-- Count total ATS runs
SELECT COUNT(*) FROM cp.ats_runs;

-- Check for timing mismatches (should be 0 after fix)
WITH user_subscriptions AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc
    FROM cp.user_subscriptions us
    WHERE us.status = 'active'
)
SELECT COUNT(*) as mismatch_count
FROM cp.ats_runs ar
JOIN user_subscriptions us ON ar.user_id = us.user_id
WHERE ar.created_on AT TIME ZONE 'UTC' < us.start_date_utc;
```

### 2. Deploy Backend Changes

```bash
# 1. Build the backend
cd backend
npm run build

# 2. Deploy to production
# (Use your deployment process - Railway, Docker, etc.)

# 3. Verify deployment
curl https://your-api.com/health
```

### 3. Deploy Frontend Changes

```bash
# 1. Build the frontend
cd frontend
npm run build

# 2. Deploy to production
# (Use your deployment process - Vercel, Netlify, etc.)

# 3. Verify deployment
# Visit https://your-app.com/ats-check/report/:resumeId
```

### 4. Post-Deployment Verification

```sql
-- Monitor ATS run counting after deployment

-- Check recent ATS runs with UTC timestamps
SELECT 
    ar.id,
    ar.user_id,
    ar.created_on AT TIME ZONE 'UTC' as created_on_utc,
    ar.score
FROM cp.ats_runs ar
WHERE ar.created_on > NOW() - INTERVAL '1 hour'
ORDER BY ar.created_on DESC;

-- Verify no timing mismatches for recent runs
WITH user_subscriptions AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc
    FROM cp.user_subscriptions us
    WHERE us.status = 'active'
)
SELECT 
    ar.id,
    ar.user_id,
    ar.created_on AT TIME ZONE 'UTC' as created_on_utc,
    us.start_date_utc,
    CASE 
        WHEN ar.created_on AT TIME ZONE 'UTC' >= us.start_date_utc THEN 'OK'
        ELSE 'MISMATCH'
    END as status
FROM cp.ats_runs ar
JOIN user_subscriptions us ON ar.user_id = us.user_id
WHERE ar.created_on > NOW() - INTERVAL '1 hour'
ORDER BY ar.created_on DESC;
```

### 5. Monitor Application Logs

Look for these log messages:

```
✅ Good:
[Subscriptions] ATS Run Limit Check - User: 123
[Subscriptions]   Subscription Start Date: 2024-01-15T10:00:00.000Z
[Subscriptions]   ATS Runs Found: 1/1

❌ Bad (indicates timing bug still present):
[Subscriptions]   WARNING: 1 ATS runs created BEFORE subscription start!
[Subscriptions]   This indicates a subscription timing bug.
```

## Rollback Plan

If issues are detected after deployment:

1. **Immediate Rollback**
   ```bash
   # Revert to previous deployment
   # (Use your deployment platform's rollback feature)
   ```

2. **Verify Rollback**
   ```bash
   # Check that previous version is running
   curl https://your-api.com/health
   ```

3. **Investigate**
   - Check application logs
   - Run verification queries
   - Identify root cause

## Monitoring & Alerts

### Key Metrics to Monitor

1. **ATS Run Count Accuracy**
   - Compare `atsRuns.current` from API vs database count
   - Should always match

2. **Timing Mismatches**
   - ATS runs created before subscription start
   - Should be 0

3. **User Complaints**
   - Users reporting incorrect limits
   - Sections incorrectly blurred

### Monitoring Queries

Run these daily for the first week after deployment:

```sql
-- Daily ATS runs timing health check
WITH user_subscriptions AS (
    SELECT 
        us.user_id,
        us.start_date AT TIME ZONE 'UTC' as start_date_utc,
        s.name as plan_name
    FROM cp.user_subscriptions us
    JOIN cp.subscriptions s ON us.subscription_id = s.id
    WHERE us.status = 'active'
)
SELECT 
    DATE(ar.created_on) as run_date,
    COUNT(*) as total_runs,
    COUNT(CASE WHEN ar.created_on AT TIME ZONE 'UTC' < us.start_date_utc THEN 1 END) as before_subscription,
    COUNT(CASE WHEN ar.created_on AT TIME ZONE 'UTC' >= us.start_date_utc THEN 1 END) as after_subscription
FROM cp.ats_runs ar
JOIN user_subscriptions us ON ar.user_id = us.user_id
WHERE ar.created_on > NOW() - INTERVAL '7 days'
GROUP BY DATE(ar.created_on)
ORDER BY run_date DESC;
```

## Success Criteria

✅ **Fix is successful when:**

1. Users with `max_ats_runs_per_month = 1` can create 1 ATS check and see all content
2. After reaching the limit, sections are correctly blurred
3. No timing mismatches in database queries
4. Application logs show correct ATS run counts
5. No user complaints about incorrect limits

## Related Documentation

- `backend/database/fix_subscription_timing.sql` - Cover letter timezone fix (same pattern)
- `backend/database/USAGE_TRACKING_GUIDE.md` - Usage tracking documentation
- `backend/database/MONITORING_SETUP.md` - Monitoring setup guide
- `.kiro/specs/subscription-timing-fix/` - Original subscription timing bug spec

## Contact

For questions or issues with this fix, contact the development team.
