import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';
import * as path from 'path';

async function runCampaignMigration() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!');

    const migrationPath = path.join(__dirname, 'database', 'campaign_system_setup.sql');
    console.log(`📄 Reading migration file: ${migrationPath}`);
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('📝 Campaign migration SQL loaded');

    console.log('🚀 Executing campaign system migration...');
    await connectionSource.query(sql);
    console.log('✅ Migration executed!');

    // Verify new columns were added to cp.campaigns
    console.log('\n🔍 Verifying new columns in cp.campaigns...');
    const campaignColumns = await connectionSource.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_schema = 'cp' 
        AND table_name = 'campaigns'
        AND column_name IN (
          'campaign_type', 'subject', 'body_content', 'target_audience',
          'location_filter', 'scheduled_at', 'started_at', 'completed_at',
          'paused_at', 'cancelled_at', 'cancelled_by', 'sent_count',
          'delivered_count', 'failed_count', 'opened_count', 'clicked_count'
        )
      ORDER BY column_name;
    `);

    console.log('📊 New columns in cp.campaigns:');
    console.table(campaignColumns);

    // Verify new tables were created
    console.log('\n🔍 Verifying new tables...');
    const tables = await connectionSource.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'cp' 
        AND table_name IN ('campaign_recipients', 'campaign_failed_deliveries', 'campaign_audit_log')
      ORDER BY table_name;
    `);

    console.log('📊 New tables created:');
    console.table(tables);

    // Verify indexes were created
    console.log('\n🔍 Verifying indexes...');
    const indexes = await connectionSource.query(`
      SELECT indexname, tablename
      FROM pg_indexes
      WHERE schemaname = 'cp'
        AND indexname LIKE 'idx_campaign%'
      ORDER BY tablename, indexname;
    `);

    console.log('📊 Campaign indexes:');
    console.table(indexes);

    // Verify config keys were added
    console.log('\n🔍 Verifying configuration keys...');
    const configKeys = await connectionSource.query(`
      SELECT key, value, description
      FROM md.config_keys
      WHERE key LIKE 'CAMPAIGN_%'
      ORDER BY key;
    `);

    console.log('📊 Campaign configuration keys:');
    console.table(configKeys);

    // Verify views were created
    console.log('\n🔍 Verifying views...');
    const views = await connectionSource.query(`
      SELECT table_name as view_name
      FROM information_schema.views
      WHERE table_schema = 'cp'
        AND table_name IN ('campaign_summary', 'campaign_failure_breakdown')
      ORDER BY table_name;
    `);

    console.log('📊 Campaign views:');
    console.table(views);

    // Summary
    const expectedColumns = 16;
    const expectedTables = 3;
    const expectedConfigKeys = 6;

    console.log('\n📋 Migration Summary:');
    console.log(`   - New columns in cp.campaigns: ${campaignColumns.length}/${expectedColumns}`);
    console.log(`   - New tables created: ${tables.length}/${expectedTables}`);
    console.log(`   - Indexes created: ${indexes.length}`);
    console.log(`   - Config keys added: ${configKeys.length}/${expectedConfigKeys}`);
    console.log(`   - Views created: ${views.length}/2`);

    if (campaignColumns.length >= expectedColumns && tables.length === expectedTables) {
      console.log('\n🎉 Campaign system migration completed successfully!');
      console.log('\n📝 Next steps:');
      console.log('   1. Restart your backend server');
      console.log('   2. The campaign feature will be available at /admin/campaigns');
    } else {
      console.log('\n⚠️  Warning: Some expected objects may not have been created.');
      console.log('   Please check the migration output above for details.');
    }

  } catch (err: any) {
    console.error('❌ Error running campaign migration:', err.message);
    
    if (err.code === 'ECONNREFUSED') {
      console.error('\n💡 Make sure your PostgreSQL database is running!');
    } else if (err.message.includes('already exists')) {
      console.log('\n💡 Some objects already exist. This is expected if running migration again.');
    } else {
      console.error('\n📋 Full error:', err);
    }
    
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('\n🔌 Database connection closed');
  }
}

console.log('🚀 Starting Campaign System Database Migration...\n');
console.log('This migration will:');
console.log('  - Add new columns to cp.campaigns table');
console.log('  - Create cp.campaign_recipients table');
console.log('  - Create cp.campaign_failed_deliveries table');
console.log('  - Create cp.campaign_audit_log table');
console.log('  - Add indexes and constraints');
console.log('  - Insert campaign configuration keys');
console.log('  - Create helper views\n');

runCampaignMigration();
