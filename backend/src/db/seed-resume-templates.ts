import { DataSource } from 'typeorm';

/**
 * Fills template HTML with sample data for preview
 */
function fillTemplateWithSampleData(
  htmlCode: string,
  sampleData: Record<string, string>,
): string {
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
  <meta charset="UTF-8"/>

  <link href="https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet"/>

  <style>
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body.t165,
  body.t165 * {
    font-family: 'PT Serif', Georgia, 'Times New Roman', serif !important;
  }

  body.t165 {
    font-size: 13px;
    line-height: 1.38;
    color: #000;
    background: #fff;
    width: 794px;
    max-width: 794px;
    padding: 20px 36px 28px 36px;
    margin: 0 auto;
  }

  .t165 .header {
    text-align: center;
    margin-bottom: 5px;
  }

  .t165 .header h1 {
    font-size: 22px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    line-height: 1.15;
    margin-bottom: 4px;
  }

  .t165 .headline {
    display: none !important;
  }

  .t165 .contact {
    font-size: 11.5px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    line-height: 1.4;
    margin-top: 2px;
  }

  .t165 .contact-item {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
    font-size: 11.5px;
  }

  .t165 .contact-item a {
    color: #000;
    text-decoration: none;
  }

  .t165 section {
    margin-top: 8px;
  }

  body.t165 h2,
  .t165 h2 {
    font-size: 13px !important;
    font-weight: 700 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.3px !important;
    border-bottom: 1.5px solid #000 !important;
    padding-bottom: 0 !important;
    margin: 0 0 4px 0 !important;
    line-height: 1.2 !important;
  }

  .t165 .summary {
    font-size: 13px;
    line-height: 1.4;
    text-align: justify;
  }

  .t165 .education-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "eduhead eduloc"
      "eduinst edugpa"
      "edudates edudates"
      "edudesc edudesc";
    column-gap: 12px;
    margin-bottom: 5px;
    page-break-inside: avoid;
  }

  .t165 .education-header {
    grid-area: eduhead;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
    display: block;
  }

  .t165 .education-header strong {
    font-weight: 700;
    font-size: 13px;
  }

  .t165 .education-header .field {
    font-style: italic;
    font-weight: 400;
  }

  .t165 .education-header .field::before {
    content: ", ";
  }

  .t165 .education-location {
    grid-area: eduloc;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
  }

  .t165 .institution {
    grid-area: eduinst;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    display: block;
    border-left: none !important;
    padding-left: 0 !important;
    margin-left: 0 !important;
  }

  .t165 .education-gpa {
    grid-area: edugpa;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
  }

  .t165 .education-dates {
    grid-area: edudates;
    font-size: 12px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    color: #333;
  }

  .t165 .education-description {
    grid-area: edudesc;
    font-size: 13px;
    margin-top: 2px;
  }

  body.t165 .skills-grid,
  .t165 .skills-grid {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    column-gap: 42px !important;
    row-gap: 8px !important;
    margin-top: 2px !important;
  }

  body.t165 .skill-category-group,
  .t165 .skill-category-group {
    margin-bottom: 0 !important;
    break-inside: avoid !important;
  }

  body.t165 .skill-category-inline,
  .t165 .skill-category-inline {
    display: grid !important;
    grid-template-columns: auto 1fr !important;
    align-items: center !important;
    column-gap: 8px !important;
    margin-bottom: 2px !important;
  }

  body.t165 .skill-category-inline strong,
  .t165 .skill-category-inline strong {
    font-size: 13px !important;
    font-weight: 700 !important;
    line-height: 1 !important;
    white-space: nowrap !important;
  }

  body.t165 .skill-bar-container,
  .t165 .skill-bar-container {
    width: 100% !important;
    height: 5px !important;
    background: #d8d8d8 !important;
    border-radius: 20px !important;
    overflow: hidden !important;
    position: relative !important;
    margin-top: 1px !important;
  }

  body.t165 .skill-bar-fill,
  .t165 .skill-bar-fill {
    height: 100% !important;
    background: #000 !important;
    border-radius: 20px !important;
  }

  body.t165 .skill-list,
  .t165 .skill-list {
    display: block !important;
    width: 100% !important;
    font-size: 13px !important;
    line-height: 1.3 !important;
    margin: 0 !important;
    padding: 0 !important;
    text-align: left !important;
  }

  body.t165 .skill-list *,
  .t165 .skill-list * {
    margin: 0 !important;
    padding: 0 !important;
  }

  body.t165 .skill-list ul,
  body.t165 .skill-list ol,
  body.t165 .skill-list li,
  .t165 .skill-list ul,
  .t165 .skill-list ol,
  .t165 .skill-list li {
    margin: 0 !important;
    padding: 0 !important;
    list-style: none !important;
  }

  body.t165 .skill-tag,
  .t165 .skill-tag {
    display: none !important;
  }

  body.t165 .skill-item,
  .t165 .skill-item {
    display: block !important;
  }

  .t165 .experience-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "job dates"
      "company location"
      "desc desc";
    column-gap: 15px;
    row-gap: 0;
    margin-bottom: 8px;
    page-break-inside: avoid;
  }

  .t165 .experience-item:last-child {
    margin-bottom: 0;
  }

  .t165 .experience-header {
    grid-area: job;
  }

  .t165 .experience-header strong {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
  }

  .t165 .company {
    grid-area: company;
    display: block !important;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    border-left: none !important;
    padding-left: 0 !important;
    margin-left: 0 !important;
  }

  .t165 .experience-dates {
    grid-area: dates;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
    position: static !important;
  }

  .t165 .experience-location {
    grid-area: location;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
  }

  .t165 .experience-description {
    grid-area: desc;
    font-size: 13px;
    margin-top: 3px;
  }

  .t165 .project-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "project dates"
      "desc desc";
    column-gap: 15px;
    row-gap: 0;
    margin-bottom: 8px;
    page-break-inside: avoid;
  }

  .t165 .project-item:last-child {
    margin-bottom: 0;
  }

  .t165 .project-header {
    grid-area: project;
  }

  .t165 .project-header strong {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
  }

  .t165 .project-dates {
    grid-area: dates;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    position: static !important;
  }

  .t165 .project-description {
    grid-area: desc;
    font-size: 13px;
    margin-top: 3px;
  }

  .t165 .certification-item {
    position: relative;
    margin-bottom: 3px;
    page-break-inside: avoid;
  }

  .t165 .certification-header strong {
    font-size: 13px;
    font-weight: 700;
  }

  .t165 .certification-issuer {
    font-size: 13px;
    font-style: italic;
    margin-left: 5px;
    border-left: none;
    padding-left: 0;
  }

  .t165 .certification-dates {
    position: absolute;
    right: 0;
    top: 0;
    font-size: 13px;
    font-weight: 400;
  }

  .t165 .publication-item {
    margin-bottom: 4px;
  }

  .t165 .publication-header strong {
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
  }

  .t165 .publication-publisher,
  .t165 .publication-date,
  .t165 .publication-link,
  .t165 .publication-description {
    font-size: 13px;
    line-height: 1.38;
  }

  .t165 ul {
    margin: 2px 0 0 0;
    padding-left: 16px;
  }

  .t165 li {
    font-size: 13px;
    line-height: 1.4;
    margin-bottom: 2px;
    text-align: justify;
  }

  @media (max-width: 700px) {
    body.t165 .skills-grid,
    .t165 .skills-grid {
      grid-template-columns: 1fr !important;
    }
  }

  @media print {
    body.t165 {
      padding: 15mm 18mm 18mm 18mm;
      width: 210mm;
      max-width: 210mm;
    }
  }

  </style>
  </head>

  <body class="t165">

  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="headline"></div>
    <div class="contact">
      <span class="contact-item">{{email}}</span>
      <span class="contact-item">{{phone}}</span>
      <span class="contact-item">{{linkedin}}</span>
      <span class="contact-item">{{github}}</span>
      <span class="contact-item">{{website}}</span>
      <span class="contact-item">{{address}}</span>
    </div>
  </div>

  <section data-section="summary">
    <h2>PROFILE</h2>
    <div class="summary">{{summary}}</div>
  </section>

  <section data-section="educations">
    <h2>EDUCATION</h2>
    {{educations}}
  </section>

  <section data-section="skills">
    <h2>SKILLS</h2>
    <div class="skills-grid">
      {{skills}}
    </div>
  </section>

  <section data-section="experiences">
    <h2>PROFESSIONAL EXPERIENCE</h2>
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

    // ---------------------------------------------------------
    // Template 4: Executive Elegance
    // Section Order: Summary, Professional Experience, Education, Skills, Languages, Certifications
    // Features: Serif display font (EB Garamond), elegant typography, right-aligned metadata
    // ---------------------------------------------------------
    const template4HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{{full_name}} – Resume</title>
  <link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Source+Sans+3:wght@300;400;600;700&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --name-color:   #1a3a5c;
      --accent:       #1a3a5c;
      --text:         #1c1c1c;
      --muted:        #444;
      --rule:         #1a3a5c;
      --font-body:    'Source Sans 3', sans-serif;
      --font-display: 'EB Garamond', serif;
      --page-w:       210mm;
      --page-h:       297mm;
      --pad-x:        18mm;
      --pad-y:        14mm;
    }

    html, body {
      background: #d0d0d0;
      font-family: var(--font-body);
      color: var(--text);
      font-size: 9.2pt;
      line-height: 1.45;
    }

    #resume {
      width: var(--page-w);
      min-height: var(--page-h);
      margin: 24px auto;
      background: #fff;
      padding: var(--pad-y) var(--pad-x);
      box-shadow: 0 4px 32px rgba(0,0,0,.18);
    }

    .r-header { text-align: center; margin-bottom: 10px; }
    .r-name {
      font-family: var(--font-display);
      font-size: 28pt;
      font-weight: 700;
      color: var(--name-color);
      letter-spacing: .5px;
      line-height: 1.1;
    }
    .r-title {
      font-family: var(--font-display);
      font-size: 13pt;
      font-style: italic;
      color: var(--muted);
      margin-top: 2px;
    }
    .r-contact {
      font-size: 8.4pt;
      color: var(--muted);
      margin-top: 5px;
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 0 6px;
    }
    .r-contact span { white-space: nowrap; }
    .r-contact .sep { color: #aaa; }

    .r-section { margin-top: 9px; }
    .r-section-title {
      font-size: 9pt;
      font-weight: 700;
      letter-spacing: .6px;
      text-transform: uppercase;
      color: var(--accent);
      border-bottom: 1.5px solid var(--rule);
      padding-bottom: 2px;
      margin-bottom: 6px;
    }

    .r-summary { font-size: 8.8pt; color: var(--text); }

    .r-exp-item { margin-bottom: 7px; }
    .r-exp-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 2px 8px;
    }
    .r-exp-left  { font-size: 8.8pt; }
    .r-exp-company { font-weight: 700; }
    .r-exp-role    { font-style: italic; color: var(--muted); }
    .r-exp-right {
      font-size: 8.4pt;
      color: var(--muted);
      white-space: nowrap;
      text-align: right;
      flex-shrink: 0;
    }
    .r-exp-bullets {
      margin-top: 3px;
      padding-left: 14px;
      list-style: disc;
    }
    .r-exp-bullets li { font-size: 8.6pt; margin-bottom: 2px; }

    .r-edu-item {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 1px 8px;
      margin-bottom: 3px;
    }
    .r-edu-left  { font-size: 8.8pt; }
    .r-edu-degree { font-weight: 700; }
    .r-edu-school { font-style: italic; color: var(--muted); }
    .r-edu-right {
      font-size: 8.4pt;
      color: var(--muted);
      white-space: nowrap;
      text-align: right;
      flex-shrink: 0;
    }

    .r-skills-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2px 8px;
    }
    .r-skills-grid .skill-item {
      font-size: 8.6pt;
      display: flex;
      align-items: flex-start;
      gap: 5px;
    }
    .r-skills-grid .skill-item::before { content: "•"; color: var(--accent); flex-shrink: 0; }

    .r-lang-grid { display: flex; gap: 24px; flex-wrap: wrap; }
    .r-lang-item { font-size: 8.8pt; }
    .r-lang-name  { font-weight: 700; }
    .r-lang-level { font-size: 8.2pt; color: var(--muted); }

    .r-cert-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px 8px;
    }
    .r-cert-grid .cert-item {
      font-size: 8.6pt;
      display: flex;
      align-items: flex-start;
      gap: 5px;
    }
    .r-cert-grid .cert-item::before { content: "•"; color: var(--accent); flex-shrink: 0; }

    /* Shared-renderer output styles (experiences, educations, skills, certifications) */
    .experience-item {
      margin-bottom: 7px;
      page-break-inside: avoid;
    }
    .experience-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 2px 8px;
      font-size: 8.8pt;
    }
    .experience-header strong { font-weight: 700; }
    .company {
      font-weight: 700;
      display: inline;
    }
    .experience-dates {
      font-size: 8.4pt;
      color: var(--muted);
      white-space: nowrap;
      text-align: right;
      flex-shrink: 0;
    }
    .experience-description {
      font-size: 8.6pt;
      margin-top: 3px;
      line-height: 1.4;
    }
    .experience-description ul {
      margin: 3px 0 0 0;
      padding-left: 14px;
      list-style: disc;
    }
    .experience-description li {
      margin-bottom: 2px;
      font-size: 8.6pt;
    }

    .education-item {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 1px 8px;
      margin-bottom: 3px;
      page-break-inside: avoid;
      font-size: 8.8pt;
    }
    .education-header strong { font-weight: 700; }
    .field {
      font-style: italic;
      color: var(--muted);
    }
    .institution {
      font-style: italic;
      color: var(--muted);
      font-weight: 400;
    }
    .education-dates {
      font-size: 8.4pt;
      color: var(--muted);
      white-space: nowrap;
      text-align: right;
      flex-shrink: 0;
    }

    .skill-category-group {
      margin-bottom: 2px;
      page-break-inside: avoid;
    }
    .skill-item {
      font-size: 8.6pt;
      display: flex;
      align-items: flex-start;
      gap: 5px;
    }
    .skill-item::before {
      content: "•";
      color: var(--accent);
      flex-shrink: 0;
    }
    .skill-list {
      display: block;
      font-size: 8.6pt;
      line-height: 1.3;
      margin: 0;
      padding: 0;
    }

    .certification-item {
      font-size: 8.6pt;
      display: flex;
      align-items: flex-start;
      gap: 5px;
      margin-bottom: 3px;
      page-break-inside: avoid;
    }
    .certification-item::before {
      content: "•";
      color: var(--accent);
      flex-shrink: 0;
    }

    @media print {
      html, body { background: none; }
      #resume { margin: 0; box-shadow: none; width: 100%; min-height: 0; padding: var(--pad-y) var(--pad-x); }
      .no-print { display: none !important; }
    }

    .controls {
      width: var(--page-w);
      margin: 0 auto 12px;
      display: flex;
      gap: 10px;
      justify-content: flex-end;
    }
    .btn { padding: 7px 18px; border: none; border-radius: 4px; cursor: pointer; font-family: var(--font-body); font-size: 9pt; font-weight: 600; }
    .btn-print { background: var(--accent); color: #fff; }
    .btn-print:hover { background: #0f2a46; }
  </style>
</head>
<body>

<div class="controls no-print">
  <button class="btn btn-print" onclick="window.print()">🖨 Print / Save PDF</button>
</div>

<div id="resume">

  <!-- HEADER -->
  <div class="r-header">
    <div class="r-name">{{full_name}}</div>
    <div class="r-title">{{headline}}</div>
    <div class="r-contact">
      <span>{{email}}</span>
      <span class="sep"> | </span>
      <span>{{phone}}</span>
      <span class="sep"> | </span>
      <span>{{address}}</span>
      <span class="sep"> | </span>
      <span>{{linkedin}}</span>
    </div>
  </div>

  <!-- SUMMARY -->
  <div class="r-section">
    <div class="r-section-title">Summary</div>
    <div class="r-summary">{{summary}}</div>
  </div>

  <!-- EXPERIENCE -->
  <div class="r-section">
    <div class="r-section-title">Professional Experience</div>
    {{experiences}}
  </div>

  <!-- EDUCATION -->
  <div class="r-section">
    <div class="r-section-title">Education</div>
    {{educations}}
  </div>

  <!-- SKILLS -->
  <div class="r-section">
    <div class="r-section-title">Skills</div>
    {{skills}}
  </div>

  <!-- CERTIFICATIONS -->
  <div class="r-section">
    <div class="r-section-title">Certifications</div>
    {{certifications}}
  </div>

</div><!-- /#resume -->
</body>

</html>`.trim();

    // ---------------------------------------------------------
    // Template 5: Charlotte
    // Section Order: Summary, Experience, Education, Skills, Projects, Certifications, Publications
    // ---------------------------------------------------------
    const template5HTML = `<!DOCTYPE html>
<html>
<head>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Source+Serif+4:ital,wght@0,300;0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet" />
  <style>
    /* ─── Reset ────────────────────────────────────────────────────── */
    body.t204 *, body.t204 *::before, body.t204 *::after,
    .t204 *, .t204 *::before, .t204 *::after {
      box-sizing: border-box; margin: 0; padding: 0;
    }

    body.t204, .t204 {
      --text: #1a1a1a;
      --muted: #444;
      --rule: #888;
      --font-body: 'Source Serif 4', serif;
      --font-head: 'Playfair Display', serif;
      --page-w: 210mm;
      --pad-x: 16mm;
      --pad-y: 13mm;
      background: #fff;
      font-family: var(--font-body) !important;
      color: var(--text) !important;
      font-size: 9pt !important;
      line-height: 1.45 !important;
      width: var(--page-w);
      max-width: var(--page-w);
      padding: var(--pad-y) var(--pad-x);
      margin: 0 auto;
    }

    /* ─── Header ───────────────────────────────────────────────────── */
    .t204 .r-header { margin-bottom: 8px; }
    .t204 .r-name-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 10px; }
    .t204 .r-name { font-family: var(--font-head); font-size: 22pt; font-weight: 700; color: var(--text); line-height: 1.1; }
    .t204 .r-title { font-family: var(--font-body); font-size: 11pt; font-weight: 400; color: var(--text); }
    .t204 .r-contact { font-size: 8.2pt; color: var(--muted); margin-top: 3px; display: flex; flex-wrap: wrap; gap: 0 4px; }
    .t204 .ci { display: inline; }
    .t204 .ci:empty { display: none; }
    .t204 .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; color: #aaa; white-space: pre; }
    .t204 .r-contact svg { display: none !important; }

    /* ─── Section ──────────────────────────────────────────────────── */
    .t204 section, .t204 .r-section { margin-top: 8px !important; margin-bottom: 0 !important; }
    .t204 h2, .t204 .r-section-title {
      font-family: var(--font-head) !important; font-size: 11pt !important; font-weight: 700 !important; color: var(--text) !important;
      border-bottom: 1px solid var(--rule) !important; padding-bottom: 2px !important; margin: 0 0 5px 0 !important;
      text-transform: none !important; letter-spacing: normal !important;
      display: block !important; line-height: 1.45 !important;
    }

    /* ─── Summary ──────────────────────────────────────────────────── */
    .t204 .r-summary { font-size: 8.7pt; }

    /* ─── Experience ───────────────────────────────────────────────── */
    .t204 .r-exp-item {
      display: grid !important; grid-template-columns: 1fr auto !important; grid-template-rows: auto auto !important;
      gap: 0 12px !important; margin-bottom: 6px !important; page-break-inside: avoid;
    }
    .t204 .r-exp-header { grid-column: 1 !important; display: block !important; font-size: 8.9pt !important; line-height: 1.3 !important; }
    .t204 .r-exp-role { font-weight: 700 !important; font-size: 8.9pt !important; color: var(--text) !important; }
    .t204 .r-exp-company { font-style: italic !important; font-weight: 400 !important; font-size: 8.9pt !important; color: var(--text) !important; display: inline !important; }
    .t204 .r-exp-bullets { grid-column: 1 !important; margin-top: 2px !important; font-size: 8.5pt !important; padding-left: 0 !important; list-style: none !important; }
    .t204 .r-exp-bullets li { font-size: 8.5pt !important; padding-left: 10px !important; position: relative !important; margin-bottom: 1.5px !important; line-height: 1.45 !important; }
    .t204 .r-exp-bullets li::before { content: "•" !important; position: absolute !important; left: 0 !important; font-size: 8.5pt !important; color: var(--text) !important; }
    .t204 .r-exp-right {
      grid-column: 2 !important; grid-row: 1 / 3 !important; text-align: right !important; white-space: nowrap !important;
      font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important;
      padding-top: 1px !important; line-height: 1.5 !important; display: block !important;
    }

    /* ─── Education ────────────────────────────────────────────────── */
    .t204 .r-edu-item {
      display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid;
    }
    .t204 .r-edu-left { grid-column: 1 !important; display: inline !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t204 .r-edu-degree { font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t204 .r-edu-school { font-size: 8.9pt !important; font-style: italic !important; font-weight: 400 !important; color: var(--text) !important; display: inline !important; }
    .t204 .r-edu-right {
      grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important;
      color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important;
    }

    /* ─── Skills ───────────────────────────────────────────────────── */
    .t204 .skills-container { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px 8px; }
    .t204 .skill-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; }
    .t204 .skill-item::before { content: "•"; flex-shrink: 0; }

    /* ─── Projects ─────────────────────────────────────────────────── */
    .t204 .project-item { display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid; }
    .t204 .project-header { grid-column: 1 !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; }
    .t204 .project-dates { grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important; }
    .t204 .project-description { grid-column: 1 !important; grid-column-end: 3 !important; font-size: 8.5pt !important; margin-top: 2px !important; }
    .t204 .project-link { display: none !important; }

    /* ─── Certifications ───────────────────────────────────────────── */
    .t204 .cert-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; margin-bottom: 0 !important; }
    .t204 .cert-item::before { content: "•"; flex-shrink: 0; }
    .t204 .r-cert-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px 8px; }

    /* ─── Publications ─────────────────────────────────────────────── */
    .t204 .publication-item { font-size: 8.5pt !important; display: flex; align-items: flex-start; gap: 5px; margin-bottom: 3px !important; page-break-inside: avoid; }
    .t204 .publication-item::before { content: "•"; flex-shrink: 0; }
    .t204 .publication-header strong { font-weight: normal !important; font-size: 8.5pt !important; }
    .t204 .publication-publisher, .t204 .publication-date, .t204 .publication-link, .t204 .publication-description { display: none !important; }

    /* ─── Print ────────────────────────────────────────────────────── */
    @media print {
      body.t204, .t204 { padding: 0 !important; margin: 0 !important; width: 100% !important; max-width: 100% !important; }
    }
  </style>
