import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { updateCoverLetterTemplates } from './update-cover-letter-templates';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function updateTemplatesOnly() {
    console.log('🌱 Starting cover letter templates update...');
    console.log(
        '📍 Database URL:',
        process.env.DATABASE_URL?.split('@')[1] || 'Not set',
    );

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    await updateCoverLetterTemplates(AppDataSource);

    console.log('\n🎉 Cover letter templates update completed!');

    await AppDataSource.destroy();
}

updateTemplatesOnly().catch((error) => {
    console.error('❌ Error updating cover letter templates:', error);
    process.exit(1);
});
