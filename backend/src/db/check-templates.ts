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

async function checkTemplates() {
    console.log('🔍 Checking resume templates in database...\n');

    await AppDataSource.initialize();

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        const templates = await queryRunner.query(
            `SELECT id, template_name, LENGTH(html_code) as html_length, 
       SUBSTRING(html_code, 1, 200) as html_preview 
       FROM md.templates 
       WHERE template_type_id = 1 
       ORDER BY id`
        );

        console.log('Found', templates.length, 'resume templates:\n');

        templates.forEach((t: any) => {
            console.log(`ID: ${t.id}`);
            console.log(`Name: ${t.template_name}`);
            console.log(`HTML Length: ${t.html_length} characters`);
            console.log(`Preview: ${t.html_preview}...`);
            console.log('---\n');
        });

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await queryRunner.release();
        await AppDataSource.destroy();
    }
}

checkTemplates();
