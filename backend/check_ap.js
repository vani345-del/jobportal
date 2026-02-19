const { Client } = require('pg');
const c = new Client('postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda');
c.connect().then(() =>
  c.query(`SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_schema='cp' AND table_name='company_salaries' AND column_name IN ('additional_pay','salary_year') ORDER BY ordinal_position`)
).then(r => {
  console.log(r.rows);
  c.end();
});
