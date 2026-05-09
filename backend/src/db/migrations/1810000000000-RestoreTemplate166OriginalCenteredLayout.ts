import { MigrationInterface, QueryRunner } from 'typeorm';

export class RestoreTemplate166OriginalCenteredLayout1810000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('🔧 Restoring Template 166 (Modern US Tech) with ORIGINAL centered layout and section borders...');

        // Get the current template
        const result = await queryRunner.query(
            `SELECT id, template_name FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`
        );

        if (!result || result.length === 0) {
            console.log('⚠️  Template "Modern US Tech" not found, skipping migration');
            return;
        }

        const templateId = result[0].id;
        console.log(`✅ Found template ID: ${templateId}`);

        // ORIGINAL LAYOUT: Centered header with border, then each section with underline headline and border after content
        const originalHTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Arial', sans-serif; font-size: 11px; line-height: 1.4; color: #222; margin: 0; padding: 32px; max-width: 800px; }
    
    /* Centered header like other templates */
    .header { text-align: center; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 2px solid #222; }
    .header h1 { font-size: 28px; font-weight: bold; margin: 0; color: #000; }
    .header .title { font-size: 14px; color: #555; margin-top: 4px; font-weight: bold; }
    .contact { font-size: 10px; color: #444; margin-top: 8px; }
    .contact span { margin: 0 8px; }
    
    /* Section styling with underline headline and border after content */
    section { margin-top: 16px; padding-bottom: 16px; border-bottom: 1px solid #ddd; }
    h2 { font-size: 14px; font-weight: bold; color: #000; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #222; padding-bottom: 4px; display: inline-block; }
    
    .experience-item, .education-item, .project-item, .certification-item, .publication-item { margin-bottom: 14px; page-break-inside: avoid; }
    
    .experience-header, .education-header { display: flex; align-items: center; justify-content: flex-start; gap: 8px; }
    .experience-header strong, .education-header strong { font-size: 13px; color: #000; }
    .company, .institution { font-size: 12px; color: #111; font-weight: 500;}
    .experience-dates, .education-dates { float: right; font-size: 10px; color: #666; font-weight: bold; margin-top: -16px; text-transform: uppercase; }
    
    .experience-description, .education-description, .project-description, .publication-description { font-size: 11px; color: #333; margin-top: 6px; }
    .publication-header strong, .project-header strong, .certification-header strong { font-size: 13px; color: #000; }
    .publication-publisher, .certification-issuer { font-size: 11px; color: #555; }
    .publication-date, .certification-dates, .project-dates { font-size: 10px; color: #666; }
    .publication-link { color: #0066cc; text-decoration: none; font-size: 10px; }
    ul { margin: 6px 0; padding-left: 20px; }
    li { margin-bottom: 4px; }
    
    .skills-container { line-height: 1.8; }
    .skill-tag { display: inline-block; padding: 3px 8px; background: #e9ecef; color: #333; border-radius: 3px; margin: 2px 4px 2px 0; font-size: 10.5px; font-weight: 500; }
    .skill-category-group { margin-bottom: 4px; }
    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.6; }
    .skill-category-title { font-size: 11px; font-weight: bold; color: #111; margin-bottom: 4px; }
    .skill-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .skill-list.has-bars { display: block; }
    .skill-item { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .skill-name { font-size: 10.5px; width: 45%; color: #222; }
    .skill-bar-container { background: #e9ecef; height: 6px; width: 50%; border-radius: 3px; overflow: hidden; }
    .skill-bar-fill { background: #444; height: 100%; border-radius: 3px; }
  </style>
</head>
<body>
  <!-- Centered header with border below -->
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="title">{{headline}}</div>
    <div class="contact">
      <span>{{email}}</span> • <span>{{phone}}</span> • <span>{{linkedin}}</span> • <span>{{address}}</span>
    </div>
  </div>

  <!-- Education section: headline with underline, content, border after -->
  <section data-section="educations">
    <h2>EDUCATION</h2>
    <div style="margin-top: 12px;">{{educations}}</div>
  </section>
  
  <!-- Skills section: headline with underline, content, border after -->
  <section data-section="skills">
    <h2>SKILLS</h2>
    <div class="skills-container" style="margin-top: 12px;">{{skills}}</div>
  </section>
  
  <!-- Work Experience section: headline with underline, content, border after -->
  <section data-section="experiences">
    <h2>WORK EXPERIENCE</h2>
    <div style="margin-top: 12px;">{{experiences}}</div>
  </section>
</body>
</html>
    `.trim();

        // Update the template HTML
        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [originalHTML, templateId]
        );

        console.log('✅ Successfully restored Template 166 with ORIGINAL centered layout');
        console.log('   Layout: Centered header with border below');
        console.log('   Sections: Education → Skills → Work Experience');
        console.log('   Each section: Headline with underline → Content → Border after section');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('⏪ Reverting Template 166 layout changes...');
        // No rollback needed - this is a data fix
    }
}
