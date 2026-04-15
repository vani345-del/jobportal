const companyLogosImage = "https://res.cloudinary.com/dinjlr7se/image/upload/v1770374675/Frame_1231_jypfhl.png";

export default function CompanyLogos() {
    return (
        <section className="w-full bg-white py-6 overflow-hidden border-b border-gray-100">
            <div className="mx-auto max-w-[1400px] px-4 text-center mb-6">
                <p className="text-lg font-semibold text-[#65758B]">
                    Trusted by 4,000+ companies
                </p>
            </div>

            <div className="relative w-full overflow-hidden">
                {/* Gradient Masks for Fade Effect */}
                <div className="absolute top-0 left-0 z-10 h-full w-[100px] bg-gradient-to-r from-white to-transparent"></div>
                <div className="absolute top-0 right-0 z-10 h-full w-[100px] bg-gradient-to-l from-white to-transparent"></div>

                <div className="flex w-max animate-scroll items-center gap-0">
                    {/* First Image */}
                    <img
                        src={companyLogosImage}
                        alt="Company Logos"
                        className="h-8 md:h-12 w-auto object-contain opacity-80"
                    />
                    
                    {/* Duplicate for seamless loop */}
                    <img
                        src={companyLogosImage}
                        alt="Company Logos"
                        className="h-8 md:h-12 w-auto object-contain opacity-80"
                    />

                    {/* Third copy to ensure coverage on large screens */}
                    <img
                        src={companyLogosImage}
                        alt="Company Logos"
                        className="h-8 md:h-12 w-auto object-contain opacity-80"
                    />
                     {/* Third copy to ensure coverage on large screens */}
                     <img
                        src={companyLogosImage}
                        alt="Company Logos"
                        className="h-8 md:h-12 w-auto object-contain opacity-80"
                    />
                </div>
            </div>
        </section>
    );
}

