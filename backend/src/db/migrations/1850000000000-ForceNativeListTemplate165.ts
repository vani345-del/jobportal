import { MigrationInterface, QueryRunner } from 'typeorm';

export class ForceNativeListTemplate165_1850000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Forcing bullet points to native list-item in Template 165 HTML...');
        
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE custom_tag = 't165'`
        );

        if (!result || result.length === 0) {
            return;
        }

        const templateId = result[0].id;
        let templateHtml = result[0].html_code;

        // Try replacing ::before block if it exists
        templateHtml = templateHtml.replace(
            /\\.t165 \\.certification-item::before \\{[^\\}]+\\}/g,
            ''
        );

        // Replace the item block itself
        templateHtml = templateHtml.replace(
            /\\.t165 \\.certification-item \\{[^\\}]+\\}/g,
            '.t165 .certification-item {\\n    position: relative;\\n    margin-bottom: 3px;\\n    page-break-inside: avoid;\\n    display: list-item;\\n    list-style-type: disc;\\n    margin-left: 16px;\\n    padding-left: 0;\\n}'
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [templateHtml, templateId]
        );
        console.log('Template 165 native certification bullets forced in DB.');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // No-op
    }
}
