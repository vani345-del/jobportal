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
        const result = await ds.query(
            "SELECT id, email FROM cp.users WHERE email LIKE '%vaniibodasingu%'"
        );
        console.log('User found:', JSON.stringify(result, null, 2));
        await ds.destroy();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

run();
