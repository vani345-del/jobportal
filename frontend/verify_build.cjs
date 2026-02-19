const { exec } = require('child_process');
const fs = require('fs');

console.log('Running build check...');
exec('npx tsc -b', { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
    fs.writeFileSync('build_output.txt', stdout + '\n' + stderr);
    console.log('Build check complete. Output written to build_output.txt');
    if (error) {
        console.error('Build failed');
        process.exit(1);
    }
});
