const fs = require('fs');
const path = require('path');

const downloadServicePath = path.join(__dirname, 'backend/src/resume-builder/services/download.service.ts');

if (fs.existsSync(downloadServicePath)) {
    let content = fs.readFileSync(downloadServicePath, 'utf8');

    // 1. PDF Margins for T165
    // Change pageMargin = isT165 ? '0mm' : '10mm' to '0mm' so @page has no margin (we use Puppeteer margin)
    content = content.replace(/const pageMargin = isT165 \? '0mm' : '10mm';/g, "const pageMargin = isT165 ? '0mm' : '10mm';");
    
    // Change pdfMargins for T165 to have top/bottom 15mm and right/left 20mm
    const oldPdfMargins = `const pdfMargins = isT165
                    ? { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' }`;
    const newPdfMargins = `const pdfMargins = isT165
                    ? { top: '15mm', right: '20mm', bottom: '15mm', left: '20mm' }`;
    content = content.replace(oldPdfMargins, newPdfMargins);
    
    const oldPagePdfMargins = `margin: isT165
                    ? { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' }`;
    const newPagePdfMargins = `margin: isT165
                    ? { top: '15mm', right: '20mm', bottom: '15mm', left: '20mm' }`;
    content = content.replace(oldPagePdfMargins, newPagePdfMargins);

    // 2. Neutralize body padding in PDF only CSS
    const oldPdfOnlyCss = `const pdfOnlyCss = !isDocx ? \`
            \${baseParityCss}`;
    const newPdfOnlyCss = `const pdfOnlyCss = !isDocx ? \`
            \${baseParityCss}
            @media print {
                body.t165 {
                    padding: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                }
            }`;
    if (!content.includes('padding: 0 !important;')) {
        content = content.replace(oldPdfOnlyCss, newPdfOnlyCss);
    }

    // 3. Border Thickness
    content = content.replace(/border-bottom-width: 1\.2px !important;/g, 'border-bottom-width: 2px !important;');
    content = content.replace(/const sectionRuleBorder = isT165 \? '1\.2px solid #000' : '1px solid #333';/g, "const sectionRuleBorder = isT165 ? '2px solid #000' : '1px solid #333';");

    // 4. Certifications normal weight
    // Find baseParityCss where it adds font-weight: 700 to certifications and publications
    const oldBaseParityCert = `.certification-header strong,
            .publication-header strong {
                font-weight: 700 !important;
            }`;
    const newBaseParityCert = `body:not(.t165) .certification-header strong,
            body:not(.t165) .publication-header strong {
                font-weight: 700 !important;
            }
            body.t165 .certification-header strong,
            body.t165 .publication-header strong {
                font-weight: 400 !important;
            }`;
    content = content.replace(oldBaseParityCert, newBaseParityCert);

    fs.writeFileSync(downloadServicePath, content, 'utf8');
    console.log('Patch applied successfully to download.service.ts');
} else {
    console.error('Could not find download.service.ts');
}
