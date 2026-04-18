function slugify(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80);
}

type UploadOptions = {
    folder?: string;
    publicIdHint?: string;
    resourceType?: 'image' | 'raw' | 'video' | 'auto';
};

async function uploadToCloudinary(file: File, options?: UploadOptions): Promise<string> {
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
    const apiKey = import.meta.env.VITE_CLOUDINARY_API_KEY as string;
    const apiSecret = import.meta.env.VITE_CLOUDINARY_API_SECRET as string;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;

    if (!cloudName) {
        throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME.');
    }

    const folder = options?.folder || 'consultation';
    const resourceType = options?.resourceType || 'image';
    const nameBase = options?.publicIdHint?.trim()
        ? slugify(options.publicIdHint.trim())
        : `${resourceType}-${Date.now()}`;
    const publicId = `${nameBase}-${Date.now()}`;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    formData.append('public_id', publicId);

    if (apiKey && apiSecret) {
        const timestamp = Math.round(Date.now() / 1000).toString();
        const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;

        const encoder = new TextEncoder();
        const data = encoder.encode(paramsToSign + apiSecret);
        const hashBuffer = await crypto.subtle.digest('SHA-1', data);
        const signature = Array.from(new Uint8Array(hashBuffer))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');

        formData.append('api_key', apiKey);
        formData.append('timestamp', timestamp);
        formData.append('signature', signature);
    } else if (uploadPreset) {
        formData.append('upload_preset', uploadPreset);
    } else {
        throw new Error('Cloudinary credentials are missing. Set key/secret or upload preset.');
    }

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
        {
            method: 'POST',
            body: formData,
        },
    );

    if (!response.ok) {
        throw new Error(`Cloudinary upload failed (HTTP ${response.status})`);
    }

    const json = await response.json();
    const url = (json?.secure_url || json?.url || '').toString();
    if (!url) {
        throw new Error('Cloudinary did not return an asset URL.');
    }

    return url;
}

export async function uploadImageToCloudinary(
    file: File,
    options?: { folder?: string; publicIdHint?: string },
): Promise<string> {
    return uploadToCloudinary(file, {
        folder: options?.folder,
        publicIdHint: options?.publicIdHint,
        resourceType: 'image',
    });
}

export async function uploadFileToCloudinary(
    file: File,
    options?: { folder?: string; publicIdHint?: string },
): Promise<string> {
    return uploadToCloudinary(file, {
        folder: options?.folder,
        publicIdHint: options?.publicIdHint,
        resourceType: 'raw',
    });
}
