const https = require('https');

const token = 'figd_VLIw-PJ7vKT7KimeXYodflqEr2sxl0bFHAl_EzCD';
const fileKey = 'ck1YahICUyNlud1GNXemoW';
// escape the colon for URL
const nodeId = '258%3A3671';

const options = {
    hostname: 'api.figma.com',
    path: `/v1/files/${fileKey}/nodes?ids=${nodeId}`,
    method: 'GET',
    headers: {
        'X-Figma-Token': token
    }
};

const req = https.request(options, (res) => {
    console.log('Status Code:', res.statusCode);
    let data = '';
    res.on('data', (d) => {
        data += d;
    });

    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            console.log("Keys found:", Object.keys(json.nodes || {}));

            // The key returned is usually the unescaped version '258:3671'
            const key = '258:3671';

            if (json.nodes && json.nodes[key]) {
                const node = json.nodes[key].document;
                // Just dump the useful structure
                console.log(JSON.stringify(node, null, 2));
            } else {
                console.log("Still not found. Full JSON:", JSON.stringify(json).substring(0, 500));
            }
        } catch (e) {
            console.error(e);
        }
    });
});

req.on('error', (e) => {
    console.error(e);
});

req.end();
