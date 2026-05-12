/**
 * ErrorPageLayout Component
 * 
 * Shared layout component for all error pages (404, 403, 500, 407).
 * Provides a consistent, branded error experience with panda-themed design.
 * 
 * Features:
 * - Responsive design (mobile-first, tablet, desktop breakpoints)
 * - Navbar integration
 * - Background image with proper positioning
 * - Centered panda character image
 * - Heading, subheading, and footer text
 * - Primary and secondary action buttons with hover effects
 * - Accessibility attributes (ARIA labels, alt text, keyboard navigation)
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5**
 */

import Navbar from '../../components/layout/Navbar';
import { ErrorPageLayoutProps } from '../../types/error.types';
import { handleButtonAction } from '../../utils/navigationHandler';

export default function ErrorPageLayout({
  heading,
  subheading,
  pandaImageUrl,
  backgroundImageUrl,
  primaryButton,
  secondaryButton,
  footerText,
}: ErrorPageLayoutProps): JSX.Element {
  return (
    <div className="min-h-screen flex flex-col bg-[#F3F1E4]">
      {/* Navbar at the top */}
      <Navbar />

      {/* Main error content */}
      <main className="flex-1 relative overflow-hidden">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-30"
          style={{ backgroundImage: `url(${backgroundImageUrl})` }}
          role="presentation"
          aria-hidden="true"
        />

        {/* Content container */}
        <div className="relative z-10 flex flex-col items-center justify-center min-h-full px-4 py-12 sm:px-6 lg:px-8">
          {/* Panda character image */}
          <div className="mb-8 sm:mb-10 lg:mb-12">
            <img
              src={pandaImageUrl}
              alt="Panda character illustration"
              loading="lazy"
              className="w-48 h-48 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-80 lg:h-80 xl:w-96 xl:h-96 object-contain drop-shadow-2xl"
            />
          </div>

          {/* Error message content */}
          <div className="text-center max-w-2xl mx-auto space-y-4 sm:space-y-5 lg:space-y-6">
            {/* Heading */}
            <h1 className="font-['Plus_Jakarta_Sans'] text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-extrabold text-[#0F1729] leading-tight tracking-tight">
              {heading}
            </h1>

            {/* Subheading */}
            <p className="font-['Plus_Jakarta_Sans'] text-base sm:text-lg md:text-xl lg:text-2xl font-medium text-[#65758B] leading-relaxed px-4">
              {subheading}
            </p>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 lg:gap-5 pt-4 sm:pt-6 lg:pt-8">
              {/* Primary button */}
              <button
                onClick={() => handleButtonAction({
                  action: primaryButton.action,
                  target: primaryButton.target,
                  email: primaryButton.email,
                })}
                aria-label={`Primary action: ${primaryButton.label}`}
                className="
                  w-full sm:w-auto
                  flex items-center justify-center gap-2
                  px-6 sm:px-7 lg:px-8 xl:px-10
                  h-[48px] sm:h-[52px] lg:h-[56px] xl:h-[60px]
                  border-2 border-black bg-white
                  text-base sm:text-lg lg:text-xl
                  font-extrabold
                  shadow-[4px_4px_0_#000] lg:shadow-[5px_5px_0_#000] xl:shadow-[6px_6px_0_#000]
                  transition-all duration-200
                  hover:translate-x-[2px] hover:translate-y-[2px]
                  hover:shadow-[2px_2px_0_#000] lg:hover:shadow-[3px_3px_0_#000]
                  focus:outline-none focus:ring-4 focus:ring-black/20
                  active:translate-x-[4px] active:translate-y-[4px]
                  active:shadow-none
                "
              >
                <span>{primaryButton.label}</span>
              </button>

              {/* Secondary button */}
              <button
                onClick={() => handleButtonAction({
                  action: secondaryButton.action,
                  target: secondaryButton.target,
                  email: secondaryButton.email,
                })}
                aria-label={`Secondary action: ${secondaryButton.label}`}
                className="
                  w-full sm:w-auto
                  flex items-center justify-center gap-2
                  px-6 sm:px-7 lg:px-8 xl:px-10
                  h-[48px] sm:h-[52px] lg:h-[56px] xl:h-[60px]
                  border-2 border-[#65758B] bg-white
                  text-base sm:text-lg lg:text-xl
                  font-bold
                  text-[#65758B]
                  shadow-[4px_4px_0_#65758B] lg:shadow-[5px_5px_0_#65758B] xl:shadow-[6px_6px_0_#65758B]
                  transition-all duration-200
                  hover:translate-x-[2px] hover:translate-y-[2px]
                  hover:shadow-[2px_2px_0_#65758B] lg:hover:shadow-[3px_3px_0_#65758B]
                  hover:text-[#0F1729] hover:border-[#0F1729]
                  focus:outline-none focus:ring-4 focus:ring-[#65758B]/20
                  active:translate-x-[4px] active:translate-y-[4px]
                  active:shadow-none
                "
              >
                <span>{secondaryButton.label}</span>
              </button>
            </div>

            {/* Footer text */}
            <p className="font-['Plus_Jakarta_Sans'] text-sm sm:text-base lg:text-lg font-medium text-[#65758B] pt-6 sm:pt-8 lg:pt-10 italic">
              {footerText}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
