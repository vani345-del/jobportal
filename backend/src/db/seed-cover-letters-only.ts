import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { seedCoverLetterTemplates } from './seed-cover-letter-templates';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function seedCoverLettersOnly() {
    console.log('🌱 Starting cover letter templates seeding...');
    console.log(
        '📍 Database URL:',
        process.env.DATABASE_URL?.split('@')[1] || 'Not set',
    );

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    await seedCoverLetterTemplates(AppDataSource);

    console.log('\n🎉 Cover letter templates seeding completed!');

    await AppDataSource.destroy();
}

seedCoverLettersOnly().catch((error) => {
    console.error('❌ Error seeding cover letter templates:', error);
    process.exit(1);
});
