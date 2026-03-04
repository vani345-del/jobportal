import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { seedResumeTemplates } from './seed-resume-templates';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function seedResumesOnly() {
    console.log('🌱 Starting resume templates seeding...');
    console.log(
        '📍 Database URL:',
        process.env.DATABASE_URL?.split('@')[1] || 'Not set',
    );

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    await seedResumeTemplates(AppDataSource);

    console.log('\n🎉 Resume templates seeding completed!');

    await AppDataSource.destroy();
}

seedResumesOnly().catch((error) => {
    console.error('❌ Error seeding resume templates:', error);
    process.exit(1);
});
