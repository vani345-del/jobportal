# Subscription Configuration Migration

## Overview

This migration adds the `PAYMENT_UPGRADE_TYPE` configuration key to the `md.config_keys` table. This key controls the upgrade mode for the 2-mode subscription system.

## Migration File

**File**: `backend/database/setup_subscription_config.sql`

## What It Does

Inserts a single configuration key:
- **Key**: `PAYMENT_UPGRADE_TYPE`
- **Default Value**: `payment`
- **Purpose**: Controls whether upgrades use prorated billing (`payment`) or limit merging (`config`)

## How to Run in Production

### Prerequisites

1. Ensure you have database access credentials
2. Verify the `md.config_keys` table exists
3. Backup the database before running (recommended)

### Running the Migration

#### Option 1: Using psql (Recommended)

```bash
# Connect to your production database and run the migration
psql -h <your-host> -U <your-user> -d <your-database> -f backend/database/setup_subscription_config.sql
```

Example:
```bash
psql -h production-db.example.com -U admin -d careerpal -f backend/database/setup_subscription_config.sql
```

#### Option 2: Using pgAdmin or Database GUI

1. Open pgAdmin or your preferred database GUI
2. Connect to your production database
3. Open the SQL query tool
4. Copy and paste the contents of `setup_subscription_config.sql`
5. Execute the query

#### Option 3: Using Railway CLI (if using Railway)

```bash
# Connect to Railway database
railway connect

# Run the migration
\i backend/database/setup_subscription_config.sql
```

### Verification

After running the migration, verify it was successful:

```sql
-- Check that the key was inserted
SELECT key, value 
FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

Expected output:
```
         key          | value  
----------------------+--------
 PAYMENT_UPGRADE_TYPE | payment
```

## Configuration Options

After the migration, you can change the upgrade mode without code deployment:

### Switch to Payment Mode (Prorated Billing)

```sql
UPDATE md.config_keys 
SET value = 'payment' 
WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

**Behavior**:
- Users pay only the prorated difference when upgrading
- New subscription gets fresh limits (no carry-forward)
- Recommended for most use cases

### Switch to Config Mode (Limit Merging)

```sql
UPDATE md.config_keys 
SET value = 'config' 
WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

**Behavior**:
- Users pay full price for new plan
- Unused limits from old plan are added to new plan limits
- Good for customer retention and satisfaction

## Rollback

If you need to remove the configuration key:

```sql
DELETE FROM md.config_keys 
WHERE key = 'PAYMENT_UPGRADE_TYPE';
```

**Note**: The application will default to `payment` mode if the key is not found.

## Important Notes

1. **Idempotent**: This migration uses `ON CONFLICT DO NOTHING`, so it's safe to run multiple times
2. **No Downtime**: This migration does not require application downtime
3. **Deploy Order**: Run this migration BEFORE deploying the updated backend code
4. **Default Mode**: The system defaults to `payment` mode for safety

## Troubleshooting

### Error: relation "md.config_keys" does not exist

**Solution**: The `md.config_keys` table needs to be created first. Check if you have a migration to create this table.

```sql
-- Create the table if it doesn't exist
CREATE TABLE IF NOT EXISTS md.config_keys (
    key VARCHAR(255) PRIMARY KEY,
    value TEXT NOT NULL
);
```

### Error: permission denied

**Solution**: Ensure your database user has INSERT permissions on the `md.config_keys` table.

```sql
-- Grant permissions (run as superuser)
GRANT INSERT, UPDATE, SELECT ON md.config_keys TO your_user;
```

### Verification Failed: No rows returned

**Solution**: The migration may not have run successfully. Try running it again or check database logs for errors.

## Related Documentation

- **Full Migration Guide**: `backend/docs/subscription-migration-guide.md`
- **Requirements**: `.kiro/specs/subscription-2mode-system/requirements.md`
- **Design**: `.kiro/specs/subscription-2mode-system/design.md`
- **Tasks**: `.kiro/specs/subscription-2mode-system/tasks.md`

## Support

If you encounter issues:
1. Check the application logs for errors
2. Verify database connectivity
3. Review the full migration guide
4. Contact the development team
