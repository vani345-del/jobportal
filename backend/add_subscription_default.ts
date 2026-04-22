/**
 * Add Database Default for Subscription start_date
 * 
 * This script adds a CURRENT_TIMESTAMP default to the start_date column
 * to ensure new subscriptions get database-generated timestamps.
 * 
 * Run with: npx ts-node -r tsconfig-paths/register add_subscription_default.ts
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { DataSource } from 'typeorm';

async function addSubscriptionDefault() {
  console.log('\n=== Adding Database Default for Subscription start_date ===\n');

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const dataSource = app.get(DataSource);

    // Step 1: Check current column definition
    console.log('[Step 1] Checking current column definition...');
    const currentDef = await dataSource.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'cp'
      AND table_name = 'user_subscriptions'
      AND column_name = 'start_date'
    `);

    console.log('Current definition:', currentDef[0]);

    // Step 2: Add default to start_date column
    console.log('\n[Step 2] Adding CURRENT_TIMESTAMP default...');
    await dataSource.query(`
      ALTER TABLE cp.user_subscriptions
      ALTER COLUMN start_date SET DEFAULT CURRENT_TIMESTAMP
    `);

    console.log('✓ Default added successfully');

    // Step 3: Verify the default was added
    console.log('\n[Step 3] Verifying default was added...');
    const newDef = await dataSource.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'cp'
      AND table_name = 'user_subscriptions'
      AND column_name = 'start_date'
    `);

    console.log('New definition:', newDef[0]);

    if (newDef[0].column_default && newDef[0].column_default.includes('CURRENT_TIMESTAMP')) {
      console.log('\n✅ Migration successful! Database default is now set.');
    } else {
      console.error('\n❌ Migration failed! Default was not set correctly.');
      process.exit(1);
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error('\nStack trace:', error.stack);
    process.exit(1);
  } finally {
    await app.close();
  }
}

// Run the migration
addSubscriptionDefault().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
