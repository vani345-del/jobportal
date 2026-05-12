/**
 * Type definitions for custom error page handling
 * 
 * This file contains all TypeScript interfaces and types used across the error handling system,
 * including error context storage, button configurations, and error page layouts.
 */

/**
 * ErrorContext - Stores information about an error for debugging and display purposes
 * 
 * Used by axios interceptors to capture error details and store them in sessionStorage.
 * Error pages can retrieve this context to display relevant information or log for debugging.
 * 
 * @property statusCode - HTTP status code (404, 403, 500, 407, etc.)
 * @property message - Error message from server or axios
 * @property requestUrl - URL that caused the error
 * @property timestamp - Unix timestamp when error occurred
 */
export interface ErrorContext {
  statusCode: number;
  message: string;
  requestUrl: string;
  timestamp: number;
}

/**
 * ButtonAction - Defines the type of action a button can perform
 * 
 * - 'navigate': Navigate to a specific route
 * - 'back': Go back in browser history
 * - 'reload': Reload the current page
 * - 'email': Open email client with pre-filled content
 * - 'connection-check': Check and display connection status
 */
export type ButtonAction = 
  | 'navigate'
  | 'back'
  | 'reload'
  | 'email'
  | 'connection-check';

/**
 * EmailConfig - Configuration for email button actions
 * 
 * Used when a button action is 'email' to pre-fill the user's email client
 * with support request information.
 * 
 * @property to - Recipient email address (e.g., 'support@careerpanda.com')
 * @property subject - Email subject line
 * @property body - Email body content
 */
export interface EmailConfig {
  to: string;
  subject: string;
  body: string;
}

/**
 * ButtonConfig - Configuration for action buttons on error pages
 * 
 * Defines the appearance and behavior of buttons displayed on error pages.
 * Each button has a label, an action type, and optional configuration based on the action.
 * 
 * @property label - Button text displayed to user (e.g., "Take me home 🏠")
 * @property action - Type of action to perform when clicked
 * @property target - Navigation target URL (required for 'navigate' action)
 * @property email - Email configuration (required for 'email' action)
 */
export interface ButtonConfig {
  label: string;
  action: ButtonAction;
  target?: string;
  email?: EmailConfig;
}

/**
 * ErrorPageLayoutProps - Props for the ErrorPageLayout component
 * 
 * Defines all the content and configuration needed to render an error page.
 * This interface is used by the shared ErrorPageLayout component that renders
 * all error pages (404, 403, 500, 407) with different content.
 * 
 * @property heading - Main error heading (e.g., "Uh-Oh... THIS PAGE WANDERED off 🐾")
 * @property subheading - Explanatory subheading text
 * @property pandaImageUrl - URL to the panda character image from Cloudinary
 * @property backgroundImageUrl - URL to the background image from Cloudinary
 * @property primaryButton - Configuration for the primary action button
 * @property secondaryButton - Configuration for the secondary action button
 * @property footerText - Footer message displayed at bottom of error page
 */
export interface ErrorPageLayoutProps {
  heading: string;
  subheading: string;
  pandaImageUrl: string;
  backgroundImageUrl: string;
  primaryButton: ButtonConfig;
  secondaryButton: ButtonConfig;
  footerText: string;
}

/**
 * NavigationHandlerConfig - Configuration for button action handlers
 * 
 * Used by the navigation handler utility to execute button actions.
 * This is a simplified version of ButtonConfig used internally by the handler.
 * 
 * @property action - Type of action to perform
 * @property target - Navigation target URL (optional, for 'navigate' action)
 * @property email - Email configuration (optional, for 'email' action)
 */
export interface NavigationHandlerConfig {
  action: ButtonAction;
  target?: string;
  email?: EmailConfig;
}
