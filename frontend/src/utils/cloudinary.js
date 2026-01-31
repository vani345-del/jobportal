// Cloudinary configuration and helper functions
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const BASE_URL = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload`;

/**
 * Get Cloudinary image URL
 * @param {string} path - Image path in Cloudinary (e.g., 'onbordingpages/image1')
 * @param {object} options - Transformation options
 * @returns {string} Full Cloudinary URL
 */
export const getCloudinaryUrl = (path, options = {}) => {
    const {
        width,
        height,
        quality = 'auto',
        format = 'auto',
        crop = 'fill',
    } = options;

    let transformations = [];

    if (width || height) {
        let transform = `c_${crop}`;
        if (width) transform += `,w_${width}`;
        if (height) transform += `,h_${height}`;
        transformations.push(transform);
    }

    transformations.push(`q_${quality}`);
    transformations.push(`f_${format}`);

    const transformString = transformations.join(',');
    return `${BASE_URL}/${transformString}/${path}`;
};

/**
 * Onboarding page images from Cloudinary
 * Folder: onbordingpages
 */
export const onboardingImages = {
    // Add your onboarding image names here
    // Example format:
    page1: getCloudinaryUrl('onbordingpages/page1'),
    page2: getCloudinaryUrl('onbordingpages/page2'),
    page3: getCloudinaryUrl('onbordingpages/page3'),
};

/**
 * Get responsive onboarding image
 * @param {string} imageName - Image name in onbordingpages folder
 * @param {object} options - Transformation options
 */
export const getOnboardingImage = (imageName, options = {}) => {
    return getCloudinaryUrl(`onbordingpages/${imageName}`, {
        quality: 'auto',
        format: 'auto',
        ...options,
    });
};

export default {
    getCloudinaryUrl,
    getOnboardingImage,
    onboardingImages,
};
