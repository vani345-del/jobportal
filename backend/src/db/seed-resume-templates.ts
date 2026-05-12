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
    // Section Order: Education, Skills, Work Experience, Projects, Certifications, Publications
    // ---------------------------------------------------------
    const template2HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; font-size: 10.5px; line-height: 1.35; color: #000; margin: 0; padding: 20px 28px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; padding-bottom: 8px; border-bottom: 2px solid #000; margin-bottom: 0; }
    .header h1 { font-size: 20px; font-weight: bold; margin: 0 0 2px 0; color: #000; }
    .header-contact { font-size: 10.5px; color: #000; line-height: 1.5; }
    .header-contact * { display: inline !important; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; }

    /* SECTIONS
       Use section[data-section] (specificity 0,1,1) to beat the frontend
       preview override "section { margin: 0 0 12px }" (specificity 0,0,1).
       margin-top: 10px = space between section border and next heading. */
    section[data-section] {
      margin-top: 10px !important;
      padding-bottom: 5px !important;
      margin-bottom: 0 !important;
      border-bottom: 2px solid #000 !important;
    }
    section[data-section]:last-of-type {
      border-bottom: none !important;
      padding-bottom: 0 !important;
      margin-bottom: 0 !important;
    }

    /* SECTION HEADINGS
       section[data-section] > h2 (0,1,2) beats override "[data-section] > h2 { font-size: 13pt !important }" (0,1,1).
       display: inline-block → underline only as wide as text.
       padding-bottom: 0     → underline touches the baseline. */
    section[data-section] > h2 {
      display: inline-block !important;
      font-size: 10.5px !important;
      font-weight: bold !important;
      color: #000 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.5px !important;
      border-bottom: 2px solid #000 !important;
      padding-bottom: 0 !important;
      margin: 0 0 4px 0 !important;
      line-height: 1.35 !important;
    }

    /* EDUCATION
       Row 1: [Degree | Field (bold)]   [GPA (bold, right)]
       Row 2: [Institution, Location]   [Date (italic, right)] */
    .education-item {
      display: grid;
      grid-template-areas: "eduhead edugpa" "eduinst edudates" "edudesc edudesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 4px !important;
      page-break-inside: avoid;
    }
    /* display: block !important defeats override's "display: flex; gap: 8px"
       so Degree and Field flow inline with no flex gap before the | */
    .education-header { grid-area: eduhead; font-weight: bold; font-size: 10.5px; display: block !important; }
    .education-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    .education-header .field { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    .education-header .field::before { content: " | "; }
    .education-gpa { grid-area: edugpa; font-weight: bold; font-size: 10.5px; white-space: nowrap; text-align: right; color: #000 !important; }
    .institution { grid-area: eduinst; font-size: 10.5px; color: #000 !important; }
    .education-location { font-size: 10.5px; }
    .education-dates { grid-area: edudates; font-size: 10.5px; font-style: italic; white-space: nowrap; text-align: right; color: #000 !important; }
    .education-description { grid-area: edudesc; font-size: 10.5px; }

    /* SKILLS — high-specificity (.skills-container + class = 0,2,0) beats
       override's single-class selectors (0,1,0) even with !important */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.3 !important; margin: 0 !important; padding: 0 !important; color: #000 !important; }
    .skill-tag { display: none; }

    /* WORK EXPERIENCE
       display: block !important on .experience-header defeats override's
       "display: flex; gap: 8px; flex-wrap: wrap" — role + "at" + company sit
       on the same line. .company::before adds " at " separator.
       .experience-item .experience-header strong (0,2,1) beats override's
       ".experience-header strong { font-size: 11.5pt !important }" (0,1,1). */
    .experience-item {
      display: grid !important;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 6px !important;
      page-break-inside: avoid;
    }
    .experience-header { grid-area: exphead; display: block !important; }
    .experience-item .experience-header strong { font-weight: bold !important; font-size: 10.5px !important; color: #000 !important; }
    /* .experience-header .company (specificity 0,2,0) > override ".company" (0,1,0)
       so our !important color wins */
    .experience-header .company { display: inline !important; font-size: 10.5px !important; font-weight: bold !important; color: #000 !important; }
    .experience-header .company::before { content: " at "; font-weight: normal !important; }
    .experience-dates { grid-area: expdates; font-size: 10.5px; font-style: italic; font-weight: normal; white-space: nowrap; text-align: right; color: #000 !important; }
    /* margin-top: 0 !important defeats override ".experience-description { margin-top: 4px }" */
    .experience-description { grid-area: expdesc; font-size: 10.5px; margin-top: 0 !important; }
    /* Double gap between bullet dot and sentence start (was 20px) */
    ul { margin: 2px 0 0 0; padding-left: 40px; }
    li { margin-bottom: 3px; line-height: 1.4; }

    /* PROJECTS */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 4px !important;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; font-size: 10.5px; display: block !important; }
    .project-header strong { font-weight: bold; color: #000 !important; }
    .project-dates { grid-area: projdates; font-size: 10.5px; font-style: italic; white-space: nowrap; text-align: right; }
    .project-description { grid-area: projdesc; font-size: 10.5px; }
    .project-link { color: #000; font-size: 10px; text-decoration: none; }

    /* CERTIFICATIONS */
    .certification-item { margin-bottom: 3px !important; page-break-inside: avoid; }
    .certification-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    .certification-issuer { font-size: 10.5px; }
    .certification-dates { font-size: 10.5px; font-style: italic; }
    .credential-id { font-size: 10px; }
    .credential-link { color: #000; font-size: 10px; }

    /* PUBLICATIONS */
    .publication-item { margin-bottom: 3px !important; page-break-inside: avoid; }
    .publication-header strong { font-weight: bold; font-size: 10.5px; }
    .publication-publisher { font-size: 10.5px; }
    .publication-date { font-size: 10.5px; font-style: italic; }
    .publication-link { color: #000; font-size: 10px; }
    .publication-description { font-size: 10.5px; }
  </style>
</head>
<body class="t166">
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="header-contact">
      <span class="ci">{{address}}</span><span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{website}}</span>
    </div>
  </div>

  <section data-section="educations"><h2>EDUCATION</h2>{{educations}}</section>
  <section data-section="skills"><h2>SKILLS</h2><div class="skills-container">{{skills}}</div></section>
  <section data-section="experiences"><h2>WORK EXPERIENCE</h2>{{experiences}}</section>
  <section data-section="projects"><h2>PROJECTS</h2>{{projects}}</section>
  <section data-section="certifications"><h2>CERTIFICATIONS</h2>{{certifications}}</section>
  <section data-section="publications"><h2>PUBLICATIONS</h2>{{publications}}</section>
</body>
</html>`.trim();

    // ---------------------------------------------------------
    // Template 3: Full Stack Developer Portfolio Layout
    // Section Order: Summary, Skills, Work Experience, Projects, Education, Certifications, Publications
    // ---------------------------------------------------------
    const template3HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Cambria, 'Times New Roman', Georgia, serif; font-size: 11pt; line-height: 1.5; color: #000; margin: 0; padding: 28px 36px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; margin-bottom: 6px; }
    .header h1 { font-size: 22pt; font-weight: bold; margin: 0 !important; line-height: 1.1 !important; color: #000; }
    .header .title { font-size: 11pt; font-weight: normal; margin: 0 !important; line-height: 1.3 !important; color: #000; }
    .header-contact { font-size: 10.5pt; text-align: center; line-height: 1.3; margin-top: 3px; }
    .header-address { font-size: 10.5pt; text-align: center; line-height: 1.3; margin-top: 1px; }
    .header-address:empty { display: none; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: "\u00A0\u00A0\u00A0\u00A0"; }

    /* SECTIONS: section[data-section] (specificity 0,1,1) beats the frontend
       preview override "section { margin: 0 0 12px }" (specificity 0,0,1).
       Top margin = gap BEFORE the heading. No bottom margin. */
    section[data-section] { margin-top: 14pt !important; margin-bottom: 0 !important; }
    section[data-section]:first-of-type { margin-top: 8pt !important; }

    /* SECTION HEADINGS: section[data-section] > h2 (specificity 0,1,2) beats
       override "section > h2 { font-size: 13pt !important }" (specificity 0,0,2).
       padding: 0 → border immediately touches the heading text. */
    section[data-section] > h2 {
      font-size: 12pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }
    /* Gap between border and first element of section content */
    section[data-section] > h2 + * { margin-top: 7pt !important; }

    /* SUMMARY */
    .summary { font-size: 11pt; line-height: 1.5; text-align: left; }

    /* SKILLS */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline { display: block; font-size: 11pt; line-height: 1.4 !important; margin: 0 !important; padding: 0 !important; color: #000 !important; }
    .skill-tag { display: none; }

    /* WORK EXPERIENCE */
    .experience-item {
      display: grid !important;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 12px;
      margin-bottom: 8pt !important;
      page-break-inside: avoid;
    }
    .experience-header { grid-area: exphead; display: block !important; font-weight: bold; font-size: 11pt; }
    .experience-header strong { font-weight: bold; font-size: 11pt; color: #000 !important; }
    .experience-header .company { display: inline !important; font-weight: bold; font-size: 11pt !important; color: #000 !important; }
    .experience-header .company::before { content: " | "; }
    .experience-dates { grid-area: expdates; font-size: 11pt; font-style: italic; font-weight: normal; white-space: nowrap; text-align: right; color: #000 !important; }
    .experience-description { grid-area: expdesc; font-size: 11pt; margin-top: 0 !important; }
    ul { margin: 3px 0 0 0; padding-left: 20px; }
    li { margin-bottom: 3px; line-height: 1.4; }

    /* EDUCATION */
    .education-item {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 8pt !important;
      column-gap: 12px;
      page-break-inside: avoid;
    }
    .education-item .institution { grid-area: eduinst; font-weight: bold; font-size: 11pt; color: #000 !important; display: block; }
    .education-location { font-weight: bold; }
    .education-header { grid-area: eduhead; display: block !important; font-style: italic; font-weight: normal; font-size: 11pt; }
    .education-header strong { font-weight: normal; font-style: italic; font-size: 11pt; color: #000 !important; }
    /* Override fix: (0,2,1) + !important beats override's .education-header strong (0,1,1) + !important */
    .education-item .education-header strong { font-weight: normal !important; font-style: italic !important; font-size: 11pt !important; color: #000 !important; }
    .education-header .field { font-style: italic; color: #000 !important; }
    .education-header .field::before { content: ", "; }
    .education-gpa { grid-area: edugpa; font-style: italic; font-size: 10.5pt; text-align: right; white-space: nowrap; color: #000 !important; }
    .education-dates { grid-area: edudates; font-style: italic; font-size: 11pt; text-align: right; white-space: nowrap; color: #000 !important; }
    .education-description { grid-area: edudesc; font-size: 11pt; }

    /* PROJECTS */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 12px;
      margin-bottom: 8pt !important;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; display: block !important; font-weight: bold; font-size: 11pt; }
    .project-header strong { font-weight: bold; color: #000 !important; }
    .project-dates { grid-area: projdates; font-size: 11pt; font-style: italic; white-space: nowrap; text-align: right; }
    .project-description { grid-area: projdesc; font-size: 11pt; margin-top: 0 !important; }
    .project-link { color: #000; font-size: 10.5pt; text-decoration: none; }

    /* CERTIFICATIONS: .certification-item .certification-header strong (0,3,1)
       beats override ".certification-item * { font-weight: 400 !important }" (0,1,1) */
    .certification-item { margin-bottom: 3pt !important; page-break-inside: avoid; }
    .certification-item .certification-header strong { font-weight: bold !important; font-size: 11pt !important; color: #000 !important; }
    .certification-issuer { font-size: 11pt; }
    .certification-dates { font-size: 11pt; font-style: italic; }
    .credential-id { font-size: 10.5pt; }
    .credential-link { color: #000; font-size: 10.5pt; }

    /* PUBLICATIONS: same specificity fix as certifications */
    .publication-item { margin-bottom: 3pt !important; page-break-inside: avoid; }
    .publication-item .publication-header strong { font-weight: bold !important; font-style: italic !important; font-size: 11pt !important; color: #000 !important; }
    .publication-publisher { font-size: 11pt; }
    .publication-date { font-size: 11pt; font-style: italic; }
    .publication-link { color: #000; font-size: 10.5pt; text-decoration: none; }
    .publication-description { font-size: 11pt; }
  </style>
</head>
<body class="t167">
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="title">{{headline}}</div>
    <div class="header-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span>
    </div>
    <div class="header-address">{{address}}</div>
  </div>

  <section data-section="summary"><h2>Summary</h2><div class="summary">{{summary}}</div></section>
  <section data-section="skills"><h2>Skills</h2><div class="skills-container">{{skills}}</div></section>
  <section data-section="experiences"><h2>Professional Experience</h2>{{experiences}}</section>
  <section data-section="projects"><h2>Projects</h2>{{projects}}</section>
  <section data-section="educations"><h2>Education</h2>{{educations}}</section>
  <section data-section="certifications"><h2>Certifications</h2>{{certifications}}</section>
  <section data-section="publications"><h2>Publications</h2>{{publications}}</section>
</body>
</html>`.trim();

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
