import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1838: Add spacing gap below h2 section heading underline in template 166
//
// The section headings (EDUCATION, SKILLS, WORK EXPERIENCE, etc.) have a border-bottom
// underline. Currently margin: 0 means content starts immediately after the underline.
// The gap between a section's bottom border and the next section's h2 is ~10px (margin-top: 10px).
// This migration adds the same 8px gap BELOW the h2 underline before the first content item,
// matching the visual rhythm of the template.
//
// Fix: h2's `margin: 0 !important` → `margin: 0 0 8px 0 !important`

export class FixTemplate166H2GapBelowUnderline1838000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: adding gap below h2 heading underlines...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // Add margin-bottom to h2 so content has the same ~8-10px gap below the underline
        // as the gap between section borders and the next heading.
        html = html.replace(
            `      margin: 0 !important;
      line-height: 1.35 !important;`,
            `      margin: 0 0 8px 0 !important;
      line-height: 1.35 !important;`,
        );

        if (!html.includes('margin: 0 0 8px 0 !important;')) {
            console.log('WARNING: h2 margin replacement may not have applied — check strings');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): h2 gap below underline added`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `      margin: 0 0 8px 0 !important;
      line-height: 1.35 !important;`,
            `      margin: 0 !important;
      line-height: 1.35 !important;`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): h2 gap below underline reverted`);
    }
}
