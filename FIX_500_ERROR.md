# 🔥 Fix 500 Error - Status Constraint Issue

## The Problem

You're getting this error:
```
new row for relation "referrals_requests" violates check constraint "referrals_requests_status_check"
```

**Root Cause:** The database has a CHECK CONSTRAINT that only allows these statuses:
- `pending`
- `eligible`
- `shortlisted`
- `rejected`

But we added a new status: **`placed`**

The constraint is blocking it! 🚫

---

## ⚡ Quick Fix (Run This Now!)

### Option 1: Run Both Migrations Together (Easiest)

```bash
cd backend
npx ts-node run_all_migrations.ts
```

This will:
1. ✅ Add the 4 new columns (if not already added)
2. ✅ Update the status constraint to include `placed`
3. ✅ Verify everything worked

**Expected Output:**
```
🚀 Starting all migrations...

🔌 Initializing database connection...
✅ Connected to database!

📝 Migration 1: Adding new columns...
✅ New columns added successfully!

📝 Migration 2: Updating status constraint...
✅ Status constraint updated successfully!

🔍 Verifying migrations...

📊 New columns:
┌─────────┬──────────────────────────────┬───────────┐
│ (index) │ column_name                  │ data_type │
├─────────┼──────────────────────────────┼───────────┤
│    0    │ 'commission_amount'          │ 'numeric' │
│    1    │ 'commission_percentage'      │ 'numeric' │
│    2    │ 'referral_attempt_number'    │ 'int2'    │
│    3    │ 'rejection_reason'           │ 'text'    │
└─────────┴──────────────────────────────┴───────────┘
✅ All 4 columns present!

📊 Status constraint:
┌─────────┬──────────────────────────────────────────────────────────────────┐
│ (index) │ definition                                                       │
├─────────┼──────────────────────────────────────────────────────────────────┤
│    0    │ "CHECK ((status)::text = ANY (ARRAY['pending'::text, 'eligible'::text, 'shortlisted'::text, 'placed'::text, 'rejected'::text]))" │
└─────────┴──────────────────────────────────────────────────────────────────┘
✅ Status constraint includes "placed"!

🎉 All migrations completed successfully!

📌 Next steps:
   1. Restart your backend server
   2. Test "Mark as Placed" feature
   3. Test "Retry Referral" feature
```

---

### Option 2: Run SQL Directly

```bash
cd backend

# Run both migrations
psql -U your_username -d your_database_name -f database/add_referral_tracking_columns.sql
psql -U your_username -d your_database_name -f database/update_status_constraint.sql
```

---

### Option 3: Using Database GUI

**Step 1:** Run `database/add_referral_tracking_columns.sql`

**Step 2:** Run `database/update_status_constraint.sql`

Or copy/paste this SQL:

```sql
-- Drop old constraint
ALTER TABLE cp.referrals_requests 
DROP CONSTRAINT IF EXISTS referrals_requests_status_check;

-- Add new constraint with 'placed' status
ALTER TABLE cp.referrals_requests 
ADD CONSTRAINT referrals_requests_status_check 
CHECK (status IN ('pending', 'eligible', 'shortlisted', 'placed', 'rejected'));
```

---

## ✅ After Running Migrations

### 1. Restart Backend

```bash
cd backend
# Press Ctrl+C to stop current server
npm run start:dev
```

### 2. Test It Works

Go to: `http://localhost:5173/admin/referral-requests`

**Test "Mark as Placed":**
1. Find a request with status "Shortlisted"
2. Expand the card
3. Enter commission: `10` (percentage) or `5000` (amount)
4. Click "Mark Placed"
5. ✅ **Should work now!** No more 500 error!

**Verify:**
- Status changes to "Placed" (dark green badge)
- Commission details show in green box
- Total Commission card updates

---

## 🔍 Verify Constraint Was Updated

Run this SQL:

```sql
SELECT conname, pg_get_constraintdef(oid) as definition
FROM pg_constraint 
WHERE conname = 'referrals_requests_status_check';
```

**Expected Result:**
```
conname                          | definition
---------------------------------+--------------------------------------------------
referrals_requests_status_check  | CHECK ((status)::text = ANY (ARRAY['pending'::text, 'eligible'::text, 'shortlisted'::text, 'placed'::text, 'rejected'::text]))
```

Look for **'placed'::text** in the definition! ✅

---

## 🚨 Troubleshooting

### Still Getting 500 Error After Migration?

**1. Check if constraint was updated:**
```sql
SELECT pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conname = 'referrals_requests_status_check';
```

Should include: `'placed'::text`

**2. Restart backend server:**
```bash
cd backend
# Kill the process completely
npm run start:dev
```

**3. Check backend logs:**
Look for any errors when server starts

**4. Verify columns exist:**
```sql
\d cp.referrals_requests
```

Should show:
- commission_percentage
- commission_amount
- rejection_reason
- referral_attempt_number

---

## 📝 What Changed

### Before:
```sql
CHECK (status IN ('pending', 'eligible', 'shortlisted', 'rejected'))
```
❌ Only 4 statuses allowed

### After:
```sql
CHECK (status IN ('pending', 'eligible', 'shortlisted', 'placed', 'rejected'))
```
✅ Now includes 'placed' status!

---

## 🎯 Complete Workflow Now Works

```
Pending → Eligible → Shortlisted → Placed ✅
                                 ↘ Rejected
```

All status transitions are now allowed! 🎉

---

## ⚠️ Important Notes

- **Safe to run multiple times** - Uses `IF EXISTS` checks
- **No data loss** - Only modifies constraint, doesn't touch data
- **Takes < 1 second** - Very fast
- **Backward compatible** - Existing features still work

---

## 📞 Still Having Issues?

1. **Check PostgreSQL is running:**
   ```bash
   psql --version
   ```

2. **Check database connection:**
   ```bash
   cd backend
   cat .env | grep DATABASE_URL
   ```

3. **Check table exists:**
   ```sql
   SELECT * FROM cp.referrals_requests LIMIT 1;
   ```

4. **Check backend logs for specific error**

---

**Status**: ⏳ Waiting for migrations to be run  
**Priority**: 🔴 CRITICAL - Blocks "Mark as Placed" feature  
**Time to fix**: ⚡ < 1 minute
