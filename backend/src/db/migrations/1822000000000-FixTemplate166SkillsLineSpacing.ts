import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixTemplate166SkillsLineSpacing1822000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: tightening skills line spacing...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const templateId = result[0].id;
        let html: string = result[0].html_code;

        // Replace skills CSS block - tighten line spacing
        html = html.replace(
            /\/\* SKILLS \*\/[\s\S]*?\.skill-tag \{ display: none; \}/,
            `/* SKILLS */\n    .skills-container { }\n    .skill-category-group { margin-bottom: 0; line-height: 1.3; }\n    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.3; margin: 0; padding: 0; }\n    .skill-tag { display: none; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): skills line spacing tightened`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration');
    }
}
