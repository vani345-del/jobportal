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

/**
 * This script ensures all resume templates include {{headline}} and {{website}}
 * placeholders. It also adds proper data-section attributes to sections so that
 * the empty-section-removal logic in the frontend works correctly.
 *
 * The approach: fetch each template, fix placeholders logic in the HTML, then update.
 */
async function fixTemplatePersonalInfo() {
  console.log('🔧 Fixing resume template personal info (headline + website placeholders)...');

  await AppDataSource.initialize();
  console.log('✅ Database connection established');

  const queryRunner = AppDataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    // Fetch all resume templates
    const templates = await queryRunner.query(
      `SELECT id, template_name, html_code, template_type
       FROM md.templates
       WHERE template_type_id = 1
       ORDER BY id`
    );

    console.log(`Found ${templates.length} resume templates`);

    for (const template of templates) {
      let html: string = template.html_code;
      let changed = false;

      const name: string = template.template_name || '';
      console.log(`\nProcessing template ID=${template.id} Name="${name}"`);

      // ---------------------------------------------------------------
      // Fix 1: Template 1 (Standard Professional / Classic Enterprise)
      // Missing: {{headline}} after name, and {{website}} in contact area
      // ---------------------------------------------------------------
      const isTemplate1 = name.toLowerCase().includes('standard') ||
                           name.toLowerCase().includes('classic') ||
                           name.toLowerCase().includes('enterprise') ||
                           name.toLowerCase().includes('professional');

      // ---------------------------------------------------------------
      // Fix 2: Template 2 (Modern / Minimalist)
      // Has {{headline}} but missing {{website}} in contact area
      // ---------------------------------------------------------------
      const isTemplate2 = name.toLowerCase().includes('modern') ||
                           name.toLowerCase().includes('minimalist') ||
                           name.toLowerCase().includes('tech');

      // Template 3 (Full Stack Portfolio / Creative Bold) already has both, skip.

      // Add {{headline}} after {{full_name}} if missing
      if (!html.includes('{{headline}}')) {
        console.log(`  → Adding {{headline}} placeholder`);
        // Insert headline div after the h1 tag with full_name
        html = html.replace(
          /(<h1[^>]*>\s*\{\{full_name\}\}\s*<\/h1>)/i,
          '$1\n    <div class="headline">{{headline}}</div>'
        );
        // Also add CSS for .headline if not present
        if (!html.includes('.headline')) {
          html = html.replace(
            '</style>',
            `    .headline { font-size: 13px; color: #555; margin-top: 4px; margin-bottom: 4px; font-style: italic; }\n    </style>`
          );
        }
        changed = true;
      }

      // Add {{website}} to contact info if missing
      if (!html.includes('{{website}}')) {
        console.log(`  → Adding {{website}} placeholder`);
        // Try to add website before the closing </div> of the contact-info block
        // Strategy: add after {{linkedin}} or {{address}} in the contact section
        if (html.includes('{{linkedin}}')) {
          html = html.replace(
            '{{linkedin}}',
            '{{linkedin}}</span>\n      <span>{{website}}'
          );
        } else if (html.includes('{{address}}')) {
          html = html.replace(
            '{{address}}',
            '{{address}}</span>\n      <span>{{website}}'
          );
        }
        changed = true;
      }

      // Fix 3: Add data-section attributes to sections that use class names only
      // This ensures the frontend's removeEmptySections logic works properly
      const sectionMappings: Array<[RegExp, string]> = [
        [/<section\s+class="summary">/gi, '<section class="summary" data-section="summary">'],
        [/<section\s+class="experience">/gi, '<section class="experience" data-section="experiences">'],
        [/<section\s+class="education">/gi, '<section class="education" data-section="educations">'],
        [/<section\s+class="skills">/gi, '<section class="skills" data-section="skills">'],
        [/<section\s+class="projects">/gi, '<section class="projects" data-section="projects">'],
        [/<section\s+class="certifications">/gi, '<section class="certifications" data-section="certifications">'],
        [/<section\s+class="publications">/gi, '<section class="publications" data-section="publications">'],
      ];

      for (const [regex, replacement] of sectionMappings) {
        if (regex.test(html)) {
          html = html.replace(regex, replacement);
          changed = true;
        }
      }

      // Fix 4: Clean up empty `<div class="headline"></div>` that would show
      // if headline is empty (replaced with empty string by renderer).
      // We add a CSS rule that hides empty divs in the header:
      const emptyHeadlineFix = `
    .headline:empty { display: none; }
    .headline { font-size: 13px; color: #555; margin: 4px 0; }`;
      if (!html.includes('.headline:empty')) {
        html = html.replace('</style>', `${emptyHeadlineFix}\n    </style>`);
        changed = true;
      }

      if (changed) {
        await queryRunner.query(
          `UPDATE md.templates SET html_code = $1 WHERE id = $2`,
          [html, template.id]
        );
        console.log(`  ✅ Updated template ID=${template.id}`);
      } else {
        console.log(`  ⏩ No changes needed`);
      }
    }

    console.log('\n🎉 All templates fixed successfully!');
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  } finally {
    await queryRunner.release();
    await AppDataSource.destroy();
  }
}

fixTemplatePersonalInfo()
  .then(() => {
    console.log('✅ Script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
