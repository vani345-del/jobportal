const fs = require('fs');
const sharedPath = 'src/resume-builder/services/shared-renderer.ts';
let sharedCode = fs.readFileSync(sharedPath, 'utf8');

const injectionLogic = 
    // Ensure the <body> tag has the appropriate template class
    if (typeof templateType === 'number') {
        const tClass = 't' + templateType;
        const regex = new RegExp('\\\\b' + tClass + '\\\\b', 'i');
        if (!regex.test(rendered)) {
            if (/<body[^>]*>/i.test(rendered)) {
                rendered = rendered.replace(/<body([^>]*)>/i, (_match, attrs) => {
                    if (/class\\s*=/.test(attrs)) {
                        return '<body' + attrs.replace(/class=(['"])(.*?)\\\\1/, (_m, q, cls) => 'class=' + q + cls + ' ' + tClass + q) + '>';
                    }
                    return '<body class="' + tClass + '"' + attrs + '>';
                });
            } else if (/<html[^>]*>/i.test(rendered)) {
                rendered = rendered.replace(/<html([^>]*)>/i, '<html><body class="' + tClass + '">');
                if (rendered.includes('</html>')) {
                    rendered = rendered.replace('</html>', '</body></html>');
                } else {
                    rendered = rendered + '</body>';
                }
            } else {
                rendered = '<body class="' + tClass + '">' + rendered + '</body>';
            }
        }
    }
.replace(/\\/g, '\\\\').replace(/'/g, "\\'"); // escape to insert as string

sharedCode = sharedCode.replace(
    /const previewStyles = getPreviewStyles\(font, templateHtml\);\s*if \(rendered\.includes\('<\/head>'\)\) \{/,
    'const previewStyles = getPreviewStyles(font, templateHtml);\n\n' + 
    '    // Ensure the <body> tag has the appropriate template class\n' +
    '    if (typeof templateType === \\'number\\') {\n' +
    '        const tClass = \\'t\\' + templateType;\n' +
    '        const regex = new RegExp(\\'\\\\\\\\b\\' + tClass + \\'\\\\\\\\b\\', \\'i\\');\n' +
    '        if (!regex.test(rendered)) {\n' +
    '            if (/<body[^>]*>/i.test(rendered)) {\n' +
    '                rendered = rendered.replace(/<body([^>]*)>/i, (_match, attrs) => {\n' +
    '                    if (/class\\\\s*=/.test(attrs)) {\n' +
    '                        return \\'<body\\' + attrs.replace(/class=([\\'"])(.*?)\\\\1/, (_m, q, cls) => \\'class=\\' + q + cls + \\' \\' + tClass + q) + \\'>\\';\n' +
    '                    }\n' +
    '                    return \\'<body class="\\' + tClass + \\'"\\' + attrs + \\'>\\';\n' +
    '                });\n' +
    '            } else if (/<html[^>]*>/i.test(rendered)) {\n' +
    '                rendered = rendered.replace(/<html([^>]*)>/i, \\'<html><body class="\\' + tClass + \\'">\\');\n' +
    '                if (rendered.includes(\\'</html>\\')) {\n' +
    '                    rendered = rendered.replace(\\'</html>\\', \\'</body></html>\\');\n' +
    '                } else {\n' +
    '                    rendered = rendered + \\'</body>\\';\n' +
    '                }\n' +
    '            } else {\n' +
    '                rendered = \\'<body class="\\' + tClass + \\'">\\' + rendered + \\'</body>\\';\n' +
    '            }\n' +
    '        }\n' +
    '    }\n' +
    '\n    if (rendered.includes(\\'</head>\\')) {'
);

fs.writeFileSync(sharedPath, sharedCode);
