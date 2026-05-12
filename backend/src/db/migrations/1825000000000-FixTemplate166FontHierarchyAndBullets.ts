import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1825: Fix template 166 font-size hierarchy and bullet indentation
//
// Changes:
//   1. Main section headings (h2): 11px → 13.5px (more prominent)
//   2. Inner item headings (degree, job title, project title): 10.5px → 12px
//      (visibly smaller than h2 but larger than body text)
//   3. Remove margin below h2 (0 0 4px 0 → 0) so content starts immediately
//      after the border-bottom underline
//   4. Bullet point indentation: padding-left 16px → 32px (doubled)

export class FixTemplate166FontHierarchyAndBullets1825000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing font hierarchy and bullet indentation...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // 1. h2: increase font-size and remove bottom margin
        html = html.replace(
            `h2 { display: inline-block; font-size: 11px; font-weight: bold; color: #000; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1.5px solid #000; padding-bottom: 1px; margin: 0 0 4px 0; }`,
            `h2 { display: inline-block; font-size: 13.5px; font-weight: bold; color: #000; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1.5px solid #000; padding-bottom: 1px; margin: 0; }`,
        );

        // 2. education-header: increase inner headline font
        html = html.replace(
            `.education-header { grid-area: eduhead; font-weight: bold; font-size: 10.5px; }`,
            `.education-header { grid-area: eduhead; font-weight: bold; font-size: 12px; }`,
        );

        // 3. experience-header: increase inner headline font
        html = html.replace(
            `.experience-header { grid-area: exphead; font-size: 10.5px; }`,
            `.experience-header { grid-area: exphead; font-size: 12px; }`,
        );
        html = html.replace(
            `.experience-header strong { font-weight: bold; font-size: 10.5px; }`,
            `.experience-header strong { font-weight: bold; font-size: 12px; }`,
        );

        // 4. project-header: increase inner headline font
        html = html.replace(
            `.project-header { grid-area: projhead; font-size: 10.5px; }`,
            `.project-header { grid-area: projhead; font-size: 12px; }`,
        );

        // 5. certification-header strong: increase inner headline font
        html = html.replace(
            `.certification-header strong { font-weight: bold; font-size: 10.5px; }`,
            `.certification-header strong { font-weight: bold; font-size: 12px; }`,
        );

        // 6. publication-header strong: increase inner headline font
        html = html.replace(
            `.publication-header strong { font-weight: bold; font-size: 10.5px; }`,
            `.publication-header strong { font-weight: bold; font-size: 12px; }`,
        );

        // 7. Bullet indentation: double padding-left (16px → 32px)
        html = html.replace(
            `ul { margin: 2px 0 0 0; padding-left: 16px; }`,
            `ul { margin: 2px 0 0 0; padding-left: 32px; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): font hierarchy and bullet indentation fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for font hierarchy fix');
    }
}
