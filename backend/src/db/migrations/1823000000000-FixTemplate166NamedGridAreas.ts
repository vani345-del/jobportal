import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; font-size: 10.5px; line-height: 1.35; color: #000; margin: 0; padding: 20px 28px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; padding-bottom: 4px; border-bottom: 1.5px solid #000; }
    .header h1 { font-size: 20px; font-weight: bold; margin: 0 0 2px 0; color: #000; }
    .header-contact { font-size: 10.5px; color: #000; line-height: 1.6; }
    .header-contact * { display: inline !important; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; }

    /* SECTIONS: border AFTER each section content; NO border on last */
    section { margin-top: 5px; padding-bottom: 5px; margin-bottom: 4px; border-bottom: 1.5px solid #000; }
    section:last-of-type { border-bottom: none; padding-bottom: 0; margin-bottom: 0; }

    /* SECTION HEADINGS: underline spans text width only */
    h2 { display: inline-block; font-size: 11px; font-weight: bold; color: #000; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1.5px solid #000; padding-bottom: 1px; margin: 0 0 4px 0; }

    /* EDUCATION
       Row 1: [Degree | Field of Study]  [GPA: X/X]
       Row 2: [Institution, Location]     [Date]       */
    .education-item {
      display: grid;
      grid-template-areas: "eduhead edugpa" "eduinst edudates" "edudesc edudesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 5px;
      page-break-inside: avoid;
    }
    .education-header { grid-area: eduhead; font-weight: bold; font-size: 10.5px; }
    .education-header strong { font-weight: bold; }
    .education-header .field { font-weight: bold; }
    .education-header .field::before { content: " | "; }
    .education-gpa { grid-area: edugpa; font-weight: bold; font-size: 10.5px; white-space: nowrap; text-align: right; }
    .institution { grid-area: eduinst; font-size: 10.5px; }
    .education-location { font-size: 10.5px; }
    .education-dates { grid-area: edudates; font-size: 10.5px; font-style: italic; white-space: nowrap; text-align: right; }
    .education-description { grid-area: edudesc; font-size: 10.5px; }

    /* SKILLS */
    .skills-container { }
    .skill-category-group { margin-bottom: 0; }
    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.3; margin: 0; padding: 0; }
    .skill-tag { display: none; }

    /* WORK EXPERIENCE
       Row 1: [Role  Company, Location]   [Date]
       Row 2: [bullets full width]                  */
    .experience-item {
      display: grid;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 7px;
      page-break-inside: avoid;
    }
    .experience-header { grid-area: exphead; font-size: 10.5px; }
    .experience-header strong { font-weight: bold; font-size: 10.5px; }
    .company { display: inline; font-size: 10.5px; font-weight: bold; color: #000; }
    .experience-dates { grid-area: expdates; font-size: 10.5px; font-style: italic; font-weight: normal; white-space: nowrap; text-align: right; }
    .experience-description { grid-area: expdesc; font-size: 10.5px; }
    ul { margin: 2px 0 0 0; padding-left: 16px; }
    li { margin-bottom: 2px; line-height: 1.35; }

    /* PROJECTS */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 5px;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; font-size: 10.5px; }
    .project-header strong { font-weight: bold; }
    .project-dates { grid-area: projdates; font-size: 10.5px; font-style: italic; white-space: nowrap; text-align: right; }
    .project-description { grid-area: projdesc; font-size: 10.5px; }
    .project-link { color: #000; font-size: 10px; text-decoration: none; }

    /* CERTIFICATIONS */
    .certification-item { margin-bottom: 4px; page-break-inside: avoid; }
    .certification-header strong { font-weight: bold; font-size: 10.5px; }
    .certification-issuer { font-size: 10.5px; }
    .certification-dates { font-size: 10.5px; font-style: italic; }
    .credential-id { font-size: 10px; }
    .credential-link { color: #000; font-size: 10px; }

    /* PUBLICATIONS */
    .publication-item { margin-bottom: 4px; page-break-inside: avoid; }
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

export class FixTemplate166NamedGridAreas1823000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: applying named grid-template-areas for experience/education...');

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

        console.log(`Template 166 (id=${templateId}): named grid areas applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration');
    }
}
