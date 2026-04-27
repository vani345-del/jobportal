# Debug: Merged Limits Not Showing After Upgrade

## Problem
After upgrading to a new plan while the old plan is still active, the billing page shows only the new plan's limits instead of the merged limits (old remaining + new max).

## Expected Behavior (Config Mode)

### Scenario 1: Upgrade WITHIN Active Plan
- **Old Plan**: Basic, expires in 10 days, 3 resumes remaining
- **New Plan**: Premium, 10 resumes max
- **Expected Result**: 3 + 10 = **13 resumes** ✅

### Scenario 2: Upgrade AFTER Plan Expires
- **Old Plan**: Basic, expired 2 days ago, 3 resumes remaining
- **New Plan**: Premium, 10 resumes max
- **Expected Result**: **10 resumes** (old discarded) ✅

---

## Diagnostic Steps

### Step 1: Check Backend Logs

When you upgrade a plan, you should see these logs in your backend console:

```
[Subscriptions] ========================================
[Subscriptions] ✅ UPGRADE MODE: CONFIG
[Subscriptions] ========================================
[Subscriptions] Processing upgrade in config mode
[Subscriptions] ========================================
[Subscriptions] CALCULATE MERGED LIMITS - DETAILED DEBUG
[Subscriptions] ========================================
[Subscriptions] Current Plan: Basic
[Subscriptions] Current End Date: 2026-05-07T...
[Subscriptions] Current Time: 2026-04-27T...
[Subscriptions] Is Expired: false
[Subscriptions] Current Remaining Resumes: 3
[Subscriptions] Current Remaining Cover Letters: 5
[Subscriptions] New Plan: Premium
[Subscriptions] New Max Resumes: 10
[Subscriptions] New Max Cover Letters: 10
[Subscriptions] ========================================
[Subscriptions] Current plan ACTIVE - merging limits (old remaining + new max)
[Subscriptions] Example: Resumes = 3 (old) + 10 (new) = 13 (total)
[Subscriptions] Config mode: Merged limits assigned
[Subscriptions] DETAILED LIMIT BREAKDOWN:
[Subscriptions]   - Resumes: 13
[Subscriptions]   - Cover Letters: 15
[Subscriptions]   - ATS Checks: 8
[Subscriptions]   - Job Matches: 20
[Subscriptions]   - Job Applies: 12
[Subscriptions]   - Job Tailors: 13
```

**If you DON'T see these logs**, the code is not being executed or config mode is not active.

### Step 2: Run Database Diagnostic Script

Run the SQL script to check your actual data:

```bash
# Open the script in pgAdmin or your SQL client
backend/database/debug_upgrade_limits.sql
```

**Replace `YOUR_USER_ID`** with your actual user ID in all queries.

The script will show you:
1. ✅ Config mode setting
2. ✅ Your current subscription details
3. ✅ Whether your plan is expired or active
4. ✅ What the merged limits SHOULD be
5. ✅ What the merged limits ACTUALLY are
6. ✅ Whether they match (✅ CORRECT or ❌ WRONG)

### Step 3: Check Database Config

```sql
SELECT * FROM md.config_keys WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

**Expected Result:**
```
key                   | value  
PAYMENT_UPGRADE_TYPE  | config
```

**If missing or wrong**, run:
```sql
UPDATE md.config_keys SET value = 'config' WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

Then **RESTART backend server**.

---

## Common Issues and Fixes

### Issue 1: Backend Logs Show "PAYMENT MODE" Instead of "CONFIG MODE"

**Cause**: `PAYMENT_UPGRADE_TYPE` is not set to 'config' in database

**Fix**:
```sql
UPDATE md.config_keys SET value = 'config' WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

Then restart backend:
```bash
cd backend
npm run start:dev
```

### Issue 2: No Detailed Logs Showing

**Cause**: You're running an old version of the code without the new logging

**Fix**: 
1. Pull the latest code changes
2. Restart backend server
3. Try upgrading again

### Issue 3: Logs Show Merged Limits But Billing Page Shows Fresh Limits

**Cause**: The limits were calculated correctly but not saved to database

**Check**: Run this query to see what's actually in the database:
```sql
SELECT 
    s.name as plan_name,
    us.remaining_resumes_download,
    us.remaining_cover_letters_download,
    us.remaining_ats_checks
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID
  AND us.status = 'active'
