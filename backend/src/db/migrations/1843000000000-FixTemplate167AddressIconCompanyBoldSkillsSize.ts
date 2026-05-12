import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1843: Three fixes for template 167 (Full Stack Portfolio):
//
//  1. ADDRESS ICON — hide SVG in .header-address
//     The {{address}} placeholder is rendered via addressIcon() which wraps
//     the text in a <span> with an SVG pin icon. The template CSS already has
//     `.header-contact svg { display: none !important }` for contact fields,
//     but this does NOT cover .header-address. Add the matching rule so the
//     location pin icon is hidden in the address line too.
//
//  2. COMPANY NAME BOLD — .experience-header .company font-weight: normal
//     "Frontend Developer Intern | TechNova Solutions" — the role is in
//     .experience-header strong (normal weight from experience-header rule),
//     the company is in .experience-header .company (was bold !important).
//     User wants both role and company at the same weight. Change to
//     font-weight: normal !important; to match the role name.
//
//  3. SKILLS CATEGORY HEADING FONT-SIZE — explicit 10.5pt on strong
//     "Programming Languages: ..." — the strong element inside
//     .skill-category-inline had no explicit font-size, relying on
//     inheritance from the 10.5pt parent. Adding font-size: 10.5pt !important
//     ensures it is always explicit and matches experience inner headlines.

export class FixTemplate167AddressIconCompanyBoldSkillsSize1843000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167: address icon + company normal weight + skills heading font-size...');

        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        // ── 1. Hide SVG icon in .header-address ──────────────────────────────
        html = html.replace(
            `    .header-contact svg { display: none !important; }`,
            `    .header-contact svg { display: none !important; }
    .header-address svg { display: none !important; }`,
        );

        // ── 2. Company name: bold !important → normal !important ──────────────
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

        // ── 3. Skills category heading: add explicit font-size ────────────────
        html = html.replace(
            `    .skills-container .skill-category-inline strong {
      font-weight: bold !important;
      color: #000 !important;
    }`,
            `    .skills-container .skill-category-inline strong {
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
        );

        if (!html.includes('.header-address svg { display: none !important; }')) {
            console.log('WARNING: header-address svg replacement may not have applied');
        }
        if (!html.includes('font-weight: normal !important;')) {
            console.log('WARNING: company font-weight replacement may not have applied');
        }
        if (!html.includes('.skill-category-inline strong {\n      font-weight: bold !important;\n      font-size: 10.5pt !important;')) {
            console.log('WARNING: skill-category-inline strong font-size may not have applied');
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): address icon + company normal + skills size applied`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id, html_code FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );
        if (!result || result.length === 0) return;

        const { id: templateId } = result[0];
        let html: string = result[0].html_code;

        html = html.replace(
            `    .header-contact svg { display: none !important; }
    .header-address svg { display: none !important; }`,
            `    .header-contact svg { display: none !important; }`,
        );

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

        html = html.replace(
            `    .skills-container .skill-category-inline strong {
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }`,
            `    .skills-container .skill-category-inline strong {
      font-weight: bold !important;
      color: #000 !important;
    }`,
        );

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [html, templateId],
        );

        console.log(`Template 167 (id=${templateId}): reverted`);
    }
}
