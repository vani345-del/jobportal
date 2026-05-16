const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function run() {
    const client = new Client('postgres://postgres:postgres@localhost:5432/career-panda');
    await client.connect();
    
    const htmlPath = path.join(__dirname, '../morgon.html');
    const html = fs.readFileSync(htmlPath, 'utf8').trim();
    
    await client.query("UPDATE cp.templates SET html_code = $1 WHERE custom_tag = 't167'", [html]);
    console.log('Updated t167 in DB with ' + html.length + ' characters.');
    await client.end();
}

run().catch(console.error);
