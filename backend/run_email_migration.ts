import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';
import * as path from 'path';

async function runEmailMigration() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!');

    const migrationPath = path.join(__dirname, 'database', 'email_system_initial_setup.sql');
    console.log(`📄 Reading email migration file: ${migrationPath}`);
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('📝 Email migration SQL loaded');

    console.log('🚀 Executing email system migration...');
    await connectionSource.query(sql);
    console.log('✅ Email migration completed successfully!');

    // Verify configuration keys were added
    console.log('🔍 Verifying configuration keys...');
    const configKeys = await connectionSource.query(`
      SELECT key, 
             CASE WHEN key = 'SENDGRID_API_KEY' THEN 'CONFIGURED' ELSE value END as value,
             description 
      FROM md.config_keys 
      WHERE key LIKE '%EMAIL%' OR key LIKE '%SENDGRID%'
      ORDER BY key;
    `);

    console.log('📊 Configuration keys found:');
    console.table(configKeys);

    // Verify email templates were added
    console.log('🔍 Verifying email templates...');
    const templates = await connectionSource.query(`
      SELECT template_role, COUNT(*) as template_count
      FROM md.templates 
      WHERE template_type_id = 3
      GROUP BY template_role
      ORDER BY template_role;
    `);

    console.log('📊 Email templates by role:');
    console.table(templates);

    const totalTemplates = await connectionSource.query(`
      SELECT COUNT(*) as total_templates
      FROM md.templates 
      WHERE template_type_id = 3;
    `);

    const totalCount = parseInt(totalTemplates[0].total_templates);
    console.log(`\n📈 Total email templates: ${totalCount}`);

    if (configKeys.length >= 6 && totalCount >= 32) {
      console.log('✅ Email system migration successful!');
      console.log('✅ All configuration keys added');
      console.log('✅ All email templates added');
      console.log('\n🎉 SendGrid email notification system is ready!');
      console.log('\n📝 Next steps:');
      console.log('1. Configure your SendGrid API key in the database');
      console.log('2. Verify sender domain in SendGrid dashboard');
      console.log('3. Test email delivery');
    } else {
      console.log(`⚠️  Warning: Expected 6+ config keys and 32+ templates`);
      console.log(`Found: ${configKeys.length} config keys, ${totalCount} templates`);
    }

  } catch (err: any) {
    console.error('❌ Error running email migration:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('\n💡 Make sure your PostgreSQL database is running!');
    }
    if (err.code === '42P01') {
      console.error('\n💡 Make sure the md.config_keys and md.templates tables exist!');
    }
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🚀 Starting SendGrid email system migration...\n');
runEmailMigration();