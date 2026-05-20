const fs = require('fs');
const seed = fs.readFileSync('../backend/src/db/seed-resume-templates.ts', 'utf8');

const startStr = 'const template5HTML = `';
const start = seed.indexOf(startStr) + startStr.length;
const endStr = '</body>\n</html>';
const end = seed.indexOf(endStr, start) + endStr.length;

if (start > startStr.length && end > start) {
  const dbHtml = seed.substring(start, end);
  fs.writeFileSync('../Charlotte_fixed.html', dbHtml.trim());
  console.log('Saved fixed Charlotte HTML (' + dbHtml.length + ' chars)');
} else {
  console.log('could not parse');
}
