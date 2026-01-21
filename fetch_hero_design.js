const https = require('https');

const token = 'figd_VLIw-PJ7vKT7KimeXYodflqEr2sxl0bFHAl_EzCD';
const fileKey = 'ck1YahICUyNlud1GNXemoW';
// 680-59091 -> 680:59091
const nodeId = '680:59091';

const options = {
    hostname: 'api.figma.com',
    path: `/v1/files/${fileKey}/nodes?ids=${nodeId}`,
    method: 'GET',
    headers: {
        'X-Figma-Token': token
    }
};

function processNode(node, depth = 0) {
    const indent = '  '.repeat(depth);
    let info = {
        name: node.name,
        type: node.type,
        id: node.id,
    };

    if (node.characters) info.text = node.characters;
    if (node.style) {
        info.fontFamily = node.style.fontFamily;
        info.fontWeight = node.style.fontWeight;
        info.fontSize = node.style.fontSize;
        info.textAlign = node.style.textAlign;
        info.italic = node.style.italic;
    }
    if (node.fills && node.fills.length > 0) {
        info.fills = node.fills.map(f => {
            if (f.type === 'SOLID') {
                return `rgba(${Math.round(f.color.r * 255)}, ${Math.round(f.color.g * 255)}, ${Math.round(f.color.b * 255)}, ${f.opacity !== undefined ? f.opacity : 1})`;
            }
            return f.type;
        });
    }
    if (node.layoutMode) info.layoutMode = node.layoutMode;
    if (node.counterAxisAlignItems) info.alignItems = node.counterAxisAlignItems;
    if (node.primaryAxisAlignItems) info.justifyContent = node.primaryAxisAlignItems;
    if (node.itemSpacing) info.gap = node.itemSpacing;
    if (node.paddingLeft) info.padding = `${node.paddingTop || 0} ${node.paddingRight || 0} ${node.paddingBottom || 0} ${node.paddingLeft || 0}`;

    // Size
    if (node.absoluteBoundingBox) {
        info.width = node.absoluteBoundingBox.width;
        info.height = node.absoluteBoundingBox.height;
    }

    let output = [`${indent}${info.name} (${info.type})`];
    if (info.text) output.push(`${indent}  Text: "${info.text.replace(/\n/g, '\\n')}"`);
    if (info.fills) output.push(`${indent}  Fills: ${JSON.stringify(info.fills)}`);
    if (info.fontFamily) output.push(`${indent}  Font: ${info.fontFamily} ${info.fontWeight} ${info.fontSize}px`);
    if (info.layoutMode) output.push(`${indent}  Layout: ${info.layoutMode} Gap:${info.gap} Pad:${info.padding}`);

    // console.log(output.join('\n'));

    let childrenOutput = [];
    if (node.children) {
        childrenOutput = node.children.map(child => processNode(child, depth + 1));
    }

    return {
        ...info,
        children: childrenOutput
    };
}

const req = https.request(options, (res) => {
    let data = '';
    res.on('data', (d) => {
        data += d;
    });

    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            if (json.err) {
                console.error('Figma API Error:', json.err);
                return;
            }

            const key = nodeId; // returned key usually matches requested
            if (json.nodes && json.nodes[key]) {
                const root = json.nodes[key].document;
                console.log(JSON.stringify(processNode(root), null, 2));
            } else {
                console.log("Node not found. Keys:", Object.keys(json.nodes || {}));
            }
        } catch (e) {
            console.error(e);
            console.log("Raw data:", data);
        }
    });
});

req.on('error', (e) => {
    console.error(e);
});

req.end();
