import { useState } from 'react';
import { normalizeLogoUrl } from '../../lib/logoUrl';

export type CompanyLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<CompanyLogoSize, { container: string; text: string }> = {
    xs: { container: 'w-8 h-8',   text: 'text-sm'  },
    sm: { container: 'w-9 h-9',   text: 'text-base' },
    md: { container: 'w-12 h-12', text: 'text-lg'  },
    lg: { container: 'w-14 h-14', text: 'text-xl'  },
    xl: { container: 'w-16 h-16', text: 'text-2xl' },
};

interface CompanyLogoProps {
    /** Raw logo URL — will be normalised internally. */
    logoUrl?: string | null;
    /** Company name — used for alt text and fallback initial. */
    companyName?: string;
    /** Pre-defined sizes. @default 'md' */
    size?: CompanyLogoSize;
    /** Extra Tailwind classes on the outer wrapper. */
    className?: string;
}

/**
 * Renders a company logo <img> when a valid URL exists.
 * Falls back to a professional branded circle with the company's
 * first letter on the brand green (#059669) background.
 */
export default function CompanyLogo({
    logoUrl,
    companyName = 'Company',
    size = 'md',
    className = '',
}: CompanyLogoProps) {
    const normalised = normalizeLogoUrl(logoUrl ?? '');
    const [imgFailed, setImgFailed] = useState(false);
    const showImg = !!normalised && !imgFailed;

    const initial = companyName.trim()[0]?.toUpperCase() || 'C';
    const { container, text } = SIZE_MAP[size];

    return (
        <div
            className={`${container} rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${className}`}
            style={{ background: showImg ? '#fff' : '#059669' }}
        >
            {showImg ? (
                <img
                    src={normalised!}
                    alt={companyName}
                    className="w-full h-full object-contain"
                    onError={() => setImgFailed(true)}
                />
            ) : (
                <span
                    className={`${text} font-black text-white select-none`}
                    style={{
                        textShadow: '0 1px 2px rgba(0,0,0,0.12)',
                        letterSpacing: '-0.02em',
                    }}
                >
                    {initial}
                </span>
            )}
        </div>
    );
}
