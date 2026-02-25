const { DataSource } = require('typeorm');
require('dotenv').config();

const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    ssl: false
});

async function run() {
    try {
        await ds.initialize();

        console.log('--- Tables referencing cp.users(id) ---');
        const fkUsers = await ds.query(`
      SELECT tc.table_schema, tc.table_name, kcu.column_name 
      FROM information_schema.table_constraints AS tc 
      JOIN information_schema.key_column_usage AS kcu 
        ON tc.constraint_name = kcu.constraint_name 
        AND tc.table_schema = kcu.table_schema 
      JOIN information_schema.constraint_column_usage AS ccu 
        ON ccu.constraint_name = tc.constraint_name 
        AND ccu.table_schema = tc.table_schema 
      WHERE constraint_type = 'FOREIGN KEY' 
        AND ccu.table_name = 'users' 
        AND ccu.table_schema = 'cp' 
        AND ccu.column_name = 'id'
    `);
        console.log(JSON.stringify(fkUsers, null, 2));

        console.log('\n--- Tables referencing cp.resumes(id) ---');
        const fkResumes = await ds.query(`
      SELECT tc.table_schema, tc.table_name, kcu.column_name 
      FROM information_schema.table_constraints AS tc 
      JOIN information_schema.key_column_usage AS kcu 
        ON tc.constraint_name = kcu.constraint_name 
        AND tc.table_schema = kcu.table_schema 
      JOIN information_schema.constraint_column_usage AS ccu 
        ON ccu.constraint_name = tc.constraint_name 
        AND ccu.table_schema = tc.table_schema 
      WHERE constraint_type = 'FOREIGN KEY' 
        AND ccu.table_name = 'resumes' 
        AND ccu.table_schema = 'cp' 
        AND ccu.column_name = 'id'
    `);
        console.log(JSON.stringify(fkResumes, null, 2));

        await ds.destroy();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

run();
