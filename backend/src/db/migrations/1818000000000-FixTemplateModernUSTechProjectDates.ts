import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixTemplateModernUSTechProjectDates1818000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Fixing Modern US Tech project date alignment...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping migration');
            return;
        }

        const templateId = result[0].id;
        const htmlCode = String(result[0].html_code || '');
        if (!htmlCode) {
            console.log('Template HTML is empty, skipping migration');
            return;
        }

        let updatedHtml = htmlCode;
        const ruleRegex = /\.experience-dates\s*,\s*\.education-dates\s*\{/;
        if (ruleRegex.test(updatedHtml)) {
            updatedHtml = updatedHtml.replace(
                ruleRegex,
                '.experience-dates, .education-dates, .project-dates {',
            );
        }

        if (updatedHtml === htmlCode) {
            console.log('Project date alignment rule already present or not found. No changes applied.');
            return;
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [updatedHtml, templateId],
        );

        console.log('Project dates now align to the right in Modern US Tech template');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for Modern US Tech project date alignment');
    }
}
