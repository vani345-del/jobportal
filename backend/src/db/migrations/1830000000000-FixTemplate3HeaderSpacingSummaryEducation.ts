import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Cambria, 'Times New Roman', Georgia, serif; font-size: 11pt; line-height: 1.5; color: #000; margin: 0; padding: 28px 36px; max-width: 780px; }

    /* ── HEADER ─────────────────────────────────────────────────────────── */
    .header { text-align: center; margin-bottom: 6px; }
    /* .header h1 (0,1,1) + !important beats override h1 (0,0,1) + !important */
    .header h1 { font-size: 22pt; font-weight: bold; margin: 0 !important; line-height: 1.1 !important; color: #000; }
    /* .header .title (0,2,0) — no competing override, so no !important needed on margin;
       but override h1-level rule doesn't touch .title, so !important ensures no bleed */
    .header .title { font-size: 11pt; font-weight: normal; margin: 0 !important; line-height: 1.3 !important; color: #000; }
    /* Compact line-height prevents extra vertical space when contact wraps */
    .header-contact { font-size: 10.5pt; text-align: center; line-height: 1.3; margin-top: 3px; }
    .header-address { font-size: 10.5pt; text-align: center; line-height: 1.3; margin-top: 1px; }
    .header-address:empty { display: none; }
    .header-contact svg { display: none !important; }
    .ci { display: inline; }
    .ci:empty { display: none; }
    /* Non-breaking spaces so the separator never collapses in the browser */
    .ci:not(:empty) ~ .ci:not(:empty)::before { content: "\u00A0\u00A0\u00A0\u00A0"; }

    /* ── SECTIONS ────────────────────────────────────────────────────────── */
    /* Use section[data-section] (specificity 0,1,1) to beat the frontend
       preview override "section { margin: 0 0 12px }" (specificity 0,0,1).
       Top margin = gap BEFORE each section heading (i.e. after previous content).
       No bottom margin — the *next* section's top margin owns that gap. */
    section[data-section] {
      margin-top: 14pt !important;
      margin-bottom: 0 !important;
    }
    /* Smaller gap after the header before the first section */
    section[data-section]:first-of-type {
      margin-top: 8pt !important;
    }

    /* ── SECTION HEADINGS ────────────────────────────────────────────────── */
    /* section[data-section] > h2 (specificity 0,1,2) beats the preview
       override "[data-section] > h2 { font-size: 13pt !important }" (0,1,1). */
    section[data-section] > h2 {
      font-size: 12pt !important;
      font-weight: bold !important;
      color: #000 !important;
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      border-bottom: 1pt solid #333;
      line-height: 1.15 !important;
    }
    /* Gap between the border and the first element of section content */
    section[data-section] > h2 + * {
      margin-top: 7pt !important;
    }

    /* ── SUMMARY ─────────────────────────────────────────────────────────── */
    /* text-align: left — override only resets text-align on inline elements (spans/p),
       not on the .summary div itself. Using left instead of justify prevents
       the wide inter-word gaps that appear with justify in the preview. */
    .summary { font-size: 11pt; line-height: 1.5; text-align: left; }

    /* ── SKILLS ──────────────────────────────────────────────────────────── */
    /* High specificity (.skills-container + class = 0,2,0) beats override. */
    .skills-container .skill-category-group { margin-bottom: 0 !important; }
    .skills-container .skill-category-inline {
      display: block;
      font-size: 11pt;
      line-height: 1.4 !important;
      margin: 0 !important;
      padding: 0 !important;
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
    .experience-header { grid-area: exphead; display: block !important; font-weight: bold; font-size: 11pt; }
    .experience-header strong { font-weight: bold; font-size: 11pt; color: #000 !important; }
    /* .experience-header .company (0,2,0) beats override ".company { color: #555 !important }" (0,1,0) */
    .experience-header .company { display: inline !important; font-weight: bold; font-size: 11pt !important; color: #000 !important; }
    .experience-header .company::before { content: " | "; }
    .experience-dates { grid-area: expdates; font-size: 11pt; font-style: italic; font-weight: normal; white-space: nowrap; text-align: right; color: #000 !important; }
    /* margin-top: 0 !important defeats override ".experience-description { margin-top: 4px }" */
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
    /* Base rule: (0,1,1) without !important — override's .education-header strong (0,1,1) + !important wins */
    .education-header strong { font-weight: normal; font-style: italic; font-size: 11pt; color: #000 !important; }
    /* Override fix: (0,2,1) + !important beats override's (0,1,1) + !important */
    .education-item .education-header strong { font-weight: normal !important; font-style: italic !important; font-size: 11pt !important; color: #000 !important; }
    .education-header .field { font-style: italic; color: #000 !important; }
    .education-header .field::before { content: ", "; }
    .education-gpa { grid-area: edugpa; font-style: italic; font-size: 10.5pt; text-align: right; white-space: nowrap; color: #000 !important; }
    .education-dates { grid-area: edudates; font-style: italic; font-size: 11pt; text-align: right; white-space: nowrap; color: #000 !important; }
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
    .project-dates { grid-area: projdates; font-size: 11pt; font-style: italic; white-space: nowrap; text-align: right; }
    .project-description { grid-area: projdesc; font-size: 11pt; margin-top: 0 !important; }
    .project-link { color: #000; font-size: 10.5pt; text-decoration: none; }

    /* ── CERTIFICATIONS ──────────────────────────────────────────────────── */
    /* The preview override forces:
         ".certification-item *   { font-weight: 400 !important }" (0,1,1)
         ".certification-header strong { font-weight: 400 !important }" (0,2,1)
       Our ".certification-item .certification-header strong" has specificity
       (0,3,1) so !important wins. */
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
    /* Same specificity fix: (0,3,1) beats override's (0,1,1) and (0,2,1). */
    .publication-item { margin-bottom: 3pt !important; page-break-inside: avoid; }
    .publication-item .publication-header strong {
      font-weight: bold !important;
      font-style: italic !important;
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
</html>`.trim();

export class FixTemplate3HeaderSpacingSummaryEducation1830000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Template 3 (Full Stack Portfolio): v4 — compact header, left-align summary, education non-bold...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.warn('Template "Full Stack Portfolio" (type_id=1) not found — skipping.');
            return;
        }

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1 WHERE template_name = 'Full Stack Portfolio' AND template_type_id = 1`,
            [NEW_HTML],
        );

        console.log('Template 3 updated successfully.');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        console.log('FixTemplate3HeaderSpacingSummaryEducation1830000000000 down — no revert implemented.');
    }
}
