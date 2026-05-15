const fs = require('fs');
const text = fs.readFileSync('c:/Users/vanib/Projects/CareerPanda/frontend/src/pages/job-seeker/resume-builder/hooks/useTemplateRenderer.ts', 'utf8');
let t = 0;
text.split('\n').forEach((line, i) => {
    let count = 0;
    for(let c of line) if(c === String.fromCharCode(96)) count++;
    if (count > 0) {
        t += count;
        console.log('Line ' + (i+1) + ': ' + count + ' ticks, total: ' + t);
    }
});
console.log('Total ticks: ' + t);

