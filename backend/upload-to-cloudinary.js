const cloudinary = require('cloudinary').v2;
const path = require('path');

cloudinary.config({ 
  cloud_name: 'dinjlr7se', 
  api_key: '888562799855828', 
  api_secret: '9WkieR8k7Ara4GVFnz__Ub-A86Q' 
});

const filePath = process.argv[2];
if (!filePath) {
    console.error('Please provide a file path');
    process.exit(1);
}

const fileName = path.basename(filePath);

cloudinary.uploader.upload(filePath, { 
    folder: 'uploaded_resumes',
    public_id: Date.now() + '_' + fileName,
    resource_type: 'auto'
}, function(error, result) {
    if (error) {
        console.error('Upload error:', error);
    } else {
        console.log('Upload successful!');
        console.log('URL:', result.secure_url);
    }
});
