
const { Client } = require('pg');

const client = new Client({
    connectionString: "postgresql://postgres:fbeViCgWXSXlxosMKYopIqdwmOHVJVIP@turntable.proxy.rlwy.net:47103/career-panda",
    ssl: { rejectUnauthorized: false }
});

// Try to read .env manually
const fs = require('fs');
try {
    const envFile = fs.readFileSync('backend/.env', 'utf8');
    const envVars = {};
    envFile.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) envVars[key.trim()] = value.trim();
    });

    if (envVars.DB_PASSWORD) client.password = envVars.DB_PASSWORD;
    if (envVars.DB_USERNAME) client.user = envVars.DB_USERNAME;
    if (envVars.DB_DATABASE) client.database = envVars.DB_DATABASE;
    if (envVars.DB_PORT) client.port = parseInt(envVars.DB_PORT);

    console.log(`Config: User=${client.user}, DB=${client.database}`);

} catch (e) {
    console.log("Could not read .env, trying defaults.");
}


async function query() {
    try {
        await client.connect();
        console.log("Connected to DB.");

        // SQL to update realistic random salaries for jobs with null salaries
        const updateQuery = `
            UPDATE api.raw_jobs
            SET 
                salary_min = (floor(random() * (120000 - 60000 + 1) + 60000)::int / 1000) * 1000,
                salary_max = (floor(random() * (200000 - 130000 + 1) + 130000)::int / 1000) * 1000
            WHERE salary_min IS NULL OR salary_max IS NULL;
        `;

        const res = await client.query(updateQuery);
        console.log(`Updated salaries for ${res.rowCount} jobs.`);

        // Verify updates
        const checkQuery = `
            SELECT id, job_title, salary_min, salary_max 
            FROM api.raw_jobs 
            WHERE salary_min IS NOT NULL 
            LIMIT 5;
        `;
        const checkRes = await client.query(checkQuery);
        console.log("Sample updated jobs:", checkRes.rows);

    } catch (err) {
        console.error('Error executing query', err.stack);
    } finally {
        await client.end();
    }
}

query();
