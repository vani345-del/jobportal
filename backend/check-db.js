const { Client } = require('pg');
const fs = require('fs');

const c = new Client({
    connectionString: 'postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda',
    ssl: { rejectUnauthorized: false }
});

async function main() {
    await c.connect();
    const results = {};

    // Check ALL relevant tables' columns
    const tablesToCheck = [
        ['cp', 'company_salaries'],
        ['cp', 'company_reviews'],
        ['cp', 'benefits_submissions'],
        ['cp', 'resumes'],
        ['cp', 'experiences'],
        ['cp', 'educations'],
        ['cp', 'certifications'],
        ['cp', 'publications'],
        ['cp', 'projects'],
        ['cp', 'users'],
        ['cp', 'user_subscriptions'],
        ['cp', 'profile_skills'],
        ['md', 'industries'],
        ['md', 'skills'],
        ['md', 'degree'],
        ['md', 'field_of_study'],
        ['md', 'roles'],
        ['md', 'subscriptions'],
        ['api', 'companies'],
        ['api', 'raw_jobs'],
    ];

    for (const [schema, table] of tablesToCheck) {
        const cols = await c.query(
            `SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position`,
            [schema, table]
        );
        results[`${schema}.${table}`] = cols.rows.map(r => r.column_name);
    }

    fs.writeFileSync('db-full-results.json', JSON.stringify(results, null, 2), 'utf8');
    console.log('Done!');
    await c.end();
}

main().catch(e => { console.error('ERROR:', e.message); c.end(); });
