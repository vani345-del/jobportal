import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCertBulletPointToTemplate165_1848000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Adding bullet points to Certification in Template 165 HTML...');
        
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE custom_tag = 't165'`
        );

        if (!result || result.length === 0) {
            return;
        }

        const templateId = result[0].id;
        let templateHtml = result[0].html_code;

        if (!templateHtml.includes('.certification-item::before')) {
            templateHtml = templateHtml.replace(
                '.t165 .certification-item {\\n    position: relative;\\n    margin-bottom: 3px;\\n    page-break-inside: avoid;\\n}',
                '.t165 .certification-item {\\n    position: relative;\\n    margin-bottom: 3px;\\n    page-break-inside: avoid;\\n    padding-left: 16px;\\n}\\n\\n.t165 .certification-item::before {\\n    content: "\\\\2022";\\n    position: absolute;\\n    left: 0;\\n    top: 0;\\n    font-size: 13px;\\n    line-height: 1.38;\\n}'
            );

            await queryRunner.query(
                `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
                [templateHtml, templateId]
            );
            console.log('Template 165 certification bullets updated in DB.');
        } else {
            console.log('Template 165 already has .certification-item::before');
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op
    }
}
