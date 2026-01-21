const https = require('https');
const fs = require('fs');

const token = 'figd_VLIw-PJ7vKT7KimeXYodflqEr2sxl0bFHAl_EzCD';
const fileKey = 'ck1YahICUyNlud1GNXemoW';
const nodeId = '648-17417';

const options = {
    hostname: 'api.figma.com',
    path: `/v1/files/${fileKey}/nodes?ids=${nodeId}`,
    method: 'GET',
    headers: {
        'X-Figma-Token': token
    }
};

const req = https.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        if (res.statusCode === 200) {
            try {
                const json = JSON.parse(data);
                fs.writeFileSync('framer_jobmatch.json', JSON.stringify(json, null, 2));
                console.log('Successfully saved framer_jobmatch.json');
            } catch (e) {
                console.error('Error parsing JSON:', e);
            }
        } else {
            console.error('Failed to fetch data:', data);
        }
    });
});

req.on('error', (e) => {
    console.error('Network Error:', e);
});

req.end();
