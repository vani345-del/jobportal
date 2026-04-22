import { connectionSource } from './src/db/datasource';
import * as fs from 'fs';
import * as path from 'path';

async function runEmailMigration() {
  try {
    console.log('🔌 Initializing database connection...');
    await connectionSource.initialize();
    console.log('✅ Connected to database!');

    const migrationPath = path.join(__dirname, 'database', 'email_system_initial_setup.sql');
    console.log(`📄 Reading migration file: ${migrationPath}`);
    
    const sql = fs.readFileSync(migrationPath, 'utf8');
    console.log('📝 Migration SQL loaded');

    console.log('🚀 Executing email system migration...');
    await connectionSource.query(sql);
    console.log('✅ Migration completed successfully!');

    // Verify templates were added
    const templateCount = await connectionSource.query(`
      SELECT COUNT(*) as count 
      FROM md.templates 
      WHERE template_type_id = 3
    `);

    console.log(`📊 Email templates in database: ${templateCount[0].count}`);

    // Check by role
    const byRole = await connectionSource.query(`
      SELECT template_role, COUNT(*) as count
      FROM md.templates 
      WHERE template_type_id = 3
      GROUP BY template_role
      ORDER BY template_role
    `);
    console.log('📊 Templates by role:');
    console.table(byRole);

    // Verify config keys
    const configCount = await connectionSource.query(`
      SELECT COUNT(*) as count 
      FROM md.config_keys 
      WHERE key LIKE 'SENDGRID_%' OR key LIKE 'EMAIL_%'
    `);

    console.log(`📊 Email config keys in database: ${configCount[0].count}`);

  } catch (err: any) {
    console.error('❌ Error running migration:', err.message);
    process.exit(1);
  } finally {
    await connectionSource.destroy();
    console.log('🔌 Database connection closed');
  }
}

console.log('🚀 Starting email system migration...\n');
runEmailMigration();