/**
 * ServerErrorPage Component (500)
 * 
 * Custom error page displayed when a server error (500, 502, 503, 504) occurs.
 * Uses the shared ErrorPageLayout component with 500-specific content.
 * 
 * Features:
 * - Panda-themed design consistent with CareerPanda brand
 * - "Try again" button to reload the page
 * - "Go to safety" button to navigate to home
 * - Friendly messaging to reassure users
 * 
 * **Validates: Requirements 1.3, 3.5, 3.6**
 */

import ErrorPageLayout from './ErrorPageLayout';

export default function ServerErrorPage(): JSX.Element {
  return (
    <ErrorPageLayout
      heading="OOPS! OUR PANDA BROKE SOMETHING.."
      subheading="We're fixing it right now. Please hang tight (like a panda on a tree 🌳)"
      pandaImageUrl="https://res.cloudinary.com/dinjlr7se/image/upload/v1778485882/Gemini_Generated_Image_o2pf6oo2pf6oo2pf-removebg-preview_1_1_u3qzis.png"
      backgroundImageUrl="https://res.cloudinary.com/dinjlr7se/image/upload/v1778485885/Empty_404_Landscape_1_1_crxggy.png"
      primaryButton={{
        label: 'Try again 🔄',
        action: 'reload',
      }}
      secondaryButton={{
        label: 'Go to safety 🏠',
        action: 'navigate',
        target: '/',
      }}
      footerText="No bamboo was harmed... just our server."
    />
  );
}
