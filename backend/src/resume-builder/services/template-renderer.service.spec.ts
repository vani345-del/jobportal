/**
 * Mock isomorphic-dompurify with dompurify + jsdom to avoid ESM import issues in Jest.
 * This gives us real DOMPurify sanitization behavior for testing.
 */
jest.mock('isomorphic-dompurify', () => {
    const { JSDOM } = require('jsdom');
    const createDOMPurify = require('dompurify');
    const window = new JSDOM('').window;
    const DOMPurify = createDOMPurify(window);
    return { __esModule: true, default: DOMPurify, sanitize: DOMPurify.sanitize.bind(DOMPurify) };
});

import { TemplateRendererService } from './template-renderer.service';
import * as fc from 'fast-check';

describe('TemplateRendererService', () => {
    let service: TemplateRendererService;

    beforeEach(() => {
        service = new TemplateRendererService();
    });

    /**
     * Helper: render HTML through sanitizeContent by using renderTemplate
     * with a simple {{test}} template and { test: htmlInput } content.
     */
    function renderThrough(htmlInput: string): string {
        return service.renderTemplate('{{test}}', { test: htmlInput });
    }

    describe('Property 1: Bug Condition — Structural Tags and Attributes Stripped During Download', () => {
        /**
         * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7
         *
         * These tests encode the EXPECTED behavior. They will FAIL on unfixed code,
         * confirming the bug exists. After the fix is applied, they should PASS.
         */

        it('should preserve <a> tag with href and class attributes (credential link)', () => {
            const input = '<a href="https://example.com" class="credential-link">View Credential</a>';
            const result = renderThrough(input);

            expect(result).toContain('<a');
            expect(result).toContain('href="https://example.com"');
            expect(result).toContain('class="credential-link"');
            expect(result).toContain('View Credential');
            expect(result).toContain('</a>');
        });

        it('should preserve <section> and <h2> tags with data-section attribute', () => {
            const input = '<section data-section="certifications"><h2>Certifications</h2></section>';
            const result = renderThrough(input);

            expect(result).toContain('<section');
            expect(result).toContain('data-section="certifications"');
            expect(result).toContain('<h2>');
            expect(result).toContain('Certifications');
            expect(result).toContain('</h2>');
            expect(result).toContain('</section>');
        });

        it('should preserve table structure tags', () => {
            const input = '<table><thead><tr><th>Skill</th></tr></thead></table>';
            const result = renderThrough(input);

            expect(result).toContain('<table>');
            expect(result).toContain('<thead>');
            expect(result).toContain('<tr>');
            expect(result).toContain('<th>');
            expect(result).toContain('Skill');
        });

        it('should preserve class attribute on div elements', () => {
            const input = '<div class="certification-item"><strong>AWS</strong></div>';
            const result = renderThrough(input);

            expect(result).toContain('class="certification-item"');
            expect(result).toContain('<strong>AWS</strong>');
        });

        it('should preserve style attribute on div elements', () => {
            const input = '<div class="skill-bar-fill" style="width: 80%"></div>';
            const result = renderThrough(input);

            expect(result).toContain('class="skill-bar-fill"');
            expect(result).toContain('style="width: 80%"');
        });

        /**
         * Property-based test: for all inputs containing safe structural tags,
         * the output should preserve those tags.
         *
         * **Validates: Requirements 1.1, 1.2, 1.3**
         */
        it('should preserve safe structural tags in output (property-based)', () => {
            const standaloneStructuralTags = ['a', 'section', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'header', 'footer', 'article'];
            const tableChildTags = ['thead', 'tbody', 'tr', 'th', 'td'];

            // Test standalone structural tags
            fc.assert(
                fc.property(
                    fc.constantFrom(...standaloneStructuralTags),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z0-9 ]+$/.test(s)),
                    (tag, textContent) => {
                        const input = `<${tag}>${textContent}</${tag}>`;
                        const result = renderThrough(input);

                        expect(result).toContain(`<${tag}`);
                        expect(result).toContain(`</${tag}>`);
                        expect(result).toContain(textContent);
                    },
                ),
                { numRuns: 50 },
            );

            // Test table-child tags wrapped in valid <table> parent
            fc.assert(
                fc.property(
                    fc.constantFrom(...tableChildTags),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z0-9 ]+$/.test(s)),
                    (tag, textContent) => {
                        const input = `<table><${tag}>${textContent}</${tag}></table>`;
                        const result = renderThrough(input);

                        expect(result).toContain(`<${tag}`);
                        expect(result).toContain(`</${tag}>`);
                        expect(result).toContain(textContent);
                    },
                ),
                { numRuns: 50 },
            );
        });

        /**
         * Property-based test: for all safe attributes on div elements,
         * the output should preserve those attributes.
         *
         * **Validates: Requirements 1.1, 1.4**
         */
        it('should preserve safe attributes in output (property-based)', () => {
            const safeAttributes: Array<{ attr: string; value: string }> = [
                { attr: 'class', value: 'test-class' },
                { attr: 'href', value: 'https://example.com' },
                { attr: 'style', value: 'color: red' },
                { attr: 'data-section', value: 'certifications' },
            ];

            fc.assert(
                fc.property(
                    fc.constantFrom(...safeAttributes),
                    ({ attr, value }) => {
                        const input = `<div ${attr}="${value}">content</div>`;
                        const result = renderThrough(input);

                        expect(result).toContain(`${attr}=`);
                    },
                ),
                { numRuns: 20 },
            );
        });
    });

    describe('Property 2: Preservation — Dangerous Content Stripped and Basic Tags Preserved', () => {
        /**
         * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
         *
         * These observation-based and property-based tests verify baseline behavior
         * on UNFIXED code. They must PASS on the current unfixed code to establish
         * the preservation baseline.
         */

        // --- Observation-based tests: basic formatting tags pass through ---

        it('should pass through <b>bold</b> unchanged', () => {
            const result = renderThrough('<b>bold</b>');
            expect(result).toBe('<b>bold</b>');
        });

        it('should pass through <i>italic</i> unchanged', () => {
            const result = renderThrough('<i>italic</i>');
            expect(result).toBe('<i>italic</i>');
        });

        it('should pass through <p>paragraph</p> unchanged', () => {
            const result = renderThrough('<p>paragraph</p>');
            expect(result).toBe('<p>paragraph</p>');
        });

        it('should pass through <span>text</span> unchanged', () => {
            const result = renderThrough('<span>text</span>');
            expect(result).toBe('<span>text</span>');
        });

        it('should pass through <ul><li>item</li></ul> unchanged', () => {
            const result = renderThrough('<ul><li>item</li></ul>');
            expect(result).toBe('<ul><li>item</li></ul>');
        });

        it('should pass through <div>content</div> unchanged', () => {
            const result = renderThrough('<div>content</div>');
            expect(result).toBe('<div>content</div>');
        });

        // --- Observation-based tests: dangerous content is stripped ---

        it('should strip <script> tags', () => {
            const result = renderThrough("<script>alert('xss')</script>");
            expect(result).not.toContain('<script');
            expect(result).not.toContain('</script>');
        });

        it('should strip <iframe> tags', () => {
            const result = renderThrough('<iframe src="evil.com"></iframe>');
            expect(result).not.toContain('<iframe');
            expect(result).not.toContain('</iframe>');
        });

        it('should strip onerror attribute from elements', () => {
            const result = renderThrough('<div onerror="alert(\'xss\')">text</div>');
            expect(result).not.toContain('onerror');
            expect(result).toContain('text');
        });

        it('should pass through plain text unchanged', () => {
            const result = renderThrough('Hello World');
            expect(result).toBe('Hello World');
        });

        // --- Property-based tests ---

        /**
         * Property: for all basic formatting tags wrapping arbitrary text,
         * the tag is preserved in output.
         *
         * **Validates: Requirements 3.3**
         */
        it('should preserve basic formatting tags wrapping arbitrary text (property-based)', () => {
            const basicTags = ['b', 'i', 'em', 'strong', 'p', 'span', 'ul', 'ol', 'li', 'div'];

            fc.assert(
                fc.property(
                    fc.constantFrom(...basicTags),
                    fc.string({ minLength: 1, maxLength: 30 }).filter(s => /^[a-zA-Z0-9 ]+$/.test(s)),
                    (tag, textContent) => {
                        const input = `<${tag}>${textContent}</${tag}>`;
                        const result = renderThrough(input);

                        expect(result).toContain(`<${tag}>`);
                        expect(result).toContain(`</${tag}>`);
                        expect(result).toContain(textContent);
                    },
                ),
                { numRuns: 50 },
            );
        });

        /**
         * Property: for all dangerous tags, the tag is stripped from output.
         *
         * **Validates: Requirements 3.1**
         */
        it('should strip dangerous tags from output (property-based)', () => {
            const dangerousTags = ['script', 'iframe', 'object', 'embed', 'form', 'input'];

            fc.assert(
                fc.property(
                    fc.constantFrom(...dangerousTags),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z0-9 ]+$/.test(s)),
                    (tag, textContent) => {
                        const input = `<${tag}>${textContent}</${tag}>`;
                        const result = renderThrough(input);

                        expect(result).not.toContain(`<${tag}`);
                        expect(result).not.toContain(`</${tag}>`);
                    },
                ),
                { numRuns: 50 },
            );
        });

        /**
         * Property: for all dangerous event handler attributes on any element,
         * the attribute is stripped from output.
         *
         * **Validates: Requirements 3.2**
         */
        it('should strip dangerous event handler attributes from output (property-based)', () => {
            const dangerousAttrs = ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'];
            const safeElements = ['div', 'span', 'p', 'b', 'i'];

            fc.assert(
                fc.property(
                    fc.constantFrom(...dangerousAttrs),
                    fc.constantFrom(...safeElements),
                    (attr, element) => {
                        const input = `<${element} ${attr}="alert('xss')">text</${element}>`;
                        const result = renderThrough(input);

                        expect(result).not.toContain(attr);
                        expect(result).toContain('text');
                    },
                ),
                { numRuns: 50 },
            );
        });

        /**
         * Property: for all plain text strings (no HTML), the text passes through unchanged.
         *
         * **Validates: Requirements 3.3, 3.5**
         */
        it('should pass through plain text unchanged (property-based)', () => {
            fc.assert(
                fc.property(
                    fc.string({ minLength: 1, maxLength: 100 }).filter(s => !/<|>|&/.test(s) && s.trim().length > 0),
                    (text) => {
                        const result = renderThrough(text);
                        expect(result).toBe(text);
                    },
                ),
                { numRuns: 50 },
            );
        });
    });
});
