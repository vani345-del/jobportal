/**
 * Cloudinary upload helpers for post/article images.
 * All post images are stored under the `articles/` folder in Cloudinary.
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
  const cloudName    = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.');
  }

  const nameBase = titleHint?.trim() ? slugify(titleHint.trim()) : `post-${Date.now()}`;
  // Append timestamp to guarantee a unique public_id even when titles are identical
  const uniqueId = `${nameBase}-${Date.now()}`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', FOLDER);
  formData.append('public_id', uniqueId);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: 'POST', body: formData },
  );

  if (!res.ok) {
    throw new Error(`Cloudinary upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  const secureUrl: string = json.secure_url ?? json.url;
  if (!secureUrl) throw new Error('No URL returned from Cloudinary');

  return secureUrl;
}
