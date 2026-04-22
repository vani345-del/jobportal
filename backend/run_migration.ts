import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';
import * as path from 'path';

async function runMigration() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!');

    const migrationPath = path.join(__dirname, 'database', 'add_referral_tracking_columns.sql');
    console.log(`📄 Reading migration file: ${migrationPath}`);
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('📝 Migration SQL loaded');

    console.log('🚀 Executing migration...');
    await connectionSource.query(sql);
    console.log('✅ Migration completed successfully!');

    // Verify columns were added
    console.log('🔍 Verifying new columns...');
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

    console.log('📊 New columns found:');
    console.table(columns);

    if (columns.length === 4) {
      console.log('✅ All 4 columns added successfully!');
      console.log('\n🎉 Migration complete! You can now restart your backend server.');
    } else {
      console.log(`⚠️  Warning: Expected 4 columns, found ${columns.length}`);
    }

  } catch (err: any) {
    console.error('❌ Error running migration:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('\n💡 Make sure your PostgreSQL database is running!');
    }
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🚀 Starting database migration...\n');
runMigration();
