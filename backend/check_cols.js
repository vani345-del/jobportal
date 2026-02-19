const { DataSource } = require('typeorm');
require('dotenv').config();

const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'careerpanda',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

ds.initialize().then(async () => {
    // Check if column already exists
    const check = await ds.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'cp' AND table_name = 'company_reviews' AND column_name = 'job_role_id'`);
    if (check.length > 0) {
        console.log('job_role_id column already exists');
    } else {
        await ds.query(`ALTER TABLE cp.company_reviews ADD COLUMN job_role_id bigint NULL`);
        console.log('Added job_role_id column to cp.company_reviews');
    }
    await ds.destroy();
}).catch(e => console.error(e));
