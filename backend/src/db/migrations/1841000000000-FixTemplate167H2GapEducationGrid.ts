import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1841: Three fixes for template 167 (Full Stack Portfolio):
//
//  1. LINE HEIGHT between section heading border and content
//     The border-bottom on h2 had margin: 0, so content started immediately
//     below the border with no gap. Fix: margin: 0 0 6pt 0 !important adds
//     6pt below the border before the first content item. This uses the same
//     approach as template 166 (margin-bottom on h2 itself wins with
//     specificity 0,1,2 + !important, which beats the download parity CSS's
//     h2, h3 { margin-bottom: 3px !important } at 0,0,1 + !important).
//     Remove the now-redundant h2 + * { margin-top: 4pt } rule.
//
//  2. EDUCATION GRID
//     .education-item { display: grid } without !important could lose to any
//     injected display rule. Add !important to guarantee the two-row grid
//     layout (institution/dates on row 1, degree/gpa on row 2).
//
//  3. EDUCATION INSTITUTION
//     Sample data only shows "University of Dayton" — update to include
//     the state "Ohio" by checking the CSS is correct for the location span.
//     (Sample data fix is in sampleResumes.ts, not here.)

export class FixTemplate167H2GapEducationGrid1841000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167: h2 gap below border + education grid !important...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. h2 margin-bottom: add 6pt gap below the border-bottom ──────────
        html = html.replace(
            `    section[data-section] > h2 {
      font-size: 13pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }
    section[data-section] > h2 + * {
      margin-top: 4pt !important;
    }`,
            `    section[data-section] > h2 {
      font-size: 13pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 0 6pt 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }`,
        );

        // ── 2. Education grid: add !important so display: grid is guaranteed ──
        html = html.replace(
            `    .education-item {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 6pt !important;
      column-gap: 12px;
      page-break-inside: avoid;
    }`,
            `    .education-item {
      display: grid !important;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 6pt !important;
      column-gap: 12px;
      page-break-inside: avoid;
    }`,
        );

        if (!html.includes('margin: 0 0 6pt 0 !important;')) {
            console.log('WARNING: h2 margin-bottom replacement may not have applied');
        }
        if (!html.includes('display: grid !important;')) {
            console.log('WARNING: education-item grid !important may not have applied');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): h2 gap + education grid !important applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `    section[data-section] > h2 {
      font-size: 13pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 0 6pt 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }`,
            `    section[data-section] > h2 {
      font-size: 13pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }
    section[data-section] > h2 + * {
      margin-top: 4pt !important;
    }`,
        );

        html = html.replace(
            `    .education-item {
      display: grid !important;`,
            `    .education-item {
      display: grid;`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): h2 gap + education grid !important reverted`);
    }
}
