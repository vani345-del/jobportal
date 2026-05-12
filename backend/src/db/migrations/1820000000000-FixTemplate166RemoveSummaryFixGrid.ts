import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; font-size: 10.5px; line-height: 1.35; color: #000; margin: 0; padding: 20px 30px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; margin-bottom: 8px; padding-bottom: 5px; border-bottom: 1.5px solid #000; }
    .header h1 { font-size: 21px; font-weight: bold; margin: 0 0 3px 0; color: #000; letter-spacing: 0; }
    .header-contact { font-size: 10.5px; color: #000; display: flex; justify-content: center; flex-wrap: wrap; gap: 0; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; }
    .header-contact svg { display: none !important; }
    .header-contact span[style*="inline-flex"] { display: inline !important; }

    /* SECTIONS */
    section { margin-top: 7px; }
    h2 { font-size: 11px; font-weight: bold; color: #000; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1.5px solid #000; padding-bottom: 2px; display: block; width: 100%; box-sizing: border-box; }

    /* EDUCATION - row1: degree|field (left) + GPA (right), row2: institution (left) + date (right) */
    .education-item { display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto auto; column-gap: 12px; margin-bottom: 6px; page-break-inside: avoid; }
    .education-header { grid-column: 1; grid-row: 1; font-weight: bold; font-size: 10.5px; align-self: baseline; }
    .education-header strong { font-weight: bold; font-size: 10.5px; display: inline; }
    .education-header .field { font-weight: bold; font-size: 10.5px; display: inline; }
    .education-header .field::before { content: " | "; }
    .education-gpa { grid-column: 2; grid-row: 1; font-weight: bold; font-size: 10.5px; text-align: right; white-space: nowrap; align-self: baseline; }
    .institution { grid-column: 1; grid-row: 2; font-size: 10.5px; font-weight: normal; font-style: normal; align-self: baseline; }
    .education-location { font-weight: normal; }
    .education-dates { grid-column: 2; grid-row: 2; font-size: 10.5px; font-style: italic; font-weight: normal; text-align: right; white-space: nowrap; align-self: baseline; }
    .education-description { grid-column: 1 / -1; grid-row: 3; font-size: 10.5px; margin-top: 2px; }

    /* SKILLS */
    .skills-container { line-height: 1.5; }
    .skill-category-group { margin-bottom: 1px; }
    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.5; }
    .skill-tag { display: none; }

    /* EXPERIENCE - row1: role+company (left) + date (right), row2: bullets */
    .experience-item { display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto; column-gap: 12px; margin-bottom: 8px; page-break-inside: avoid; }
    .experience-header { grid-column: 1; grid-row: 1; font-size: 10.5px; align-self: baseline; }
    .experience-header strong { font-weight: bold; font-size: 10.5px; display: inline; }
    .company { font-size: 10.5px; font-weight: bold; color: #000; display: inline; }
    .experience-dates { grid-column: 2; grid-row: 1; font-size: 10.5px; font-style: italic; font-weight: normal; text-align: right; white-space: nowrap; color: #000; align-self: baseline; }
    .experience-description { grid-column: 1 / -1; grid-row: 2; font-size: 10.5px; margin-top: 2px; }
    ul { margin: 3px 0 0 0; padding-left: 16px; }
    li { margin-bottom: 2px; line-height: 1.35; }

    /* PROJECTS */
    .project-item { display: grid; grid-template-columns: 1fr auto; grid-template-rows: auto auto; column-gap: 12px; margin-bottom: 6px; page-break-inside: avoid; }
    .project-header { grid-column: 1; grid-row: 1; font-size: 10.5px; align-self: baseline; }
    .project-header strong { font-weight: bold; font-size: 10.5px; }
    .project-dates { grid-column: 2; grid-row: 1; font-size: 10.5px; font-style: italic; font-weight: normal; text-align: right; white-space: nowrap; align-self: baseline; }
    .project-description { grid-column: 1 / -1; grid-row: 2; font-size: 10.5px; }
    .project-link { color: #000; font-size: 10px; text-decoration: none; }

    /* CERTIFICATIONS */
    .certification-item { margin-bottom: 5px; page-break-inside: avoid; }
    .certification-header strong { font-weight: bold; font-size: 10.5px; }
    .certification-issuer { font-size: 10.5px; }
    .certification-dates { font-size: 10.5px; font-style: italic; font-weight: normal; }
    .credential-id { font-size: 10px; color: #444; }
    .credential-link { color: #000; font-size: 10px; }

    /* PUBLICATIONS */
    .publication-item { margin-bottom: 5px; page-break-inside: avoid; }
    .publication-header strong { font-weight: bold; font-size: 10.5px; }
    .publication-publisher { font-size: 10.5px; }
    .publication-date { font-size: 10.5px; font-style: italic; font-weight: normal; }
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

export class FixTemplate166RemoveSummaryFixGrid1820000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Fixing Modern US Tech: removing summary, fixing grid date alignment...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping migration');
            return;
        }

        const templateId = result[0].id;

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [NEW_HTML, templateId],
        );

        console.log(`Modern US Tech (id=${templateId}): summary removed, grid date alignment fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for template 166 fix');
    }
}
