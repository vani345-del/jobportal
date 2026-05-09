import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixTemplate166Sections1807000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('🔧 Fixing Template 166 (Modern US Tech) to only show 3 sections...');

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

        // Updated HTML with ONLY 3 sections: Education, Skills, Work Experience
        const updatedHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resume</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 11px; line-height: 1.5; color: #222; background: white; padding: 24px; max-width: 800px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; border-bottom: 2px solid #333; padding-bottom: 12px; }
    .header-left { flex: 1; }
    .header-right { text-align: right; font-size: 10px; color: #555; line-height: 1.6; }
    h1 { font-size: 26px; font-weight: 700; color: #111; margin-bottom: 4px; }
    .title { font-size: 13px; color: #555; font-weight: 500; }
    section { margin-bottom: 18px; }
    h2 { font-size: 13px; font-weight: 700; color: #111; margin-bottom: 10px; border-bottom: 1px solid #ddd; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
    .education-item, .experience-item { margin-bottom: 14px; page-break-inside: avoid; }
    .education-header, .experience-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px; }
    .education-header strong, .experience-header strong { font-size: 12px; color: #222; font-weight: 600; }
    .institution, .company { font-size: 11px; color: #666; font-style: italic; }
    .education-dates, .experience-dates { font-size: 10px; color: #888; margin-bottom: 4px; }
    .education-description, .experience-description { font-size: 10.5px; line-height: 1.5; color: #444; }
    .education-description ul, .experience-description ul { margin-left: 16px; margin-top: 4px; }
    .education-description li, .experience-description li { margin-bottom: 2px; }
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
  <div class="header">
    <div class="header-left">
        <h1>{{full_name}}</h1>
        <div class="title">{{headline}}</div>
    </div>
    <div class="header-right">
      {{email}}<br>{{phone}}<br>{{linkedin}}<br>{{address}}
    </div>
  </div>

  <section data-section="educations">
    <h2>EDUCATION</h2>
    {{educations}}
  </section>
  
  <section data-section="skills">
    <h2>SKILLS</h2>
    <div class="skills-container">{{skills}}</div>
  </section>
  
  <section data-section="experiences">
    <h2>WORK EXPERIENCE</h2>
    {{experiences}}
  </section>
</body>
</html>
    `.trim();

        // Update the template HTML
        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [updatedHTML, templateId]
        );

        console.log('✅ Successfully updated Template 166 to show only 3 sections');
        console.log('   Sections: Education → Skills → Work Experience');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('⏪ Reverting Template 166 section changes...');
        // No rollback needed - this is a data fix
    }
}
