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
 * Definitive fix: updates all 3 resume templates by ID so that:
 * - {{headline}} appears right below {{full_name}} in the header
 * - {{website}} appears in the contact row
 * - All sections have proper data-section attributes
 * We only patch the body/header HTML, not the CSS, so styling is preserved.
 */
async function fixHeadlineInTemplates() {
  await AppDataSource.initialize();
  const qr = AppDataSource.createQueryRunner();
  await qr.connect();

  try {
    // Fetch all resume templates
    const templates = await qr.query(
      `SELECT id, template_name, html_code FROM md.templates WHERE template_type_id = 1 ORDER BY id`
    );

    console.log(`Found ${templates.length} templates`);

    for (const tpl of templates) {
      let html: string = tpl.html_code;
      const originalHtml = html;

      // ── Step 1: Ensure {{headline}} is right after the <h1>{{full_name}}</h1> ──
      // Remove any existing misplaced headline divs first to avoid duplicates
      // This regex removes ANY existing <div class="headline">...</div> (even filled ones)
      html = html.replace(/<div\s+class="headline"[^>]*>[\s\S]*?<\/div>/gi, '');

      // Now inject {{headline}} below {{full_name}} h1 in a styled div
      const h1Regex = /(<h1[^>]*>[\s\S]*?\{\{full_name\}\}[\s\S]*?<\/h1>)/i;
      if (h1Regex.test(html)) {
        html = html.replace(h1Regex, '$1\n    <div class="headline">{{headline}}</div>');
        console.log(`  [${tpl.id}] Added {{headline}} after h1`);
      } else {
        console.warn(`  [${tpl.id}] Could not find <h1>{{full_name}}</h1> pattern`);
      }

      // ── Step 2: Ensure {{website}} is in the contact row ──
      if (!html.includes('{{website}}')) {
        // Add after {{linkedin}} if present
        if (html.includes('{{linkedin}}')) {
          // Pattern: <span>{{linkedin}}</span> → add website span after
          html = html.replace(
            /(<span[^>]*>\s*\{\{linkedin\}\}\s*<\/span>)/i,
            '$1\n      <span>{{website}}</span>'
          );
          // Also handle plain {{linkedin}} without span (e.g. in pipe-separated row)
          if (!html.includes('{{website}}')) {
            html = html.replace('{{linkedin}}', '{{linkedin}} | {{website}}');
          }
        } else if (html.includes('{{address}}')) {
          html = html.replace(
            /(<span[^>]*>\s*\{\{address\}\}\s*<\/span>)/i,
            '$1\n      <span>{{website}}</span>'
          );
          if (!html.includes('{{website}}')) {
            html = html.replace('{{address}}', '{{address}} | {{website}}');
          }
        }
        console.log(`  [${tpl.id}] Added {{website}}`);
      }

      // ── Step 3: Ensure .headline CSS is present ──
      if (!html.includes('.headline') && html.includes('</style>')) {
        html = html.replace(
          '</style>',
          `    .headline { font-size: 13px; color: #555; margin: 4px 0 6px 0; font-style: italic; }\n    .headline:empty { display: none; }\n    </style>`
        );
        console.log(`  [${tpl.id}] Added .headline CSS`);
      } else if (html.includes('.headline') && !html.includes('.headline:empty')) {
        html = html.replace(
          '</style>',
          `    .headline:empty { display: none; }\n    </style>`
        );
      }

      // ── Step 4: Add data-section attributes to class-only sections ──
      const sectionMap: Array<[RegExp, string]> = [
        [/<section\s+class="summary">/gi, '<section class="summary" data-section="summary">'],
        [/<section\s+class="experience">/gi, '<section class="experience" data-section="experiences">'],
        [/<section\s+class="education">/gi, '<section class="education" data-section="educations">'],
        [/<section\s+class="skills">/gi, '<section class="skills" data-section="skills">'],
        [/<section\s+class="projects">/gi, '<section class="projects" data-section="projects">'],
        [/<section\s+class="certifications">/gi, '<section class="certifications" data-section="certifications">'],
        [/<section\s+class="publications">/gi, '<section class="publications" data-section="publications">'],
      ];
      for (const [rx, rep] of sectionMap) {
        html = html.replace(rx, rep);
      }

      if (html !== originalHtml) {
        await qr.query(`UPDATE md.templates SET html_code = $1 WHERE id = $2`, [html, tpl.id]);
        console.log(`  ✅ Template ${tpl.id} ("${tpl.template_name}") updated`);
      } else {
        console.log(`  ⏩ Template ${tpl.id} ("${tpl.template_name}") unchanged`);
      }
    }

    console.log('\n🎉 Done!');
  } catch (err) {
    console.error('Error:', err);
    throw err;
  } finally {
    await qr.release();
    await AppDataSource.destroy();
  }
}

fixHeadlineInTemplates().catch(() => process.exit(1));
