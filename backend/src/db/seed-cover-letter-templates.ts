import { DataSource } from 'typeorm';

export async function seedCoverLetterTemplates(dataSource: DataSource) {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    console.log('Seeding cover letter templates...');

    // Define placeholders structure
    const placeholders = [
      { name: 'full_name', label: 'Full Name', type: 'text' },
      { name: 'email', label: 'Email', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'address', label: 'Address', type: 'text' },
      { name: 'company_name', label: 'Company Name', type: 'text' },
      { name: 'hiring_manager', label: 'Hiring Manager', type: 'text' },
      { name: 'job_title', label: 'Job Title', type: 'text' },
      {
        name: 'opening_paragraph',
        label: 'Opening Paragraph',
        type: 'textarea',
      },
      { name: 'body_paragraph_1', label: 'Body Paragraph 1', type: 'textarea' },
      { name: 'body_paragraph_2', label: 'Body Paragraph 2', type: 'textarea' },
      {
        name: 'closing_paragraph',
        label: 'Closing Paragraph',
        type: 'textarea',
      },
    ];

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

    // Modern Template - Simple Left-Aligned (matches Template 2 screenshot)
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

    // Creative Template - Simple Centered (matches Template 3 screenshot)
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

    // Delete existing cover letter templates to ensure they are updated with the new simple designs
    await queryRunner.query(
      `DELETE FROM md.templates WHERE template_name IN ('Professional Cover Letter', 'Modern Cover Letter', 'Creative Cover Letter') AND template_type_id = 2`,
    );

    console.log('Inserting new simple cover letter templates...');

    // Insert Professional template
    await queryRunner.query(
      `INSERT INTO md.templates 
       (template_name, description, html_code, template_type, custom_tag, template_type_id) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'Professional Cover Letter',
        'Classic and formal design perfect for corporate, finance, and traditional industries. Features a clean layout with professional typography that emphasizes your qualifications and experience.',
        professionalHTML,
        'formal',
        'corporate',
        2, // template_type_id = 2 for cover letters
      ],
    );

    // Insert Modern template
    await queryRunner.query(
      `INSERT INTO md.templates 
       (template_name, description, html_code, template_type, custom_tag, template_type_id) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'Modern Cover Letter',
        'Contemporary design with gradient header and modern typography, ideal for tech startups, creative agencies, and innovative companies. Balances professionalism with a fresh, forward-thinking aesthetic.',
        modernHTML,
        'modern',
        'tech',
        2, // template_type_id = 2 for cover letters
      ],
    );

    // Insert Creative template
    await queryRunner.query(
      `INSERT INTO md.templates 
       (template_name, description, html_code, template_type, custom_tag, template_type_id) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'Creative Cover Letter',
        'Stylish and eye-catching design with accent colors and unique formatting, perfect for design, marketing, and creative roles. Makes a memorable impression while maintaining professional credibility.',
        creativeHTML,
        'creative',
        'design',
        2, // template_type_id = 2 for cover letters
      ],
    );

    console.log('✓ Successfully seeded 3 cover letter templates');
  } catch (error) {
    console.error('Error seeding cover letter templates:', error);
    throw error;
  } finally {
    await queryRunner.release();
  }
}
