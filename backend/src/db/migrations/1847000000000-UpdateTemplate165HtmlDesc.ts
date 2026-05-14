import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateTemplate165HtmlDesc1847000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Updating Template 165 HTML for certification description...');
        
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE custom_tag = 't165'`
        );

        if (!result || result.length === 0) {
            return;
        }

        const templateId = result[0].id;
        let templateHtml = result[0].html_code;

        if (!templateHtml.includes('.certification-description')) {
            templateHtml = templateHtml.replace(
                '.t165 .certification-header strong {',
                '.t165 .certification-description {\\n    font-size: 13px;\\n    margin-top: 3px;\\n}\\n\\n.t165 .certification-header strong {'
            );

            await queryRunner.query(
                `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
                [templateHtml, templateId]
            );
            console.log('Template 165 updated in DB.');
        } else {
            console.log('Template 165 already has .certification-description');
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op
    }
}