</head>
<body class="t204">
  <div class="r-header">
    <div class="r-name-row">
      <div class="r-name">{{full_name}}</div>
      <div class="r-title">{{headline}}</div>
    </div>
    <div class="r-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{website}}</span><span class="ci">{{address}}</span>
    </div>
  </div>
  <section data-section="summary">
    <h2>Summary</h2>
    <div class="r-summary">{{summary}}</div>
  </section>
  <section data-section="experiences">
    <h2>Professional Experience</h2>
    {{experiences}}
  </section>
  <section data-section="educations">
    <h2>Education</h2>
    {{educations}}
  </section>
  <section data-section="skills">
    <h2>Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>
  <section data-section="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>
  <section data-section="certifications">
    <h2>Certifications</h2>
    <div class="r-cert-grid">
      {{certifications}}
    </div>
  </section>
  <section data-section="publications">
    <h2>Publications</h2>
    {{publications}}
  </section>
</body>
</html>`.trim();

    
    // ---------------------------------------------------------
    // Template 5: Charlotte
    // Section Order: Summary, Experience, Education, Skills, Projects, Certifications, Publications
    // ---------------------------------------------------------
    const template5HTML = `<!DOCTYPE html>
<html>
<head>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Source+Serif+4:ital,wght@0,300;0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet" />
  <style>
    /* ─── Reset ────────────────────────────────────────────────────── */
    body.t169 *, body.t169 *::before, body.t169 *::after,
    .t169 *, .t169 *::before, .t169 *::after {
      box-sizing: border-box; margin: 0; padding: 0;
    }

    body.t169, .t169 {
      --text: #1a1a1a;
      --muted: #444;
      --rule: #888;
      --font-body: 'Source Serif 4', serif;
      --font-head: 'Playfair Display', serif;
      --page-w: 210mm;
      --pad-x: 16mm;
      --pad-y: 13mm;
      background: #fff;
      font-family: var(--font-body) !important;
      color: var(--text) !important;
      font-size: 9pt !important;
      line-height: 1.45 !important;
      width: var(--page-w);
      max-width: var(--page-w);
      padding: var(--pad-y) var(--pad-x);
      margin: 0 auto;
    }

    /* ─── Header ───────────────────────────────────────────────────── */
    .t169 .r-header { margin-bottom: 8px; }
    .t169 .r-name-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 10px; }
    .t169 .r-name { font-family: var(--font-head); font-size: 22pt; font-weight: 700; color: var(--text); line-height: 1.1; }
    .t169 .r-title { font-family: var(--font-body); font-size: 11pt; font-weight: 400; color: var(--text); }
    .t169 .r-contact { font-size: 8.2pt; color: var(--muted); margin-top: 3px; display: flex; flex-wrap: wrap; gap: 0 4px; }
    .t169 .ci { display: inline; }
    .t169 .ci:empty { display: none; }
    .t169 .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; color: #aaa; white-space: pre; }
    .t169 .r-contact svg { display: none !important; }

    /* ─── Section ──────────────────────────────────────────────────── */
    .t169 section, .t169 .r-section { margin-top: 8px !important; margin-bottom: 0 !important; }
    .t169 h2, .t169 .r-section-title {
      font-family: var(--font-head) !important; font-size: 11pt !important; font-weight: 700 !important; color: var(--text) !important;
      border-bottom: 1px solid var(--rule) !important; padding-bottom: 2px !important; margin: 0 0 5px 0 !important;
      text-transform: none !important; letter-spacing: normal !important;
      display: block !important; line-height: 1.45 !important;
    }

    /* ─── Summary ──────────────────────────────────────────────────── */
    .t169 .r-summary { font-size: 8.7pt; }

    /* ─── Experience ───────────────────────────────────────────────── */
    .t169 .r-exp-item {
      display: grid !important; grid-template-columns: 1fr auto !important; grid-template-rows: auto auto !important;
      gap: 0 12px !important; margin-bottom: 6px !important; page-break-inside: avoid;
    }
    .t169 .r-exp-header { grid-column: 1 !important; display: block !important; font-size: 8.9pt !important; line-height: 1.3 !important; }
    .t169 .r-exp-role { font-weight: 700 !important; font-size: 8.9pt !important; color: var(--text) !important; }
    .t169 .r-exp-company { font-style: italic !important; font-weight: 400 !important; font-size: 8.9pt !important; color: var(--text) !important; display: inline !important; }
    .t169 .r-exp-bullets { grid-column: 1 !important; margin-top: 2px !important; font-size: 8.5pt !important; padding-left: 0 !important; list-style: none !important; }
    .t169 .r-exp-bullets li { font-size: 8.5pt !important; padding-left: 10px !important; position: relative !important; margin-bottom: 1.5px !important; line-height: 1.45 !important; }
    .t169 .r-exp-bullets li::before { content: "•" !important; position: absolute !important; left: 0 !important; font-size: 8.5pt !important; color: var(--text) !important; }
    .t169 .r-exp-right {
      grid-column: 2 !important; grid-row: 1 / 3 !important; text-align: right !important; white-space: nowrap !important;
      font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important;
      padding-top: 1px !important; line-height: 1.5 !important; display: block !important;
    }

    /* ─── Education ────────────────────────────────────────────────── */
    .t169 .r-edu-item {
      display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid;
    }
    .t169 .r-edu-left { grid-column: 1 !important; display: inline !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t169 .r-edu-degree { font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t169 .r-edu-school { font-size: 8.9pt !important; font-style: italic !important; font-weight: 400 !important; color: var(--text) !important; display: inline !important; }
    .t169 .r-edu-right {
      grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important;
      color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important;
    }

    /* ─── Skills ───────────────────────────────────────────────────── */
    .t169 .skills-container { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px 8px; }
    .t169 .skill-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; }
    .t169 .skill-item::before { content: "•"; flex-shrink: 0; }

    /* ─── Projects ─────────────────────────────────────────────────── */
    .t169 .project-item { display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid; }
    .t169 .project-header { grid-column: 1 !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; }
    .t169 .project-dates { grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important; }
    .t169 .project-description { grid-column: 1 !important; grid-column-end: 3 !important; font-size: 8.5pt !important; margin-top: 2px !important; }
    .t169 .project-link { display: none !important; }

    /* ─── Certifications ───────────────────────────────────────────── */
    .t169 .cert-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; margin-bottom: 0 !important; }
    .t169 .cert-item::before { content: "•"; flex-shrink: 0; }
    .t169 .r-cert-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px 8px; }

    /* ─── Publications ─────────────────────────────────────────────── */
    .t169 .publication-item { font-size: 8.5pt !important; display: flex; align-items: flex-start; gap: 5px; margin-bottom: 3px !important; page-break-inside: avoid; }
    .t169 .publication-item::before { content: "•"; flex-shrink: 0; }
    .t169 .publication-header strong { font-weight: normal !important; font-size: 8.5pt !important; }
    .t169 .publication-publisher, .t169 .publication-date, .t169 .publication-link, .t169 .publication-description { display: none !important; }

    /* ─── Print ────────────────────────────────────────────────────── */
    @media print {
      body.t169, .t169 { padding: var(--pad-y) var(--pad-x) !important; }
    }
  </style>
