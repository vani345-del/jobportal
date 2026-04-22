import { connectionSource } from './src/db/datasource';

async function checkSchema() {
  try {
    await connectionSource.initialize();
    
    // Check templates table schema
    const columns = await connectionSource.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'md' AND table_name = 'templates'
      ORDER BY ordinal_position
    `);
    
    console.log('Templates table schema:');
    console.table(columns);
    
    // Check if there are any existing templates with template_role
    const existingTemplates = await connectionSource.query(`
      SELECT template_role, COUNT(*) as count
      FROM md.templates 
      WHERE template_role IS NOT NULL
      GROUP BY template_role
      ORDER BY template_role
    `);
    
    console.log('\nExisting template roles:');
    console.table(existingTemplates);
    
    // Check template_type_id = 3 templates
    const emailTemplates = await connectionSource.query(`
      SELECT custom_tag, template_role, template_name
      FROM md.templates 
      WHERE template_type_id = 3
      LIMIT 5
    `);
    
    console.log('\nExisting email templates (sample):');
    console.table(emailTemplates);
    
  } catch (err: any) {
    console.error('Error:', err.message);
  } finally {
    await connectionSource.destroy();
  }
}

checkSchema();