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
        <div className="flex items-start gap-3 sm:gap-4 mb-6 md:mb-8">
            {/* Icon */}
            <div className="flex-shrink-0">
                <img src={icon} alt="" className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12" />
            </div>

            {/* Text Content */}
            <div>
                <h2 className="text-lg sm:text-xl md:text-2xl font-semibold text-gray-900 mb-1">
                    {title}{' '}
                    <span className="text-teal-500">{highlight}</span>
                </h2>
                <p className="text-sm sm:text-base text-gray-600">
                    {subtitle}
                </p>
            </div>
        </div>
    );
};

export default OnboardingHeader;
