const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
  connectionString: 'postgres://postgres:postgres@localhost:5432/careerpanda'
});

async function main() {
  const htmlCode = fs.readFileSync('Charlotte.html', 'utf8');
  await pool.query('UPDATE cp.resume_templates SET "htmlCode" = $1 WHERE id = $2', [htmlCode, 204]);
  console.log("Template 204 updated in database!");
  process.exit(0);
}

main().catch(console.error);
