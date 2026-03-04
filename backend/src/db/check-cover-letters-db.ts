
import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: false,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function checkDatabase() {
    console.log('🔍 Checking database for cover letters...\n');

    try {
        await AppDataSource.initialize();
        console.log('✅ Connected to database');

        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();

        try {
            // Check if table exists in cp schema
            const tableCheck = await queryRunner.query(
                `SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE  table_schema = 'cp'
                    AND    table_name   = 'cover_letters'
                );`
            );

            const exists = tableCheck[0].exists;
            console.log(`Table 'cp.cover_letters' exists: ${exists}`);

            if (exists) {
                const count = await queryRunner.query('SELECT COUNT(*) FROM cp.cover_letters');
                console.log(`Total cover letters: ${count[0].count}`);

                const columns = await queryRunner.query(
                    `SELECT column_name, data_type 
                     FROM information_schema.columns 
                     WHERE table_schema = 'cp' 
                     AND table_name = 'cover_letters'`
                );
                console.log('\nColumns in cp.cover_letters:');
                columns.forEach((c: any) => console.log(`- ${c.column_name} (${c.data_type})`));
            } else {
                console.log('\n❌ Table cp.cover_letters does not exist!');
            }

            // Also check template templates in md schema
            const templateCount = await queryRunner.query(
                "SELECT COUNT(*) FROM md.templates WHERE template_type_id = 2"
            );
            console.log(`\nCover letter templates (type_id=2): ${templateCount[0].count}`);

        } catch (error: any) {
            console.error('❌ Error during database check:', error.message);
        } finally {
            await queryRunner.release();
        }

        await AppDataSource.destroy();
    } catch (error: any) {
        console.error('❌ Error connecting to database:', error.message);
    }
}

checkDatabase();
