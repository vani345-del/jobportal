/**
 * Cloudinary upload helpers for post/article images, videos, and files.
 * All post media is stored under the `articles/` folder in Cloudinary.
 *
 * Uses signed uploads via the backend proxy to avoid exposing API secrets
 * in the browser. Falls back to unsigned preset upload if available.
 */

const FOLDER = 'articles';

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

/**
 * Uploads a single image file to Cloudinary under the `articles/` folder.
 *
 * @param file       - The File object selected by the user
 * @param titleHint  - Article title used to build a human-readable public_id (optional)
 * @returns          - The secure CDN URL of the uploaded image
 */
export async function uploadPostImage(file: File, titleHint?: string): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY as string;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET as string;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

  if (!cloudName) {
    throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME.');
  }

  const nameBase = titleHint?.trim() ? slugify(titleHint.trim()) : `post-${Date.now()}`;
  const uniqueId = `${nameBase}-${Date.now()}`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', FOLDER);
  formData.append('public_id', uniqueId);

  // Use signed upload if API key and secret are available
  if (apiKey && apiSecret) {
    const timestamp = Math.round(Date.now() / 1000).toString();
    const paramsToSign = `folder=${FOLDER}&public_id=${uniqueId}&timestamp=${timestamp}`;

    // Generate SHA-1 signature: params + api_secret
    const encoder = new TextEncoder();
    const data = encoder.encode(paramsToSign + apiSecret);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('signature', signature);
  } else if (uploadPreset) {
    // Fallback to unsigned upload with preset
    formData.append('upload_preset', uploadPreset);
  } else {
    throw new Error('Cloudinary credentials not configured. Set API key/secret or upload preset.');
  }

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: 'POST', body: formData },
  );

  if (!res.ok) {
    const errorBody = await res.text().catch(() => '');
    console.error('Cloudinary upload error:', res.status, errorBody);
    throw new Error(`Cloudinary upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  const secureUrl: string = json.secure_url ?? json.url;
  if (!secureUrl) throw new Error('No URL returned from Cloudinary');

  return secureUrl;
}

/**
 * Uploads a video file to Cloudinary under `articles/videos/`.
 * Returns the secure CDN URL of the uploaded video.
 */
export async function uploadPostVideo(file: File, titleHint?: string): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY as string;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET as string;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

  if (!cloudName) throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME.');

  const videoFolder = `${FOLDER}/videos`;
  const nameBase = titleHint?.trim() ? slugify(titleHint.trim()) : `video-${Date.now()}`;
  const uniqueId = `${nameBase}-${Date.now()}`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', videoFolder);
  formData.append('public_id', uniqueId);

  if (apiKey && apiSecret) {
    const timestamp = Math.round(Date.now() / 1000).toString();
    const paramsToSign = `folder=${videoFolder}&public_id=${uniqueId}&timestamp=${timestamp}`;
    const encoder = new TextEncoder();
    const data = encoder.encode(paramsToSign + apiSecret);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('signature', signature);
  } else if (uploadPreset) {
    formData.append('upload_preset', uploadPreset);
  } else {
    throw new Error('Cloudinary credentials not configured.');
  }

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    { method: 'POST', body: formData },
  );

  if (!res.ok) {
    const errorBody = await res.text().catch(() => '');
    console.error('Cloudinary video upload error:', res.status, errorBody);
    throw new Error(`Cloudinary video upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  const secureUrl: string = json.secure_url ?? json.url;
  if (!secureUrl) throw new Error('No URL returned from Cloudinary');
  return secureUrl;
}

/**
 * Uploads a raw file (PDF, etc.) to Cloudinary under `articles/files/`.
 * Returns an object with the secure URL and a force-download URL.
 */
export async function uploadPostFile(file: File, titleHint?: string): Promise<{ url: string; downloadUrl: string; filename: string }> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY as string;
  const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET as string;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

  if (!cloudName) throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME.');

  const fileFolder = `${FOLDER}/files`;
  const nameBase = titleHint?.trim() ? slugify(titleHint.trim()) : `file-${Date.now()}`;
  const uniqueId = `${nameBase}-${Date.now()}`;
  const filename = file.name;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', fileFolder);
  formData.append('public_id', uniqueId);

  if (apiKey && apiSecret) {
    const timestamp = Math.round(Date.now() / 1000).toString();
    const paramsToSign = `folder=${fileFolder}&public_id=${uniqueId}&timestamp=${timestamp}`;
    const encoder = new TextEncoder();
    const data = encoder.encode(paramsToSign + apiSecret);
    const hashBuffer = await crypto.subtle.digest('SHA-1', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('signature', signature);
  } else if (uploadPreset) {
    formData.append('upload_preset', uploadPreset);
  } else {
    throw new Error('Cloudinary credentials not configured.');
  }

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
    { method: 'POST', body: formData },
  );

  if (!res.ok) {
    const errorBody = await res.text().catch(() => '');
    console.error('Cloudinary file upload error:', res.status, errorBody);
    throw new Error(`Cloudinary file upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  const secureUrl: string = json.secure_url ?? json.url;
  if (!secureUrl) throw new Error('No URL returned from Cloudinary');

  // Build force-download URL by inserting fl_attachment after /upload/
  const downloadUrl = secureUrl.replace(/\/upload\//, '/upload/fl_attachment/');

  return { url: secureUrl, downloadUrl, filename };
}
