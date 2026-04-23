/**
 * Drop Campaign Tracking Tables Migration Runner
 *
 * Executes the SQL migration that removes the three local campaign tracking
 * tables (campaign_recipients, campaign_failed_deliveries, campaign_audit_log).
 *
 * IMPORTANT: Run this ONLY after deploying the code changes that stop
 * writing to these tables. Verify campaigns are still sending correctly first.
 *
 * Usage:
 *   npx ts-node backend/drop_campaign_tracking_tables.ts
 *
 * Environment variables required:
 *   DATABASE_URL - PostgreSQL connection string
 */

import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load .env from backend directory
dotenv.config({ path: path.join(__dirname, '.env') });

async function run(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    console.error('❌ DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  const sqlPath = path.join(__dirname, 'database', 'drop_campaign_tracking_tables.sql');

  if (!fs.existsSync(sqlPath)) {
    console.error(`❌ SQL file not found: ${sqlPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = new Client({ connectionString });

  try {
    console.log('🔌 Connecting to database...');
    await client.connect();

    console.log('⚠️  About to drop campaign tracking tables:');
    console.log('   - cp.campaign_recipients');
    console.log('   - cp.campaign_failed_deliveries');
    console.log('   - cp.campaign_audit_log');
    console.log('');
    console.log('🚀 Running migration...');

    await client.query(sql);

    console.log('');
    console.log('✅ Campaign tracking tables dropped successfully');
    console.log('   The campaigns table and all aggregate metrics are preserved.');
  } catch (err: any) {
    console.error('');
    console.error('❌ Migration failed:', err.message);
    if (err.detail) {
      console.error('   Detail:', err.detail);
    }
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
