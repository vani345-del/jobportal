# 🚨 IMPORTANT: Run Database Migration First!

## Why You're Getting 500 Errors

The backend is trying to save data to columns that don't exist yet in your database:
- `commission_percentage`
- `commission_amount`
- `rejection_reason`
- `referral_attempt_number`

You **MUST** run the database migration before the new features will work.

---

## ⚡ Quick Fix - Run Migration Now

### Option 1: Using the TypeScript Script (Recommended)

```bash
cd backend
npx ts-node run_migration.ts
```

**Expected Output:**
```
🚀 Starting database migration...

🔌 Initializing database connection...
✅ Connected to database!
📄 Reading migration file: ...
📝 Migration SQL loaded
🚀 Executing migration...
✅ Migration completed successfully!
🔍 Verifying new columns...
📊 New columns found:
┌─────────┬──────────────────────────────┬───────────┐
│ (index) │ column_name                  │ data_type │
├─────────┼──────────────────────────────┼───────────┤
│    0    │ 'commission_amount'          │ 'numeric' │
│    1    │ 'commission_percentage'      │ 'numeric' │
│    2    │ 'referral_attempt_number'    │ 'int2'    │
│    3    │ 'rejection_reason'           │ 'text'    │
└─────────┴──────────────────────────────┴───────────┘
✅ All 4 columns added successfully!

🎉 Migration complete! You can now restart your backend server.
🔌 Database connection closed
```

---

### Option 2: Using psql Command Line

```bash
# Connect to your database
psql -U your_username -d your_database_name

# Or if using connection string
psql "your_database_url"

# Then run:
\i backend/database/add_referral_tracking_columns.sql
```

---

### Option 3: Using Database GUI (pgAdmin, DBeaver, etc.)

1. Open your database tool
2. Connect to your database
3. Open the file: `backend/database/add_referral_tracking_columns.sql`
4. Execute the SQL script
5. Verify 4 new columns were added to `cp.referrals_requests` table

---

## ✅ After Running Migration

### 1. Restart Backend Server

```bash
cd backend
# Stop current server (Ctrl+C if running)
npm run start:dev
```

### 2. Test the Features

Navigate to: `http://localhost:5173/admin/referral-requests`

**Test Mark as Placed:**
1. Find a request with status "Shortlisted"
2. Expand the card
3. Enter commission percentage: `10`
4. Enter commission amount: `5000`
5. Click "Mark Placed"
6. ✅ Should work without 500 error!

**Test Retry Referral:**
1. Find a request with status "Rejected"
2. Expand the card
3. Click "Retry Referral"
4. ✅ Should reset to "Pending" with Attempt #2

---

## 🔍 Verify Migration Was Successful

Run this SQL query:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_schema = 'cp' 
  AND table_name = 'referrals_requests'
  AND column_name IN (
    'commission_percentage',
    'commission_amount',
    'rejection_reason',
    'referral_attempt_number'
  )
ORDER BY column_name;
```

**Expected Result:**
```
column_name              | data_type | is_nullable
-------------------------+-----------+-------------
commission_amount        | numeric   | YES
commission_percentage    | numeric   | YES
referral_attempt_number  | smallint  | YES
rejection_reason         | text      | YES
```

---

## 🚨 Troubleshooting

### Error: "Cannot connect to database"

**Solution:** Make sure your PostgreSQL is running and `.env` file has correct credentials:

```bash
# Check .env file
cd backend
cat .env | grep DATABASE_URL
# or
cat .env | grep DB_
```

### Error: "Permission denied"

**Solution:** Make sure your database user has ALTER TABLE permissions:

```sql
GRANT ALL PRIVILEGES ON SCHEMA cp TO your_username;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cp TO your_username;
```

### Error: "Column already exists"

**Good news!** The migration already ran. Just restart your backend server.

### Still Getting 500 Errors After Migration

1. **Verify columns exist:**
   ```sql
   \d cp.referrals_requests
   ```

2. **Check backend logs:**
   ```bash
   cd backend
   npm run start:dev
   # Look for any error messages
   ```

3. **Clear backend cache:**
   ```bash
   cd backend
   rm -rf dist
   npm run build
   npm run start:dev
   ```

---

## 📝 What the Migration Does

### Adds 4 New Columns:

1. **commission_percentage** (NUMERIC 5,2)
   - Stores commission as percentage (e.g., 10.50 for 10.5%)
   - Used when marking candidate as "Placed"

2. **commission_amount** (NUMERIC 12,2)
   - Stores commission as dollar amount (e.g., 5000.00)
   - Used when marking candidate as "Placed"

3. **rejection_reason** (TEXT)
   - Stores why candidate was rejected
   - Optional field for documentation

4. **referral_attempt_number** (SMALLINT)
   - Tracks how many times candidate has been referred
   - Defaults to 1, increments on retry
   - Shows as "Attempt #2", "Attempt #3", etc.

### Updates Existing Records:

- Sets `referral_attempt_number = 1` for all existing records

---

## ⚠️ Important Notes

- **Safe to run multiple times** - Uses `IF NOT EXISTS` so won't fail if columns already exist
- **No data loss** - Only adds columns, doesn't modify existing data
- **Backward compatible** - Existing features continue to work
- **Takes < 1 second** - Very fast migration

---

## 🎯 Quick Checklist

- [ ] Database is running
- [ ] Run migration script: `npx ts-node run_migration.ts`
- [ ] See success message with 4 columns
- [ ] Restart backend server
- [ ] Test "Mark as Placed" feature
- [ ] Test "Retry Referral" feature
- [ ] Verify Total Commission card updates

---

## 💡 Pro Tip

Add this to your `package.json` scripts for easy access:

```json
{
  "scripts": {
    "migrate:referrals": "ts-node run_migration.ts"
  }
}
```

Then run:
```bash
npm run migrate:referrals
```

---

**Need Help?** Check the backend logs for specific error messages.

**Status**: ⏳ Waiting for migration to be run
**Priority**: 🔴 HIGH - Required for new features to work
