const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda'
});

async function main() {
  const htmlCode = fs.readFileSync(path.join(__dirname, '../morgon.html'), 'utf8');
  await pool.query('UPDATE md.templates SET "html_code" = $1 WHERE template_name = $2', [htmlCode, 'Full Stack Portfolio']);
  console.log("Template Morgon updated in database!");
  process.exit(0);
}

main().catch(console.error);
