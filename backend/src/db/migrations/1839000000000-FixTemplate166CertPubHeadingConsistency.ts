import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1839: Make certification and publication item heading fonts
// consistent with education / experience / project inner headlines in template 166.
//
// ROOT CAUSE:
//   The preview override injects:
//     `.certification-header strong, .publication-header strong { font-weight: 400 !important; font-size: 11.5pt !important; }`
//     specificity 0,1,1 + !important
//
//   Template CSS had:
//     `.certification-header strong { font-weight: bold; font-size: 12px; }` — NO !important → override WINS
//     `.publication-header strong   { font-weight: bold; font-size: 12px; }` — NO !important → override WINS
//
//   Result in preview: cert/pub headings were NOT bold and slightly different size,
//   while education/experience/project headings were bold 11.5pt.
//
// FIX:
//   Raise specificity to 0,2,1 and add !important so our rule wins unconditionally:
//     `.certification-item .certification-header strong { font-weight: bold !important; font-size: 11.5pt !important; }`
//     `.publication-item   .publication-header strong   { font-weight: bold !important; font-size: 11.5pt !important; }`
//
//   Also add `display: block !important` to both header containers so the flex layout
//   from the preview override doesn't affect them (matching education/experience/project).

export class FixTemplate166CertPubHeadingConsistency1839000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing certification/publication heading fonts...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Certification header: add display:block + raise specificity to bold 11.5pt ──
        html = html.replace(
            `    .certification-header strong { font-weight: bold; font-size: 12px; color: #000 !important; }`,
            `    .certification-header { display: block !important; }
    /* (0,2,1) > override's 0,1,1 — consistent with education/experience/project inner headlines */
    .certification-item .certification-header strong { font-weight: bold !important; font-size: 11.5pt !important; color: #000 !important; }`,
        );

        // ── 2. Publication header: add display:block + raise specificity to bold 11.5pt ──
        html = html.replace(
            `    .publication-header strong { font-weight: bold; font-size: 12px; }`,
            `    .publication-header { display: block !important; }
    /* (0,2,1) > override's 0,1,1 — consistent with education/experience/project inner headlines */
    .publication-item .publication-header strong { font-weight: bold !important; font-size: 11.5pt !important; }`,
        );

        if (!html.includes('.certification-item .certification-header strong')) {
            console.log('WARNING: certification replacement may not have applied');
        }
        if (!html.includes('.publication-item .publication-header strong')) {
            console.log('WARNING: publication replacement may not have applied');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): cert/pub heading consistency fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `    .certification-header { display: block !important; }
    /* (0,2,1) > override's 0,1,1 — consistent with education/experience/project inner headlines */
    .certification-item .certification-header strong { font-weight: bold !important; font-size: 11.5pt !important; color: #000 !important; }`,
            `    .certification-header strong { font-weight: bold; font-size: 12px; color: #000 !important; }`,
        );

        html = html.replace(
            `    .publication-header { display: block !important; }
    /* (0,2,1) > override's 0,1,1 — consistent with education/experience/project inner headlines */
    .publication-item .publication-header strong { font-weight: bold !important; font-size: 11.5pt !important; }`,
            `    .publication-header strong { font-weight: bold; font-size: 12px; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): cert/pub heading consistency reverted`);
    }
}
