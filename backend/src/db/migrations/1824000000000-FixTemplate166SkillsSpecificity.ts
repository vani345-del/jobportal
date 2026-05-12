import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1824: Add higher-specificity CSS rules for the skills section so
// the template beats the frontend's injected override CSS (getPreviewStyles),
// which forces line-height: 1.6 !important and margin-bottom: 6px on
// .skill-category-inline / .skill-category-group. By scoping through the
// .skills-container parent (specificity 0,2,0 > override's 0,1,0), the
// template's compact 1.3 line-height wins even with !important.
const CSS_PATCH = `
    /* High-specificity rules to beat the preview override CSS */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline { line-height: 1.3 !important; margin: 0 !important; padding: 0 !important; }
`;

export class FixTemplate166SkillsSpecificity1824000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: patching skills CSS specificity...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId, html_code: htmlCode } = result[0];

        // Insert the high-specificity rules just before </style> in the <head>
        if (!htmlCode.includes('.skills-container .skill-category-group')) {
            const patched = htmlCode.replace(
                '</style>',
                `${CSS_PATCH}  </style>`,
            );
            await queryRunner.query(
                `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
                [patched, templateId],
            );
            console.log(`Template 166 (id=${templateId}): skills specificity CSS patched`);
        } else {
            console.log('Template 166: skills specificity CSS already present, skipping');
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for skills specificity patch');
    }
}
