const fs = require('fs');
const path = require('path');

const frontendHookPath = path.join(__dirname, 'frontend/src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts');
const frontendPreviewPath = path.join(__dirname, 'frontend/src/pages/job-seeker/resume-builder/components/PreviewPanel.tsx');
const backendSharedPath = path.join(__dirname, 'backend/src/resume-builder/services/shared-renderer.ts');
const backendDownloadPath = path.join(__dirname, 'backend/src/resume-builder/services/download.service.ts');

const addOverrides = (content) => {
    const override = `
            /* Fixes for T165: No line height, no bold certs */
            body.t165, body.t165 * {
                line-height: 1.15 !important;
            }
            body.t165 .certification-header strong,
            body.t165 .certification-item strong,
            body.t165 .certification-item b {
                font-weight: 400 !important;
            }
`;
    if (content.includes('body.t165 {') && !content.includes('line-height: 1.15 !important;')) {
        return content.replace('body.t165 {', override + '            body.t165 {');
    }
    return content;
};

if (fs.existsSync(frontendHookPath)) {
    let content = fs.readFileSync(frontendHookPath, 'utf8');
    content = addOverrides(content);
    // Margins update: 45px top/bottom, 60px left/right
    content = content.replace(/padding: 30px 45px !important;/g, 'padding: 45px 60px !important;');
    fs.writeFileSync(frontendHookPath, content, 'utf8'); // Correct argument order
}

if (fs.existsSync(frontendPreviewPath)) {
    let content = fs.readFileSync(frontendPreviewPath, 'utf8');
    // Ensure PreviewPanel parity CSS has the cert normal weight just in case
    const ppOverride = `
            body.t165 .certification-header strong,
            body.t165 .certification-item strong,
            body.t165 .certification-item b {
                font-weight: 400 !important;
            }
            body.t165, body.t165 * {
                line-height: 1.15 !important;
            }
    `;
    if (!content.includes('line-height: 1.15 !important;')) {
        content = content.replace('body.t165 .project-header strong,', ppOverride + '\n    body.t165 .project-header strong,');
    }
    fs.writeFileSync(frontendPreviewPath, content, 'utf8');
}

if (fs.existsSync(backendSharedPath)) {
    let content = fs.readFileSync(backendSharedPath, 'utf8');
    content = addOverrides(content);
    content = content.replace(/padding: 30px 45px !important;/g, 'padding: 45px 60px !important;');
    fs.writeFileSync(backendSharedPath, content, 'utf8'); // Correct argument order
}

if (fs.existsSync(backendDownloadPath)) {
    let content = fs.readFileSync(backendDownloadPath, 'utf8');
    
    // Update pdfMargins
    const oldPdfMargins = `const pdfMargins = isT165
                    ? { top: '7.94mm', right: '11.9mm', bottom: '7.94mm', left: '11.9mm' }`;
    const newPdfMargins = `const pdfMargins = isT165
                    ? { top: '11.9mm', right: '16mm', bottom: '11.9mm', left: '16mm' }`;
    content = content.replace(oldPdfMargins, newPdfMargins);
    
    const oldPagePdfMargins = `margin: isT165
                    ? { top: '7.94mm', right: '11.9mm', bottom: '7.94mm', left: '11.9mm' }`;
    const newPagePdfMargins = `margin: isT165
                    ? { top: '11.9mm', right: '16mm', bottom: '11.9mm', left: '16mm' }`;
    content = content.replace(oldPagePdfMargins, newPagePdfMargins);

    fs.writeFileSync(backendDownloadPath, content, 'utf8');
}

console.log('Fixes applied correctly');
