import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    schema: 'md',
    ssl: { rejectUnauthorized: false },
});

async function main() {
    // Read the updated template file from Downloads
    const templatePath = path.join(
        process.env.HOME || process.env.USERPROFILE || '',
        'Downloads',
        'template_v3.html',
    );
    const htmlCode = fs.readFileSync(templatePath, 'utf8');

    if (!htmlCode.includes('class="t167"')) {
        throw new Error('template_v3.html body tag is missing class="t167" — aborting.');
    }

    await ds.initialize();
    console.log('Connected to DB');

    // Find template 167 to confirm it exists
    const rows = await ds.query(`SELECT id, template_name FROM md.templates WHERE id = 167`);
    if (rows.length === 0) {
        throw new Error('Template with id=167 not found in md.templates.');
    }
    console.log(`Found template: id=${rows[0].id}, name="${rows[0].template_name}"`);

    // Update html_code
    await ds.query(`UPDATE md.templates SET html_code = $1 WHERE id = 167`, [htmlCode]);
    console.log('Template 167 html_code updated successfully.');

    await ds.destroy();
}

main().catch((e) => {
    console.error('Error:', e);
    process.exit(1);
});
