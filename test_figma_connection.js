const https = require('https');
const token = 'figd_VLIw-PJ7vKT7KimeXYodflqEr2sxl0bFHAl_EzCD';
const options = {
    hostname: 'api.figma.com',
    path: '/v1/me',
    method: 'GET',
    headers: {
        'X-Figma-Token': token
    }
};

const req = https.request(options, (res) => {
    console.log(`Status: ${res.statusCode}`);
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            if (res.statusCode === 200) {
                console.log(`Connection Successful via API! Logged in as: ${json.handle} (${json.email})`);
            } else {
                console.log('Connection Failed:', json);
            }
        } catch (e) {
            console.log('Response:', data);
        }
    });
});

req.on('error', (e) => {
    console.error('Network Error:', e);
});

req.end();
