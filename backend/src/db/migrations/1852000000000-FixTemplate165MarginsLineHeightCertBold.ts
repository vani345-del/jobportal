import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Fix Template 165 (Classic Enterprise / Krishna)
 *
 * Changes applied to the stored html_code:
 *  1. Side padding: 36px → 44px  (content was too close to the edge)
 *  2. line-height: 1.38 → 1.2    (remove excess line spacing between sentences)
 *  3. .certification-header strong: font-weight 400 → 700  (cert name should be bold)
 *  4. @media print: use @page margin instead of body padding so page-2 content
 *     has no unwanted top gap
 */
export class FixTemplate165MarginsLineHeightCertBold_1852000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('[Migration] Fixing Template 165 margins, line-height, cert bold, print page margin…');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE custom_tag = 't165'`
        );

        if (!result || result.length === 0) {
            console.warn('[Migration] Template 165 not found in DB — skipping.');
            return;
        }

        const templateId = result[0].id;
        let html: string = result[0].html_code;

        // ── 1. Widen side padding (36px → 44px) ───────────────────────────────
        html = html.replace(
            /padding:\s*20px\s+36px\s+28px\s+36px\s*;/g,
            'padding: 20px 44px 28px 44px;'
        );

        // ── 2. Remove excess line-height on body (1.38 → 1.2) ─────────────────
        // Match the body.t165 rule's line-height declaration
        html = html.replace(
            /(body\.t165\s*\{[^}]*?)line-height:\s*1\.38\s*;/,
            '$1line-height: 1.2;'
        );

        // ── 3. Make certification name bold (400 → 700) ────────────────────────
        html = html.replace(
            /\.t165\s+\.certification-header\s+strong\s*\{[^}]*font-weight:\s*400\s*;[^}]*\}/,
            (match) => match.replace('font-weight: 400', 'font-weight: 700')
        );

        // ── 4. Fix @media print: use @page margin so page-2 has no top gap ────
        // Replace the old body-padding-based print rule with an @page-margin approach
        html = html.replace(
            /@media\s+print\s*\{[\s\S]*?body\.t165\s*\{[\s\S]*?padding:\s*15mm[^}]*\}[\s\S]*?\}/,
            `@media print {
    @page {
        margin: 15mm 18mm 18mm 18mm;
    }
    body.t165 {
        padding: 0;
        width: 210mm;
        max-width: 210mm;
    }
    /* Ensure content on page 2+ has no extra top gap */
    body.t165 section[data-section] {
        margin-top: 6px;
    }
}`
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId]
        );

        console.log('[Migration] Template 165 updated in DB ✓');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Reverse the changes
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE custom_tag = 't165'`
        );
        if (!result || result.length === 0) return;

        const templateId = result[0].id;
        let html: string = result[0].html_code;

        html = html.replace(
            /padding:\s*20px\s+44px\s+28px\s+44px\s*;/g,
            'padding: 20px 36px 28px 36px;'
        );
        html = html.replace(
            /(body\.t165\s*\{[^}]*?)line-height:\s*1\.2\s*;/,
            '$1line-height: 1.38;'
        );
        html = html.replace(
            /\.t165\s+\.certification-header\s+strong\s*\{[^}]*font-weight:\s*700\s*;[^}]*\}/,
            (match) => match.replace('font-weight: 700', 'font-weight: 400')
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId]
        );

        console.log('[Migration] Template 165 reverted in DB ✓');
    }
}
