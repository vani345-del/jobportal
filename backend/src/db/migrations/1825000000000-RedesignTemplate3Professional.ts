import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Cambria, 'Times New Roman', Georgia, serif; font-size: 11pt; line-height: 1.5; color: #000; margin: 0; padding: 28px 36px; max-width: 780px; }

    /* HEADER */
    .header { text-align: center; margin-bottom: 10px; }
    .header h1 { font-size: 22pt; font-weight: bold; margin: 0 0 2px 0; color: #000; }
    .header .title { font-size: 11pt; font-weight: normal; margin: 0 0 5px 0; color: #000; }
    .header-contact { font-size: 10.5pt; color: #333; text-align: center; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: "    "; }

    /* SECTIONS: h2 has full-width border-bottom immediately below text;
       space AFTER the border is handled by margin-top on the first child */
    section { margin-top: 8px; }
    h2 { font-size: 12pt; font-weight: bold; color: #000; display: block; margin: 0; padding-bottom: 2px; border-bottom: 1.5px solid #333; }
    h2 + * { margin-top: 7px; }

    /* SUMMARY */
    .summary { font-size: 11pt; text-align: justify; }

    /* SKILLS - compact; high-specificity to beat preview override */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline { display: block; font-size: 11pt; line-height: 1.4 !important; margin: 0 !important; padding: 0 !important; }
    .skill-tag { display: none; }

    /* WORK EXPERIENCE
       Row 1: [Role | Company (bold)]         [Date italic]
       Row 2: [bullets full width]                          */
    .experience-item {
      display: grid !important;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 8px !important;
      page-break-inside: avoid;
    }
    .experience-header { grid-area: exphead; display: block !important; font-weight: bold; font-size: 11pt; }
    .experience-header strong { font-weight: bold; font-size: 11pt; color: #000 !important; }
    .experience-header .company { display: inline !important; font-weight: bold; font-size: 11pt !important; color: #000 !important; }
    .experience-header .company::before { content: " | "; }
    .experience-dates { grid-area: expdates; font-size: 11pt; font-style: italic; font-weight: normal; white-space: nowrap; text-align: right; color: #000 !important; }
    .experience-description { grid-area: expdesc; font-size: 11pt; }
    ul { margin: 3px 0 0 0; padding-left: 20px; }
    li { margin-bottom: 3px; line-height: 1.4; }

    /* EDUCATION
       Row 1: [Institution, Location (bold)]   [Date italic]
       Row 2: [Degree, Field (italic)]          [GPA italic]   */
    .education-item {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 8px !important;
      page-break-inside: avoid;
    }
    .education-item .institution { grid-area: eduinst; font-weight: bold; font-size: 11pt; color: #000 !important; display: block; }
    .education-location { font-weight: bold; }
    .education-header { grid-area: eduhead; display: block !important; font-style: italic; font-weight: normal; font-size: 11pt; }
    .education-header strong { font-weight: normal; font-style: italic; font-size: 11pt; color: #000 !important; }
    .education-header .field { font-style: italic; color: #000 !important; }
    .education-header .field::before { content: ", "; }
    .education-gpa { grid-area: edugpa; font-style: italic; font-size: 10.5pt; text-align: right; white-space: nowrap; }
    .education-dates { grid-area: edudates; font-style: italic; font-size: 11pt; text-align: right; white-space: nowrap; }
    .education-description { grid-area: edudesc; font-size: 11pt; }

    /* PROJECTS */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 10px;
      margin-bottom: 8px !important;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; display: block !important; font-weight: bold; font-size: 11pt; }
    .project-header strong { font-weight: bold; color: #000 !important; }
    .project-dates { grid-area: projdates; font-size: 11pt; font-style: italic; white-space: nowrap; text-align: right; }
    .project-description { grid-area: projdesc; font-size: 11pt; }
    .project-link { color: #000; font-size: 10.5pt; text-decoration: none; }

    /* CERTIFICATIONS */
    .certification-item { margin-bottom: 3px !important; page-break-inside: avoid; }
    .certification-header strong { font-weight: bold; font-size: 11pt; color: #000; }
    .certification-issuer { font-size: 11pt; }
    .certification-dates { font-size: 11pt; font-style: italic; }
    .credential-id { font-size: 10.5pt; }
    .credential-link { color: #000; font-size: 10.5pt; }

    /* PUBLICATIONS */
    .publication-item { margin-bottom: 3px !important; page-break-inside: avoid; }
    .publication-header strong { font-weight: normal; font-style: italic; font-size: 11pt; color: #000; }
    .publication-publisher { font-size: 11pt; }
    .publication-date { font-size: 11pt; font-style: italic; }
    .publication-link { color: #000; font-size: 10.5pt; text-decoration: none; }
    .publication-description { font-size: 11pt; }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="title">{{headline}}</div>
    <div class="header-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{address}}</span>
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
    <h2>Professional Experience</h2>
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
</html>`;

export class RedesignTemplate3Professional1825000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 3 (Full Stack Portfolio / professional): applying Cambria redesign...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const templateId = result[0].id;

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [NEW_HTML, templateId],
        );

        console.log(`Template 3 (id=${templateId}): Cambria professional redesign applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for template 3 redesign');
    }
}
