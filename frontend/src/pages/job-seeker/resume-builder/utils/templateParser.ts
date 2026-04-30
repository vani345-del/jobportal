/**
 * Template Parser Utility
 * 
 * Parses resume template HTML to extract section order and available sections
 * from placeholder positions ({{sectionName}}).
 * 
 * This utility is used to synchronize the editor's section order with the
 * actual template structure, ensuring the editor preview matches the
 * downloaded PDF/DOCX output.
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
 * Extract section order from template HTML by finding placeholder positions
 * 
 * Parses the template HTML to find all section placeholders ({{sectionName}})
 * and returns them in the order they appear in the HTML. This ensures the
 * editor displays sections in the same order as they will appear in the
 * downloaded PDF/DOCX.
 * 
 * @param htmlCode - Template HTML containing {{placeholder}} markers
 * @returns Array of section names in the order they appear in the template
 * 
 * @example
 * ```typescript
 * const html = '<div>{{educations}}</div><div>{{skills}}</div>';
 * const order = extractSectionOrderFromTemplate(html);
 * // Returns: ['educations', 'skills']
 * ```
 * 
 * Edge cases handled:
 * - Empty or null HTML: returns default order
 * - No placeholders found: returns default order
 * - Malformed HTML: uses string search (no DOM parsing), robust to HTML errors
 * - Duplicate placeholders: only first occurrence position is used
 * - Unknown placeholders: ignored (only known sections are extracted)
 */
export function extractSectionOrderFromTemplate(htmlCode: string): string[] {
    // Handle edge case: empty or null HTML
    if (!htmlCode || htmlCode.trim().length === 0) {
        return [...DEFAULT_SECTION_ORDER];
    }

    // Find all placeholders with their positions
    const placeholderPositions: Array<{ section: string; position: number }> = [];

    for (const section of KNOWN_SECTIONS) {
        const placeholder = `{{${section}}}`;
        const position = htmlCode.indexOf(placeholder);

        // Only include sections that exist in the template
        if (position !== -1) {
            placeholderPositions.push({ section, position });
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

    return sectionOrder;
}

/**
 * Get set of available sections in template
 * 
 * Parses the template HTML to determine which section placeholders exist.
 * This is useful for determining which sections the template supports,
 * allowing the editor to hide sections that don't exist in the template.
 * 
 * @param htmlCode - Template HTML containing {{placeholder}} markers
 * @returns Set of section names that exist in the template
 * 
 * @example
 * ```typescript
 * const html = '<div>{{educations}}</div><div>{{skills}}</div>';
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
 * Determines whether a section placeholder exists in the template HTML.
 * This is useful for conditional rendering of sections in the editor.
 * 
 * @param htmlCode - Template HTML
 * @param sectionName - Section name to check (e.g., 'summary', 'educations')
 * @returns true if section placeholder exists in template, false otherwise
 * 
 * @example
 * ```typescript
 * const html = '<div>{{educations}}</div><div>{{skills}}</div>';
 * isSectionInTemplate(html, 'educations'); // true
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

    const placeholder = `{{${sectionName}}}`;
    return htmlCode.includes(placeholder);
}
