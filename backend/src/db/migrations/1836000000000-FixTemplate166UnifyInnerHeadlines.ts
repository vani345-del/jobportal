import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1836: Unify ALL inner-item headlines to 11.5pt bold.
//
// ROOT CAUSE of the continuing mismatch:
//
//   The preview override injects font-size rules at these specificity levels:
//     • ".education-header strong { 11.5pt !important }"  → 0,1,1
//     • "section .institution   { 11pt  !important }"     → 0,1,1
//     • "section .company       { 11pt  !important }"     → 0,1,1 (roughly)
//     • "section li, section p  { 11pt  !important }"     → body-text lines
//
//   Previous migrations set strong/company/field to 12px with high specificity
//   (to WIN against the override), but 12px < 11pt (≈14.7px) — so the headings
//   were SMALLER than the body-text bullets the override renders at 11pt.
//   Institution was still at override's 11pt (~14.7px), making it BIGGER than
//   the degree row (12px) it sits below. Completely reversed hierarchy.
//
//   CORRECT FIX: set every inner-item headline line to 11.5pt bold:
//     • Institution   (Stevens Institute of Technology…)
//     • Degree line   (Master of Science | Computer Science)
//     • Role line     (Application Developer… at ADP, USA)
//     • Project title
//
//   11.5pt ≈ 15.3px > 11pt (body, ≈14.7px) → small but consistent hierarchy.
//   All headline rows look identical; body bullets remain slightly smaller.

export class FixTemplate166UnifyInnerHeadlines1836000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: unifying all inner headlines to 11.5pt bold...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Education header container font-size: 12px → 11.5pt ────────────
        html = html.replace(
            `    .education-header { grid-area: eduhead; font-weight: bold; font-size: 12px; display: block !important; }`,
            `    .education-header { grid-area: eduhead; font-weight: bold; font-size: 11.5pt; display: block !important; }`,
        );

        // ── 2. Education-header strong + field: 12px → 11.5pt ─────────────────
        html = html.replace(
            `    /* (0,2,1) beats override's ".education-header strong { 11.5pt !important }" (0,1,1) */
    .education-item .education-header strong { font-weight: bold !important; font-size: 12px !important; color: #000 !important; }
    /* (0,3,0) beats override's "section .field { 11pt !important }" (0,2,0) */
    .education-item .education-header .field { font-weight: bold !important; font-size: 12px !important; color: #000 !important; }`,
            `    /* (0,2,1) > override's 0,1,1 — set to 11.5pt to match all other inner headlines */
    .education-item .education-header strong { font-weight: bold !important; font-size: 11.5pt !important; color: #000 !important; }
    /* (0,3,0) > override's 0,1,1 — same unified size */
    .education-item .education-header .field { font-weight: bold !important; font-size: 11.5pt !important; color: #000 !important; }`,
        );

        // ── 3. Institution: add high-specificity 11.5pt bold rule ──────────────
        // Override "section .institution { 11pt !important }" is specificity 0,1,1.
        // ".education-item .institution" is 0,2,0 which beats 0,1,1 → our rule wins.
        html = html.replace(
            `    .institution { grid-area: eduinst; font-size: 10.5px; color: #000 !important; }`,
            `    .institution { grid-area: eduinst; font-size: 10.5px; color: #000 !important; }
    /* (0,2,0) beats override's "section .institution { 11pt !important }" (0,1,1) */
    .education-item .institution { font-size: 11.5pt !important; font-weight: bold !important; color: #000 !important; }`,
        );

        // ── 4. Experience header container font-size: 12px → 11.5pt ───────────
        html = html.replace(
            `    .experience-header { grid-area: exphead; display: block !important; font-size: 12px; font-weight: bold; }`,
            `    .experience-header { grid-area: exphead; display: block !important; font-size: 11.5pt; font-weight: bold; }`,
        );

        // ── 5. Experience strong: 12px → 11.5pt ───────────────────────────────
        html = html.replace(
            `    .experience-item .experience-header strong {
      font-weight: bold !important;
      font-size: 12px !important;
      color: #000 !important;
    }`,
            `    .experience-item .experience-header strong {
      font-weight: bold !important;
      font-size: 11.5pt !important;
      color: #000 !important;
    }`,
        );

        // ── 6. Experience company: 12px → 11.5pt ──────────────────────────────
        html = html.replace(
            `    .experience-item .experience-header .company {
      display: inline !important;
      font-size: 12px !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
            `    .experience-item .experience-header .company {
      display: inline !important;
      font-size: 11.5pt !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
        );

        // ── 7. Project header: 12px → 11.5pt, add !important to strong ─────────
        html = html.replace(
            `    .project-header { grid-area: projhead; font-size: 12px; font-weight: bold; display: block !important; }
    .project-header strong { font-weight: bold; color: #000 !important; }`,
            `    .project-header { grid-area: projhead; font-size: 11.5pt; font-weight: bold; display: block !important; }
    .project-header strong { font-weight: bold !important; font-size: 11.5pt !important; color: #000 !important; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): all inner headlines unified to 11.5pt bold`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration');
    }
}
