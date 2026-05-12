import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; font-size: 10.5px; line-height: 1.35; color: #000; margin: 0; padding: 20px 28px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; padding-bottom: 4px; border-bottom: 1.5px solid #000; }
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
       With !important this wins unconditionally. */
    section[data-section] {
      margin-top: 4px !important;
      padding-bottom: 4px !important;
      margin-bottom: 2px !important;
      border-bottom: 1.5px solid #000 !important;
    }
    section[data-section]:last-of-type {
      border-bottom: none !important;
      padding-bottom: 0 !important;
      margin-bottom: 0 !important;
    }

    /* SECTION HEADINGS
       display: inline-block → underline is only as wide as the text.
       padding-bottom: 0   → underline sits directly against the text baseline.
       margin-bottom: 3px  → tiny gap between underline and section content. */
    h2 {
      display: inline-block !important;
      font-size: 10.5px !important;
      font-weight: bold;
      color: #000 !important;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1.5px solid #000;
      padding-bottom: 0 !important;
      margin: 0 0 3px 0 !important;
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
    /* display: block !important defeats the preview override's
       ".education-header { display: flex; gap: 8px }" so that
       Degree and Field flow as inline text (no flex gap before the | ) */
    .education-header {
      grid-area: eduhead;
      font-weight: bold;
      font-size: 10.5px;
      display: block !important;
    }
    .education-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    .education-header .field { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    .education-header .field::before { content: " | "; }
    .education-gpa {
      grid-area: edugpa;
      font-weight: bold;
      font-size: 10.5px;
      white-space: nowrap;
      text-align: right;
      color: #000 !important;
    }
    .institution { grid-area: eduinst; font-size: 10.5px; color: #000 !important; }
    .education-location { font-size: 10.5px; }
    .education-dates {
      grid-area: edudates;
      font-size: 10.5px;
      font-style: italic;
      white-space: nowrap;
      text-align: right;
      color: #000 !important;
    }
    .education-description { grid-area: edudesc; font-size: 10.5px; }

    /* SKILLS — high-specificity (.skills-container + class = 0,2,0) beats
       override's single-class selectors (0,1,0) even with !important */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline {
      display: block;
      font-size: 10.5px;
      line-height: 1.3 !important;
      margin: 0 !important;
      padding: 0 !important;
      color: #000 !important;
    }
    .skill-tag { display: none; }

    /* WORK EXPERIENCE
       Row 1: [Role  Company, Location (bold)]  [Date (italic, right)]
       Row 2: [bullets — full width]
       display: grid !important on .experience-item keeps the two-column layout.
       display: block !important on .experience-header defeats the override's
       "display: flex; gap: 8px; flex-wrap: wrap" so role + company sit inline
       on the same line without a flex gap or unwanted wrapping. */
    .experience-item {
      display: grid !important;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 5px !important;
      page-break-inside: avoid;
    }
    .experience-header {
      grid-area: exphead;
      font-size: 10.5px;
      display: block !important;
    }
    .experience-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }
    /* .experience-header .company has specificity 0,2,0 vs override's
       ".company { color: #555 !important }" at 0,1,0 — ours wins with !important */
    .experience-header .company {
      display: inline !important;
      font-size: 10.5px !important;
      font-weight: bold !important;
      color: #000 !important;
    }
    .experience-dates {
      grid-area: expdates;
      font-size: 10.5px;
      font-style: italic;
      font-weight: normal;
      white-space: nowrap;
      text-align: right;
      color: #000 !important;
    }
    /* margin-top: 0 !important defeats override's ".experience-description { margin-top: 4px }"
       which creates the large gap between the role/date row and the bullet list */
    .experience-description { grid-area: expdesc; font-size: 10.5px; margin-top: 0 !important; }
    ul { margin: 2px 0 0 0; padding-left: 20px; }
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
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="header-contact">
      <span class="ci">{{address}}</span><span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{website}}</span>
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
</html>`;

export class FixTemplate2ModernUSTechLayoutBugs1826000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 2 (Modern US Tech): fixing layout bugs — section spacing, header flex, item margins, colors...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const templateId = result[0].id;

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [NEW_HTML, templateId],
        );

        console.log(`Template 2 (id=${templateId}): layout bugs fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for template 2 layout bug fix');
    }
}
