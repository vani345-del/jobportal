const { Client } = require('pg');
const c = new Client('postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda');
c.connect().then(async () => {
  const r = await c.query("SELECT column_name FROM information_schema.columns WHERE table_schema='cp' AND table_name='benefits_submissions' ORDER BY ordinal_position");
  console.log(r.rows.map(x => x.column_name));
  
  // Add working_period columns if they don't exist
  await c.query("ALTER TABLE cp.benefits_submissions ADD COLUMN IF NOT EXISTS working_period_start timestamp NULL");
  await c.query("ALTER TABLE cp.benefits_submissions ADD COLUMN IF NOT EXISTS working_period_end timestamp NULL");
  console.log('Added working_period_start and working_period_end columns');
  
  c.end();
});
