import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1835: Fix template 166 heading visual parity and bullet gap.
//
// ROOT CAUSES found by reading getPreviewStyles() override CSS:
//
//   A) Education heading appears LARGER than experience heading:
//      • Override: `.education-header strong { font-size: 11.5pt !important }` — specificity 0,1,1 + !important
//      • Template: `.education-header strong { font-size: 12px }` — no !important → LOSES
//        Result: education strong jumps to 11.5pt (~15.3px) while experience strong stays at 12px
//      FIX: use `.education-item .education-header strong` (0,2,1) + !important — beats 0,1,1 + !important
//
//   B) Education field text also overridden:
//      • Override: `section .field { font-size: 11pt !important }` — 0,2,0 + !important
//      • Template: `.education-header .field { font-size: 12px }` — no !important → LOSES
//      FIX: use `.education-item .education-header .field` (0,3,0) + !important — beats 0,2,0 + !important
//
//   C) Experience company name overridden back to 11pt:
//      • Override: `section .company { font-size: 11pt !important }` — 0,2,0 + !important, injected AFTER template
//      • Template: `.experience-header .company { font-size: 12px !important }` — 0,2,0 + !important, equal spec
//        When equal specificity + !important, LATER declaration wins → override wins
//      FIX: use `.experience-item .experience-header .company` (0,3,0) + !important — beats 0,2,0 + !important
//
//   D) Bullet-to-text gap too narrow:
//      Currently `li` has no padding-left, so text starts at the content-box edge.
//      Adding `padding-left: 8px` pushes each line's text 8px further right of the
//      bullet marker, doubling the visual gap. Wrapped lines also start at this indent,
//      so continuation lines align cleanly under the first character.

export class FixTemplate166HeadingParityAndBulletGap1835000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing heading parity (specificity) and bullet gap...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── A+B: Education heading strong + field — raise specificity + add !important ──
        html = html.replace(
            `    .education-header strong { font-weight: bold; font-size: 12px; color: #000 !important; }
    .education-header .field { font-weight: bold; font-size: 12px; color: #000 !important; }`,
            `    /* (0,2,1) beats override's ".education-header strong { 11.5pt !important }" (0,1,1) */
    .education-item .education-header strong { font-weight: bold !important; font-size: 12px !important; color: #000 !important; }
    /* (0,3,0) beats override's "section .field { 11pt !important }" (0,2,0) */
    .education-item .education-header .field { font-weight: bold !important; font-size: 12px !important; color: #000 !important; }`,
        );

        // ── C: Experience company — raise specificity from 0,2,0 to 0,3,0 ─────────────
        // The override "section .company { font-size: 11pt !important }" is 0,2,0 + !important
        // and is injected AFTER our template so it wins when specificity is equal.
        html = html.replace(
            `    .experience-header .company {
      display: inline !important;
      font-size: 12px !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
            `    /* (0,3,0) beats override's "section .company { 11pt !important }" (0,2,0) */
    .experience-item .experience-header .company {
      display: inline !important;
      font-size: 12px !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
        );

        // The ::before separator rule also needs to target the new selector
        html = html.replace(
            `    .experience-header .company::before { content: " at "; font-weight: normal !important; }`,
            `    .experience-item .experience-header .company::before { content: " at "; font-weight: normal !important; }`,
        );

        // ── D: Bullet gap — add padding-left to li to double the bullet-to-text gap ────
        html = html.replace(
            `    ul { margin: 2px 0 0 0; padding-left: 16px; }
    li { margin-bottom: 3px; line-height: 1.4; }`,
            `    ul { margin: 2px 0 0 0; padding-left: 16px; }
    /* padding-left: 8px doubles the gap between the bullet marker and the sentence start.
       Wrapped lines also start at this indent, so continuation lines stay left-aligned. */
    li { margin-bottom: 3px; line-height: 1.4; padding-left: 8px; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): heading parity and bullet gap fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration');
    }
}
