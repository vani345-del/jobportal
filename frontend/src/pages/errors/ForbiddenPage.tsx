/**
 * ForbiddenPage Component (403)
 * 
 * Custom error page displayed when a user attempts to access a resource
 * they don't have permission to view. Uses the shared ErrorPageLayout
 * with 403-specific content and panda-themed design.
 * 
 * Features:
 * - "Go back safely" button to navigate to previous page
 * - "Ask for access" button to email support for permission requests
 * - Panda character indicating access restriction
 * - Consistent branding with CareerPanda design system
 * 
 * **Validates: Requirements 1.2, 3.3, 3.4**
 */

import ErrorPageLayout from './ErrorPageLayout';

export default function ForbiddenPage(): JSX.Element {
  return (
    <ErrorPageLayout
      heading="HEY HEY... NOT SO FAST! 🚫🐼"
      subheading="This area is off-limits. Even we need permission to enter"
      pandaImageUrl="https://res.cloudinary.com/dinjlr7se/image/upload/v1778485882/Gemini_Generated_Image_mcmkdumcmkdumcmk-removebg-preview_1_gfbaw6.png"
      backgroundImageUrl="https://res.cloudinary.com/dinjlr7se/image/upload/v1778485885/Empty_404_Landscape_1_1_crxggy.png"
      primaryButton={{
        label: 'Go back safely ↩',
        action: 'back',
      }}
      secondaryButton={{
        label: 'Ask for access 📧',
        action: 'email',
        email: {
          to: 'support@careerpanda.com',
          subject: 'Access Request',
          body: 'Hello CareerPanda Support,\n\nI would like to request access to a restricted area.\n\nPlease let me know what steps I need to take.\n\nThank you!',
        },
      }}
      footerText="Rules are rules... even for pandas."
    />
  );
}
