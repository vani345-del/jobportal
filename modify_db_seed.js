const fs = require('fs');
let content = fs.readFileSync('backend/src/db/seed-resume-templates.ts', 'utf8');

const t5 = `
    // ---------------------------------------------------------
    // Template 5: Charlotte
    // Section Order: Summary, Experience, Education, Skills, Projects, Certifications, Publications
    // ---------------------------------------------------------
    const template5HTML = \`<!DOCTYPE html>
<html>
<head>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Source+Serif+4:ital,wght@0,300;0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet" />
  <style>
    /* ─── Reset ────────────────────────────────────────────────────── */
    body.t169 *, body.t169 *::before, body.t169 *::after,
    .t169 *, .t169 *::before, .t169 *::after {
      box-sizing: border-box; margin: 0; padding: 0;
    }

    body.t169, .t169 {
      --text: #1a1a1a;
      --muted: #444;
      --rule: #888;
      --font-body: 'Source Serif 4', serif;
      --font-head: 'Playfair Display', serif;
      --page-w: 210mm;
      --pad-x: 16mm;
      --pad-y: 13mm;
      background: #fff;
      font-family: var(--font-body) !important;
      color: var(--text) !important;
      font-size: 9pt !important;
      line-height: 1.45 !important;
      width: var(--page-w);
      max-width: var(--page-w);
      padding: var(--pad-y) var(--pad-x);
      margin: 0 auto;
    }

    /* ─── Header ───────────────────────────────────────────────────── */
    .t169 .r-header { margin-bottom: 8px; }
    .t169 .r-name-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 10px; }
    .t169 .r-name { font-family: var(--font-head); font-size: 22pt; font-weight: 700; color: var(--text); line-height: 1.1; }
    .t169 .r-title { font-family: var(--font-body); font-size: 11pt; font-weight: 400; color: var(--text); }
    .t169 .r-contact { font-size: 8.2pt; color: var(--muted); margin-top: 3px; display: flex; flex-wrap: wrap; gap: 0 4px; }
    .t169 .ci { display: inline; }
    .t169 .ci:empty { display: none; }
    .t169 .ci:not(:empty) ~ .ci:not(:empty)::before { content: " | "; color: #aaa; white-space: pre; }
    .t169 .r-contact svg { display: none !important; }

    /* ─── Section ──────────────────────────────────────────────────── */
    .t169 section, .t169 .r-section { margin-top: 8px !important; margin-bottom: 0 !important; }
    .t169 h2, .t169 .r-section-title {
      font-family: var(--font-head) !important; font-size: 11pt !important; font-weight: 700 !important; color: var(--text) !important;
      border-bottom: 1px solid var(--rule) !important; padding-bottom: 2px !important; margin: 0 0 5px 0 !important;
      text-transform: none !important; letter-spacing: normal !important;
      display: block !important; line-height: 1.45 !important;
    }

    /* ─── Summary ──────────────────────────────────────────────────── */
    .t169 .r-summary { font-size: 8.7pt; }

    /* ─── Experience ───────────────────────────────────────────────── */
    .t169 .r-exp-item {
      display: grid !important; grid-template-columns: 1fr auto !important; grid-template-rows: auto auto !important;
      gap: 0 12px !important; margin-bottom: 6px !important; page-break-inside: avoid;
    }
    .t169 .r-exp-header { grid-column: 1 !important; display: block !important; font-size: 8.9pt !important; line-height: 1.3 !important; }
    .t169 .r-exp-role { font-weight: 700 !important; font-size: 8.9pt !important; color: var(--text) !important; }
    .t169 .r-exp-company { font-style: italic !important; font-weight: 400 !important; font-size: 8.9pt !important; color: var(--text) !important; display: inline !important; }
    .t169 .r-exp-bullets { grid-column: 1 !important; margin-top: 2px !important; font-size: 8.5pt !important; padding-left: 0 !important; list-style: none !important; }
    .t169 .r-exp-bullets li { font-size: 8.5pt !important; padding-left: 10px !important; position: relative !important; margin-bottom: 1.5px !important; line-height: 1.45 !important; }
    .t169 .r-exp-bullets li::before { content: "•" !important; position: absolute !important; left: 0 !important; font-size: 8.5pt !important; color: var(--text) !important; }
    .t169 .r-exp-right {
      grid-column: 2 !important; grid-row: 1 / 3 !important; text-align: right !important; white-space: nowrap !important;
      font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important;
      padding-top: 1px !important; line-height: 1.5 !important; display: block !important;
    }

    /* ─── Education ────────────────────────────────────────────────── */
    .t169 .r-edu-item {
      display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid;
    }
    .t169 .r-edu-left { grid-column: 1 !important; display: inline !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t169 .r-edu-degree { font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; font-style: normal !important; }
    .t169 .r-edu-school { font-size: 8.9pt !important; font-style: italic !important; font-weight: 400 !important; color: var(--text) !important; display: inline !important; }
    .t169 .r-edu-right {
      grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important;
      color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important;
    }

    /* ─── Skills ───────────────────────────────────────────────────── */
    .t169 .skills-container { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px 8px; }
    .t169 .skill-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; }
    .t169 .skill-item::before { content: "•"; flex-shrink: 0; }

    /* ─── Projects ─────────────────────────────────────────────────── */
    .t169 .project-item { display: grid !important; grid-template-columns: 1fr auto !important; gap: 0 12px !important; margin-bottom: 5px !important; page-break-inside: avoid; }
    .t169 .project-header { grid-column: 1 !important; font-size: 8.9pt !important; font-weight: 700 !important; color: var(--text) !important; }
    .t169 .project-dates { grid-column: 2 !important; text-align: right !important; white-space: nowrap !important; font-size: 8.2pt !important; color: var(--muted) !important; font-weight: 400 !important; font-style: normal !important; line-height: 1.5 !important; }
    .t169 .project-description { grid-column: 1 !important; grid-column-end: 3 !important; font-size: 8.5pt !important; margin-top: 2px !important; }
    .t169 .project-link { display: none !important; }

    /* ─── Certifications ───────────────────────────────────────────── */
    .t169 .cert-item { font-size: 8.5pt !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; page-break-inside: avoid; margin-bottom: 0 !important; }
    .t169 .cert-item::before { content: "•"; flex-shrink: 0; }
    .t169 .r-cert-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px 8px; }

    /* ─── Publications ─────────────────────────────────────────────── */
    .t169 .publication-item { font-size: 8.5pt !important; display: flex; align-items: flex-start; gap: 5px; margin-bottom: 3px !important; page-break-inside: avoid; }
    .t169 .publication-item::before { content: "•"; flex-shrink: 0; }
    .t169 .publication-header strong { font-weight: normal !important; font-size: 8.5pt !important; }
    .t169 .publication-publisher, .t169 .publication-date, .t169 .publication-link, .t169 .publication-description { display: none !important; }

    /* ─── Print ────────────────────────────────────────────────────── */
    @media print {
      body.t169, .t169 { padding: var(--pad-y) var(--pad-x) !important; }
    }
  </style>
</head>
<body class="t169">
  <div class="r-header">
    <div class="r-name-row">
      <div class="r-name">{{full_name}}</div>
      <div class="r-title">{{headline}}</div>
    </div>
    <div class="r-contact">
      <span class="ci">{{email}}</span><span class="ci">{{phone}}</span><span class="ci">{{linkedin}}</span><span class="ci">{{github}}</span><span class="ci">{{website}}</span><span class="ci">{{address}}</span>
    </div>
  </div>
  <section data-section="summary">
    <h2>Summary</h2>
    <div class="r-summary">{{summary}}</div>
  </section>
  <section data-section="experiences">
    <h2>Professional Experience</h2>
    {{experiences}}
  </section>
  <section data-section="educations">
    <h2>Education</h2>
    {{educations}}
  </section>
  <section data-section="skills">
    <h2>Skills</h2>
    <div class="skills-container">
      {{skills}}
    </div>
  </section>
  <section data-section="projects">
    <h2>Projects</h2>
    {{projects}}
  </section>
  <section data-section="certifications">
    <h2>Certifications</h2>
    <div class="r-cert-grid">
      {{certifications}}
    </div>
  </section>
  <section data-section="publications">
    <h2>Publications</h2>
    {{publications}}
  </section>
</body>
</html>\`.trim();
`;

