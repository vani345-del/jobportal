# Bug Condition Exploration Results

**Date**: 2024
**Test File**: `backend/src/subscriptions/subscriptions.service.bug-exploration.spec.ts`
**Status**: ✅ Bug Confirmed - Counterexamples Found

## Summary

The bug condition exploration test successfully identified **2 users** with subscription timing mismatches in the production database. These counterexamples confirm that the bug exists where subscription `start_date` is AFTER the earliest cover letter `created_on` timestamp, creating temporal paradoxes.

## Root Cause

- **Subscription start_date**: Was set using JavaScript `new Date()` which applies timezone conversions
- **Cover letter created_on**: Uses database `CURRENT_TIMESTAMP` (pure UTC)
- **Result**: Temporal mismatch where cover letters appear to be created BEFORE the subscription started

## Counterexamples Found

### Counterexample 1: User ID 83
- **Subscription start_date**: `2026-04-01T08:55:55.332Z`
- **Earliest cover letter created_on**: `2026-03-22T09:40:41.233Z`
- **Time difference**: 239.25 hours (9.97 days)
- **Total cover letters**: 3
- **Impact**: Cover letter created **9.97 days BEFORE** subscription started!

### Counterexample 2: User ID 256
- **Subscription start_date**: `2026-04-22T03:40:27.604Z`
- **Earliest cover letter created_on**: `2026-04-22T00:26:12.015Z`
- **Time difference**: 3.24 hours (0.13 days)
- **Total cover letters**: 3
- **Impact**: Cover letter created **3.24 hours BEFORE** subscription started!

## Test Results

### Test 1: Direct Query Test
- **Status**: ❌ FAILED (as expected)
- **Expected**: 0 affected users
- **Actual**: 2 affected users
- **Conclusion**: Bug confirmed in production data

### Test 2: Property-Based Test (fast-check)
- **Status**: ❌ FAILED (as expected)
- **Counterexample**: User ID 83
- **Runs**: Failed after 1 test
- **Conclusion**: Property violation confirmed

## Impact on Subscription Limits

These timing mismatches cause subscription limit checks to fail because:

1. The query `WHERE created_on >= subscription.start_date` returns 0 rows
2. Free plan users (limit: 1 cover letter) can create unlimited cover letters
3. Usage tracking shows 0/1 when 3 cover letters have actually been created

## Next Steps

1. ✅ **Bug Exploration Complete** - Counterexamples documented
2. ⏭️ **Run Database Migration** - Fix existing users with incorrect timing data
3. ⏭️ **Verify Fix** - Re-run exploration test after migration (should pass)
4. ⏭️ **Monitor** - Set up alerts for future timing mismatches

## Query to Identify Affected Users

```sql
SELECT 
  us.user_id, 
  us.start_date AS subscription_start, 
  MIN(cl.created_on) AS earliest_cover_letter,
  us.start_date - MIN(cl.created_on) AS time_difference,
  COUNT(cl.id) AS cover_letter_count
FROM cp.user_subscriptions us
INNER JOIN cp.cover_letters cl ON cl.user_id = us.user_id
WHERE us.status = 'active'
GROUP BY us.user_id, us.start_date
HAVING us.start_date > MIN(cl.created_on)
ORDER BY time_difference DESC;
```

## References

- **Design Document**: `.kiro/specs/subscription-timing-fix/design.md`
- **Bugfix Requirements**: `.kiro/specs/subscription-timing-fix/bugfix.md`
- **Tasks**: `.kiro/specs/subscription-timing-fix/tasks.md`
- **Entity Fix**: `backend/src/users/entities/user-subscription.entity.ts`
