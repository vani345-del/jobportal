import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTemplate201GaramondClassic1851000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Adding Template 201 – Garamond Classic...');

        // All resume templates use template_type_id = 1 (same as Classic Enterprise, Modern US Tech, etc.)
        const templateTypeId = 1;

        // Skip if template already exists
        const existing = await queryRunner.query(
            `SELECT id FROM md.templates WHERE custom_tag = 't201' LIMIT 1`,
        );
        if (existing && existing.length > 0) {
            console.log('Template t201 already exists, skipping.');
            return;
        }

        // ── 3. Build the template HTML ────────────────────────────────────────────────────
        const templateHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Source+Sans+3:wght@300;400;600;700&display=swap" rel="stylesheet" />
<style>
/* ── Reset ────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

/* ── Base (scoped to .t201 / body.t201) ──────────────── */
body.t201 {
  font-family: 'Source Sans 3', sans-serif;
  font-size: 9.2pt;
  line-height: 1.45;
  color: #1c1c1c;
  background: #fff;
  width: 794px;
  max-width: 794px;
  margin: 0 auto;
  padding: 53px 68px 53px 68px; /* 14mm top/bottom, 18mm left/right at 96dpi */
}

/* ── Header ──────────────────────────────────────────── */
.t201 .r-header {
  text-align: center;
  margin-bottom: 10px;
}
.t201 .r-name {
  font-family: 'EB Garamond', serif;
  font-size: 28pt;
  font-weight: 700;
  color: #1a3a5c;
  letter-spacing: .5px;
  line-height: 1.1;
}
.t201 .r-title {
  font-family: 'EB Garamond', serif;
  font-size: 13pt;
  font-style: italic;
  color: #444;
  margin-top: 2px;
}
.t201 .r-contact {
  font-size: 8.4pt;
  color: #444;
  margin-top: 5px;
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0 6px;
}
.t201 .r-contact span { white-space: nowrap; }
.t201 .r-contact .sep { color: #aaa; }

/* ── Section wrapper ─────────────────────────────────── */
.t201 .r-section { margin-top: 9px; }
.t201 .r-section-title {
  font-size: 9pt;
  font-weight: 700;
  letter-spacing: .6px;
  text-transform: uppercase;
  color: #1a3a5c;
  border-bottom: 1.5px solid #1a3a5c;
  padding-bottom: 2px;
  margin-bottom: 6px;
}

/* ── Summary ─────────────────────────────────────────── */
.t201 .r-summary { font-size: 8.8pt; color: #1c1c1c; }

/* ── Experience ──────────────────────────────────────── */
.t201 .experience-item { margin-bottom: 7px; page-break-inside: avoid; }
.t201 .r-exp-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 8px;
  font-size: 8.8pt;
}
.t201 .r-exp-left { font-size: 8.8pt; flex: 1; min-width: 0; }
.t201 .r-exp-company { font-weight: 700; }
.t201 .r-exp-role    { font-style: italic; color: #444; }
.t201 .r-exp-right {
  font-size: 8.4pt;
  color: #444;
  white-space: nowrap;
  text-align: right;
  flex-shrink: 0;
}
.t201 .experience-description {
  font-size: 8.6pt;
  margin-top: 3px;
  line-height: 1.4;
}
.t201 .experience-description ul {
  margin: 3px 0 0 0;
  padding-left: 14px;
  list-style: disc;
}
.t201 .experience-description li { font-size: 8.6pt; margin-bottom: 2px; }

/* ── Education ───────────────────────────────────────── */
.t201 .education-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px 8px;
  margin-bottom: 3px;
  page-break-inside: avoid;
  font-size: 8.8pt;
}
.t201 .r-edu-left { font-size: 8.8pt; flex: 1; min-width: 0; }
.t201 .r-edu-degree { font-weight: 700; }
.t201 .r-edu-school { font-style: italic; color: #444; }
.t201 .education-dates {
  font-size: 8.4pt;
  color: #444;
  white-space: nowrap;
  text-align: right;
  flex-shrink: 0;
}

/* ── Skills (4-column bullet grid) ──────────────────── */
.t201 .r-skills-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px 8px;
}
.t201 .r-skills-grid .skill-item {
  font-size: 8.6pt;
  display: flex;
  align-items: flex-start;
  gap: 5px;
}
.t201 .r-skills-grid .skill-item::before {
  content: "•";
  color: #1a3a5c;
  flex-shrink: 0;
}

/* ── Certifications (4-column bullet grid) ───────────── */
.t201 .r-cert-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px 8px;
}
.t201 .r-cert-grid .cert-item {
  font-size: 8.6pt;
  display: flex;
  align-items: flex-start;
  gap: 5px;
}
.t201 .r-cert-grid .cert-item::before {
  content: "•";
  color: #1a3a5c;
  flex-shrink: 0;
}

