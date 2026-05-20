/**
 * NetworkErrorPage Component (407)
 * 
 * Displays a branded error page when network/connection errors occur.
 * Uses the shared ErrorPageLayout component with 407-specific content.
 * 
 * Features:
 * - Panda-themed design consistent with CareerPanda brand
 * - "Try again" button to reload the page
 * - "Check connection" button to display connection status
 * - Responsive layout for all screen sizes
 * - Accessible with proper ARIA labels and alt text
 * 
 * **Validates: Requirements 1.4, 3.5, 3.7**
 */

import ErrorPageLayout from './ErrorPageLayout';
import { ButtonConfig } from '../../types/error.types';

// 407 Network Error page content configuration
const HEADING = "LOOKS LIKE YOU'RE offline 📴";
const SUBHEADING = "Your connection took a nap. Wake it up and try again!";
const FOOTER_TEXT = "No bamboo was harmed... just our server.";

// Cloudinary image URLs
const PANDA_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1778485881/Gemini_Generated_Image_4i2u7f4i2u7f4i2u-removebg-preview_1_ys44nv.png';
const BACKGROUND_IMAGE_URL = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1778485885/Empty_404_Landscape_1_1_crxggy.png';

// Button configurations
const primaryButton: ButtonConfig = {
  label: 'Try again 🔄',
  action: 'reload',
};

const secondaryButton: ButtonConfig = {
  label: 'Check connection 🔌',
  action: 'connection-check',
};

/**
 * NetworkErrorPage - Renders the 407 network error page
 * 
 * This component is displayed when:
 * - A network error occurs (ECONNABORTED, Network Error)
 * - A timeout error occurs
 * - The user's connection is unavailable
 * 
 * @returns JSX.Element - The rendered 407 error page
 */
export default function NetworkErrorPage(): JSX.Element {
  return (
    <ErrorPageLayout
      heading={HEADING}
      subheading={SUBHEADING}
      pandaImageUrl={PANDA_IMAGE_URL}
      backgroundImageUrl={BACKGROUND_IMAGE_URL}
      primaryButton={primaryButton}
      secondaryButton={secondaryButton}
      footerText={FOOTER_TEXT}
    />
  );
}
