const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: 'postgresql://postgres:VeegDpbYgxynBdiKNXhIZjAwacEowFsY@thomas.proxy.rlwy.net:18218/careerpanda_db'
});

client.connect().then(() => {
  return client.query(`SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = 'get_jobs' LIMIT 1`);
}).then(res => {
  fs.writeFileSync('get_jobs_clean.sql', res.rows[0].pg_get_functiondef);
  client.end();
}).catch(console.error);
