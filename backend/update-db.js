const { Client } = require('pg');
const fs = require('fs');

async function run() {
    const client = new Client('postgres://postgres:postgres@localhost:5432/career-panda');
    await client.connect();
    
    const sql = fs.readFileSync('src/db/migrations/1845000000000-UpdateTemplate165Html.ts', 'utf8');
    const templateHtmlMatch = sql.match(/const templateHtml = `([\s\S]*?)`\.trim\(\);/);
    if (!templateHtmlMatch) {
        console.error("Could not find templateHtml in migration file");
        process.exit(1);
    }
    const html = templateHtmlMatch[1].trim();
    
    await client.query("UPDATE cp.templates SET html_code = $1 WHERE custom_tag = 't165'", [html]);
    console.log('Updated t165 in DB');
    await client.end();
}

run().catch(console.error);
