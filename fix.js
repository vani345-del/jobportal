const fs = require('fs');
const file = 'frontend/src/pages/job-seeker/resume-builder/utils/sampleData.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/<span class="r-exp-company">([^<]+)<\/span><span class="r-exp-role">,\s*([^<]+)<\/span>/g, '<span class="r-exp-role">$2, </span><span class="r-exp-company">$1</span>');

fs.writeFileSync(file, content);
console.log('Fixed sampleData.ts');