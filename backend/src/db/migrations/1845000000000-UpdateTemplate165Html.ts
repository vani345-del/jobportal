import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateTemplate165Html1845000000000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        console.log('Updating Classic Enterprise template to t165 HTML...');

        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Classic Enterprise' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            console.log('Template "Classic Enterprise" not found, skipping');
            return;
        }

        const templateId = result[0].id;

        const templateHtml = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>

<link href="https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet"/>

<style>
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body.t165,
body.t165 * {
    font-family: 'PT Serif', Georgia, 'Times New Roman', serif !important;
}

body.t165 {
    font-size: 13px;
    line-height: 1.38;
    color: #000;
    background: #fff;
    width: 794px;
    max-width: 794px;
    padding: 20px 36px 28px 36px;
    margin: 0 auto;
}

.t165 .header {
    text-align: center;
    margin-bottom: 5px;
}

.t165 .header h1 {
    font-size: 22px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    line-height: 1.15;
    margin-bottom: 4px;
}

.t165 .headline {
    display: none !important;
}

.t165 .contact {
    font-size: 11.5px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    line-height: 1.4;
    margin-top: 2px;
}

.t165 .contact-item {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
    font-size: 11.5px;
}

.t165 .contact-item a {
    color: #000;
    text-decoration: none;
}

.t165 section {
    margin-top: 8px;
}

body.t165 h2,
.t165 h2 {
    font-size: 13px !important;
    font-weight: 700 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.3px !important;
    border-bottom: 1.5px solid #000 !important;
    padding-bottom: 0 !important;
    margin: 0 0 4px 0 !important;
    line-height: 1.2 !important;
}

.t165 .summary {
    font-size: 13px;
    line-height: 1.4;
    text-align: justify;
}

.t165 .education-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
        "eduhead eduloc"
        "eduinst edugpa"
        "edudates edudates"
        "edudesc edudesc";
    column-gap: 12px;
    margin-bottom: 5px;
    page-break-inside: avoid;
}

.t165 .education-header {
    grid-area: eduhead;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
    display: block;
}

.t165 .education-header strong {
    font-weight: 700;
    font-size: 13px;
}

.t165 .education-header .field {
    font-style: italic;
    font-weight: 400;
}

.t165 .education-header .field::before {
    content: ", ";
}

.t165 .education-location {
    grid-area: eduloc;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
}

.t165 .institution {
    grid-area: eduinst;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    display: block;
    border-left: none !important;
    padding-left: 0 !important;
    margin-left: 0 !important;
}

.t165 .education-gpa {
    grid-area: edugpa;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
}

.t165 .education-dates {
    grid-area: edudates;
    font-size: 12px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    color: #333;
}

.t165 .education-description {
    grid-area: edudesc;
    font-size: 13px;
    margin-top: 2px;
}

body.t165 .skills-grid,
.t165 .skills-grid {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    column-gap: 42px !important;
    row-gap: 8px !important;
    margin-top: 2px !important;
}

body.t165 .skill-category-group,
.t165 .skill-category-group {
    margin-bottom: 0 !important;
    break-inside: avoid !important;
}

body.t165 .skill-category-inline,
.t165 .skill-category-inline {
    display: grid !important;
    grid-template-columns: auto 1fr !important;
    align-items: center !important;
    column-gap: 8px !important;
    margin-bottom: 2px !important;
}

body.t165 .skill-category-inline strong,
.t165 .skill-category-inline strong {
    font-size: 13px !important;
    font-weight: 700 !important;
    line-height: 1 !important;
    white-space: nowrap !important;
}

body.t165 .skill-bar-container,
.t165 .skill-bar-container {
    width: 100% !important;
    height: 5px !important;
    background: #d8d8d8 !important;
    border-radius: 20px !important;
    overflow: hidden !important;
    position: relative !important;
    margin-top: 1px !important;
}

body.t165 .skill-bar-fill,
.t165 .skill-bar-fill {
    height: 100% !important;
    background: #000 !important;
    border-radius: 20px !important;
}

body.t165 .skill-list,
.t165 .skill-list {
    display: block !important;
    width: 100% !important;
    font-size: 13px !important;
    line-height: 1.3 !important;
    margin: 0 !important;
    padding: 0 !important;
    text-align: left !important;
}

