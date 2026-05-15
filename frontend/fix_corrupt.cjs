const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts');
let code = fs.readFileSync(filePath, 'utf8');

// The broken pattern: buildPlaceholderMap call runs directly into the styleRegex while loop
// with no closing } for the else block and no previewStyles definition.
const BROKEN = `            placeholderMap = buildPlaceholderMap(content, templateHtml, noIcons, templateType);\n        while ((match = styleRegex.exec(rendered)) !== null) {\r\n            templateStyles.push(match[0]);\r\n        }\r\n        // Remove template styles from document temporarily\r\n        rendered = rendered.replace(styleRegex, '');`;

const FIXED = `            placeholderMap = buildPlaceholderMap(content, templateHtml, noIcons, templateType);
        }

        // Inject preview styles — templateType is passed so detection of t201/t202 is reliable
        // (the body class hasn't been injected yet at this stage)
        const previewStyles = getPreviewStyles(selectedFont, templateHtml, templateType);

        // Extract template's own <style> blocks so they can be re-injected after preview styles
        const styleRegex = /<style[^>]*>([\\s\\S]*?)<\\/style>/gi;
        const templateStyles: string[] = [];
        let match;
        while ((match = styleRegex.exec(rendered)) !== null) {
            templateStyles.push(match[0]);
        }
        // Remove template styles from document temporarily
        rendered = rendered.replace(styleRegex, '');`;

if (!code.includes(BROKEN)) {
    // Try \n only (no \r\n)
    const BROKEN2 = `            placeholderMap = buildPlaceholderMap(content, templateHtml, noIcons, templateType);\n        while ((match = styleRegex.exec(rendered)) !== null) {\n            templateStyles.push(match[0]);\n        }\n        // Remove template styles from document temporarily\n        rendered = rendered.replace(styleRegex, '');`;
    if (code.includes(BROKEN2)) {
        code = code.replace(BROKEN2, FIXED.replace(/\r\n/g, '\n'));
        console.log('Fixed with \\n variant');
    } else {
        console.error('ERROR: Could not find the broken pattern!');
        // Show the area around line 1879
        const lines = code.split('\n');
        console.log('Lines 1875-1890:');
        lines.slice(1874, 1890).forEach((l, i) => console.log(`${1875+i}: ${JSON.stringify(l)}`));
        process.exit(1);
    }
} else {
    code = code.replace(BROKEN, FIXED);
    console.log('Fixed with \\r\\n variant');
}

// Also remove the old orphaned previewStyles line if it still exists anywhere
// (the one that said "pass rendered so getPreviewStyles can detect t201/t202")
code = code.replace(
    /\n\s*\/\/ Inject preview styles [^\n]*\n\s*const previewStyles = getPreviewStyles\(selectedFont, rendered(?:, templateType)?\);\n\s*\n\s*\/\/ Extract template's own/g,
    '\n        // Extract template\'s own'
);

fs.writeFileSync(filePath, code, 'utf8');
console.log('Done!');
