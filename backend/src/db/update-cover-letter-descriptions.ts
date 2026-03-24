import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});

async function updateCoverLetterDescriptions() {
    console.log('🌱 Starting cover letter template descriptions update...');

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        console.log('Updating cover letter template descriptions...');

        // Update Professional Cover Letter
        await queryRunner.query(
            `UPDATE md.templates 
             SET description = $1, updated_on = NOW()
             WHERE template_name = 'Professional Cover Letter' AND template_type_id = 2`,
            ['Classic and formal design perfect for corporate, finance, and traditional industries. Features a clean layout with professional typography that emphasizes your qualifications and experience.']
        );

        // Update Modern Cover Letter
        await queryRunner.query(
            `UPDATE md.templates 
             SET description = $1, updated_on = NOW()
             WHERE template_name = 'Modern Cover Letter' AND template_type_id = 2`,
            ['Contemporary design with gradient header and modern typography, ideal for tech startups, creative agencies, and innovative companies. Balances professionalism with a fresh, forward-thinking aesthetic.']
        );

        // Update Creative Cover Letter
        await queryRunner.query(
            `UPDATE md.templates 
             SET description = $1, updated_on = NOW()
             WHERE template_name = 'Creative Cover Letter' AND template_type_id = 2`,
            ['Stylish and eye-catching design with accent colors and unique formatting, perfect for design, marketing, and creative roles. Makes a memorable impression while maintaining professional credibility.']
        );

        console.log('✓ Successfully updated cover letter template descriptions');
    } catch (error) {
        console.error('Error updating cover letter template descriptions:', error);
        throw error;
    } finally {
        await queryRunner.release();
    }

    console.log('\n🎉 Cover letter template descriptions update completed!');
    await AppDataSource.destroy();
}

updateCoverLetterDescriptions().catch((error) => {
    console.error('❌ Error updating cover letter template descriptions:', error);
    process.exit(1);
});
