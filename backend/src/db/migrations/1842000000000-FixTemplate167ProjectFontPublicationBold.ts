import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1842: Two fixes for template 167 (Full Stack Portfolio):
//
//  1. PROJECT INNER HEADLINES — font-size consistency with work experience
//     `.experience-header strong` had `font-size: 10.5pt !important` (explicit)
//     while `.project-header strong` had NO font-size rule at all, relying on
//     inheritance. In the preview CSS, both get `font-size: var(--cp-preview-item-
//     heading-font-size) !important`, but the experience-header's explicit template
//     rule ensures a consistent baseline even without CSS variables.
//     Fix: add `font-size: 10.5pt !important; font-weight: bold !important;` to
//     `.project-header strong` to match the experience-header strong pattern exactly.
//
//  2. PUBLICATION NOT BOLD in PDF download
//     The generic `.publication-item .publication-header strong { font-weight: 400 }` rule
//     (specificity 0,3,1 + !important) can be beaten by any injected CSS with
//     a higher specificity rule + !important. Adding the `body.t167` prefix raises
//     the specificity to 0,4,1 + !important, which is the highest achievable without
//     inline styles — making the non-bold rule absolutely unbeatable in any rendering
//     context (preview, PDF via Puppeteer, DOCX).

export class FixTemplate167ProjectFontPublicationBold1842000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167: project-header font-size + publication non-bold (body.t167 prefix)...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Project header strong: add explicit font-size + font-weight !important ──
        html = html.replace(
            `    .project-header strong { font-weight: bold; color: #000 !important; }`,
            `    .project-header strong { font-weight: bold !important; font-size: 10.5pt !important; color: #000 !important; }`,
        );

        // ── 2. Publication: add body.t167 prefix for unbeatable specificity (0,4,1) ──
        html = html.replace(
            `    /* Publication title NOT bold — only certifications are bold. */
    .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: italic !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
            `    /* Publication title NOT bold — body.t167 prefix gives 0,4,1 specificity,
       beating any generic rule with !important. Italic matches the Morgan Stanley style. */
    body.t167 .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: italic !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
        );

        if (!html.includes('font-size: 10.5pt !important; color: #000 !important;')) {
            console.log('WARNING: project-header strong replacement may not have applied');
        }
        if (!html.includes('body.t167 .publication-item .publication-header strong')) {
            console.log('WARNING: publication body.t167 prefix may not have applied');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): project font-size + publication non-bold (body.t167) applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `    .project-header strong { font-weight: bold !important; font-size: 10.5pt !important; color: #000 !important; }`,
            `    .project-header strong { font-weight: bold; color: #000 !important; }`,
        );

        html = html.replace(
            `    /* Publication title NOT bold — body.t167 prefix gives 0,4,1 specificity,
       beating any generic rule with !important. Italic matches the Morgan Stanley style. */
    body.t167 .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: italic !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
            `    /* Publication title NOT bold — only certifications are bold. */
    .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: italic !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): project font-size + publication non-bold reverted`);
    }
}
