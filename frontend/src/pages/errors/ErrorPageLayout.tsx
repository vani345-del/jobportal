/**
 * ErrorPageLayout Component
 * 
 * Shared layout for all error pages (404, 403, 500, 407).
 * No scrolling - everything fits in viewport height.
 */

import Navbar from '../../components/layout/Navbar';
import type { ButtonAction, EmailConfig } from '../../types/error.types';
import { handleButtonAction } from '../../utils/navigationHandler';

interface ButtonConfig {
  label: string;
  action: ButtonAction;
  target?: string;
  email?: EmailConfig;
}

interface ErrorPageLayoutProps {
  heading: string;
  subheading: string;
  pandaImageUrl: string;
  backgroundImageUrl: string;
  primaryButton: ButtonConfig;
  secondaryButton: ButtonConfig;
  footerText: string;
}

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
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Navbar */}
      <Navbar />

      {/* Main content - fills remaining height, no scroll */}
      <main
        className="flex-1 flex flex-col justify-between relative overflow-hidden"
        style={{
          backgroundImage: `url(${backgroundImageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'bottom center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* Text content - top area */}
        <div className="text-center pt-4 sm:pt-6 md:pt-8 px-4 z-10">
          <h1 className="font-['Plus_Jakarta_Sans'] text-lg sm:text-xl md:text-2xl lg:text-3xl font-extrabold text-[#0F1729] leading-tight uppercase">
            {heading}
          </h1>

          <p className="font-['Plus_Jakarta_Sans'] text-xs sm:text-sm md:text-base font-medium text-[#65758B] mt-2 sm:mt-3 px-2">
            {subheading}
          </p>

          {/* Buttons */}
          <div className="flex flex-row items-center justify-center gap-2 sm:gap-3 mt-3 sm:mt-4">
            <button
              onClick={() => handleButtonAction({
                action: primaryButton.action,
                target: primaryButton.target,
                email: primaryButton.email,
              })}
              aria-label={primaryButton.label}
              className="px-3 sm:px-5 md:px-6 py-2 sm:py-2.5 border-2 border-black bg-white text-xs sm:text-sm md:text-base font-bold shadow-[3px_3px_0_#000] transition-all duration-150 hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[1px_1px_0_#000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              {primaryButton.label}
            </button>

            <button
              onClick={() => handleButtonAction({
                action: secondaryButton.action,
                target: secondaryButton.target,
                email: secondaryButton.email,
              })}
              aria-label={secondaryButton.label}
              className="px-3 sm:px-5 md:px-6 py-2 sm:py-2.5 border-2 border-black bg-white text-xs sm:text-sm md:text-base font-bold shadow-[3px_3px_0_#000] transition-all duration-150 hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[1px_1px_0_#000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            >
              {secondaryButton.label}
            </button>
          </div>

          {/* Footer text */}
          <p className="font-['Plus_Jakarta_Sans'] text-[10px] sm:text-xs md:text-sm font-medium text-[#65758B] mt-2 sm:mt-3 italic">
            {footerText}
          </p>
        </div>

        {/* Panda image - bottom center, sized to fit */}
        <div className="flex justify-center items-end z-10">
          <img
            src={pandaImageUrl}
            alt="Panda character"
            loading="lazy"
            className="w-[150px] sm:w-[200px] md:w-[260px] lg:w-[320px] xl:w-[380px] object-contain max-h-[45vh]"
          />
        </div>
      </main>
    </div>
  );
}
