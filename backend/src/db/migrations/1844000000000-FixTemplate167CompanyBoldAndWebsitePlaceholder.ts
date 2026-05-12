import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1844: Two fixes for template 167 (Full Stack Portfolio):
//
//  1. COMPANY NAME BACK TO BOLD
//     Migration 1843 changed .experience-header .company to font-weight: normal
//     to match the job-role style. User now wants BOTH the job role and company
//     name to be bold (same weight). Reverting to font-weight: bold !important.
//
//  2. WEBSITE PLACEHOLDER MISSING FROM HEADER
//     The header-contact div only contained {{email}} {{phone}} {{linkedin}}
//     {{github}} — there was no {{website}} span. When a user enters a website
//     URL in the left-side form, it was silently discarded. Adding:
//       <span class="ci">{{website}}</span>
//     after {{github}} so the website appears in the contact row. The existing
//     `.header-contact svg { display: none !important }` rule already hides the
//     globe icon, matching the treatment of the other contact fields.

export class FixTemplate167CompanyBoldAndWebsitePlaceholder1844000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167: company name bold + website placeholder...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Company name: normal !important → bold !important ─────────────
        html = html.replace(
            `    .experience-header .company {
      display: inline !important;
      font-weight: normal !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
            `    .experience-header .company {
      display: inline !important;
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
        );

        // ── 2. Add {{website}} to header-contact ─────────────────────────────
        html = html.replace(
            `<span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span>`,
            `<span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{website}}</span>`,
        );

        if (!html.includes('font-weight: bold !important;')) {
            console.log('WARNING: company font-weight bold replacement may not have applied');
        }
        if (!html.includes('<span class="ci">{{website}}</span>')) {
            console.log('WARNING: website placeholder may not have been added');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): company bold + website placeholder applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // Revert company bold → normal
        html = html.replace(
            `    .experience-header .company {
      display: inline !important;
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
            `    .experience-header .company {
      display: inline !important;
      font-weight: normal !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
        );

        // Remove {{website}} span
        html = html.replace(
            `<span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{website}}</span>`,
            `<span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span>`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): reverted company normal + removed website placeholder`);
    }
}
