const { Client } = require('pg');
require('dotenv').config();

async function main() {
  const c = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  
  await c.connect();
  
  // Check id column default (sequence for auto-increment)
  const res = await c.query(
    "SELECT column_name, column_default, is_nullable FROM information_schema.columns WHERE table_schema='cp' AND table_name='benefits_submissions' AND column_name='id'"
  );
  console.log('=== benefits_submissions id column ===');
  console.log(JSON.stringify(res.rows, null, 2));
  
  // Check FK constraints
  const res2 = await c.query(`
    SELECT tc.constraint_name, kcu.column_name, ccu.table_schema, ccu.table_name, ccu.column_name as ref_column
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
    WHERE tc.table_schema = 'cp' AND tc.table_name = 'benefits_submissions' AND tc.constraint_type = 'FOREIGN KEY'
  `);
  console.log('\n=== benefits_submissions foreign keys ===');
  console.log(JSON.stringify(res2.rows, null, 2));

  // Try a simple SELECT to see if the query works
  const res3 = await c.query("SELECT COUNT(*) as cnt FROM cp.benefits_submissions WHERE company_id = 74");
  console.log('\n=== Row count for company 74 ===');
  console.log(res3.rows);

  // Try INSERT with a test row and rollback
  try {
    await c.query('BEGIN');
    await c.query(`INSERT INTO cp.benefits_submissions (user_id, company_id, job_title, overall_benefits_rating, status, is_anonymous, is_consent, created_on)
      VALUES (1, 74, 'Test', 4, 'published', true, true, NOW()) RETURNING id`);
    console.log('\n=== INSERT test: SUCCESS ===');
    await c.query('ROLLBACK');
  } catch (e) {
    console.log('\n=== INSERT test FAILED ===');
    console.log(e.message);
    await c.query('ROLLBACK');
  }

  await c.end();
}

main().catch(e => { console.error(e.message); process.exit(1); });