body.t165 .skill-list *,
.t165 .skill-list * {
    margin: 0 !important;
    padding: 0 !important;
}

body.t165 .skill-list ul,
body.t165 .skill-list ol,
body.t165 .skill-list li,
.t165 .skill-list ul,
.t165 .skill-list ol,
.t165 .skill-list li {
    margin: 0 !important;
    padding: 0 !important;
    list-style: none !important;
}

body.t165 .skill-tag,
.t165 .skill-tag {
    display: none !important;
}

body.t165 .skill-item,
.t165 .skill-item {
    display: block !important;
}

.t165 .experience-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
        "job dates"
        "company location"
        "desc desc";
    column-gap: 15px;
    row-gap: 0;
    margin-bottom: 8px;
    page-break-inside: avoid;
}

.t165 .experience-item:last-child {
    margin-bottom: 0;
}

.t165 .experience-header {
    grid-area: job;
}

.t165 .experience-header strong {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
}

.t165 .company {
    grid-area: company;
    display: block !important;
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.38;
    border-left: none !important;
    padding-left: 0 !important;
    margin-left: 0 !important;
}

.t165 .experience-dates {
    grid-area: dates;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
    position: static !important;
}

.t165 .experience-location {
    grid-area: location;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    align-self: start;
}

.t165 .experience-description {
    grid-area: desc;
    font-size: 13px;
    margin-top: 3px;
}

.t165 .project-item {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
        "project dates"
        "desc desc";
    column-gap: 15px;
    row-gap: 0;
    margin-bottom: 8px;
    page-break-inside: avoid;
}

.t165 .project-item:last-child {
    margin-bottom: 0;
}

.t165 .project-header {
    grid-area: project;
}

.t165 .project-header strong {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.38;
}

.t165 .project-dates {
    grid-area: dates;
    font-size: 13px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
    line-height: 1.38;
    position: static !important;
}

.t165 .project-description {
    grid-area: desc;
    font-size: 13px;
    margin-top: 3px;
}

.t165 .certification-item {
    position: relative;
    margin-bottom: 3px;
    page-break-inside: avoid;
    display: list-item;
    list-style-type: disc;
    margin-left: 16px;
    padding-left: 0;
}

.t165 .certification-description {
    font-size: 13px;
    margin-top: 3px;
}

.t165 .certification-header strong {
    font-size: 13px;
    font-weight: 400;
}

.t165 .certification-issuer {
    font-size: 13px;
    font-style: italic;
    margin-left: 5px;
    border-left: none;
    padding-left: 0;
}

.t165 .certification-dates {
    position: absolute;
    right: 0;
    top: 0;
    font-size: 13px;
    font-weight: 400;
}

.t165 .publication-item {
    margin-bottom: 4px;
}

.t165 .publication-header strong {
    font-size: 13px;
    font-style: italic;
    font-weight: 400;
}

.t165 .publication-publisher,
.t165 .publication-date,
.t165 .publication-link,
.t165 .publication-description {
    font-size: 13px;
    line-height: 1.38;
}

.t165 ul {
    margin: 2px 0 0 0;
    padding-left: 16px;
}

.t165 li {
    font-size: 13px;
    line-height: 1.4;
    margin-bottom: 2px;
    text-align: justify;
}

@media (max-width: 700px) {
    body.t165 .skills-grid,
    .t165 .skills-grid {
        grid-template-columns: 1fr !important;
    }
}

@media print {
    body.t165 {
        padding: 15mm 18mm 18mm 18mm;
        width: 210mm;
        max-width: 210mm;
    }
}

</style>
</head>

<body class="t165">

<div class="header">
    <h1>{{full_name}}</h1>
    <div class="headline"></div>
    <div class="contact">
        <span class="contact-item">{{email}}</span>
        <span class="contact-item">{{phone}}</span>
        <span class="contact-item">{{linkedin}}</span>
        <span class="contact-item">{{github}}</span>
        <span class="contact-item">{{website}}</span>
        <span class="contact-item">{{address}}</span>
    </div>
</div>

<section data-section="summary">
    <h2>PROFILE</h2>
    <div class="summary">{{summary}}</div>
</section>

<section data-section="educations">
    <h2>EDUCATION</h2>
    {{educations}}
</section>

