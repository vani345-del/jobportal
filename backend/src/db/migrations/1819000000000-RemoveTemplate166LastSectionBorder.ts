import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveTemplate166LastSectionBorder1819000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('🔧 Removing last section border in Template 166 (Modern US Tech)...');

        const result = await queryRunner.query(
            `SELECT id, template_name, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`
        );

        if (!result || result.length === 0) {
            console.log('⚠️  Template "Modern US Tech" not found, skipping migration');
            return;
        }

        const templateId = result[0].id;
        const htmlCode = result[0].html_code || '';

        if (!htmlCode || htmlCode.includes('section:last-of-type')) {
            console.log('✅ Template already updated or has no HTML, skipping');
            return;
        }

        const updatedHtml = htmlCode.replace(
            /<\/style>/i,
            '    section:last-of-type { border-bottom: none !important; }\n  </style>'
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [updatedHtml, templateId]
        );

        console.log('✅ Successfully removed last section border from Template 166');
    }

    public async down(): Promise<void> {
        console.log('⏪ Reverting Template 166 last border removal is not supported.');
    }
}
