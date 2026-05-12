import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1833: Fix template 166 (Modern US Tech) experience heading typography
// and bullet left-alignment to match the client reference template.
//
// Issues fixed:
//   1. .experience-header container was missing font-weight: bold
//      → Education header uses "font-weight: bold" on the container itself;
//        experience header only had bold on the <strong> child. Adding it to
//        the container makes the role + company row visually identical to
//        the degree row in education.
//
//   2. .company font-size was 10.5px while role and education are 12px
//      → Makes "ADP, USA" appear smaller than "Application Developer..." — inconsistent.
//        Set to 12px for full parity.
//
//   3. ul padding-left was 32px (doubled by migration 1825) — too far right
//      → Bullets appeared over-indented. Reduce to 14px so bullets align
//        toward the left edge, matching the compact client PDF.
//      → Same ul rule applies to Work Experience, Projects, and all other
//        sections using bullet lists — one change fixes all.
//
//   4. .project-header container was also missing font-weight: bold
//      → Add it for typography consistency across all item headings.

export class FixTemplate166ExperienceAlignmentV21833000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing experience heading typography and bullet alignment...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Experience header container: add font-weight: bold ──────────────
        // Before: .experience-header { grid-area: exphead; font-size: 12px; }
        // After:  .experience-header { grid-area: exphead; font-size: 12px; font-weight: bold; }
        html = html.replace(
            `.experience-header { grid-area: exphead; font-size: 12px; }`,
            `.experience-header { grid-area: exphead; font-size: 12px; font-weight: bold; }`,
        );

        // ── 2. Company font-size: 10.5px → 12px ────────────────────────────────
        // Matches the role title and education heading size exactly.
        html = html.replace(
            `.company { display: inline; font-size: 10.5px; font-weight: bold; color: #000; }`,
            `.company { display: inline; font-size: 12px; font-weight: bold; color: #000; }`,
        );

        // ── 3. Bullet left indent: 32px → 14px ─────────────────────────────────
        // Aligns bullets toward the left edge of the section column,
        // matching the compact client reference PDF. Applies globally to
        // Work Experience, Projects, and any other section with <ul>.
        html = html.replace(
            `ul { margin: 2px 0 0 0; padding-left: 32px; }`,
            `ul { margin: 2px 0 0 0; padding-left: 14px; }`,
        );

        // ── 4. Project header container: add font-weight: bold ─────────────────
        // Consistent with experience-header and education-header.
        html = html.replace(
            `.project-header { grid-area: projhead; font-size: 12px; }`,
            `.project-header { grid-area: projhead; font-size: 12px; font-weight: bold; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): experience alignment v2 applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for experience alignment v2');
    }
}
