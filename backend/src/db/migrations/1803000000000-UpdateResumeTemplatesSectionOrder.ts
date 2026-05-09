import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateResumeTemplatesSectionOrder1803000000000 implements MigrationInterface {
    name = 'UpdateResumeTemplatesSectionOrder1803000000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('🔄 Updating resume templates with correct section order...');

        // Template 3: Full Stack Developer Portfolio Layout
        // Correct Section Order: Summary, Skills, Work Experience, Projects, Education, Certifications, Publications
        const template3HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 11px; line-height: 1.5; color: #2c3e50; margin: 0; padding: 32px; max-width: 800px; }
    .header { text-align: center; margin-bottom: 24px; }
    .header h1 { font-size: 28px; font-weight: 700; margin: 0; color: #1a252f; }
    .header .title { font-size: 15px; font-weight: 500; color: #34495e; margin-top: 6px; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px; }
    .contact { font-size: 10.5px; color: #7f8c8d; display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; }
    
    section { margin-top: 20px; }
    h2 { font-size: 15px; font-weight: 600; color: #2c3e50; margin: 0 0 12px 0; border-bottom: 2px solid #ecf0f1; display: inline-block; padding-bottom: 4px; width: 100%; text-transform: uppercase; }
    .summary { font-size: 11.5px; text-align: justify; color: #34495e; }
    
    .experience-item, .project-item, .education-item, .certification-item, .publication-item { margin-bottom: 16px; page-break-inside: avoid; }
    
    .experience-header, .project-header, .education-header, .certification-header, .publication-header { margin-bottom: 4px; }
    .experience-header strong, .project-header strong, .education-header strong, .certification-header strong, .publication-header strong { font-size: 13px; color: #2980b9; }
    .company, .institution { display: block; font-size: 11.5px; font-weight: 600; color: #34495e; margin-top: 2px; }
    .certification-issuer, .publication-publisher { font-size: 11px; color: #555; }
    
    .experience-dates, .education-dates, .project-dates, .certification-dates, .publication-date { float: right; font-size: 10.5px; color: #7f8c8d; margin-top: -20px; }
    
    .experience-description, .project-description, .education-description, .publication-description { font-size: 11px; color: #4b6584; margin-top: 6px; }
    .publication-link { color: #2980b9; text-decoration: none; font-size: 10px; }
    ul { margin: 6px 0; padding-left: 20px; }
    li { margin-bottom: 4px; }
    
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

        // Update template 3 (Full Stack Portfolio) - typically ID 167
        // Find the template by name to be safe
        await queryRunner.query(
            `UPDATE md.templates 
             SET html_code = $1 
             WHERE template_name = 'Full Stack Portfolio' 
             AND template_type_id = 1`,
            [template3HTML]
        );

        console.log('✅ Successfully updated Full Stack Portfolio template with correct section order');
        console.log('   Section order: Summary → Skills → Experiences → Projects → Education → Certifications → Publications');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('⚠️  Reverting resume template section order changes...');
        console.log('   Note: This will not restore the old template HTML');
        console.log('   Manual intervention required if you need to restore the previous version');
    }
}
