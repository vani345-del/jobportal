import { DataSource } from 'typeorm';

/**
 * Fills template HTML with sample data for preview
 */
function fillTemplateWithSampleData(htmlCode: string, sampleData: Record<string, string>): string {
  let filledHtml = htmlCode;

  // Replace all placeholders with data
  Object.entries(sampleData).forEach(([placeholder, value]) => {
    const escapedPlaceholder = placeholder.replace(/[{}]/g, '\\$&');
    filledHtml = filledHtml.replace(new RegExp(escapedPlaceholder, 'g'), value);
  });

  // Replace any remaining unfilled placeholders with empty strings
  filledHtml = filledHtml.replace(/\{\{[^}]+\}\}/g, '');

  return filledHtml;
}

export async function seedResumeTemplates(dataSource: DataSource) {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    console.log('🌱 Seeding new one-page resume templates...');

    // ---------------------------------------------------------
    // Template 1: Classic Enterprise Layout
    // Section Order: Summary, Education, Skills, Work Experience, Certifications, Publications
    // ---------------------------------------------------------
    const template1HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Times New Roman', Times, serif; font-size: 11px; line-height: 1.3; color: #000; margin: 0; padding: 24px 32px; max-width: 800px; }
    .header { text-align: center; margin-bottom: 12px; }
    .header h1 { font-size: 24px; text-transform: uppercase; font-weight: bold; margin: 0; letter-spacing: 1px; }
    .contact { font-size: 10px; margin-top: 4px; display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
    section { margin-top: 12px; }
    h2 { font-size: 12px; font-weight: bold; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; margin: 0 0 8px 0; }
    .summary { text-align: justify; margin-bottom: 8px; }
    
    .experience-item, .education-item, .project-item, .certification-item, .publication-item { margin-bottom: 10px; page-break-inside: avoid; }
    
    .experience-header, .education-header, .project-header, .certification-header, .publication-header { display: block; }
    .experience-header strong, .education-header strong, .project-header strong, .certification-header strong, .publication-header strong { font-size: 12px; color: #000; }
    
    .company, .institution, .certification-issuer, .publication-publisher { font-size: 11px; font-style: italic; display: inline; border-left: 1px solid #000; padding-left: 6px; margin-left: 6px; font-weight: normal; }
    
    .experience-dates, .education-dates, .project-dates, .certification-dates, .publication-date { float: right; font-size: 10px; font-weight: bold; margin-top: -14px; }
    
    .experience-description, .education-description, .project-description, .publication-description { font-size: 10.5px; margin-top: 4px; }
    .publication-link { color: #0066cc; text-decoration: none; font-size: 10px; }
    ul { margin: 2px 0; padding-left: 16px; }
    li { margin-bottom: 2px; }
    
    .skills-container { line-height: 1.6; }
    .skill-tag { display: inline-block; padding: 2px 6px; background: #f0f0f0; border-radius: 4px; margin: 2px; font-size: 10px; }
    .skill-category-group { margin-bottom: 4px; }
    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.6; }
    .skill-category-title { font-size: 11px; font-weight: bold; margin-bottom: 6px; }
    .skill-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .skill-list.has-bars { display: block; }
    .skill-item { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .skill-name { font-size: 10.5px; width: 45%; }
    .skill-bar-container { background: #e5e7eb; height: 6px; width: 50%; border-radius: 3px; overflow: hidden; }
    .skill-bar-fill { background: #555; height: 100%; border-radius: 3px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact">
      {{email}} | {{phone}} | {{linkedin}} | {{address}}
    </div>
  </div>
  
  <section data-section="summary">
    <h2>SUMMARY</h2>
    <div class="summary">{{summary}}</div>
  </section>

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

  <section data-section="certifications">
    <h2>CERTIFICATIONS</h2>
    {{certifications}}
  </section>

  <section data-section="publications">
    <h2>PUBLICATIONS</h2>
    {{publications}}
  </section>
</body>
</html>
    `.trim();

    // ---------------------------------------------------------
    // Template 2: Modern US Tech Layout
    // Section Order: Summary, Education, Skills, Work Experience, Projects, Certifications, Publications
    // ---------------------------------------------------------
    const template2HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Arial', sans-serif; font-size: 11px; line-height: 1.4; color: #222; margin: 0; padding: 32px; max-width: 800px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 20px; border-bottom: 2px solid #222; padding-bottom: 12px; }
    .header-left h1 { font-size: 32px; font-weight: bold; margin: 0; color: #000; letter-spacing: -0.5px; }
    .header-left .title { font-size: 14px; color: #555; margin-top: 4px; font-weight: bold; }
    .header-right { text-align: right; font-size: 10px; color: #444; line-height: 1.6; }
    section { margin-top: 16px; }
    section:last-of-type { border-bottom: none !important; }
    h2 { font-size: 14px; font-weight: bold; color: #000; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px; }
    .summary { font-size: 11px; text-align: justify; }
    
    .experience-item, .education-item, .project-item, .certification-item, .publication-item { margin-bottom: 14px; page-break-inside: avoid; }
    
    .experience-header, .education-header { display: flex; align-items: center; justify-content: flex-start; gap: 8px; }
    .experience-header strong, .education-header strong { font-size: 13px; color: #000; }
    .company, .institution { font-size: 12px; color: #111; font-weight: 500;}
    .experience-dates, .education-dates, .project-dates { float: right; font-size: 10px; color: #666; font-weight: bold; margin-top: -16px; text-transform: uppercase; }
    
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
  <div class="header">
    <div class="header-left">
        <h1>{{full_name}}</h1>
        <div class="title">{{headline}}</div>
    </div>
    <div class="header-right">
      {{email}}<br>{{phone}}<br>{{linkedin}}<br>{{address}}
    </div>
  </div>
  
  <section data-section="summary">
    <h2>SUMMARY</h2>
    <div class="summary">{{summary}}</div>
  </section>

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

  <section data-section="projects">
    <h2>PROJECTS</h2>
    {{projects}}
  </section>

  <section data-section="certifications">
    <h2>CERTIFICATIONS</h2>
    {{certifications}}
  </section>

  <section data-section="publications">
    <h2>PUBLICATIONS</h2>
    {{publications}}
  </section>
</body>
</html>
    `.trim();

    // ---------------------------------------------------------
    // Template 3: Full Stack Developer Portfolio Layout
    // Section Order: Summary, Skills, Work Experience, Projects, Education, Certifications, Publications
    // ---------------------------------------------------------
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

    const templates = [
      {
        name: 'Classic Enterprise',
        html: template1HTML,
        desc: 'Based on the Infra Resume layout. Clean corporate feel, names centered, thin dividers.',
        type: 'classic'
      },
      {
        name: 'Modern US Tech',
        html: template2HTML,
        desc: 'Single column clean layout with name large left and contact info right.',
        type: 'modern'
      },
      {
        name: 'Full Stack Portfolio',
        html: template3HTML,
        desc: 'Centered text, projects emphasized, narrative summary with subtle underlines.',
        type: 'professional'
      }
    ];

    // Delete existing records to replace them entirely
    console.log('🗑️  Deleting all existing resume templates...');
    await queryRunner.query(
      `DELETE FROM md.templates WHERE template_type_id = 1`
    );

    for (const t of templates) {
      console.log(`  Creating new template: ${t.name}`);
      await queryRunner.query(
        `INSERT INTO md.templates (template_name, description, html_code, template_type, template_type_id, created_on, is_active) VALUES ($1, $2, $3, $4, 1, NOW(), true)`,
        [t.name, t.desc, t.html, t.type]
      );
    }

    console.log('✅ Successfully seeded resume templates');
  } catch (error) {
    console.error('❌ Error seeding resume templates:', error);
    throw error;
  } finally {
    await queryRunner.release();
  }
}
