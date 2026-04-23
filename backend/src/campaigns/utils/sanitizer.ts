/**
 * Input Sanitization Utility
 *
 * Provides functions for sanitizing and validating user input
 * to prevent security vulnerabilities such as XSS attacks and
 * email header injection.
 *
 * Features:
 * - HTML sanitization to remove script tags and event handlers
 * - Subject line validation to prevent header injection
 * - Campaign name validation to detect XSS patterns
 *
 * @requirements 20.1, 20.2, 20.3
 */

/**
 * Result of a validation operation
 */
export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Common XSS patterns to detect in input
 */
const XSS_PATTERNS = [
  // Script tags
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  // Event handlers
  /\bon\w+\s*=/gi,
  // JavaScript protocol
  /javascript:/gi,
  // Data protocol with base64
  /data:\s*[^,]*;base64/gi,
  // VBScript protocol
  /vbscript:/gi,
  // Expression in CSS
  /expression\s*\(/gi,
  // Embedded SVG with scripts
  /<svg[^>]*\s+on\w+\s*=/gi,
  // Iframe tags
  /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
  // Object tags
  /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
  // Embed tags
  /<embed\b[^>]*>/gi,
  // Form tags (can be used for phishing)
  /<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi,
];

/**
 * Event handler attributes to remove from HTML
 */
const EVENT_HANDLER_PATTERN =
  /\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi;

/**
 * Script tag pattern for removal
 */
const SCRIPT_TAG_PATTERN =
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;

/**
 * Dangerous tags to remove
 */
const DANGEROUS_TAGS_PATTERN =
  /<(script|iframe|object|embed|form|meta|link|style)\b[^>]*>[\s\S]*?<\/\1>|<(script|iframe|object|embed|form|meta|link|style)\b[^>]*\/?>/gi;

/**
 * JavaScript and VBScript protocol pattern
 */
const PROTOCOL_PATTERN = /(javascript|vbscript|data):/gi;

/**
 * Sanitize HTML content to remove potentially dangerous elements.
 *
 * Removes:
 * - Script tags and their content
 * - Event handler attributes (onclick, onload, etc.)
 * - JavaScript/VBScript protocol URLs
 * - Dangerous tags (iframe, object, embed, form, meta, link, style)
 *
 * @param html - The HTML content to sanitize
 * @returns Sanitized HTML content
 */
export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  let sanitized = html;

  // Remove dangerous tags and their content
  sanitized = sanitized.replace(DANGEROUS_TAGS_PATTERN, '');

  // Remove any remaining script tags
  sanitized = sanitized.replace(SCRIPT_TAG_PATTERN, '');

  // Remove event handlers from remaining tags
  sanitized = sanitized.replace(EVENT_HANDLER_PATTERN, '');

  // Remove javascript: and vbscript: protocols from href and src attributes
  sanitized = sanitized.replace(
    /(<[^>]+\s+(?:href|src|action)\s*=\s*["']?)\s*(javascript|vbscript|data):[^"'\s>]*/gi,
    '$1#',
  );

  // Remove standalone protocol references
  sanitized = sanitized.replace(PROTOCOL_PATTERN, '');

  return sanitized;
}

/**
 * Validate email subject line to prevent header injection attacks.
 *
 * Email header injection occurs when newline characters are inserted
 * into email headers, allowing attackers to inject additional headers
 * or even modify the email body.
 *
 * @param subject - The email subject line to validate
 * @returns ValidationResult indicating if the subject is valid
 */
export function validateSubject(subject: string): ValidationResult {
  if (!subject || typeof subject !== 'string') {
    return {
      isValid: false,
      error: 'Subject is required',
    };
  }

  // Check for newline characters (CR, LF, or CRLF)
  if (/[\r\n]/.test(subject)) {
    return {
      isValid: false,
      error: 'Subject cannot contain newline characters',
    };
  }

  // Check for null bytes
  if (/\0/.test(subject)) {
    return {
      isValid: false,
      error: 'Subject cannot contain null characters',
    };
  }

  // Check for header injection patterns
  // These patterns attempt to inject additional headers
  if (/^(bcc|cc|to|from|subject|content-type):/i.test(subject.trim())) {
    return {
      isValid: false,
      error: 'Subject cannot start with email header names',
    };
  }

  return { isValid: true };
}

/**
 * Validate campaign name to check for XSS patterns.
 *
 * Campaign names are displayed in the admin interface and must be
 * validated to prevent XSS attacks.
 *
 * @param name - The campaign name to validate
 * @returns ValidationResult indicating if the name is valid
 */
export function validateCampaignName(name: string): ValidationResult {
  if (!name || typeof name !== 'string') {
    return {
      isValid: false,
      error: 'Campaign name is required',
    };
  }

  const trimmedName = name.trim();

  // Check minimum length
  if (trimmedName.length < 3) {
    return {
      isValid: false,
      error: 'Campaign name must be at least 3 characters',
    };
  }

  // Check maximum length
  if (trimmedName.length > 100) {
    return {
      isValid: false,
      error: 'Campaign name must not exceed 100 characters',
    };
  }

  // Check for XSS patterns
  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(name)) {
      return {
        isValid: false,
        error: 'Campaign name contains potentially malicious content',
      };
    }
  }

  // Check for HTML tags in general (campaign names shouldn't have HTML)
  if (/<[^>]+>/.test(name)) {
    return {
      isValid: false,
      error: 'Campaign name cannot contain HTML tags',
    };
  }

  // Check for encoded XSS attempts
  const decodedName = decodeURIComponent(name.replace(/\+/g, ' '));
  for (const pattern of XSS_PATTERNS) {
    if (pattern.test(decodedName)) {
      return {
        isValid: false,
        error: 'Campaign name contains potentially malicious encoded content',
      };
    }
  }

  return { isValid: true };
}

/**
 * Sanitize a string by removing all HTML tags.
 * Useful for plain text fields that should never contain HTML.
 *
 * @param input - The string to sanitize
 * @returns String with all HTML tags removed
 */
export function stripHtmlTags(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input.replace(/<[^>]*>/g, '');
}

/**
 * Escape HTML special characters to prevent XSS when displaying user input.
 *
 * @param input - The string to escape
 * @returns String with HTML special characters escaped
 */
export function escapeHtml(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
    '`': '&#x60;',
    '=': '&#x3D;',
  };

  return input.replace(/[&<>"'`=/]/g, (char) => htmlEscapes[char] || char);
}
