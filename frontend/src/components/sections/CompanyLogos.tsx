import companyIcons from '../../assets/homepage/companiy (1).png';

export default function CompanyLogos() {
    return (
        <section className="w-full bg-white py-6 overflow-hidden border-b border-gray-100">
            <div className="mx-auto max-w-[1400px] px-4 text-center mb-2">
                <p className="text-lg font-semibold text-[#65758B]">
                    Trusted by 4,000+ companies
                </p>
            </div>

            <div className="relative w-full overflow-hidden">
                {/* Gradient Masks for Fade Effect */}
                <div className="absolute top-0 left-0 z-10 h-full w-[100px] bg-gradient-to-r from-white to-transparent"></div>
                <div className="absolute top-0 right-0 z-10 h-full w-[100px] bg-gradient-to-l from-white to-transparent"></div>

                <div className="flex w-max animate-scroll">
                    {/* First set */}
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />

                    {/* Duplicate set for seamless loop */}
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                    <img
                        src={companyIcons}
                        alt="Company Logos"
                        className="h-10 md:h-12 w-auto object-contain mx-12"
                    />
                </div>
            </div>
        </section>
    );
}
