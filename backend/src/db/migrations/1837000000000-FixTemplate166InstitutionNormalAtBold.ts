import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1837: Two fixes for template 166 (Modern US Tech):
//
//  1. Institution names (Stevens Institute of Technology, etc.) should be
//     NORMAL weight, not bold. They are metadata below the degree heading.
//     Specificity 0,2,0 wins over override's "section .institution" 0,1,1.
//
//  2. The "at" separator between role and company was set to font-weight: normal
//     via .company::before — making it visually lighter than the bold role/company.
//     Remove that override so "at" inherits bold from its parent (the experience-header).

export class FixTemplate166InstitutionNormalAtBold1837000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: institution normal weight, "at" bold...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Institution: bold → normal weight ───────────────────────────────
        // Keep high specificity (0,2,0) so we still beat the override's 11pt rule,
        // but switch font-weight from bold to normal so universities render plainly.
        html = html.replace(
            `    /* (0,2,0) beats override's "section .institution { 11pt !important }" (0,1,1) */
    .education-item .institution { font-size: 11.5pt !important; font-weight: bold !important; color: #000 !important; }`,
            `    /* (0,2,0) beats override's "section .institution { 11pt !important }" (0,1,1) */
    .education-item .institution { font-size: 11pt !important; font-weight: normal !important; color: #000 !important; }`,
        );

        // ── 2. "at" separator: remove font-weight: normal so it inherits bold ──
        html = html.replace(
            `    /* "at" separator between role and company */
    .experience-item .experience-header .company::before { content: " at "; font-weight: normal !important; }`,
            `    /* "at" separator between role and company — inherits bold from parent */
    .experience-item .experience-header .company::before { content: " at "; }`,
        );

        if (!html.includes('font-weight: normal !important; color: #000 !important; }\n    .education-location') &&
            !html.includes('.education-item .institution { font-size: 11pt !important; font-weight: normal')) {
            console.log('WARNING: institution replacement may not have applied — check strings');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): institution normal, "at" bold`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `    /* (0,2,0) beats override's "section .institution { 11pt !important }" (0,1,1) */
    .education-item .institution { font-size: 11pt !important; font-weight: normal !important; color: #000 !important; }`,
            `    /* (0,2,0) beats override's "section .institution { 11pt !important }" (0,1,1) */
    .education-item .institution { font-size: 11.5pt !important; font-weight: bold !important; color: #000 !important; }`,
        );

        html = html.replace(
            `    /* "at" separator between role and company — inherits bold from parent */
    .experience-item .experience-header .company::before { content: " at "; }`,
            `    /* "at" separator between role and company */
    .experience-item .experience-header .company::before { content: " at "; font-weight: normal !important; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );
    }
}
