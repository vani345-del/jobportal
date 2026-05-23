const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda'
});

async function main() {
  const result = await pool.query('SELECT id, template_name, template_type FROM md.templates ORDER BY id');
  console.log(JSON.stringify(result.rows, null, 2));
  process.exit(0);
}

main().catch(console.error);
