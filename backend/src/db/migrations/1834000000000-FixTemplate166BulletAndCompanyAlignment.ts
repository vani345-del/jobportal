import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1834: Fix template 166 (Modern US Tech) — correct the strings that
// migration 1833 tried to change but failed because the exact CSS text was
// different from what was expected.
//
// Changes:
//   1. .experience-header container: add font-size: 12px and font-weight: bold
//      so the row container itself matches the education-header container.
//
//   2. .experience-header .company: font-size 10.5px → 12px
//      Makes "ADP, USA" the same size as "Application Developer..." (the role).
//
//   3. ul padding-left: 40px → 16px   AND   remove li padding-left: 16px
//      Bullets were at 56px (40+16) from the left — far too indented.
//      16px on ul gives the compact left-aligned bullet style of the reference
//      template. Removing padding-left on li means wrapped lines align directly
//      under the first character (standard hanging-bullet behaviour).
//
//   4. .project-header: add font-weight: bold
//      Consistent with education-header and experience-header bold style.

export class FixTemplate166BulletAndCompanyAlignment1834000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 166: fixing company font-size, bullet indent, project-header weight...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Modern US Tech" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Experience header container: add font-size + bold ───────────────
        html = html.replace(
            `    .experience-header { grid-area: exphead; display: block !important; }`,
            `    .experience-header { grid-area: exphead; display: block !important; font-size: 12px; font-weight: bold; }`,
        );

        // ── 2. Company: 10.5px → 12px ──────────────────────────────────────────
        html = html.replace(
            `    .experience-header .company {
      display: inline !important;
      font-size: 10.5px !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
            `    .experience-header .company {
      display: inline !important;
      font-size: 12px !important;
      font-weight: bold !important;
      color: #000 !important;
    }`,
        );

        // ── 3. Bullet indentation: fix ul + li ─────────────────────────────────
        // ul 40px + li 16px = 56px total (far too much). Set ul to 16px and
        // remove the extra li padding so bullets sit close to the left edge.
        html = html.replace(
            `    ul { margin: 2px 0 0 0; padding-left: 40px; }
    li { margin-bottom: 3px; line-height: 1.4; padding-left: 16px; }`,
            `    ul { margin: 2px 0 0 0; padding-left: 16px; }
    li { margin-bottom: 3px; line-height: 1.4; }`,
        );

        // ── 4. Project header: add font-weight: bold ───────────────────────────
        html = html.replace(
            `    .project-header { grid-area: projhead; font-size: 12px; display: block !important; }`,
            `    .project-header { grid-area: projhead; font-size: 12px; font-weight: bold; display: block !important; }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 166 (id=${templateId}): bullet/company alignment fixed`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration for bullet/company alignment fix');
    }
}
