import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixTemplate167SectionOrder1806000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    console.log(
      '🔧 Fixing Template 167 (Full Stack Portfolio) section order...',
    );

    // Get the current template
    const result = await queryRunner.query(
      `SELECT id, template_name FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
    );

    if (!result || result.length === 0) {
      console.log(
        '⚠️  Template "Full Stack Portfolio" not found, skipping migration',
      );
      return;
    }

    const templateId = result[0].id;
    console.log(`✅ Found template ID: ${templateId}`);

    // Updated HTML with correct section order
    const updatedHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resume</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; line-height: 1.5; color: #2c3e50; background: white; padding: 20px; max-width: 800px; margin: 0 auto; }
    .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
    h1 { font-size: 28px; font-weight: 700; color: #2c3e50; margin-bottom: 4px; }
    .title { font-size: 14px; color: #7f8c8d; margin-bottom: 8px; font-weight: 500; }
    .contact { font-size: 10px; color: #34495e; }
    .contact span { margin: 0 6px; }
    section { margin-bottom: 16px; }
    h2 { font-size: 14px; font-weight: 700; color: #2980b9; margin-bottom: 8px; border-bottom: 1px solid #bdc3c7; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary { font-size: 11px; line-height: 1.6; color: #4b6584; text-align: justify; }
    .experience-item, .education-item, .project-item, .certification-item, .publication-item { margin-bottom: 12px; page-break-inside: avoid; }
    .experience-header, .education-header, .project-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
    .experience-header strong, .education-header strong, .project-header strong { font-size: 12px; color: #2c3e50; font-weight: 600; }
    .company, .institution, .field { font-size: 11px; color: #7f8c8d; font-style: italic; }
    .experience-dates, .education-dates, .project-dates, .certification-dates, .publication-date { font-size: 10px; color: #95a5a6; margin-bottom: 4px; }
    .experience-description, .education-description, .project-description, .publication-description { font-size: 10px; line-height: 1.5; color: #4b6584; }
    .experience-description ul, .education-description ul, .project-description ul, .publication-description ul { margin-left: 16px; margin-top: 4px; }
    .experience-description li, .education-description li, .project-description li, .publication-description li { margin-bottom: 2px; }
    .project-link, .credential-link, .publication-link { font-size: 10px; color: #3498db; text-decoration: none; }
    .project-link:hover, .credential-link:hover, .publication-link:hover { text-decoration: underline; }
    .certification-issuer, .publication-publisher { font-size: 10px; color: #7f8c8d; font-style: italic; margin-bottom: 2px; }
    .credential-id { font-size: 9px; color: #95a5a6; margin-top: 2px; }
    .skills-container { line-height: 2; }
    .skill-tag { display: inline-block; padding: 4px 10px; background: white; color: #2980b9; border: 1px solid #3498db; border-radius: 12px; margin: 2px 4px 2px 0; font-size: 10px; font-weight: 600; }
    .skill-category-group { margin-bottom: 4px; }
    .skill-category-inline { display: block; font-size: 11px; line-height: 1.6; color: #4b6584; }
    .skill-category-title { font-size: 12px; font-weight: 700; color: #2980b9; margin-bottom: 4px; border-bottom: none; }
    .skill-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .skill-list.has-bars { display: block; }
    .skill-item { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .skill-name { font-size: 11px; width: 45%; }
    .skill-bar-container { background: #ecf0f1; height: 6px; width: 50%; border-radius: 3px; overflow: hidden; }
    .skill-bar-fill { background: #3498db; height: 100%; border-radius: 3px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="title">{{headline}}</div>
    <div class="contact">
      <span>{{email}}</span> • <span>{{phone}}</span> • <span>{{linkedin}}</span> • <span>{{website}}</span> • <span>{{address}}</span>
    </div>
  </div>
  
  <section data-section="summary">
    <h2>Summary</h2>
    <div class="summary">{{summary}}</div>
  </section>
  
  <section data-section="skills">
    <h2>Skills</h2>
    <div class="skills-container">{{skills}}</div>
  </section>
  
  <section data-section="experiences">
    <h2>Work Experience</h2>
    {{experiences}}
  </section>

  <section data-section="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>

  <section data-section="educations">
    <h2>Education</h2>
    {{educations}}
  </section>

  <section data-section="certifications">
    <h2>Certifications</h2>
    {{certifications}}
  </section>

  <section data-section="publications">
    <h2>Publications</h2>
    {{publications}}
  </section>
</body>
</html>
    `.trim();

    // Update the template HTML
    await queryRunner.query(
      `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
      [updatedHTML, templateId],
    );

    console.log('✅ Successfully updated Template 167 section order');
    console.log(
      '   Order: Summary → Skills → Experiences → Projects → Education → Certifications → Publications',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    console.log('⏪ Reverting Template 167 section order changes...');
    // No rollback needed - this is a data fix
  }
}
