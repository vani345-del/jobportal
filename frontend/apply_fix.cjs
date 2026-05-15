const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts');
let code = fs.readFileSync(filePath, 'utf8');

// 1. Update getPreviewStyles definition
const oldDef = 'const getPreviewStyles = (selectedFont?: string): string => {';
const newDef = `const GARAMOND_FONT_URL = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Source+Sans+3:wght@300;400;600;700&display=swap';

const getPreviewStyles = (selectedFont?: string, templateHtml?: string | null, templateType?: string | number): string => {
    // Detect template 201/202 (Garamond Classic) — check numeric ID first (reliable),
    // then fall back to scanning templateHtml for class="t201" or class="t202"
    const isGaramondTemplate =
        (typeof templateType === 'number')
            ? [201, 202].includes(Number(templateType))
            : /\\bt20[12]\\b/i.test(templateHtml ?? '');`;
code = code.replace(oldDef, newDef);

// Update font logic
const oldFontLogic = `    const hasSelectedFont = selectedFont && selectedFont.trim().length > 0;
    const fontConfig = hasSelectedFont ? PREVIEW_FONT_MAP[selectedFont] : undefined;
    const fontFamily = hasSelectedFont ? (fontConfig?.family || selectedFont) : null;
    const fontImport = fontConfig?.importUrl ? \`@import url('\${fontConfig.importUrl}');\` : '';`;
const newFontLogic = `    const hasSelectedFont = selectedFont && selectedFont.trim().length > 0;
    const fontConfig = hasSelectedFont ? PREVIEW_FONT_MAP[selectedFont] : undefined;
    // For Garamond template, the template's own CSS handles fonts — don't override with selected font
    const fontFamily = (!isGaramondTemplate && hasSelectedFont) ? (fontConfig?.family || selectedFont) : null;
    // Always import Garamond fonts for template 201/202; optionally import user-selected font
    const garamondImport = isGaramondTemplate ? \`@import url('\${GARAMOND_FONT_URL}');\` : '';
    const selectedFontImport = (!isGaramondTemplate && fontConfig?.importUrl) ? \`@import url('\${fontConfig.importUrl}');\` : '';
    const fontImport = [garamondImport, selectedFontImport].filter(Boolean).join('\\n            ');`;
code = code.replace(oldFontLogic, newFontLogic);

// Update font logic \r\n variant
const oldFontLogicCR = `    const hasSelectedFont = selectedFont && selectedFont.trim().length > 0;\r\n    const fontConfig = hasSelectedFont ? PREVIEW_FONT_MAP[selectedFont] : undefined;\r\n    const fontFamily = hasSelectedFont ? (fontConfig?.family || selectedFont) : null;\r\n    const fontImport = fontConfig?.importUrl ? \`@import url('\${fontConfig.importUrl}');\` : '';`;
code = code.replace(oldFontLogicCR, newFontLogic.replace(/\n/g, '\r\n'));


// 2. Call site
code = code.replace(
    'const previewStyles = getPreviewStyles(selectedFont);',
    'const previewStyles = getPreviewStyles(selectedFont, rendered, templateType);'
);

// 3. Body class injection
const oldBodyClassGuard = 'if (typeof templateType === \'number\' && Number(templateType) === 165) {\n            if (!/\\bt165\\b/i.test(rendered)) {';
const newBodyClassGuard = `if (typeof templateType === 'number') {
            const tClass = \`t\${templateType}\`;
            const classRx = new RegExp(\`\\\\b\${tClass}\\\\b\`, 'i');
            if (!classRx.test(rendered)) {`;

code = code.replace(oldBodyClassGuard, newBodyClassGuard);
const oldBodyClassGuardCR = 'if (typeof templateType === \'number\' && Number(templateType) === 165) {\r\n            if (!/\\bt165\\b/i.test(rendered)) {';
code = code.replace(oldBodyClassGuardCR, newBodyClassGuard.replace(/\n/g, '\r\n'));

code = code.replace(
    "return `<body${attrs.replace(/class=(['\"])(.*?)\\1/, (_m, q, cls) => `class=${q}${cls} t165${q}`)}>`;",
    "return `<body${attrs.replace(/class=(['\"])(.*?)\\1/, (_m2, q, cls) => `class=${q}${cls} ${tClass}${q}`)}>`;",
);
code = code.replace(
    'return `<body class=\\"t165\\"${attrs}>`;',
    'return `<body class="${tClass}"${attrs}>`;',
);
code = code.replace(
    'rendered = rendered.replace(/<html([^>]*)>/i, `<html$1><body class=\\"t165\\">`);\n                    if (rendered.includes(\'</html>\')) {',
    'rendered = rendered.replace(/<html([^>]*)>/i, `<html$1><body class="${tClass}">`);\n                    if (rendered.includes(\'</html>\')) {',
);
code = code.replace(
    'rendered = rendered.replace(/<html([^>]*)>/i, `<html$1><body class=\\"t165\\">`);\r\n                    if (rendered.includes(\'</html>\')) {',
    'rendered = rendered.replace(/<html([^>]*)>/i, `<html$1><body class="${tClass}">`);\r\n                    if (rendered.includes(\'</html>\')) {',
);
code = code.replace(
    'rendered = `<body class=\\"t165\\">${rendered}</body>`;',
    'rendered = `<body class="${tClass}">${rendered}</body>`;',
);

// 4. isGaramondPreview
const oldT165Line = "        const isTemplate165Preview = (typeof templateType === 'number') ? Number(templateType) === 165 : /\\bt165\\b/i.test(rendered);";
const newLines = `        const isGaramondPreview = (typeof templateType === 'number')
            ? [201, 202].includes(Number(templateType))
            : /\\bt20[12]\\b/i.test(rendered);
        const isTemplate165Preview = (typeof templateType === 'number') ? Number(templateType) === 165 : /\\bt165\\b/i.test(rendered);
        const injectAfterTemplate = isTemplate165Preview || isGaramondPreview;`;
code = code.replace(oldT165Line, newLines);

// 5. Inject after template logic
code = code.replace(
    /if \(isTemplate165Preview\) \{\s*rendered = rendered\.replace\('<\/head>'/g,
    "if (injectAfterTemplate) {\n                rendered = rendered.replace('</head>'"
);
code = code.replace(
    /if \(isTemplate165Preview\) \{\s*rendered = rendered\.replace\('<body'/g,
    "if (injectAfterTemplate) {\n                rendered = rendered.replace('<body'"
);
code = code.replace(
    /if \(isTemplate165Preview\) \{\s*rendered = templateStylesBlock \+ previewStyles \+ rendered;/g,
    "if (injectAfterTemplate) {\n                rendered = templateStylesBlock + previewStyles + rendered;"
);

fs.writeFileSync(filePath, code, 'utf8');
console.log('Success');
