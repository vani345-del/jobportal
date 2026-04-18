import type { ReactNode } from 'react';

const companyLogosImage = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374675/Frame_1231_jypfhl.png";

interface CompanyLogosProps {
    title?: ReactNode;
    className?: string;
    titleClassName?: string;
    containerClassName?: string;
    fadeClassName?: string;
    logoClassName?: string;
}

export default function CompanyLogos({
    title = 'Trusted by 4,000+ companies',
    className = 'w-full bg-white py-6 overflow-hidden border-b border-gray-100',
    titleClassName = 'text-lg font-semibold text-[#65758B]',
    containerClassName = 'mx-auto max-w-[1400px] px-4 text-center mb-6',
    fadeClassName = 'from-white',
    logoClassName = 'h-8 md:h-12 w-auto object-contain opacity-80',
}: CompanyLogosProps) {
    return (
        <section className={className}>
            <div className={containerClassName}>
                <p className={titleClassName}>{title}</p>
            </div>

            <div className="relative w-full overflow-hidden">
                <div className={`absolute top-0 left-0 z-10 h-full w-[100px] bg-gradient-to-r ${fadeClassName} to-transparent`} />
                <div className={`absolute top-0 right-0 z-10 h-full w-[100px] bg-gradient-to-l ${fadeClassName} to-transparent`} />

                <div className="flex w-max animate-scroll items-center gap-0">
                    <img src={companyLogosImage} alt="Company Logos" className={logoClassName} />
                    <img src={companyLogosImage} alt="Company Logos" className={logoClassName} />
                    <img src={companyLogosImage} alt="Company Logos" className={logoClassName} />
                    <img src={companyLogosImage} alt="Company Logos" className={logoClassName} />
                </div>
            </div>
        </section>
    );
}

