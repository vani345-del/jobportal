/**
 * Template Parser Utility
 * 
 * Parses resume template HTML to extract section order and available sections
 * from data-section attributes or placeholder positions ({{sectionName}}).
 * 
 * This utility is used to synchronize the editor's section order with the
 * actual template structure, ensuring the editor preview matches the
 * downloaded PDF/DOCX output.
 * 
 * Supports two template formats:
 * 1. data-section attributes: <section data-section="summary">
 * 2. Placeholder syntax: {{summary}}
 * 
 * **Validates: Requirements 2.1, 2.7**
 */

/**
 * Known resume section placeholders that can appear in templates
 */
const KNOWN_SECTIONS = [
    'summary',
    'educations',
    'skills',
    'experiences',
    'projects',
    'certifications',
    'publications',
] as const;

/**
 * Default section order used as fallback when template parsing fails
 * or returns no sections
 */
const DEFAULT_SECTION_ORDER = [
    'summary',
    'skills',
    'experiences',
    'educations',
    'projects',
    'certifications',
    'publications',
] as const;

/**
 * Canonical section order for template 167 (Full Stack Portfolio / t167).
 */
const TEMPLATE_167_SECTION_ORDER = [
    'summary',
    'skills',
    'experiences',
    'projects',
    'educations',
    'certifications',
    'publications',
] as const;

const TEMPLATE_167_CLASS_RE = /class=["'][^"']*\bt167\b[^"']*["']/i;

/**
 * Extract section order from template HTML by finding data-section attributes or placeholder positions
 * 
 * Parses the template HTML to find all section identifiers (data-section attributes or {{sectionName}} placeholders)
 * and returns them in the order they appear in the HTML. This ensures the
 * editor displays sections in the same order as they will appear in the
 * downloaded PDF/DOCX.
 * 
 * @param htmlCode - Template HTML containing data-section attributes or {{placeholder}} markers
 * @returns Array of section names in the order they appear in the template
 * 
 * @example
 * ```typescript
 * // Example 1: data-section attributes
 * const html1 = '<section data-section="educations"></section><section data-section="skills"></section>';
 * const order1 = extractSectionOrderFromTemplate(html1);
 * // Returns: ['educations', 'skills']
 * 
 * // Example 2: placeholder syntax
 * const html2 = '<div>{{educations}}</div><div>{{skills}}</div>';
 * const order2 = extractSectionOrderFromTemplate(html2);
 * // Returns: ['educations', 'skills']
 * ```
 * 
 * Edge cases handled:
 * - Empty or null HTML: returns default order
 * - No placeholders found: returns default order
 * - Malformed HTML: uses string search (no DOM parsing), robust to HTML errors
 * - Duplicate placeholders: only first occurrence position is used
 * - Unknown placeholders: ignored (only known sections are extracted)
 * - Mixed formats: data-section attributes take precedence over placeholders
 */
export function extractSectionOrderFromTemplate(htmlCode: string): string[] {
    // Handle edge case: empty or null HTML
    if (!htmlCode || htmlCode.trim().length === 0) {
        return [...DEFAULT_SECTION_ORDER];
    }

    // Template 167 override: enforce the canonical order regardless of HTML layout.
    if (TEMPLATE_167_CLASS_RE.test(htmlCode)) {
        return [...TEMPLATE_167_SECTION_ORDER];
    }

    // Find all placeholders with their positions
    const placeholderPositions: Array<{ section: string; position: number; type: string }> = [];

    for (const section of KNOWN_SECTIONS) {
        // Look for data-section attribute first (most reliable)
        const dataAttr = `data-section="${section}"`;
        const attrPosition = htmlCode.indexOf(dataAttr);

        if (attrPosition !== -1) {
            placeholderPositions.push({ section, position: attrPosition, type: 'data-section' });
            continue;
        }

        // Fall back to {{placeholder}} position
        const placeholder = `{{${section}}}`;
        const placeholderPosition = htmlCode.indexOf(placeholder);

        // Only include sections that exist in the template
        if (placeholderPosition !== -1) {
            placeholderPositions.push({ section, position: placeholderPosition, type: 'placeholder' });
        }
    }

    // Handle edge case: no placeholders found
    if (placeholderPositions.length === 0) {
        return [...DEFAULT_SECTION_ORDER];
    }

    // Sort by position in HTML (ascending order)
    placeholderPositions.sort((a, b) => a.position - b.position);

    // Extract section names in order
    const sectionOrder = placeholderPositions.map((p) => p.section);

    console.log('[extractSectionOrderFromTemplate] Detected sections:', sectionOrder.join(', '));
    console.log('[extractSectionOrderFromTemplate] Detection details:', placeholderPositions.map(p => `${p.section}(${p.type})`).join(', '));

    return sectionOrder;
}

/**
 * Get set of available sections in template
 * 
 * Parses the template HTML to determine which section identifiers exist (data-section attributes or {{placeholder}} markers).
 * This is useful for determining which sections the template supports,
 * allowing the editor to hide sections that don't exist in the template.
 * 
 * @param htmlCode - Template HTML containing data-section attributes or {{placeholder}} markers
 * @returns Set of section names that exist in the template
 * 
 * @example
 * ```typescript
 * const html = '<section data-section="educations"></section><section data-section="skills"></section>';
 * const sections = getAvailableSections(html);
 * // Returns: Set(['educations', 'skills'])
 * sections.has('summary'); // false
 * ```
 */
export function getAvailableSections(htmlCode: string): Set<string> {
    const sectionOrder = extractSectionOrderFromTemplate(htmlCode);
    return new Set(sectionOrder);
}

/**
 * Check if a specific section exists in the template
 * 
 * Determines whether a section identifier exists in the template HTML (data-section attribute or {{placeholder}}).
 * This is useful for conditional rendering of sections in the editor.
 * 
 * @param htmlCode - Template HTML
 * @param sectionName - Section name to check (e.g., 'summary', 'educations')
 * @returns true if section identifier exists in template, false otherwise
 * 
 * @example
 * ```typescript
 * const html = '<section data-section="educations"></section><div>{{skills}}</div>';
 * isSectionInTemplate(html, 'educations'); // true (data-section)
 * isSectionInTemplate(html, 'skills'); // true (placeholder)
 * isSectionInTemplate(html, 'summary'); // false
 * ```
 */
export function isSectionInTemplate(
    htmlCode: string,
    sectionName: string
): boolean {
    // Handle edge case: empty or null HTML
    if (!htmlCode || htmlCode.trim().length === 0) {
        return false;
    }

    // Check for data-section attribute first
    const dataAttr = `data-section="${sectionName}"`;
    if (htmlCode.includes(dataAttr)) {
        return true;
    }

    // Fall back to placeholder syntax
    const placeholder = `{{${sectionName}}}`;
    return htmlCode.includes(placeholder);
}
