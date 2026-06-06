const { Client } = require('pg'); 
const client = new Client({ connectionString: process.env.DATABASE_URL }); 
client.connect().then(() => client.query("SELECT id, user_id, saved, interviewed, offered FROM cp.jobs")).then(res => { console.log("Jobs count:", res.rows.length); console.log("Sample:", res.rows.slice(0, 5)); client.end(); }).catch(console.error);
