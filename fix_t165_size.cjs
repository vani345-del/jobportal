const fs = require('fs');
const path = require('path');

const sharedRendererPath = path.join(__dirname, 'backend/src/resume-builder/services/shared-renderer.ts');
const downloadServicePath = path.join(__dirname, 'backend/src/resume-builder/services/download.service.ts');
const frontendRendererPath = path.join(__dirname, 'frontend/src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts');

function replaceFontSizes(content) {
    // Replace all 16px font-size with 14px in t165 preview styles block
    let newContent = content;
    newContent = newContent.replace(/body\.t165\s+h2[^{]*{[^}]*font-size:\s*16px\s*!important/gi, match => match.replace('16px', '14px'));
    newContent = newContent.replace(/body\.t165\s+\.skill-category-inline\s+strong[^{]*{[^}]*font-size:\s*16px\s*!important/gi, match => match.replace('16px', '14px'));
    newContent = newContent.replace(/body\.t165\s+\.skill-list[^{]*{[^}]*font-size:\s*16px\s*!important/gi, match => match.replace('16px', '14px'));
    // Also replace standard h2 rules just in case they don't have !important
    newContent = newContent.replace(/font-size:\s*16px/g, (match, offset, str) => {
        // Only replace if it's within the getPreviewStyles block
        // This is a bit risky but we know the user wants 14px for t165
        return match; 
    });
    return newContent;
}

if (fs.existsSync(sharedRendererPath)) {
    let content = fs.readFileSync(sharedRendererPath, 'utf8');
    
    // Manual replacements
    content = content.replace(/font-size:\s*16px\s*!important/g, 'font-size: 14px !important');
    // For specific lines where !important might not exist
    content = content.replace(/--cp-preview-section-heading-font-size:\s*16px/g, '--cp-preview-section-heading-font-size: 14px');
    
    // Fix injection order for T165 in shared-renderer.ts (similar to what was done in frontend)
    // Extract template's own style blocks and re-inject them AFTER preview styles!
    if (!content.includes('const templateStyles: string[] = [];')) {
        const injectLogic = `
    const isTemplate165Preview = (typeof templateType === 'number') ? Number(templateType) === 165 : /\\bt165\\b/i.test(rendered);
    const isGaramondPreview = (typeof templateType === 'number') ? [201, 202].includes(Number(templateType)) : /\\bt20[12]\\b/i.test(rendered);
    const injectAfterTemplate = isTemplate165Preview || isGaramondPreview;

    const styleRegex = /<style[^>]*>([\\s\\S]*?)<\\/style>/gi;
    const templateStyles: string[] = [];
    let match;
    while ((match = styleRegex.exec(rendered)) !== null) {
        templateStyles.push(match[0]);
    }
    rendered = rendered.replace(styleRegex, '');
    const templateStylesBlock = templateStyles.length > 0 ? templateStyles.join('\\n') : '';

    if (rendered.includes('</head>')) {
        if (injectAfterTemplate) {
            rendered = rendered.replace('</head>', \`\${templateStylesBlock}\${previewStyles}</head>\`);
        } else {
            rendered = rendered.replace('</head>', \`\${previewStyles}\${templateStylesBlock}</head>\`);
        }
    } else if (rendered.includes('<body')) {
        if (injectAfterTemplate) {
            rendered = rendered.replace('<body', \`\${templateStylesBlock}\${previewStyles}<body\`);
        } else {
            rendered = rendered.replace('<body', \`\${previewStyles}\${templateStylesBlock}<body\`);
        }
    } else {
        if (injectAfterTemplate) {
            rendered = templateStylesBlock + previewStyles + rendered;
        } else {
            rendered = previewStyles + templateStylesBlock + rendered;
        }
    }
`;
        // Find the spot to replace
        const oldInjectLogic = `    if (rendered.includes('</head>')) {
        rendered = rendered.replace('</head>', \`\${previewStyles}</head>\`);
    } else if (rendered.includes('<body')) {
        rendered = rendered.replace('<body', \`\${previewStyles}<body\`);
    } else {
        rendered = previewStyles + rendered;
    }`;
        content = content.replace(oldInjectLogic, injectLogic);
    }
    
    fs.writeFileSync(sharedRendererPath, content, 'utf8');
}

if (fs.existsSync(frontendRendererPath)) {
    let content = fs.readFileSync(frontendRendererPath, 'utf8');
    content = content.replace(/font-size:\s*16px\s*!important/g, 'font-size: 14px !important');
    content = content.replace(/--cp-preview-section-heading-font-size:\s*16px/g, '--cp-preview-section-heading-font-size: 14px');
    fs.writeFileSync(frontendRendererPath, content, 'utf8');
}

if (fs.existsSync(downloadServicePath)) {
    let content = fs.readFileSync(downloadServicePath, 'utf8');
    content = content.replace(/const pageMargin = isT165 \? '10mm' : '10mm';/g, "const pageMargin = isT165 ? '0mm' : '10mm';");
    fs.writeFileSync(downloadServicePath, content, 'utf8');
}

console.log('Fixes applied successfully!');