<section data-section="skills">
    <h2>SKILLS</h2>
    <div class="skills-grid">
        {{skills}}
    </div>
</section>

<section data-section="experiences">
    <h2>PROFESSIONAL EXPERIENCE</h2>
    {{experiences}}
</section>

<section data-section="projects">
    <h2>PROJECTS</h2>
    {{projects}}
</section>

<section data-section="certifications">
    <h2>CERTIFICATIONS</h2>
    {{certifications}}
</section>

<section data-section="publications">
    <h2>PUBLICATIONS</h2>
    {{publications}}
</section>

</body>
</html>
        `.trim();

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, custom_tag = $2, updated_on = NOW() WHERE id = $3`,
            [templateHtml, 't165', templateId],
        );

        console.log(`Template Classic Enterprise (id=${templateId}) updated to t165 HTML`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const result = await queryRunner.query(
            `SELECT id FROM md.templates WHERE template_name = 'Classic Enterprise' AND template_type_id = 1`,
        );

        if (!result || result.length === 0) {
            return;
        }

        const templateId = result[0].id;

        const templateHtml = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Times New Roman', Times, serif; font-size: 11px; line-height: 1.3; color: #000; margin: 0; padding: 24px 32px; max-width: 800px; }
    .header { text-align: center; margin-bottom: 12px; }
    .header h1 { font-size: 24px; text-transform: uppercase; font-weight: bold; margin: 0; letter-spacing: 1px; }
    .contact { font-size: 10px; margin-top: 4px; display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
    section { margin-top: 12px; }
    h2 { font-size: 12px; font-weight: bold; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; margin: 0 0 8px 0; }
    .summary { text-align: justify; margin-bottom: 8px; }

    .experience-item, .education-item, .project-item, .certification-item, .publication-item { margin-bottom: 10px; page-break-inside: avoid; }

    .experience-header, .education-header, .project-header, .certification-header, .publication-header { display: block; }
    .experience-header strong, .education-header strong, .project-header strong, .certification-header strong, .publication-header strong { font-size: 12px; color: #000; }

    .company, .institution, .certification-issuer, .publication-publisher { font-size: 11px; font-style: italic; display: inline; border-left: 1px solid #000; padding-left: 6px; margin-left: 6px; font-weight: normal; }

    .experience-dates, .education-dates, .project-dates, .certification-dates, .publication-date { float: right; font-size: 10px; font-weight: bold; margin-top: -14px; }

    .experience-description, .education-description, .project-description, .publication-description { font-size: 10.5px; margin-top: 4px; }
    .publication-link { color: #0066cc; text-decoration: none; font-size: 10px; }
    ul { margin: 2px 0; padding-left: 16px; }
    li { margin-bottom: 2px; }

    .skills-container { line-height: 1.6; }
    .skill-tag { display: inline-block; padding: 2px 6px; background: #f0f0f0; border-radius: 4px; margin: 2px; font-size: 10px; }
    .skill-category-group { margin-bottom: 4px; }
    .skill-category-inline { display: block; font-size: 10.5px; line-height: 1.6; }
    .skill-category-title { font-size: 11px; font-weight: bold; margin-bottom: 6px; }
    .skill-list { display: flex; flex-wrap: wrap; gap: 4px; }
    .skill-list.has-bars { display: block; }
    .skill-item { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .skill-name { font-size: 10.5px; width: 45%; }
    .skill-bar-container { background: #e5e7eb; height: 6px; width: 50%; border-radius: 3px; overflow: hidden; }
    .skill-bar-fill { background: #555; height: 100%; border-radius: 3px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>{{full_name}}</h1>
    <div class="contact">
      {{email}} | {{phone}} | {{linkedin}} | {{address}}
    </div>
  </div>

  <section data-section="summary">
    <h2>SUMMARY</h2>
    <div class="summary">{{summary}}</div>
  </section>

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

  <section data-section="certifications">
    <h2>CERTIFICATIONS</h2>
    {{certifications}}
  </section>

  <section data-section="publications">
    <h2>PUBLICATIONS</h2>
    {{publications}}
  </section>
</body>
</html>
        `.trim();

        await queryRunner.query(
            `UPDATE md.templates SET html_code = $1, custom_tag = NULL, updated_on = NOW() WHERE id = $2`,
            [templateHtml, templateId],
        );
    }
}
