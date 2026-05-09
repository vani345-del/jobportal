import { AppDataSource } from './src/db/datasource';

async function checkTemplate() {
    try {
        await AppDataSource.initialize();
        console.log('Database connected');

        const result = await AppDataSource.query(
            `SELECT id, template_name, LEFT(html_code, 500) as html_preview 
       FROM md.templates 
       WHERE template_name = 'Modern US Tech' AND template_type_id = 1`
        );

        console.log('Template 166 current state:');
        console.log(JSON.stringify(result, null, 2));

        await AppDataSource.destroy();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkTemplate();
