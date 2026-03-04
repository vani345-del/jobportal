import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { sampleResumesData } from './sample-resumes-data';

config();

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

const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: true,
    entities: [],
    ssl: { rejectUnauthorized: false },
});

async function fixTemplate1Padding() {
    console.log('🔧 Fixing Template 1 padding...');

    await AppDataSource.initialize();
    console.log('✅ Database connection established');

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        // Template 1: Standard Professional with proper padding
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
      border-bottom: none;
    }
    .header h1 {
      margin: 0;
      font-size: 28px;
      text-transform: uppercase;
      letter-spacing: 2px;
      font-weight: 700;
    }
    .contact-info {
      font-size: 11px;
      margin-top: 5px;
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .contact-info span {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    
    section {
      margin-top: 15px;
    }
    
    h2 {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      border-bottom: 1.5px solid #000;
      padding-bottom: 2px;
      margin: 15px 0 8px 0;
    }
    
    .summary-text {
      font-size: 11px;
      text-align: justify;
      margin-bottom: 10px;
    }
    
    /* Experience & Education Item Styles */
    .experience-item, .education-item {
      margin-bottom: 12px;
    }
    
    .experience-header, .education-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 12px;
    }
    
    .experience-header strong, .education-header strong {
      font-size: 12px;
    }
    
    .company, .institution {
      display: block;
      font-style: italic;
      font-size: 11px;
      margin-bottom: 2px;
    }
    
    .experience-dates, .education-dates {
      font-size: 11px;
      color: #000;
      text-align: right;
    }
    
    .experience-description, .education-description {
      font-size: 10.5px;
      margin-top: 4px;
    }
    
    .experience-description ul, .education-description ul {
      margin: 4px 0;
      padding-left: 18px;
    }
    
    .experience-description li {
      margin-bottom: 3px;
    }

    /* Skills */
    .skills-list {
      font-size: 10.5px;
    }

    /* Certifications section */
    .certification-item {
      font-size: 11px;
      margin-bottom: 4px;
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .certification-item strong {
      min-width: 150px;
    }

  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact-info">
      <span>{{email}}</span> | <span>{{phone}}</span> | <span>{{linkedin}}</span>
    </div>
    <div class="contact-info">
      <span>{{address}}</span>
    </div>
  </div>
  
  <section>
    <h2>PROFILE</h2>
    <div class="summary-text">{{summary}}</div>
  </section>
  
  <section>
    <h2>EDUCATION</h2>
    <div class="education-list">
      {{educations}}
    </div>
  </section>
  
  <section>
    <h2>SKILLS</h2>
    <div class="skills-list">
      {{skills}}
    </div>
  </section>
  
  <section>
    <h2>PROFESSIONAL EXPERIENCE</h2>
    <div class="experience-list">
      {{experiences}}
    </div>
  </section>
  
  <section>
    <h2>CERTIFICATIONS</h2>
    <div class="certification-list">
      {{certifications}}
    </div>
  </section>
</body>
</html>
    `.trim();

        const filledHTML = fillTemplateWithSampleData(template1HTML, sampleResumesData[0]);

        await queryRunner.query(
            `UPDATE md.templates 
       SET html_code = $1, updated_on = NOW() 
       WHERE template_name = 'Standard Professional' AND template_type_id = 1`,
            [filledHTML]
        );

        console.log('✅ Successfully fixed Template 1 padding');
    } catch (error) {
        console.error('❌ Error fixing template:', error);
        throw error;
    } finally {
        await queryRunner.release();
        await AppDataSource.destroy();
    }
}

fixTemplate1Padding().catch((error) => {
    console.error('❌ Error:', error);
    process.exit(1);
});