ORDER BY us.start_date DESC;
```

**If the values are wrong**, you can manually fix them:
```sql
UPDATE cp.user_subscriptions
SET 
    remaining_resumes_download = 13,  -- old + new
    remaining_cover_letters_download = 15,  -- old + new
    remaining_ats_checks = 8,  -- old + new
    remaining_job_match = 20,  -- old + new
    remaining_jobs_apply = 12,  -- old + new
    remaining_jobs_tailor = 13  -- old + new
WHERE user_id = YOUR_USER_ID
  AND status = 'active'
  AND is_addon = false;
```

### Issue 4: Plan Was Expired When Upgrading

**Cause**: If your old plan was already expired when you upgraded, the system correctly gave you fresh limits (no carry forward)

**Check**: Run this query to see if the old plan was expired:
```sql
SELECT 
    s.name as plan_name,
    us.end_date,
    NOW() as current_time,
    CASE 
        WHEN us.end_date < NOW() THEN 'EXPIRED (Fresh limits expected)'
        ELSE 'ACTIVE (Merged limits expected)'
    END as status
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID
  AND us.is_upgraded = true
ORDER BY us.start_date DESC
LIMIT 1;
```

**If it shows "EXPIRED"**, then the system is working correctly by giving you fresh limits.

---

## Testing the Fix

### Test 1: Upgrade Within Active Plan

1. **Check current limits**:
```sql
SELECT 
    s.name,
    us.end_date,
    us.remaining_resumes_download,
    us.remaining_cover_letters_download
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID AND us.status = 'active';
```

2. **Note down**:
   - Old remaining resumes: `_____`
   - Old remaining cover letters: `_____`
   - Plan end date: `_____`
   - Is plan still active? `_____`

3. **Upgrade to a new plan**

4. **Check backend logs** for:
   - "UPGRADE MODE: CONFIG"
   - "Current plan ACTIVE - merging limits"
   - "DETAILED LIMIT BREAKDOWN"

5. **Check new limits**:
```sql
SELECT 
    s.name,
    us.remaining_resumes_download,
    us.remaining_cover_letters_download
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID AND us.status = 'active';
```

6. **Verify**: New limits = Old remaining + New max

### Test 2: Upgrade After Plan Expires

1. **Manually expire your plan**:
```sql
UPDATE cp.user_subscriptions
SET end_date = NOW() - INTERVAL '1 day'
WHERE user_id = YOUR_USER_ID AND status = 'active';
```

2. **Upgrade to a new plan**

3. **Check backend logs** for:
   - "UPGRADE MODE: CONFIG"
   - "Current plan EXPIRED - giving fresh limits"

4. **Verify**: New limits = New max only (no carry forward)

---

## What to Share If Still Not Working

If the issue persists after following all steps, please share:

1. **Backend logs** from the upgrade attempt (copy the entire log output)

2. **Database query results**:
```sql
-- Config setting
SELECT * FROM md.config_keys WHERE key = 'PAYMENT_UPGRADE_TYPE';

-- Your subscriptions
SELECT 
    us.id,
    s.name,
    us.status,
    us.start_date,
    us.end_date,
    us.is_upgraded,
    us.upgraded_type,
    us.remaining_resumes_download,
    us.remaining_cover_letters_download
FROM cp.user_subscriptions us
JOIN md.subscriptions s ON us.subscription_id = s.id
WHERE us.user_id = YOUR_USER_ID
ORDER BY us.start_date DESC
LIMIT 5;
```

3. **Screenshot** of the billing page showing the wrong limits

4. **Expected values**:
   - Old plan name: `_____`
   - Old remaining resumes: `_____`
   - New plan name: `_____`
   - New max resumes: `_____`
   - Expected merged: `_____`
   - Actual showing: `_____`

---

## Summary

The code has been updated with detailed logging to help debug this issue. The logic for merging limits is correct, but we need to verify:

1. ✅ Config mode is active in database
2. ✅ Backend server is restarted with latest code
3. ✅ Logs show the correct calculations
4. ✅ Database has the correct values
5. ✅ Frontend is displaying the correct values

Follow the diagnostic steps above to identify where the issue is occurring.
