const fs = require('fs');
const path = require('path');

try {
    const content = fs.readFileSync(path.join(__dirname, 'dist/main.js'), 'utf8');
    if (content.includes('salaries')) {
        console.log('FOUND: salaries string exists in main.js');
        if (content.includes('companies/:id/salaries') || content.includes('companies/')) {
            console.log('FOUND: companies route seems present');
        }
    } else {
        console.log('NOT FOUND: salaries string is MISSING in main.js');
    }
} catch (e) {
    console.error('Error reading main.js:', e.message);
}
