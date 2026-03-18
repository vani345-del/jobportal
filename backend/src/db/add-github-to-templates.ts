import * as dotenv from 'dotenv';
dotenv.config();

import { DataSource } from 'typeorm';
import { ResumeTemplate } from '../resume-builder/entities/resume-template.entity';

// Database connection config
const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'career_panda',
    schema: 'md',
    entities: [ResumeTemplate],
});

async function run() {
    try {
        await AppDataSource.initialize();
        console.log('Database connected.');

        const templateRepo = AppDataSource.getRepository(ResumeTemplate);
        const templates = await templateRepo.find();

        for (const template of templates) {
            let html = template.htmlCode;
            
            // Check if it already has github
            if (html.includes('{{github}}')) {
                console.log(`Template ${template.id} already has github placeholder.`);
                continue;
            }

            // Standard Template Modification (Template 1 & 2 use .contact-info spans)
            if (html.includes('<div class="contact-info">') || html.includes('<div class="contact">')) {
                // If we can find the end of the linkedin span, insert github right after with a separator
                const linkedinHtml = '<span>{{linkedin}}</span>';
                if (html.includes(linkedinHtml)) {
                    html = html.replace(
                        linkedinHtml,
                        `<span>{{linkedin}}</span> | <span>{{github}}</span>`
                    );
                } else {
                    // Fallback: Just insert it before the closing div of the contact block
                    html = html.replace(
                        /(<div class="(?:contact-info|contact|header-right)"[^>]*>[\s\S]*?)(<\/div>)/i,
                        `$1 | <span>{{github}}</span>$2`
                    );
                }
            } 
            // Template 3 (Two column) might use different styling
            else if (html.includes('<div class="sidebar">') && html.includes('{{linkedin}}')) {
                 const linkedinHtml = '<div class="contact-item">{{linkedin}}</div>';
                 if (html.includes(linkedinHtml)) {
                     html = html.replace(
                         linkedinHtml,
                         `<div class="contact-item">{{linkedin}}</div>\n        <div class="contact-item">{{github}}</div>`
                     );
                 } else {
                     // Try a more generic replacement near linkedin
                     html = html.replace(
                         /(\{\{linkedin\}\}.*?<\/div>)/i,
                         `$1\n        <div class="contact-item">{{github}}</div>`
                     );
                 }
            }

            // Save the updated template back to the database
            template.htmlCode = html;
            await templateRepo.save(template);
            console.log(`Updated template ${template.id} with github placeholder.`);
        }

    } catch (error) {
        console.error('Error updating templates:', error);
    } finally {
        await AppDataSource.destroy();
    }
}

run();
