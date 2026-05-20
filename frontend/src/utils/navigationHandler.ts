/**
 * Navigation Handler Utility
 * 
 * This module provides utilities for handling button actions on error pages.
 * It supports various navigation actions including navigating to routes, going back
 * in history, reloading pages, opening email clients, and checking connection status.
 * 
 * The navigation handler automatically clears error context before performing navigation
 * actions to prevent stale error information from persisting.
 */

import toast from 'react-hot-toast';
import type { ButtonAction, EmailConfig } from '../types/error.types';
import { clearErrorContext } from './errorContext';

/**
 * NavigationHandlerConfig - Configuration for button action handlers
 * Defined locally to avoid module resolution issues
 */
export interface NavigationHandlerConfig {
  action: ButtonAction;
  target?: string;
  email?: EmailConfig;
}

/**
 * Handle button action based on configuration
 * 
 * Executes the appropriate action based on the button configuration.
 * Clears error context before navigating away from error pages.
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**
 * 
 * @param config - Navigation handler configuration specifying the action to perform
 * 
 * @example
 * ```typescript
 * // Navigate to home
 * handleButtonAction({ action: 'navigate', target: '/' });
 * 
 * // Go back in history
 * handleButtonAction({ action: 'back' });
 * 
 * // Reload page
 * handleButtonAction({ action: 'reload' });
 * 
 * // Open email client
 * handleButtonAction({
 *   action: 'email',
 *   email: {
 *     to: 'support@careerpanda.com',
 *     subject: 'Access Request',
 *     body: 'I need access to...'
 *   }
 * });
 * 
 * // Check connection status
 * handleButtonAction({ action: 'connection-check' });
 * ```
 */
export function handleButtonAction(config: NavigationHandlerConfig): void {
  switch (config.action) {
    case 'navigate':
      if (config.target) {
        // Clear error context before navigating
        clearErrorContext();
        window.location.href = config.target;
      }
      break;
    
    case 'back':
      // Clear error context before going back
      clearErrorContext();
      window.history.back();
      break;
    
    case 'reload':
      // Clear error context before reloading
      clearErrorContext();
      window.location.reload();
      break;
    
    case 'email':
      if (config.email) {
        const { to, subject, body } = config.email;
        const mailtoUrl = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoUrl;
      }
      break;
    
    case 'connection-check':
      // Check connection status and display toast
      checkConnectionStatus();
      break;
    
    default:
      // Exhaustive check - TypeScript will error if we miss a case
      const _exhaustiveCheck: never = config.action;
      return _exhaustiveCheck;
  }
}

/**
 * Check connection status and display appropriate toast message
 * 
 * Uses the navigator.onLine API to check if the device is connected to the internet.
 * Displays a success toast if online, or an error toast if offline.
 * 
 * **Validates: Requirements 3.7**
 * 
 * @example
 * ```typescript
 * checkConnectionStatus();
 * // Displays: "Your device is connected to the internet. Try reloading the page."
 * // or: "Your device is offline. Please check your internet connection."
 * ```
 */
export function checkConnectionStatus(): void {
  if (navigator.onLine) {
    toast.success('Your device is connected to the internet. Try reloading the page.');
  } else {
    toast.error('Your device is offline. Please check your internet connection.');
  }
}
