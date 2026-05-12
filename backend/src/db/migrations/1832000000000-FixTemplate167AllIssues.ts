import { MigrationInterface, QueryRunner } from 'typeorm';

// Migration 1832: Comprehensive fix for template 167 (Full Stack Portfolio)
//
// Changes applied:
//  1. Header — remove line-height gaps between name / title / contact / address
//  2. Body padding scoped to body.t167 so download-parity CSS cannot strip it
//     (this prevents the dates from being cut at the right edge in PDF/preview)
//  3. Experience — company bold + black with !important so preview override
//     ".company { color: #555 !important }" cannot win
//  4. Publication — title NOT bold (was bold !important); only certifications bold
//  5. Skills — explicit strong { font-weight: bold } inside skill-category-inline
//     so the category heading always renders bold regardless of overrides
//  6. Font hierarchy — h2 13pt beats inner headlines 11pt (unchanged)
//  7. body.t167 scoping for Cambria so the template's font applies when the user
//     has not explicitly chosen a different font

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    /* ── GLOBAL ─────────────────────────────────────────────────────────── */
    /* body.t167 prefix (specificity 0,1,1) beats the download-parity CSS rule
       "html, body { padding: 0 !important }" (specificity 0,0,2 on html+body
       combined) so our padding survives into the PDF and dates never overflow.
       Cambria is the template-native default font; when the user selects a
       different font via the editor, that selection is stored and injected via
       a higher-priority inline rule, which correctly overrides this rule. */
    body.t167 {
      font-family: Cambria, 'Times New Roman', Georgia, serif;
      font-size: 11pt;
      line-height: 1.5;
      color: #000;
      margin: 0;
      padding: 28px 36px !important;
      max-width: 780px;
    }

    /* ── HEADER ─────────────────────────────────────────────────────────── */
    /* Tight spacing: no gap between name → headline → contact → address.
       line-height 1.0 on h1 removes the extra descender space.
       margin: 0 !important ensures override h1 { margin-bottom: 4px } loses. */
    .header { text-align: center; margin-bottom: 4px; }
    .header h1 { font-size: 22pt; font-weight: bold; margin: 0 !important; line-height: 1.0 !important; color: #000; }
    .header .title { font-size: 11pt; font-weight: normal; margin: 0 !important; line-height: 1.15 !important; color: #000; display: block; }
    /* Contact and address sit immediately under the headline row */
    .header-contact { font-size: 10.5pt; text-align: center; line-height: 1.2; margin-top: 2px; }
    .header-address { font-size: 10.5pt; text-align: center; line-height: 1.2; margin-top: 0; }
    .header-address:empty { display: none; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: "\u00A0\u00A0\u00A0\u00A0"; }

    /* ── SECTIONS ────────────────────────────────────────────────────────── */
    /* section[data-section] (0,1,1) beats preview override "section { margin: 0 0 12px }" (0,0,1) */
    section[data-section] {
      margin-top: 14pt !important;
      margin-bottom: 0 !important;
    }
    section[data-section]:first-of-type {
      margin-top: 8pt !important;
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
      margin-top: 6pt !important;
    }

    /* ── SUMMARY ─────────────────────────────────────────────────────────── */
    .summary { font-size: 11pt; line-height: 1.5; text-align: left; }

    /* ── SKILLS ──────────────────────────────────────────────────────────── */
    /* High-specificity (.skills-container + class = 0,2,0) beats preview override (0,1,0) */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline {
      display: block;
      font-size: 11pt;
      line-height: 1.4 !important;
      margin: 0 !important;
      padding: 0 !important;
      color: #000 !important;
    }
    /* Explicitly bold the category heading strong so it is never flattened to 400 */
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
      margin-bottom: 8pt !important;
      page-break-inside: avoid;
    }
    /* display: block !important defeats override "display: flex; gap: 8px" */
    .experience-header { grid-area: exphead; display: block !important; font-size: 11pt; }
    /* Role (strong) and Company should look identical: same size, same weight, same colour */
    .experience-header strong {
      font-weight: bold !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    /* .experience-header .company (0,2,0) beats override ".company { color: #555 !important }" (0,1,0) */
    .experience-header .company {
      display: inline !important;
      font-weight: bold !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    .experience-header .company::before { content: " | "; font-weight: normal; }
    .experience-dates {
      grid-area: expdates;
      font-size: 11pt;
      font-style: italic;
      font-weight: normal;
      white-space: nowrap;
      text-align: right;
      color: #000 !important;
      min-width: max-content;
    }
    /* margin-top: 0 defeats override ".experience-description { margin-top: 4px }" */
    .experience-description { grid-area: expdesc; font-size: 11pt; margin-top: 0 !important; }
    ul { margin: 3px 0 0 0; padding-left: 20px; }
    li { margin-bottom: 3px; line-height: 1.4; }

    /* ── EDUCATION ───────────────────────────────────────────────────────── */
    .education-item {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: "eduinst edudates" "eduhead edugpa" "edudesc edudesc";
      margin-bottom: 8pt !important;
      column-gap: 12px;
      page-break-inside: avoid;
    }
    .education-item .institution { grid-area: eduinst; font-weight: bold; font-size: 11pt; color: #000 !important; display: block; }
    .education-location { font-weight: bold; }
    /* display: block !important defeats override "display: flex; gap: 8px" on .education-header */
    .education-header { grid-area: eduhead; display: block !important; font-style: italic; font-weight: normal; font-size: 11pt; }
    .education-item .education-header strong { font-weight: normal !important; font-style: italic !important; font-size: 11pt !important; color: #000 !important; }
    .education-header .field { font-style: italic; color: #000 !important; }
    .education-header .field::before { content: ", "; }
    .education-gpa { grid-area: edugpa; font-style: italic; font-size: 10.5pt; text-align: right; white-space: nowrap; color: #000 !important; }
    .education-dates {
      grid-area: edudates;
      font-style: italic;
      font-size: 11pt;
      text-align: right;
      white-space: nowrap;
      color: #000 !important;
      min-width: max-content;
    }
    .education-description { grid-area: edudesc; font-size: 11pt; }

    /* ── PROJECTS ────────────────────────────────────────────────────────── */
    .project-item {
      display: grid;
      grid-template-areas: "projhead projdates" "projdesc projdesc";
      grid-template-columns: 1fr auto;
      column-gap: 12px;
      margin-bottom: 8pt !important;
      page-break-inside: avoid;
    }
    .project-header { grid-area: projhead; display: block !important; font-weight: bold; font-size: 11pt; }
    .project-header strong { font-weight: bold; color: #000 !important; }
    .project-dates {
      grid-area: projdates;
      font-size: 11pt;
      font-style: italic;
      white-space: nowrap;
      text-align: right;
      min-width: max-content;
    }
    .project-description { grid-area: projdesc; font-size: 11pt; margin-top: 0 !important; }
    .project-link { color: #000; font-size: 10.5pt; text-decoration: none; }

    /* ── CERTIFICATIONS ──────────────────────────────────────────────────── */
    /* (0,3,1) beats override's (0,1,1) + !important on certification-header strong */
    .certification-item { margin-bottom: 3pt !important; page-break-inside: avoid; }
    .certification-item .certification-header strong {
      font-weight: bold !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    .certification-issuer { font-size: 11pt; }
    .certification-dates { font-size: 11pt; font-style: italic; }
    .credential-id { font-size: 10.5pt; }
    .credential-link { color: #000; font-size: 10.5pt; }

    /* ── PUBLICATIONS ────────────────────────────────────────────────────── */
    /* Publication title should NOT be bold (only certifications are bold).
       The preview override forces ".publication-header strong { font-weight: 400 !important }".
       Our (0,3,1) + !important rule confirms and makes it explicit: normal weight. */
    .publication-item { margin-bottom: 3pt !important; page-break-inside: avoid; }
    .publication-item .publication-header strong {
      font-weight: 400 !important;
      font-style: normal !important;
      font-size: 11pt !important;
      color: #000 !important;
    }
    .publication-publisher { font-size: 11pt; }
    .publication-date { font-size: 11pt; font-style: italic; }
    .publication-link { color: #000; font-size: 10.5pt; }
    .publication-description { font-size: 11pt; }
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

export class FixTemplate167AllIssues1832000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 167 (Full Stack Portfolio): comprehensive fix — header gaps, padding, date overflow, publication bold, company bold, font...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.warn('Template "Full Stack Portfolio" not found, skipping');
            return;
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, updated_on = NOW() WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
            [NEW_HTML],
        );

        console.log(`Template 167: all issues fixed`);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        console.log('No down migration');
    }
}
