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

async function checkTemplateContent() {
    console.log('🔍 Checking template content for placeholders...\n');

    await AppDataSource.initialize();

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        const templates = await queryRunner.query(
            `SELECT id, template_name, html_code 
             FROM md.templates 
             WHERE template_type_id = 1 
             ORDER BY id`
        );

        templates.forEach((t: any) => {
            console.log(`\n=== Template ${t.id}: ${t.template_name} ===`);

            // Check for placeholders
            const hasFullName = t.html_code.includes('{{full_name}}');
            const hasEmail = t.html_code.includes('{{email}}');
            const hasExperiences = t.html_code.includes('{{experiences}}');
            const hasSkills = t.html_code.includes('{{skills}}');

            console.log('Placeholders found:');
            console.log('  {{full_name}}:', hasFullName ? '✅' : '❌');
            console.log('  {{email}}:', hasEmail ? '✅' : '❌');
            console.log('  {{experiences}}:', hasExperiences ? '✅' : '❌');
            console.log('  {{skills}}:', hasSkills ? '✅' : '❌');

            // Show a preview of the body content
            const bodyMatch = t.html_code.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
            if (bodyMatch) {
                const bodyContent = bodyMatch[1].substring(0, 500);
                console.log('\nBody preview (first 500 chars):');
                console.log(bodyContent);
            }
        });

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await queryRunner.release();
        await AppDataSource.destroy();
    }
}

checkTemplateContent();
