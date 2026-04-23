/**
 * Consultation Reminder Templates Migration Runner
 * 
 * Executes the SQL migration to add email templates for:
 * - Consultation reminders (student and consultant)
 * - Consultation started notifications
 * - Daily summary emails
 * - Plan expiry reminders
 * 
 * Usage: npx ts-node run_reminder_migration.ts
 */

import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function runMigration(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString) {
    console.error('❌ DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  const client = new Client({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  try {
    console.log('🔌 Connecting to database...');
    await client.connect();
    console.log('✅ Connected to database');

    // Read the SQL migration file
    const sqlFilePath = path.join(__dirname, 'database', 'consultation_reminder_templates.sql');
    
    if (!fs.existsSync(sqlFilePath)) {
      console.error(`❌ Migration file not found: ${sqlFilePath}`);
      process.exit(1);
    }

    const sqlContent = fs.readFileSync(sqlFilePath, 'utf-8');
    console.log('📄 Read migration file');

    // Execute the migration
    console.log('🚀 Running migration...');
    await client.query(sqlContent);
    console.log('✅ Migration completed successfully!');

    // Verify templates were created
    const result = await client.query(`
      SELECT custom_tag, template_name, email_subject
      FROM md.templates
      WHERE custom_tag LIKE '%CONSULTATION_REMINDER%'
         OR custom_tag LIKE '%CONSULTATION_STARTED%'
         OR custom_tag LIKE '%DAILY_SUMMARY%'
         OR custom_tag LIKE '%PLAN_EXPIRY%'
         OR custom_tag LIKE '%RESOURCES_SUBMITTED%'
      ORDER BY custom_tag
    `);

    console.log(`\n📊 Created/Updated ${result.rows.length} templates:`);
    result.rows.forEach((row: any) => {
      console.log(`   - ${row.custom_tag}`);
    });

  } catch (error: any) {
    console.error('❌ Migration failed:', error.message);
    if (error.detail) {
      console.error('   Detail:', error.detail);
    }
    process.exit(1);
  } finally {
    await client.end();
    console.log('\n🔌 Database connection closed');
  }
}

// Run the migration
runMigration();
