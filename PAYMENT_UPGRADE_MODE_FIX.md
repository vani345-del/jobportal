# Payment Upgrade Mode Fix

## Problem
When `PAYMENT_UPGRADE_TYPE = 'config'` in the database, the system should charge the **FULL price** (no proration) when upgrading plans. However, you're seeing **prorated amounts** in the Stripe checkout.

## Root Cause
The `PAYMENT_UPGRADE_TYPE` configuration key is **MISSING** from the `md.config_keys` table. The test script confirmed this.

## Solution

### Step 1: Insert the Configuration Key

Run this SQL script to insert the configuration:

```sql
-- Insert or update PAYMENT_UPGRADE_TYPE
INSERT INTO md.config_keys (key, value, description, created_at, updated_at)
VALUES (
    'PAYMENT_UPGRADE_TYPE',
    'config',
    'Subscription upgrade mode: "payment" (prorated) or "config" (full price + merged limits)',
    NOW(),
    NOW()
)
ON CONFLICT (key) 
DO UPDATE SET 
    value = 'config',
    updated_at = NOW();

-- Verify it was inserted
SELECT id, key, value, description 
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

**Or run the provided SQL file:**
```bash
# Execute the fix script
psql -h turntable.proxy.rlwy.net -p 47103 -U postgres -d career-panda -f backend/database/fix_payment_upgrade_type.sql
```

### Step 2: Restart Backend Server

After inserting the configuration, **RESTART** your backend server:

```bash
cd backend
npm run start:dev
```

### Step 3: Test the Upgrade

1. Go to the pricing page
2. Click "Upgrade" on a plan
3. Check the **backend logs** for these messages:

```
[Subscriptions] ========================================
[Subscriptions] ✅ UPGRADE MODE: CONFIG
[Subscriptions] ========================================
[SubscriptionsService] ✅ CONFIG MODE - Full price: 19.99
[SubscriptionsService]    - NO proration (full amount charged)
[SubscriptionsService]    - Limits will be MERGED (old remaining + new max)
[SubscriptionsService] Amount Sent to Stripe: $19.99
```

4. The Stripe checkout should now show the **FULL price** (e.g., $19.99 for Premium)

## How It Works

### Config Mode (value = 'config')
- ✅ **NO proration** - User pays FULL price of new plan
- ✅ **Merged limits** - Old remaining + New max
- ✅ **Add-ons excluded** - Only main plan is considered

**Example:**
- Current: Basic plan ($9.99), 5 days used, 3 resumes remaining
- Upgrade to: Premium plan ($19.99), 10 resumes max
- **Charge:** $19.99 (full price)
- **New limits:** 3 (old remaining) + 10 (new max) = 13 resumes

### Payment Mode (value = 'payment')
- ✅ **Prorated pricing** - User pays only the difference
- ✅ **Fresh limits** - Old remaining is discarded
- ✅ **Add-ons excluded** - Only main plan is considered

**Example:**
- Current: Basic plan ($9.99), 5 days used
- Upgrade to: Premium plan ($19.99)
- **Charge:** $19.99 - ($9.99 × 25/30) = $11.66 (prorated)
- **New limits:** Start fresh with 10 resumes

## Important Notes

1. **Add-ons are ALWAYS excluded** from upgrade calculations
   - The system uses `getMainSubscription()` which filters out add-ons
   - Only the main plan (is_addon=false) is considered

2. **Add-ons always charge full price** (no proration)
   - Even in payment mode, add-ons are not prorated

3. **Stripe uses one-time payments** (not subscriptions)
   - The system creates Stripe checkout sessions with `mode: 'payment'`
   - Stripe does NOT calculate proration automatically
   - The backend calculates the amount and sends it to Stripe

4. **Check backend logs** to verify the mode and amount
   - Logs will clearly show: "UPGRADE MODE: CONFIG" or "UPGRADE MODE: PAYMENT"
   - Logs will show: "Amount Sent to Stripe: $XX.XX"

## Verification Script

Run this script to check the current configuration:

```bash
cd backend
npx ts-node test_upgrade_mode.ts
```

This will show:
- Whether PAYMENT_UPGRADE_TYPE exists
- What mode is active (config or payment)
- Instructions to fix if needed

## Troubleshooting

### Still seeing prorated amounts after fix?

1. **Check backend logs** - Look for "UPGRADE MODE: CONFIG" and "Amount Sent to Stripe"
2. **Verify database** - Run: `SELECT * FROM md.config_keys WHERE key = 'PAYMENT_UPGRADE_TYPE'`
3. **Restart backend** - Make sure you restarted after inserting the config
4. **Clear cache** - Try clearing browser cache and cookies
5. **Check Stripe dashboard** - Verify what amount was actually charged

### Backend logs show "PAYMENT MODE" instead of "CONFIG MODE"?

This means the configuration key is still missing or has the wrong value. Run the fix script again.

### Stripe shows different amount than backend logs?

This should NOT happen. If it does, there might be:
- A caching issue in Stripe
- Multiple backend instances running
- A different payment gateway being used (PayPal, Razorpay)

## Files Modified

1. `backend/src/subscriptions/subscriptions.service.ts`
   - Enhanced logging for upgrade mode detection
   - Added detailed logs for amount calculation
   - Added comments about add-on exclusion

2. `backend/database/fix_payment_upgrade_type.sql`
   - SQL script to insert/update PAYMENT_UPGRADE_TYPE

3. `backend/test_upgrade_mode.ts`
   - Test script to verify configuration

4. `backend/database/verify_and_set_config_mode.sql`
   - Documentation and verification script

## Summary

The issue was that `PAYMENT_UPGRADE_TYPE` was **missing** from the database, causing the system to default to **payment mode** (prorated pricing). After running the fix script and restarting the backend, the system will use **config mode** (full price + merged limits) as intended.
