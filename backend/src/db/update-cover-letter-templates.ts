import { DataSource } from 'typeorm';

/**
 * This script updates existing cover letter templates to include LinkedIn and Website fields
 * Run this after the initial seed if templates are missing these fields
 */
export async function updateCoverLetterTemplates(dataSource: DataSource) {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
        console.log('Updating cover letter templates with LinkedIn and Website fields...');

        // Professional Template
        const professionalHTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Times New Roman', serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { margin-bottom: 30px; }
    .contact-info { font-size: 14px; margin-bottom: 5px; }
    .date { margin: 20px 0; }
    .recipient { margin-bottom: 20px; }
    .content p { margin-bottom: 15px; text-align: justify; }
    .signature { margin-top: 30px; }
  </style>
</head>
<body>
  <div class="header">
    <h2 style="margin: 0;">{{full_name}}</h2>
    <div class="contact-info">{{email}} | {{phone}}</div>
    <div class="contact-info">{{linkedin}} | {{website}}</div>
    <div class="contact-info">{{address}}</div>
  </div>
  
  <div class="date">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
  
  <div class="recipient">
    <div>{{hiring_manager}}</div>
    <div>{{company_name}}</div>
  </div>
  
  <div class="content">
    <p>Dear {{hiring_manager}},</p>
    <p>{{opening_paragraph}}</p>
    <p>{{body_paragraph_1}}</p>
    <p>{{body_paragraph_2}}</p>
    <p>{{closing_paragraph}}</p>
  </div>
  
  <div class="signature">
    <p>Sincerely,</p>
    <p>{{full_name}}</p>
  </div>
</body>
</html>
    `.trim();

        // Modern Template
        const modernHTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Arial', sans-serif; line-height: 1.5; color: #000; max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { margin-bottom: 25px; }
    .header h2 { margin: 0 0 5px 0; font-size: 18px; font-weight: normal; }
    .contact-info { font-size: 13px; color: #333; }
    .date { margin: 20px 0; }
    .recipient { margin-bottom: 20px; font-size: 14px; }
    .subject { font-weight: bold; margin: 20px 0; }
    .content p { margin-bottom: 15px; font-size: 14px; }
    .signature { margin-top: 30px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>{{full_name}}</h2>
    <div class="contact-info">{{address}} {{email}} | {{phone}}</div>
    <div class="contact-info">{{linkedin}} | {{website}}</div>
  </div>
  
  <div class="date">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
  
  <div class="recipient">
    <div>{{hiring_manager}}</div>
    <div>{{company_name}}</div>
  </div>

  <div class="subject">Subject: Application for {{job_title}} Position</div>
  
  <div class="content">
    <p>Dear {{hiring_manager}},</p>
    <p>{{opening_paragraph}}</p>
    <p>{{body_paragraph_1}}</p>
    <p>{{body_paragraph_2}}</p>
    <p>{{closing_paragraph}}</p>
  </div>
  
  <div class="signature">
    <p>Sincerely,</p>
    <p>{{full_name}}</p>
  </div>
</body>
</html>
    `.trim();

        // Creative Template
        const creativeHTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #000; max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { text-align: center; margin-bottom: 30px; }
    .header h1 { margin: 0 0 5px 0; font-size: 24px; font-weight: bold; }
    .contact-info { font-size: 13px; color: #666; margin-bottom: 20px; }
    .date { margin: 20px 0; }
    .content p { margin-bottom: 15px; font-size: 14px; }
    .signature { margin-top: 30px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact-info">{{email}} | {{phone}}</div>
    <div class="contact-info">{{linkedin}} | {{website}}</div>
  </div>
  
  <div class="date">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
  
  <div class="content">
    <p>Dear {{hiring_manager}},</p>
    <p>{{opening_paragraph}}</p>
    <p>{{body_paragraph_1}}</p>
    <p>{{body_paragraph_2}}</p>
    <p>{{closing_paragraph}}</p>
  </div>
  
  <div class="signature">
    <p>Sincerely,<br><strong>{{full_name}}</strong></p>
  </div>
</body>
</html>
    `.trim();

        // Update Professional template
        await queryRunner.query(
            `UPDATE md.templates 
       SET html_code = $1, updated_on = NOW()
       WHERE template_name = 'Professional Cover Letter' AND template_type_id = 2`,
            [professionalHTML]
        );

        // Update Modern template
        await queryRunner.query(
            `UPDATE md.templates 
       SET html_code = $1, updated_on = NOW()
       WHERE template_name = 'Modern Cover Letter' AND template_type_id = 2`,
            [modernHTML]
        );

        // Update Creative template
        await queryRunner.query(
            `UPDATE md.templates 
       SET html_code = $1, updated_on = NOW()
       WHERE template_name = 'Creative Cover Letter' AND template_type_id = 2`,
            [creativeHTML]
        );

        console.log('✓ Successfully updated cover letter templates with LinkedIn and Website fields');
    } catch (error) {
        console.error('Error updating cover letter templates:', error);
        throw error;
    } finally {
        await queryRunner.release();
    }
}