/* ── Publications ────────────────────────────────────── */
.t201 .publication-item { margin-bottom: 4px; page-break-inside: avoid; }
.t201 .publication-header { display: block; }
.t201 .publication-header strong { font-size: 8.8pt; font-weight: 700; }
.t201 .publication-publisher,
.t201 .publication-date { font-size: 8.4pt; color: #444; }
.t201 .publication-link { font-size: 8.4pt; color: #1a3a5c; text-decoration: none; }
.t201 .publication-description { font-size: 8.4pt; margin-top: 2px; }

/* ── Print ───────────────────────────────────────────── */
@media print {
  body.t201 {
    margin: 0;
    width: 210mm;
    max-width: 210mm;
    padding: 14mm 18mm;
  }
}
</style>
</head>

<body class="t201">

<!-- HEADER -->
<div class="r-header">
  <div class="r-name">{{full_name}}</div>
  <div class="r-title">{{headline}}</div>
  <div class="r-contact">
    <span>{{email}}</span>
    <span class="sep"> | </span>
    <span>{{phone}}</span>
    <span class="sep"> | </span>
    <span>{{address}}</span>
    <span class="sep"> | </span>
    <span>{{linkedin}}</span>
  </div>
</div>

<section data-section="summary">
  <div class="r-section">
    <div class="r-section-title">Summary</div>
    <div class="r-summary">{{summary}}</div>
  </div>
</section>

<section data-section="experiences">
  <div class="r-section">
    <div class="r-section-title">Professional Experience</div>
    {{experiences}}
  </div>
</section>

<section data-section="educations">
  <div class="r-section">
    <div class="r-section-title">Education</div>
    {{educations}}
  </div>
</section>

<section data-section="skills">
  <div class="r-section">
    <div class="r-section-title">Skills</div>
    <div class="r-skills-grid">{{skills}}</div>
  </div>
</section>

<section data-section="certifications">
  <div class="r-section">
    <div class="r-section-title">Certifications</div>
    <div class="r-cert-grid">{{certifications}}</div>
  </div>
</section>

<section data-section="projects">
  <div class="r-section">
    <div class="r-section-title">Projects</div>
    {{projects}}
  </div>
</section>

<section data-section="publications">
  <div class="r-section">
    <div class="r-section-title">Publications</div>
    {{publications}}
  </div>
</section>

</body>
</html>`;

        // ── 4. Insert the template row ────────────────────────────────────────────────────
        await queryRunner.query(
            `INSERT INTO md.templates
               (template_name, template_type_id, html_code, custom_tag, created_on, updated_on)
             VALUES
               ($1, $2, $3, $4, NOW(), NOW())`,
            ['Garamond Classic', templateTypeId, templateHtml, 't201'],
        );

        // Confirm insertion
        const newRow = await queryRunner.query(
            `SELECT id FROM md.templates WHERE custom_tag = 't201' LIMIT 1`,
        );
        if (newRow && newRow.length > 0) {
            console.log(`Template 201 "Garamond Classic" inserted with id=${newRow[0].id}`);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM md.templates WHERE custom_tag = 't201'`,
        );
        console.log('Removed template t201 (Garamond Classic).');
    }
}
