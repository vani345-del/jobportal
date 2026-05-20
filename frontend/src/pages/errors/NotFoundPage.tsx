/**
 * NotFoundPage Component (404 Error Page)
 * 
 * Displays a branded, panda-themed 404 error page when users navigate to
 * a page that doesn't exist. Uses the shared ErrorPageLayout component
 * with 404-specific content.
 * 
 * Features:
 * - Friendly panda character illustration
 * - Clear error messaging with playful tone
 * - Two navigation options: home and job search
 * - Responsive design across all device sizes
 * - Accessible with proper ARIA labels
 * 
 * **Validates: Requirements 1.1, 3.1, 3.2**
 */

import ErrorPageLayout from './ErrorPageLayout';
import { ButtonConfig } from '../../types/error.types';

// 404-specific panda image from Cloudinary
const PANDA_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1778485882/Untitled_16_1_njy2lw.png';

// Shared background image for all error pages
const BACKGROUND_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1778485885/Empty_404_Landscape_1_1_crxggy.png';

// Primary button: Navigate to home/dashboard
const primaryButton: ButtonConfig = {
  label: 'Take me home 🏠',
  action: 'navigate',
  target: '/',
};

// Secondary button: Navigate to jobs search page
const secondaryButton: ButtonConfig = {
  label: 'Let me search 🔍',
  action: 'navigate',
  target: '/jobs',
};

export default function NotFoundPage(): JSX.Element {
  return (
    <ErrorPageLayout
      heading="Uh-Oh... THIS PAGE WANDERED off 🐾"
      subheading="We searched everywhere (even behind the bamboo 🌿), but no Founded."
      pandaImageUrl={PANDA_IMAGE_URL}
      backgroundImageUrl={BACKGROUND_IMAGE_URL}
      primaryButton={primaryButton}
      secondaryButton={secondaryButton}
      footerText="Don't worry, even pandas get lost sometimes"
    />
  );
}
