import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';
import * as path from 'path';

async function runAllMigrations() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!\n');

    // Migration 1: Add new columns
    console.log('📝 Migration 1: Adding new columns...');
    const migration1Path = path.join(__dirname, 'database', 'add_referral_tracking_columns.sql');
    const sql1 = fs.readFileSync(migration1Path, 'utf8');
    
    try {
      await connectionSource.query(sql1);
      console.log('✅ New columns added successfully!\n');
    } catch (err: any) {
      if (err.message.includes('already exists')) {
        console.log('ℹ️  Columns already exist, skipping...\n');
      } else {
        throw err;
      }
    }

    // Migration 2: Update status constraint
    console.log('📝 Migration 2: Updating status constraint...');
    const migration2Path = path.join(__dirname, 'database', 'update_status_constraint.sql');
    const sql2 = fs.readFileSync(migration2Path, 'utf8');
    
    await connectionSource.query(sql2);
    console.log('✅ Status constraint updated successfully!\n');

    // Verify everything
    console.log('🔍 Verifying migrations...\n');

    // Check columns
    const columns = await connectionSource.query(`
      SELECT column_name, data_type 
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
    `);

    console.log('📊 New columns:');
    console.table(columns);

    if (columns.length === 4) {
      console.log('✅ All 4 columns present!\n');
    } else {
      console.log(`⚠️  Warning: Expected 4 columns, found ${columns.length}\n`);
    }

    // Check constraint
    const constraint = await connectionSource.query(`
      SELECT conname, pg_get_constraintdef(oid) as definition
      FROM pg_constraint 
      WHERE conname = 'referrals_requests_status_check';
    `);

    console.log('📊 Status constraint:');
    console.table(constraint);

    if (constraint[0]?.definition?.includes('placed')) {
      console.log('✅ Status constraint includes "placed"!\n');
    } else {
      console.log('⚠️  Warning: Status constraint may not include "placed"\n');
    }

    console.log('🎉 All migrations completed successfully!');
    console.log('\n📌 Next steps:');
    console.log('   1. Restart your backend server');
    console.log('   2. Test "Mark as Placed" feature');
    console.log('   3. Test "Retry Referral" feature\n');

  } catch (err: any) {
    console.error('❌ Error running migrations:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('\n💡 Make sure your PostgreSQL database is running!');
    } else if (err.code === '42P01') {
      console.error('\n💡 Table "referrals_requests" does not exist!');
    } else {
      console.error('\nFull error:', err);
    }
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🚀 Starting all migrations...\n');
runAllMigrations();
