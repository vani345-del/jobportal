import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1831: Fix template 166 (Modern US Tech) font-size hierarchy and
// remove h2 bottom margin so content starts immediately after the border.
//
// Hierarchy after this migration:
//   Section headings  (EDUCATION, SKILLS, WORK EXPERIENCE …):  13.5px
//   Inner item headings (degree, job title, project name …):    12px
//   Body / content text:                                        10.5px  (unchanged)
//
// Also: remove the 4px gap between the h2 border-bottom and the first
// content item (margin: 0 0 4px 0 → margin: 0).
//
// Bullet indentation: add padding-left: 16px on <li> so each sentence
// starts visibly further right of its bullet marker (doubles the gap).

export class FixTemplate166FontHierarchyV21831000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing font-size hierarchy (h2=13.5px, inner=12px), h2 margin, bullet gap...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Section headings h2: increase font-size and remove bottom margin ──
        html = html.replace(
            `    section[data-section] > h2 {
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
    }`,
            `    section[data-section] > h2 {
      display: inline-block !important;
      font-size: 13.5px !important;
      font-weight: bold !important;
      color: #000 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.5px !important;
      border-bottom: 2px solid #000 !important;
      padding-bottom: 0 !important;
      margin: 0 !important;
      line-height: 1.35 !important;
    }`,
        );

        // ── 2. Education inner headline: increase to 12px ──
        html = html.replace(
            `    .education-header { grid-area: eduhead; font-weight: bold; font-size: 10.5px; display: block !important; }`,
            `    .education-header { grid-area: eduhead; font-weight: bold; font-size: 12px; display: block !important; }`,
        );
        html = html.replace(
            `    .education-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }`,
            `    .education-header strong { font-weight: bold; font-size: 12px; color: #000 !important; }`,
        );
        html = html.replace(
            `    .education-header .field { font-weight: bold; font-size: 10.5px; color: #000 !important; }`,
            `    .education-header .field { font-weight: bold; font-size: 12px; color: #000 !important; }`,
        );

        // ── 3. Work experience inner headline (job title): increase to 12px ──
        html = html.replace(
            `    .experience-item .experience-header strong {
      font-weight: bold !important;
      font-size: 10.5px !important;
      color: #000 !important;
    }`,
            `    .experience-item .experience-header strong {
      font-weight: bold !important;
      font-size: 12px !important;
      color: #000 !important;
    }`,
        );

        // ── 4. Project inner headline: increase to 12px ──
        html = html.replace(
            `    .project-header { grid-area: projhead; font-size: 10.5px; display: block !important; }`,
            `    .project-header { grid-area: projhead; font-size: 12px; display: block !important; }`,
        );

        // ── 5. Certification inner headline: increase to 12px ──
        html = html.replace(
            `    .certification-header strong { font-weight: bold; font-size: 10.5px; color: #000 !important; }`,
            `    .certification-header strong { font-weight: bold; font-size: 12px; color: #000 !important; }`,
        );

        // ── 6. Bullet points: add padding-left on li to double gap between bullet and text ──
        html = html.replace(
            `    li { margin-bottom: 3px; line-height: 1.4; }`,
            `    li { margin-bottom: 3px; line-height: 1.4; padding-left: 16px; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): font hierarchy v2 applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for font hierarchy v2');
    }
}