</head>
<body class="t169">
  <div class="r-header">
    <div class="r-name-row">
      <div class="r-name">{{full_name}}</div>
      <div class="r-title">{{headline}}</div>
    </div>
    <div class="r-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{website}}</span><span class="ci">{{address}}</span>
    </div>
  </div>
  <section data-section="summary">
    <h2>Summary</h2>
    <div class="r-summary">{{summary}}</div>
  </section>
  <section data-section="experiences">
    <h2>Professional Experience</h2>
    {{experiences}}
  </section>
  <section data-section="educations">
    <h2>Education</h2>
    {{educations}}
  </section>
  <section data-section="skills">
    <h2>Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>
  <section data-section="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>
  <section data-section="certifications">
    <h2>Certifications</h2>
    <div class="r-cert-grid">
      {{certifications}}
    </div>
  </section>
  <section data-section="publications">
    <h2>Publications</h2>
    {{publications}}
  </section>
</body>
</html>`.trim();

    const templates = [
      {
        name: 'Classic Enterprise',
        html: template1HTML,
        desc: 'Based on the Infra Resume layout. Clean corporate feel, names centered, thin dividers.',
        type: 'classic',
      },
      {
        name: 'Modern US Tech',
        html: template2HTML,
        desc: 'Single column clean layout with name large left and contact info right.',
        type: 'modern',
      },
      {
        name: 'Full Stack Portfolio',
        html: template3HTML,
        desc: 'Centered text, projects emphasized, narrative summary with subtle underlines.',
        type: 'professional',
      },
      {
        name: 'Executive Elegance',
        html: template4HTML,
        desc: 'Elegant serif headers (EB Garamond), sophisticated typography, centered layout with right-aligned dates.',
        type: 'executive',
      },
    ];

    const templateCharlotteName = 'Charlotte';
    const charlotteExisting = await queryRunner.query(
      `SELECT id FROM md.templates WHERE template_name = $1 LIMIT 1`,
      [templateCharlotteName],
    );
    if (!charlotteExisting || charlotteExisting.length === 0) {
      console.log(`  Inserting new template: ${templateCharlotteName}`);
      await queryRunner.query(
        `INSERT INTO md.templates (template_name, description, html_code, template_type, template_type_id, created_on) VALUES ($1, $2, $3, $4, 1, NOW())`,
        [
          templateCharlotteName,
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
        ],
      );
    } else {
      console.log(
        `  Template '${templateCharlotteName}' exists — updating HTML and metadata.`,
      );
      await queryRunner.query(
        `UPDATE md.templates SET description = $1, html_code = $2, template_type = $3, updated_on = NOW() WHERE template_name = $4`,
        [
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
          templateCharlotteName,
        ],
      );
    }

    
    const templateCharlotteName = 'Charlotte';
    const charlotteExisting = await queryRunner.query(`SELECT id FROM md.templates WHERE template_name = $1 LIMIT 1`, [templateCharlotteName]);
    if (!charlotteExisting || charlotteExisting.length === 0) {
      console.log(`  Inserting new template: ${templateCharlotteName}`);
      await queryRunner.query(
        `INSERT INTO md.templates (template_name, description, html_code, template_type, template_type_id, created_on) VALUES ($1, $2, $3, $4, 1, NOW())`,
        [
          templateCharlotteName,
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
        ]
      );
    } else {
      console.log(`  Template '${templateCharlotteName}' exists — updating HTML and metadata.`);
      await queryRunner.query(
        `UPDATE md.templates SET description = $1, html_code = $2, template_type = $3, updated_on = NOW() WHERE template_name = $4`,
        [
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
          templateCharlotteName,
        ]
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
