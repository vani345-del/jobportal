import { Cloudinary } from "@cloudinary/url-gen";

const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;

if (!cloudName) {
    console.warn("Cloudinary Cloud Name is missing. Please add VITE_CLOUDINARY_CLOUD_NAME to your .env file.");
}

export const cld = new Cloudinary({
    cloud: {
        cloudName: cloudName || "demo", // fallback to demo to avoid crashes
    },
});