content = content.replace('const templates = [', t5 + '\n    const templates = [');

const insertion = `
    const templateCharlotteName = 'Charlotte';
    const charlotteExisting = await queryRunner.query(\`SELECT id FROM md.templates WHERE template_name = $1 LIMIT 1\`, [templateCharlotteName]);
    if (!charlotteExisting || charlotteExisting.length === 0) {
      console.log(\`  Inserting new template: \${templateCharlotteName}\`);
      await queryRunner.query(
        \`INSERT INTO md.templates (template_name, description, html_code, template_type, template_type_id, created_on) VALUES ($1, $2, $3, $4, 1, NOW())\`,
        [
          templateCharlotteName,
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
        ]
      );
    } else {
      console.log(\`  Template '\${templateCharlotteName}' exists — updating HTML and metadata.\`);
      await queryRunner.query(
        \`UPDATE md.templates SET description = $1, html_code = $2, template_type = $3, updated_on = NOW() WHERE template_name = $4\`,
        [
          'A modern, sophisticated layout with strong typography (Playfair Display and Source Serif 4). Features subtle borders and a distinct, easily readable grid for skills and certifications.',
          template5HTML,
          'modern',
          templateCharlotteName,
        ]
      );
    }
`;

content = content.replace("console.log('✅ Successfully seeded resume templates');", insertion + "\n    console.log('✅ Successfully seeded resume templates');");

fs.writeFileSync('backend/src/db/seed-resume-templates.ts', content, 'utf8');
console.log('Script updated successfully');
