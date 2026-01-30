import { AdvancedImage } from "@cloudinary/react";
import { auto } from "@cloudinary/url-gen/actions/resize";
import { autoGravity } from "@cloudinary/url-gen/qualifiers/gravity";
import { format, quality } from "@cloudinary/url-gen/actions/delivery";
import { cld } from "../../lib/cloudinary";

interface CldImageProps {
    publicId: string;
    alt: string;
    width?: number;
    height?: number;
    className?: string;
    crop?: boolean;
}

export default function CldImage({
    publicId,
    alt,
    width,
    height,
    className,
    crop = true
}: CldImageProps) {
    // Create a Cloudinary image instance
    const img = cld.image(publicId);

    // Apply optimizations
    if (width && height && crop) {
        img.resize(auto().width(width).height(height).gravity(autoGravity()));
    } else if (width) {
        img.resize(auto().width(width));
    }

    // Always use auto format and quality for performance
    img.delivery(format("auto")).delivery(quality("auto"));

    return (
        <AdvancedImage
            cldImg={img}
            alt={alt}
            className={className}
            style={{ maxWidth: '100%', height: 'auto' }}
        />
    );
}
