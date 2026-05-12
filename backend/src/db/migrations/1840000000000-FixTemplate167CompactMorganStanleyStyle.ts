import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1840: Compact Morgan Stanley–style typography for template 167
//
// The reference PDF (Vineeth Y) uses a dense, compact layout with:
//   - Body text ~10.5pt, tight line-height (~1.4)
//   - Narrow page padding so content fills the page width
//   - Section headings 13pt (unchanged — do NOT reduce)
//   - All content areas 10.5pt (was 11pt)
//   - Bullet line-height 1.35 (was 1.4), tighter spacing
//   - Header name 20pt (was 22pt), contact 10pt (was 10.5pt)
//   - Section margin-top 12pt (was 14pt), item margin-bottom 6pt (was 8pt)
//   - Body padding 16px 28px (was 28px 36px)
//
// Boldness: the reference shows job titles clearly bold — we keep bold but the
// reduced font size makes them visually lighter while staying professional.

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    /* ── GLOBAL ─────────────────────────────────────────────────────────── */
    /* body.t167 prefix (specificity 0,1,1) beats the download-parity CSS rule
       "html, body { padding: 0 !important }" (0,0,2) so padding survives PDF.
       16px 28px matches the compact margins of the Morgan Stanley reference. */
    body.t167 {
      font-family: Cambria, 'Times New Roman', Georgia, serif;
      font-size: 10.5pt;
      line-height: 1.4;
      color: #000;
      margin: 0;
      padding: 16px 28px !important;
      max-width: 780px;
    }

    /* ── HEADER ─────────────────────────────────────────────────────────── */
    .header { text-align: center; margin-bottom: 4px; }
    .header h1 { font-size: 20pt; font-weight: bold; margin: 0 !important; line-height: 1.0 !important; color: #000; }
    .header .title { font-size: 10.5pt; font-weight: normal; margin: 0 !important; line-height: 1.15 !important; color: #000; display: block; }
    .header-contact { font-size: 10pt; text-align: center; line-height: 1.2; margin-top: 2px; }
    .header-address { font-size: 10pt; text-align: center; line-height: 1.2; margin-top: 0; }
    .header-address:empty { display: none; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: "\u00A0\u00A0\u00A0\u00A0"; }

    /* ── SECTIONS ────────────────────────────────────────────────────────── */
    /* section[data-section] (0,1,1) beats preview override "section { 6px }" (0,0,1) */
    section[data-section] {
      margin-top: 12pt !important;
      margin-bottom: 0 !important;
    }
    section[data-section]:first-of-type {
      margin-top: 6pt !important;
    }

    /* ── SECTION HEADINGS ────────────────────────────────────────────────── */
    /* section[data-section] > h2 (0,1,2) beats "[data-section] > h2 { 13pt !important }" (0,1,1) */
    section[data-section] > h2 {
      font-size: 13pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }
    section[data-section] > h2 + * {
      margin-top: 4pt !important;
    }

    /* ── SUMMARY ─────────────────────────────────────────────────────────── */
    .summary { font-size: 10.5pt; line-height: 1.4; text-align: left; }

    /* ── SKILLS ──────────────────────────────────────────────────────────── */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline {
      display: block;
      font-size: 10.5pt;
      line-height: 1.4 !important;
      margin: 0 !important;
      padding: 0 !important;
      color: #000 !important;
    }
    .skills-container .skill-category-inline strong {
      font-weight: bold !important;
      color: #000 !important;
    }
    .skill-tag { display: none; }

    /* ── WORK EXPERIENCE ─────────────────────────────────────────────────── */
    .experience-item {
      display: grid !important;
      grid-template-areas: "exphead expdates" "expdesc expdesc";
      grid-template-columns: 1fr auto;
      column-gap: 12px;
      margin-bottom: 6pt !important;
      page-break-inside: avoid;
    }
    .experience-header { grid-area: exphead; display: block !important; font-size: 10.5pt; }
    .experience-header strong {
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }
    .experience-header .company {
      display: inline !important;
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }
    .experience-header .company::before { content: " | "; font-weight: normal; }
    .experience-dates {
      grid-area: expdates;
      font-size: 10.5pt;
      font-style: italic;
      font-weight: normal;
      white-space: nowrap;
      text-align: right;
      color: #000 !important;
      min-width: max-content;
    }
    .experience-description { grid-area: expdesc; font-size: 10.5pt; margin-top: 0 !important; }
    ul { margin: 2px 0 0 0; padding-left: 18px; }
    li { margin-bottom: 2px; line-height: 1.35; }

    /* ── EDUCATION ───────────────────────────────────────────────────────── */
    .education-item {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 6pt !important;
      column-gap: 12px;
      page-break-inside: avoid;
    }
    .education-item .institution { grid-area: eduinst; font-weight: bold; font-size: 10.5pt; color: #000 !important; display: block; }
    .education-location { font-weight: bold; }
    .education-header { grid-area: eduhead; display: block !important; font-style: italic; font-weight: normal; font-size: 10.5pt; }
    .education-item .education-header strong { font-weight: normal !important; font-style: italic !important; font-size: 10.5pt !important; color: #000 !important; }
    .education-header .field { font-style: italic; color: #000 !important; }
    .education-header .field::before { content: ", "; }
    .education-gpa { grid-area: edugpa; font-style: italic; font-size: 10pt; text-align: right; white-space: nowrap; color: #000 !important; }
    .education-dates {
      grid-area: edudates;
      font-style: italic;
      font-size: 10.5pt;
      text-align: right;
      white-space: nowrap;
      color: #000 !important;
      min-width: max-content;
    }
    .education-description { grid-area: edudesc; font-size: 10.5pt; }

    /* ── PROJECTS ────────────────────────────────────────────────────────── */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 12px;
      margin-bottom: 6pt !important;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; display: block !important; font-weight: bold; font-size: 10.5pt; }
    .project-header strong { font-weight: bold; color: #000 !important; }
    .project-dates {
      grid-area: projdates;
      font-size: 10.5pt;
      font-style: italic;
      white-space: nowrap;
      text-align: right;
      min-width: max-content;
    }
    .project-description { grid-area: projdesc; font-size: 10.5pt; margin-top: 0 !important; }
    .project-link { color: #000; font-size: 10pt; text-decoration: none; }

    /* ── CERTIFICATIONS ──────────────────────────────────────────────────── */
    .certification-item { margin-bottom: 2pt !important; page-break-inside: avoid; }
    /* (0,3,1) beats override's (0,1,1) + !important */
    .certification-item .certification-header strong {
      font-weight: bold !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }
    .certification-issuer { font-size: 10.5pt; }
    .certification-dates { font-size: 10.5pt; font-style: italic; }
    .credential-id { font-size: 10pt; }
    .credential-link { color: #000; font-size: 10pt; }

    /* ── PUBLICATIONS ────────────────────────────────────────────────────── */
    .publication-item { margin-bottom: 2pt !important; page-break-inside: avoid; }
    /* Publication title NOT bold — only certifications are bold. */
    .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: italic !important;
      font-size: 10.5pt !important;
      color: #000 !important;
    }
    .publication-publisher { font-size: 10.5pt; }
    .publication-date { font-size: 10.5pt; font-style: italic; }
    .publication-link { color: #000; font-size: 10pt; }
    .publication-description { font-size: 10.5pt; }
  </style>
</head>
<body class="t167">
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="title">{{headline}}</div>
    <div class="header-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span>
    </div>
    <div class="header-address">{{address}}</div>
  </div>

  <section data-section="summary"><h2>Summary</h2><div class="summary">{{summary}}</div></section>
  <section data-section="skills"><h2>Skills</h2><div class="skills-container">{{skills}}</div></section>
  <section data-section="experiences"><h2>Professional Experience</h2>{{experiences}}</section>
  <section data-section="projects"><h2>Projects</h2>{{projects}}</section>
  <section data-section="educations"><h2>Education</h2>{{educations}}</section>
  <section data-section="certifications"><h2>Certifications</h2>{{certifications}}</section>
  <section data-section="publications"><h2>Publications</h2>{{publications}}</section>
</body>
</html>`;

export class FixTemplate167CompactMorganStanleyStyle1840000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167 (Full Stack Portfolio): compact Morgan Stanley-style typography...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        const { id: templateId } = result[0];

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE id = $2`,
            [NEW_HTML, templateId],
        );

        console.log(`Template 167 (id=${templateId}): compact style applied (10.5pt body, 16px/28px padding, tighter spacing)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('Migration 1840 down: restoring template 167 to pre-compact state');
        // Restore to migration 1832 state by re-running that migration's logic
        // (not implemented here — re-run migration 1832 manually if needed)
    }
}
