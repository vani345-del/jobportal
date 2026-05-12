import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Rewrite Template 166 (Modern US Tech) to visually match the reference
 * resume PDF (Keerthana_SRE_2025).
 *
 * Highlights:
 *   - Calibri-first font stack (matching the MS Word source).
 *   - Centered header: bold full name + single-line pipe-separated contact
 *     line in canonical order (Address | Email | Phone | LinkedIn | Website).
 *   - No role/title row below the name.
 *   - No contact icons (svgs from {{email}} etc are CSS-hidden).
 *   - Education entries use a 2-column grid so GPA / Year sit flush right.
 *   - Skills section is compact: bold category, normal values, tight rows.
 *   - Work experience: bold role + normal company on row 1, normal-weight
 *     dates flush right, bullets directly below.
 *   - Slightly thicker (1.5px) full-width section dividers; last section
 *     border suppressed.
 *
 * All selectors are scoped via `body.t166 ...` so this template ID alone is
 * affected. Other templates rendered through the same preview-style pipeline
 * continue to use their original styling.
 */
export class RewriteTemplate166ToMatchKeerthanaResume1820000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('🔧 Rewriting Template 166 (Modern US Tech) to match Keerthana reference PDF...');

        const result = await queryRunner.query(
            `SELECT id, template_name FROM md.templates WHERE template_name = 'Modern US Tech' AND template_type_id = 1`
        );

        if (!result || result.length === 0) {
            console.log('⚠️  Template "Modern US Tech" not found, skipping migration');
            return;
        }

        const templateId = result[0].id;
        console.log(`✅ Found template ID: ${templateId}`);

        const newHTML = `
<!DOCTYPE html>
<html>
<head>
  <style>
    /*
     * Template 166 — Modern US Tech (Keerthana reference replica)
     *
     * All rules are scoped under body.t166 so they win cascade ordering
     * against the global preview-style block that the renderer appends at
     * the end of <head>.
     */

    body.t166 {
      font-family: 'Calibri', 'Carlito', 'Liberation Sans', Arial, sans-serif !important;
      font-size: 11pt !important;
      line-height: 1.3 !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 28px 36px !important;
      max-width: 800px !important;
    }
    body.t166 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
      font-family: 'Calibri', 'Carlito', 'Liberation Sans', Arial, sans-serif !important;
      color: #000 !important;
    }

    /* ---------- Header ---------- */
    body.t166 .header {
      text-align: center !important;
      margin: 0 0 6px 0 !important;
      padding: 0 0 4px 0 !important;
      border: none !important;
    }
    body.t166 .header h1 {
      font-size: 20pt !important;
      font-weight: 700 !important;
      margin: 0 0 4px 0 !important;
      letter-spacing: 0.3px !important;
      line-height: 1.15 !important;
      color: #000 !important;
      text-transform: none !important;
    }
    /* Title/headline row is intentionally hidden for this template. */
    body.t166 .header .title,
    body.t166 .header .headline {
      display: none !important;
    }
    body.t166 .contact {
      font-size: 11pt !important;
      margin: 0 !important;
      padding: 0 !important;
      line-height: 1.3 !important;
      color: #000 !important;
      letter-spacing: 0 !important;
    }
    body.t166 .contact > span {
      display: inline !important;
      margin: 0 !important;
      padding: 0 !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    /* The renderer wraps each contact value in an inline-flex span with an
       SVG icon. Hide the SVG and collapse the flex container to plain text. */
    body.t166 .contact span span,
    body.t166 .contact span[style] {
      display: inline !important;
      gap: 0 !important;
      align-items: baseline !important;
    }
    body.t166 .contact svg {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
      margin: 0 !important;
    }

    /* ---------- Sections ---------- */
    body.t166 section {
      margin: 6px 0 0 0 !important;
      padding: 0 0 6px 0 !important;
      border-bottom: 1.5px solid #000 !important;
    }
    body.t166 section:last-of-type {
      border-bottom: none !important;
    }
    body.t166 section > h2,
    body.t166 section > h3 {
      font-size: 12pt !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.5px !important;
      margin: 4px 0 4px 0 !important;
      padding: 0 !important;
      border: none !important;
      display: block !important;
      color: #000 !important;
      line-height: 1.2 !important;
    }

    /* ---------- Education ---------- */
    body.t166 .education-item {
      display: grid !important;
      grid-template-columns: 1fr auto !important;
      column-gap: 14px !important;
      row-gap: 0 !important;
      margin: 0 0 6px 0 !important;
      padding: 0 !important;
      align-items: baseline !important;
      page-break-inside: avoid !important;
    }
    body.t166 .education-header {
      grid-column: 1 !important;
      grid-row: 1 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 11pt !important;
      line-height: 1.3 !important;
      font-weight: 700 !important;
      gap: 0 !important;
      flex-wrap: nowrap !important;
    }
    body.t166 .education-header strong {
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    body.t166 .education-header .field {
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
      font-style: normal !important;
      display: inline !important;
      margin: 0 !important;
    }
    body.t166 .education-header .field:not(:empty)::before {
      content: " | " !important;
      font-weight: 700 !important;
      color: #000 !important;
    }
    body.t166 .education-gpa {
      grid-column: 2 !important;
      grid-row: 1 !important;
      display: block !important;
      text-align: right !important;
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 0 !important;
      white-space: nowrap !important;
    }
    body.t166 .institution {
      grid-column: 1 !important;
      grid-row: 2 !important;
      font-size: 11pt !important;
      line-height: 1.3 !important;
      color: #000 !important;
      font-style: normal !important;
      font-weight: 400 !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
    }
    body.t166 .education-location {
      display: inline !important;
      font-size: 11pt !important;
      color: #000 !important;
      font-weight: 400 !important;
    }
    body.t166 .education-dates {
      grid-column: 2 !important;
      grid-row: 2 !important;
      display: block !important;
      text-align: right !important;
      font-weight: 400 !important;
      font-size: 11pt !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 0 !important;
      float: none !important;
      position: static !important;
      text-transform: none !important;
      white-space: nowrap !important;
    }
    body.t166 .education-description {
      grid-column: 1 / -1 !important;
      grid-row: 3 !important;
      font-size: 11pt !important;
      margin: 2px 0 0 0 !important;
      color: #000 !important;
    }
    body.t166 .education-description ul {
      margin: 2px 0 !important;
      padding-left: 18px !important;
    }
    body.t166 .education-description li {
      margin: 0 0 2px 0 !important;
      font-size: 11pt !important;
      line-height: 1.35 !important;
    }

    /* ---------- Skills ---------- */
    body.t166 .skills-container {
      line-height: 1.35 !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    body.t166 .skill-category-group {
      margin: 0 0 2px 0 !important;
      padding: 0 !important;
      border: none !important;
    }
    body.t166 .skill-category-inline {
      display: block !important;
      font-size: 11pt !important;
      line-height: 1.4 !important;
      color: #000 !important;
    }
    body.t166 .skill-category-inline strong,
    body.t166 .skill-category-title {
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
      display: inline !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 4px 0 0 !important;
    }
    body.t166 .skill-tag {
      display: inline !important;
      background: transparent !important;
      padding: 0 !important;
      border-radius: 0 !important;
      margin: 0 !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    body.t166 .skill-list {
      display: inline !important;
      gap: 0 !important;
    }
    body.t166 .skill-item {
      display: inline !important;
      gap: 0 !important;
      margin: 0 !important;
    }
    body.t166 .skill-name {
      font-size: 11pt !important;
      width: auto !important;
      min-width: 0 !important;
    }
    body.t166 .skill-bar-container,
    body.t166 .skill-bar-fill {
      display: none !important;
    }

    /* ---------- Work Experience ---------- */
    body.t166 .experience-item {
      display: grid !important;
      grid-template-columns: 1fr auto !important;
      column-gap: 14px !important;
      row-gap: 0 !important;
      margin: 0 0 8px 0 !important;
      padding: 0 !important;
      align-items: baseline !important;
      page-break-inside: avoid !important;
    }
    body.t166 .experience-header {
      grid-column: 1 !important;
      grid-row: 1 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 11pt !important;
      line-height: 1.3 !important;
      gap: 0 !important;
      flex-wrap: nowrap !important;
    }
    body.t166 .experience-header strong {
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    body.t166 .experience-header .company {
      font-style: normal !important;
      font-weight: 400 !important;
      font-size: 11pt !important;
      color: #000 !important;
      display: inline !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
    }
    body.t166 .experience-header .company:not(:empty)::before {
      content: "  " !important;
      white-space: pre !important;
    }
    body.t166 .experience-dates {
      grid-column: 2 !important;
      grid-row: 1 !important;
      display: block !important;
      text-align: right !important;
      font-weight: 400 !important;
      font-size: 11pt !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 0 !important;
      float: none !important;
      position: static !important;
      text-transform: none !important;
      white-space: nowrap !important;
    }
    body.t166 .experience-description {
      grid-column: 1 / -1 !important;
      grid-row: 2 !important;
      font-size: 11pt !important;
      margin: 2px 0 0 0 !important;
      color: #000 !important;
    }
    body.t166 .experience-description ul {
      margin: 2px 0 !important;
      padding-left: 18px !important;
    }
    body.t166 .experience-description li {
      margin: 0 0 2px 0 !important;
      font-size: 11pt !important;
      line-height: 1.35 !important;
      color: #000 !important;
    }
    body.t166 .experience-description p {
      margin: 2px 0 !important;
      font-size: 11pt !important;
      line-height: 1.35 !important;
      color: #000 !important;
    }

    /* ---------- Summary (optional, auto-injected when user has summary) ---------- */
    body.t166 [data-section="summary"] .summary,
    body.t166 [data-section="summary"] .resume-summary-text {
      font-size: 11pt !important;
      line-height: 1.35 !important;
      text-align: left !important;
      color: #000 !important;
      margin: 0 !important;
    }

    /* ---------- Projects / Certifications / Publications ----------
       These sections are not in Keerthana's PDF but are auto-injected by
       the shared renderer when the user has data for them. They are styled
       to feel native to this template so the visual rhythm is preserved. */
    body.t166 .project-item,
    body.t166 .certification-item,
    body.t166 .publication-item {
      display: grid !important;
      grid-template-columns: 1fr auto !important;
      column-gap: 14px !important;
      row-gap: 0 !important;
      margin: 0 0 6px 0 !important;
      align-items: baseline !important;
      page-break-inside: avoid !important;
    }
    body.t166 .project-header,
    body.t166 .certification-header,
    body.t166 .publication-header {
      grid-column: 1 !important;
      grid-row: 1 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 11pt !important;
      gap: 0 !important;
      flex-wrap: nowrap !important;
    }
    body.t166 .project-header strong,
    body.t166 .certification-header strong,
    body.t166 .publication-header strong {
      font-weight: 700 !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    body.t166 .certification-issuer,
    body.t166 .publication-publisher {
      display: inline !important;
      font-size: 11pt !important;
      color: #000 !important;
      font-style: normal !important;
      font-weight: 400 !important;
      margin: 0 0 0 6px !important;
    }
    body.t166 .project-dates,
    body.t166 .certification-dates,
    body.t166 .publication-date {
      grid-column: 2 !important;
      grid-row: 1 !important;
      display: block !important;
      text-align: right !important;
      font-weight: 400 !important;
      font-size: 11pt !important;
      color: #000 !important;
      margin: 0 !important;
      padding: 0 !important;
      white-space: nowrap !important;
    }
    body.t166 .project-description,
    body.t166 .publication-description,
    body.t166 .credential-id,
    body.t166 .credential-link,
    body.t166 .publication-link,
    body.t166 .project-link {
      grid-column: 1 / -1 !important;
      grid-row: 2 !important;
      font-size: 11pt !important;
      margin: 2px 0 0 0 !important;
      color: #000 !important;
    }
    body.t166 .publication-link,
    body.t166 .project-link,
    body.t166 .credential-link {
      color: #0066cc !important;
      text-decoration: none !important;
    }
  </style>
</head>
<body class="t166">
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact">
      <span>{{address}}</span> | <span>{{email}}</span> | <span>{{phone}}</span> | <span>{{linkedin}}</span> | <span>{{website}}</span>
    </div>
  </div>

  <section data-section="educations">
    <h2>EDUCATION</h2>
    {{educations}}
  </section>

  <section data-section="skills">
    <h2>SKILLS</h2>
    <div class="skills-container">{{skills}}</div>
  </section>

  <section data-section="experiences">
    <h2>WORK EXPERIENCE</h2>
    {{experiences}}
  </section>
</body>
</html>
        `.trim();

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [newHTML, templateId]
        );

        console.log(`✅ Template 166 (id=${templateId}) HTML rewritten to match Keerthana reference PDF.`);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Pure data fix — no automated rollback. The previous HTML can be
        // restored by re-running an earlier Template 166 migration (1819).
        console.log('⏪ Rollback for RewriteTemplate166ToMatchKeerthanaResume is a no-op.');
    }
}
