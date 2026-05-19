const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda'
});

async function main() {
  const htmlCode = fs.readFileSync(path.join(__dirname, '../Charlotte.html'), 'utf8');
  await pool.query('UPDATE md.templates SET "html_code" = $1 WHERE template_name = $2', [htmlCode, 'Charlotte']);
  console.log("Template Charlotte updated in database!");
  process.exit(0);
}

main().catch(console.error);
