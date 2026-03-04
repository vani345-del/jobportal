import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config();

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function updateTemplatesWithBetterStyling() {
    console.log('🎨 Updating resume templates with better styling...');

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        // Template 8: Standard Professional with improved styling
        const template1HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      line-height: 1.4;
      color: #000;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
    }
    .header {
      text-align: center;
      margin-bottom: 20px;
      border-bottom: 2px solid #000;
      padding-bottom: 15px;
    }
    .header h1 {
      margin: 0 0 8px 0;
      font-size: 28px;
      text-transform: uppercase;
      letter-spacing: 2px;
      font-weight: 700;
    }
    .contact-info {
      font-size: 11px;
      margin-top: 8px;
      display: flex;
      justify-content: center;
      gap: 15px;
      flex-wrap: wrap;
      align-items: center;
    }
    .contact-info span {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .contact-info .separator {
      color: #666;
    }
    
    section {
      margin-top: 18px;
    }
    
    h2 {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      border-bottom: 1.5px solid #000;
      padding-bottom: 3px;
      margin: 18px 0 10px 0;
      letter-spacing: 1px;
    }
    
    .summary-text {
      font-size: 11px;
      text-align: justify;
      margin-bottom: 10px;
      line-height: 1.6;
    }
    
    .experience-item, .education-item, .project-item, .certification-item {
      margin-bottom: 14px;
      font-size: 11px;
    }
    
    .experience-header, .education-header, .project-header, .certification-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 12px;
      margin-bottom: 3px;
    }
    
    .experience-header strong, .education-header strong, .project-header strong, .certification-header strong {
      font-weight: 700;
      font-size: 12px;
    }
    
    .company, .institution, .field, .certification-issuer {
      font-style: italic;
      color: #333;
      font-size: 11px;
      margin-top: 2px;
    }
    
    .experience-dates, .education-dates, .project-dates, .certification-dates {
      font-size: 10px;
      color: #666;
      white-space: nowrap;
      font-weight: 600;
    }
    
    .experience-description, .education-description, .project-description {
      font-size: 11px;
      margin-top: 5px;
      line-height: 1.5;
    }
    
    .experience-description ul, .project-description ul {
      margin: 5px 0;
      padding-left: 20px;
    }
    
    .experience-description li, .project-description li {
      margin-bottom: 3px;
    }
    
    .skills-container {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    
    .skill-tag {
      display: inline-block;
      background: #f0f0f0;
      padding: 5px 12px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 500;
      border: 1px solid #ddd;
    }
    
    .project-link, .credential-link {
      color: #0066cc;
      text-decoration: none;
      font-size: 10px;
    }
    
    .credential-id {
      font-size: 10px;
      color: #666;
      margin-top: 2px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact-info">
      <span>📧 {{email}}</span>
      <span class="separator">|</span>
      <span>📱 {{phone}}</span>
      <span class="separator">|</span>
      <span>📍 {{address}}</span>
      <span class="separator">|</span>
      <span>🔗 {{linkedin}}</span>
    </div>
  </div>

  <section class="summary">
    <h2>Professional Summary</h2>
    <p class="summary-text">{{summary}}</p>
  </section>

  <section class="experience">
    <h2>Professional Experience</h2>
    {{experiences}}
  </section>

  <section class="education">
    <h2>Education</h2>
    {{educations}}
  </section>

  <section class="skills">
    <h2>Technical Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>

  <section class="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>

  <section class="certifications">
    <h2>Certifications</h2>
    {{certifications}}
  </section>
</body>
</html>
`;

        // Template 9: Modern Minimalist with improved styling
        const template2HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: 'Roboto', Arial, sans-serif;
      line-height: 1.5;
      color: #2c3e50;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
    }
    .header {
      border-bottom: 3px solid #3498db;
      padding-bottom: 15px;
      margin-bottom: 25px;
    }
    .header h1 {
      margin: 0;
      font-size: 32px;
      color: #2c3e50;
      font-weight: 300;
    }
    .header .headline {
      font-size: 14px;
      color: #7f8c8d;
      margin-top: 5px;
    }
    .contact-info {
      font-size: 12px;
      margin-top: 10px;
      color: #7f8c8d;
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
    }
    .contact-info span {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    
    section {
      margin-top: 25px;
    }
    
    h2 {
      font-size: 18px;
      font-weight: 500;
      color: #3498db;
      margin: 20px 0 12px 0;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    
    .summary-text {
      font-size: 13px;
      line-height: 1.6;
      color: #34495e;
    }
    
    .experience-item, .education-item, .project-item, .certification-item {
      margin-bottom: 18px;
      padding-left: 15px;
      border-left: 2px solid #ecf0f1;
    }
    
    .experience-header, .education-header, .project-header, .certification-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 5px;
    }
    
    .experience-header strong, .education-header strong, .project-header strong, .certification-header strong {
      font-size: 14px;
      font-weight: 600;
      color: #2c3e50;
    }
    
    .company, .institution, .certification-issuer {
      font-size: 13px;
      color: #7f8c8d;
      margin-top: 2px;
    }
    
    .experience-dates, .education-dates, .project-dates, .certification-dates {
      font-size: 11px;
      color: #95a5a6;
      white-space: nowrap;
    }
    
    .experience-description, .education-description, .project-description {
      font-size: 12px;
      color: #34495e;
      margin-top: 6px;
      line-height: 1.5;
    }
    
    .experience-description ul, .project-description ul {
      margin: 5px 0;
      padding-left: 20px;
    }
    
    .experience-description li, .project-description li {
      margin-bottom: 3px;
    }
    
    .skills-container {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    
    .skill-tag {
      background: #ecf0f1;
      color: #2c3e50;
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 500;
    }
    
    .project-link, .credential-link {
      color: #3498db;
      text-decoration: none;
      font-size: 11px;
    }
    
    .credential-id {
      font-size: 11px;
      color: #95a5a6;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="headline">{{headline}}</div>
    <div class="contact-info">
      <span>📧 {{email}}</span>
      <span>📱 {{phone}}</span>
      <span>📍 {{address}}</span>
      <span>🔗 {{linkedin}}</span>
    </div>
  </div>

  <section class="summary">
    <h2>About Me</h2>
    <p class="summary-text">{{summary}}</p>
  </section>

  <section class="experience">
    <h2>Experience</h2>
    {{experiences}}
  </section>

  <section class="education">
    <h2>Education</h2>
    {{educations}}
  </section>

  <section class="skills">
    <h2>Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>

  <section class="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>

  <section class="certifications">
    <h2>Certifications</h2>
    {{certifications}}
  </section>
</body>
</html>
`;

        // Template 10: Creative Bold with improved styling
        const template3HTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: 'Georgia', serif;
      line-height: 1.6;
      color: #1a1a1a;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
      background: #fff;
    }
    .header {
      background: #1a1a1a;
      color: #fff;
      padding: 30px;
      margin: -40px -40px 30px -40px;
    }
    .header h1 {
      margin: 0;
      font-size: 36px;
      font-weight: 700;
      letter-spacing: -1px;
    }
    .header .headline {
      font-size: 16px;
      margin-top: 8px;
      opacity: 0.9;
      font-style: italic;
    }
    .contact-info {
      font-size: 12px;
      margin-top: 12px;
      opacity: 0.8;
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
    }
    .contact-info span {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    
    section {
      margin-top: 30px;
    }
    
    h2 {
      font-size: 20px;
      font-weight: 700;
      color: #1a1a1a;
      margin: 25px 0 15px 0;
      padding-bottom: 8px;
      border-bottom: 3px solid #1a1a1a;
    }
    
    .summary-text {
      font-size: 14px;
      line-height: 1.7;
      font-style: italic;
      color: #333;
    }
    
    .experience-item, .education-item, .project-item, .certification-item {
      margin-bottom: 20px;
    }
    
    .experience-header, .education-header, .project-header, .certification-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 6px;
    }
    
    .experience-header strong, .education-header strong, .project-header strong, .certification-header strong {
      font-size: 15px;
      font-weight: 700;
      color: #1a1a1a;
    }
    
    .company, .institution, .certification-issuer {
      font-size: 13px;
      color: #666;
      font-style: italic;
      margin-top: 3px;
    }
    
    .experience-dates, .education-dates, .project-dates, .certification-dates {
      font-size: 12px;
      color: #999;
      white-space: nowrap;
      font-family: Arial, sans-serif;
    }
    
    .experience-description, .education-description, .project-description {
      font-size: 13px;
      color: #444;
      margin-top: 8px;
      line-height: 1.6;
    }
    
    .experience-description ul, .project-description ul {
      margin: 5px 0;
      padding-left: 20px;
    }
    
    .experience-description li, .project-description li {
      margin-bottom: 3px;
    }
    
    .skills-container {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    
    .skill-tag {
      background: #1a1a1a;
      color: #fff;
      padding: 8px 16px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
      font-family: Arial, sans-serif;
    }
    
    .project-link, .credential-link {
      color: #1a1a1a;
      text-decoration: underline;
      font-size: 12px;
    }
    
    .credential-id {
      font-size: 12px;
      color: #999;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="headline">{{headline}}</div>
    <div class="contact-info">
      <span>📧 {{email}}</span>
      <span>📱 {{phone}}</span>
      <span>📍 {{address}}</span>
      <span>🔗 {{linkedin}}</span>
    </div>
  </div>

  <section class="summary">
    <h2>Summary</h2>
    <p class="summary-text">{{summary}}</p>
  </section>

  <section class="experience">
    <h2>Work Experience</h2>
    {{experiences}}
  </section>

  <section class="education">
    <h2>Education</h2>
    {{educations}}
  </section>

  <section class="skills">
    <h2>Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>

  <section class="projects">
    <h2>Notable Projects</h2>
    {{projects}}
  </section>

  <section class="certifications">
    <h2>Certifications</h2>
    {{certifications}}
  </section>
</body>
</html>
`;

        // Update Template 8
        await queryRunner.query(
            `UPDATE md.templates 
             SET html_code = $1
             WHERE id = 8 AND template_type_id = 1`,
            [template1HTML]
        );
        console.log('✅ Updated Template 8: Standard Professional');

        // Update Template 9
        await queryRunner.query(
            `UPDATE md.templates 
             SET html_code = $1
             WHERE id = 9 AND template_type_id = 1`,
            [template2HTML]
        );
        console.log('✅ Updated Template 9: Modern Minimalist');

        // Update Template 10
        await queryRunner.query(
            `UPDATE md.templates 
             SET html_code = $1
             WHERE id = 10 AND template_type_id = 1`,
            [template3HTML]
        );
        console.log('✅ Updated Template 10: Creative Bold');

        console.log('\n🎉 All templates updated with better styling!');
        console.log('Features added:');
        console.log('  ✅ Icons for contact info (📧 📱 📍 🔗)');
        console.log('  ✅ Better spacing and typography');
        console.log('  ✅ Improved skills section styling');
        console.log('  ✅ Support for bullet points in descriptions');

    } catch (error) {
        console.error('❌ Error updating templates:', error);
        throw error;
    } finally {
        await queryRunner.release();
        await AppDataSource.destroy();
    }
}

updateTemplatesWithBetterStyling()
    .then(() => {
        console.log('✅ Script completed successfully');
        process.exit(0);
    })
    .catch((error) => {
        console.error('❌ Script failed:', error);
        process.exit(1);
    });
