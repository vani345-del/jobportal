const fs = require('fs');
const path = require('path');

const frontendPath = path.join(__dirname, 'frontend/src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts');
const sharedRendererPath = path.join(__dirname, 'backend/src/resume-builder/services/shared-renderer.ts');
const downloadServicePath = path.join(__dirname, 'backend/src/resume-builder/services/download.service.ts');

function addSyncCss(content) {
    const override = `
            /* Sync Preview & PDF Layout */
            body.t165 {
                padding: 30px 45px !important;
            }
`;
    // Insert just after body.t165 {
    if (content.includes('body.t165 .experience-item {') && !content.includes('padding: 30px 45px !important;')) {
        return content.replace('body.t165 .experience-item {', override + '            body.t165 .experience-item {');
    }
    return content;
}

if (fs.existsSync(frontendPath)) {
    let content = fs.readFileSync(frontendPath, 'utf8');
    content = addSyncCss(content);
    fs.writeFileSync(frontendPath, content, 'utf8');
}

if (fs.existsSync(sharedRendererPath)) {
    let content = fs.readFileSync(sharedRendererPath, 'utf8');
    content = addSyncCss(content);
    fs.writeFileSync(sharedRendererPath, content, 'utf8');
}

if (fs.existsSync(downloadServicePath)) {
    let content = fs.readFileSync(downloadServicePath, 'utf8');
    
    // Replace the pdfMargins we just set with exact MM equivalents of 30px top/bottom, 45px left/right
    // 30px = 7.94mm
    // 45px = 11.9mm
    
    const oldPdfMargins = `const pdfMargins = isT165
                    ? { top: '15mm', right: '20mm', bottom: '15mm', left: '20mm' }`;
    const newPdfMargins = `const pdfMargins = isT165
                    ? { top: '7.94mm', right: '11.9mm', bottom: '7.94mm', left: '11.9mm' }`;
    content = content.replace(oldPdfMargins, newPdfMargins);
    
    const oldPagePdfMargins = `margin: isT165
                    ? { top: '15mm', right: '20mm', bottom: '15mm', left: '20mm' }`;
    const newPagePdfMargins = `margin: isT165
                    ? { top: '7.94mm', right: '11.9mm', bottom: '7.94mm', left: '11.9mm' }`;
    content = content.replace(oldPagePdfMargins, newPagePdfMargins);

    fs.writeFileSync(downloadServicePath, content, 'utf8');
}

console.log('Sync applied');
