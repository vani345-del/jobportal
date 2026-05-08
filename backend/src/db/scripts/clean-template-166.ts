import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const dataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    entities: [],
    synchronize: false,
});

async function cleanTemplate166() {
    try {
        await dataSource.initialize();
        console.log('✅ Database connected');

        // Fetch template 166
        const result = await dataSource.query(
            'SELECT id, template_name, html_code FROM md.templates WHERE id = 166 AND template_type_id = 1'
        );

        if (result.length === 0) {
            console.log('❌ Template 166 not found');
            return;
        }

        const template = result[0];
        console.log(`📄 Found template: ${template.template_name}`);
        console.log(`📏 Original HTML length: ${template.html_code.length} characters`);

        let htmlCode = template.html_code;
        const sectionsRemoved: string[] = [];

        // Check what sections exist
        console.log('\n🔍 Checking for section markers:');
        console.log(`  - Has {{projects}}: ${htmlCode.includes('{{projects}}') || htmlCode.includes('{{project}}')}`);
        console.log(`  - Has {{certifications}}: ${htmlCode.includes('{{certifications}}') || htmlCode.includes('{{certification}}')}`);
        console.log(`  - Has {{publications}}: ${htmlCode.includes('{{publications}}') || htmlCode.includes('{{publication}}')}`);

        // Remove projects section
        if (htmlCode.includes('{{projects}}') || htmlCode.includes('{{project}}')) {
            // Remove handlebars placeholders
            htmlCode = htmlCode.replace(/\{\{projects?\}\}/gi, '');

            // Remove section containers with data-section attribute
            htmlCode = htmlCode.replace(/<div[^>]*data-section=["']projects?["'][^>]*>.*?<\/div>/gis, '');

            // Remove section containers with class
            htmlCode = htmlCode.replace(/<div[^>]*class=["'][^"']*projects?[^"']*["'][^>]*>.*?<\/div>/gis, '');

            // Remove HTML comments
            htmlCode = htmlCode.replace(/<!--\s*PROJECTS?\s*-->/gi, '');

            sectionsRemoved.push('projects');
            console.log('✅ Removed projects section');
        }

        // Remove certifications section
        if (htmlCode.includes('{{certifications}}') || htmlCode.includes('{{certification}}')) {
            htmlCode = htmlCode.replace(/\{\{certifications?\}\}/gi, '');
            htmlCode = htmlCode.replace(/<div[^>]*data-section=["']certifications?["'][^>]*>.*?<\/div>/gis, '');
            htmlCode = htmlCode.replace(/<div[^>]*class=["'][^"']*certifications?[^"']*["'][^>]*>.*?<\/div>/gis, '');
            htmlCode = htmlCode.replace(/<!--\s*CERTIFICATIONS?\s*-->/gi, '');
            sectionsRemoved.push('certifications');
            console.log('✅ Removed certifications section');
        }

        // Remove publications section
        if (htmlCode.includes('{{publications}}') || htmlCode.includes('{{publication}}')) {
            htmlCode = htmlCode.replace(/\{\{publications?\}\}/gi, '');
            htmlCode = htmlCode.replace(/<div[^>]*data-section=["']publications?["'][^>]*>.*?<\/div>/gis, '');
            htmlCode = htmlCode.replace(/<div[^>]*class=["'][^"']*publications?[^"']*["'][^>]*>.*?<\/div>/gis, '');
            htmlCode = htmlCode.replace(/<!--\s*PUBLICATIONS?\s*-->/gi, '');
            sectionsRemoved.push('publications');
            console.log('✅ Removed publications section');
        }

        if (sectionsRemoved.length > 0) {
            console.log(`\n📏 New HTML length: ${htmlCode.length} characters`);
            console.log(`📉 Reduced by: ${template.html_code.length - htmlCode.length} characters`);

            // Update the template
            await dataSource.query(
                'UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = 166',
                [htmlCode]
            );

            console.log(`\n✅ Successfully cleaned template 166`);
            console.log(`🗑️  Removed sections: ${sectionsRemoved.join(', ')}`);
        } else {
            console.log('\n✅ No unwanted sections found - template is already clean');
        }

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await dataSource.destroy();
        console.log('\n👋 Database connection closed');
    }
}

// Run the script
cleanTemplate166();
