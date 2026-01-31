interface OnboardingHeaderProps {
    icon: string;
    title: string;
    highlight?: string;
    subtitle: string;
}

/**
 * Header section with icon and motivational text
 * Used across all onboarding pages
 */
const OnboardingHeader = ({ icon, title, highlight, subtitle }: OnboardingHeaderProps) => {
    return (
        <div className="flex items-start gap-4 mb-8 md:mb-10">
            {/* Icon */}
            <div className="flex-shrink-0">
                <img src={icon} alt="" className="w-8 h-8 md:w-12 md:h-12 lg:w-16 lg:h-16 2xl:w-20 2xl:h-20" />
            </div>

            {/* Text Content */}
            <div>
                <h2 className="text-base sm:text-lg md:text-xl lg:text-4xl 2xl:text-5xl font-semibold text-gray-900 mb-1">
                    {title}{' '}
                    <span className="text-teal-500">{highlight}</span>
                </h2>
                <p className="text-xs sm:text-sm md:text-base lg:text-xl 2xl:text-2xl text-gray-600">
                    {subtitle}
                </p>
            </div>
        </div>
    );
};

export default OnboardingHeader;
