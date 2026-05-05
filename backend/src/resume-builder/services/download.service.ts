import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import * as puppeteer from 'puppeteer';

// html-to-docx generates native OOXML (better compatibility/fidelity than altChunk imports)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlToDocx = require('html-to-docx');

// html-docx-js uses Word altChunk import; keep as fallback for resilience.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlDocx = require('html-docx-js');

// Use jsdom to normalize fragile flex/floating layouts before DOCX conversion.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { JSDOM } = require('jsdom');

@Injectable()
export class DownloadService {
    private readonly logger = new Logger(DownloadService.name);

    private readonly fontMap: Record<string, { family: string; importUrl?: string }> = {
        'Liberation Sans': { family: '"Liberation Sans", Arial, sans-serif' },
        'Noto Sans': {
            family: '"Noto Sans", sans-serif',
            importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;700&display=swap',
        },
        'DejaVu Sans': { family: '"DejaVu Sans", Helvetica, Arial, sans-serif' },
        'Roboto': {
            family: '"Roboto", sans-serif',
            importUrl: 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
        },
        'Liberation Serif': { family: '"Liberation Serif", "Times New Roman", serif' },
        'Noto Serif': {
            family: '"Noto Serif", serif',
            importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;500;700&display=swap',
        },
        'DejaVu Serif': { family: '"DejaVu Serif", "Times New Roman", serif' },
        'Latin Modern Roman': { family: '"Latin Modern Roman", "Times New Roman", serif' },
    };

    /**
     * Prepare HTML for DOCX by replacing fragile flex/float row alignments
     * with explicit two-column tables (more reliable in HTML->DOCX conversion).
     */
    private prepareHtmlForDocx(html: string): string {
        try {
            const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);
            const fullHtml = hasFullDoc
                ? html
                : `<!DOCTYPE html><html><head></head><body>${html}</body></html>`;

            const dom = new JSDOM(fullHtml);
            const document = dom.window.document;

            // ========== STRIP ALL COLORS FOR DOCX ==========
            // Remove color-related CSS from all <style> tags
            const allStyleBlocks = Array.from(document.querySelectorAll('style'));
            allStyleBlocks.forEach((styleEl: any) => {
                let css = styleEl.textContent || '';
                // Remove color, background-color, background properties
                css = css.replace(/color\s*:\s*[^;]+;?/gi, '');
                css = css.replace(/background-color\s*:\s*[^;]+;?/gi, '');
                css = css.replace(/background\s*:\s*[^;]+;?/gi, '');
                // Keep border colors as black
                css = css.replace(/border(-\w+)?-color\s*:\s*[^;]+;?/gi, 'border$1-color: #000;');
                styleEl.textContent = css;
            });

            // Remove inline color styles from all elements
            const allElements = Array.from(document.querySelectorAll('*'));
            allElements.forEach((el: any) => {
                if (el.style) {
                    el.style.color = '';
                    el.style.backgroundColor = '';
                    el.style.background = '';
                    // Keep border colors as black
                    if (el.style.borderColor) el.style.borderColor = '#000';
                    if (el.style.borderTopColor) el.style.borderTopColor = '#000';
                    if (el.style.borderBottomColor) el.style.borderBottomColor = '#000';
                    if (el.style.borderLeftColor) el.style.borderLeftColor = '#000';
                    if (el.style.borderRightColor) el.style.borderRightColor = '#000';
                }
            });
            // ================================================

            const getDirectChildByClass = (parent: any, className: string): any => {
                return Array.from(parent?.children || []).find((node: any) => node?.classList?.contains(className)) || null;
            };

            const createTwoColTable = (
                leftNode: any,
                rightNode: any,
                className: string,
                rightWidthPercent: number,
                noWrapRight: boolean = true,
            ): any => {
                if (!leftNode || !rightNode || leftNode === rightNode) return null;
                if (leftNode.contains?.(rightNode) || rightNode.contains?.(leftNode)) return null;

                const leftWidthPercent = 100 - rightWidthPercent;

                const table = document.createElement('table');
                table.className = className;
                table.setAttribute('role', 'presentation');
                table.setAttribute('border', '0');
                table.setAttribute('cellpadding', '0');
                table.setAttribute('cellspacing', '0');
                table.style.width = '100%';
                table.style.borderCollapse = 'collapse';
                table.style.tableLayout = 'fixed';
                table.style.margin = '0';
                table.style.padding = '0';
                table.style.border = 'none';
                table.style.outline = 'none';

                const tbody = document.createElement('tbody');
                tbody.style.border = 'none';
                tbody.style.outline = 'none';
                const tr = document.createElement('tr');
                tr.style.border = 'none';
                tr.style.outline = 'none';

                const leftTd = document.createElement('td');
                leftTd.className = `${className}__left`;
                leftTd.style.width = `${leftWidthPercent}%`;
                leftTd.style.verticalAlign = 'top';
                leftTd.style.padding = '0';
                leftTd.style.textAlign = 'left';
                leftTd.style.border = 'none';
                leftTd.style.outline = 'none';
                leftTd.style.background = 'transparent';

                const rightTd = document.createElement('td');
                rightTd.className = `${className}__right`;
                rightTd.style.width = `${rightWidthPercent}%`;
                rightTd.style.verticalAlign = 'top';
                rightTd.style.padding = '0';
                rightTd.style.textAlign = 'right';
                rightTd.style.whiteSpace = noWrapRight ? 'nowrap' : 'normal';
                rightTd.style.wordBreak = noWrapRight ? 'normal' : 'break-word';
                rightTd.style.border = 'none';
                rightTd.style.outline = 'none';
                rightTd.style.background = 'transparent';

                leftNode.parentNode?.removeChild(leftNode);
                rightNode.parentNode?.removeChild(rightNode);

                leftTd.appendChild(leftNode);
                rightTd.appendChild(rightNode);

                tr.appendChild(leftTd);
                tr.appendChild(rightTd);
                tbody.appendChild(tr);
                table.appendChild(tbody);

                return table;
            };

            // Ã¢â€â‚¬Ã¢â€â‚¬ Centered header (our templates 165/166/167) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
            // The header has: h1 (name), .headline (job title), .contact (contact row)
            // DOCX doesn't support text-align:center on block elements reliably.
            // Convert to a single-column table with center-aligned cells.
            Array.from(document.querySelectorAll('.header, .resume-header')).forEach((header: any) => {
                // Skip if already has a two-column layout (header-left / header-right)
                if (header.querySelector('.header-left') || header.querySelector('.header-right')) return;
                if (header.querySelector('table.cp-docx-centered-header')) return;

                // Apply center alignment directly to all child elements
                Array.from(header.children).forEach((child: any) => {
                    child.style.textAlign = 'center';
                    child.style.display = 'block';
                    child.style.width = '100%';
                    // For the contact row (flex), convert to inline text
                    if (child.classList.contains('contact') || child.classList.contains('contact-info')) {
                        child.style.display = 'block';
                        child.style.textAlign = 'center';
                        // Convert flex children to inline spans separated by pipes
                        const spans = Array.from(child.querySelectorAll('span'));
                        if (spans.length > 0) {
                            spans.forEach((span: any) => {
                                span.style.display = 'inline';
                            });
                        }
                    }
                });

                // Wrap the entire header in a centered table for DOCX compatibility
                const table = document.createElement('table');
                table.className = 'cp-docx-centered-header';
                table.setAttribute('role', 'presentation');
                table.setAttribute('border', '0');
                table.setAttribute('cellpadding', '0');
                table.setAttribute('cellspacing', '0');
                table.style.width = '100%';
                table.style.borderCollapse = 'collapse';
                table.style.margin = '0 0 6px 0';

                const tbody = document.createElement('tbody');
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.style.textAlign = 'center';
                td.style.width = '100%';
                td.style.padding = '0';
                td.style.border = 'none';

                // Move all header children into the td
                while (header.firstChild) {
                    td.appendChild(header.firstChild);
                }

                tr.appendChild(td);
                tbody.appendChild(tr);
                table.appendChild(tbody);
                header.appendChild(table);
            });

            // Ã¢â€â‚¬Ã¢â€â‚¬ Two-column header (old templates with header-left / header-right) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
            Array.from(document.querySelectorAll('.header, .resume-header, .header-content')).forEach((header: any) => {
                if (header.querySelector('table.cp-docx-header-table')) return;

                const left = getDirectChildByClass(header, 'header-left') || header.querySelector('.header-left');
                const right = getDirectChildByClass(header, 'header-right') || header.querySelector('.header-right');

                if (!left || !right) return;

                const table = createTwoColTable(left, right, 'cp-docx-header-table', 38, false);
                if (!table) return;

                header.insertBefore(table, header.firstChild);
            });

            // Ã¢â€â‚¬Ã¢â€â‚¬ Experience / Education / Project rows Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
            const rowConfigs: Array<{ itemClass: string; leftClass: string; rightClass: string; rightFallbackClass?: string }> = [
                { itemClass: 'experience-item', leftClass: 'experience-header', rightClass: 'experience-dates' },
                { itemClass: 'education-item', leftClass: 'education-header', rightClass: 'education-dates' },
                { itemClass: 'project-item', leftClass: 'project-header', rightClass: 'project-dates' },
                { itemClass: 'certification-item', leftClass: 'certification-header', rightClass: 'certification-dates' },
                { itemClass: 'publication-item', leftClass: 'publication-header', rightClass: 'publication-date', rightFallbackClass: 'publication-publisher' },
            ];

            rowConfigs.forEach((cfg) => {
                Array.from(document.querySelectorAll(`.${cfg.itemClass}`)).forEach((item: any) => {
                    if (item.querySelector('table.cp-docx-row-table')) return;

                    const left = getDirectChildByClass(item, cfg.leftClass) || item.querySelector(`.${cfg.leftClass}`);
                    let right = getDirectChildByClass(item, cfg.rightClass) || item.querySelector(`.${cfg.rightClass}`);

                    if (!right && cfg.rightFallbackClass) {
                        right = getDirectChildByClass(item, cfg.rightFallbackClass) || item.querySelector(`.${cfg.rightFallbackClass}`);
                    }

                    if (!left || !right) return;

                    const table = createTwoColTable(left, right, 'cp-docx-row-table', 32);
                    if (!table) return;

                    item.insertBefore(table, item.firstChild);
                });
            });

            // -- Section borders for DOCX -----------------------------------------
            // html-to-docx does not reliably render CSS border-bottom on <section> or <h2>
            // elements. We inject explicit <div> separators instead.
            //
            // Two patterns are detected:
            //   1. section { border-bottom } — template 166 style: inject rule at END of section.
            //   2. h2 { border-bottom }      — templates 165/167 style: inject rule AFTER h2 (section start).
            const styleBlocks = Array.from(document.querySelectorAll('style'));
            const templateCss = styleBlocks.map((s: any) => s.textContent || '').join(' ');
            const hasSectionBorder = /section[^{]*\{[^}]*border-bottom/i.test(templateCss);
            const hasH2Border = /\bh2\b[^{]*\{[^}]*border-bottom/i.test(templateCss);

            if (hasSectionBorder) {
                // Template 166 style: bottom border on each section
                Array.from(document.querySelectorAll('section[data-section]')).forEach((section: any) => {
                    if (section.querySelector('.cp-docx-section-rule')) return;

                    const hr = document.createElement('div');
                    hr.className = 'cp-docx-section-rule';
                    hr.style.borderBottom = '1px solid #333';
                    hr.style.marginTop = '4px';
                    hr.style.marginBottom = '0';
                    hr.style.height = '0';
                    hr.style.lineHeight = '0';
                    hr.style.fontSize = '0';
                    hr.innerHTML = '&nbsp;';

                    // Append at END of section = bottom separator between sections
                    section.appendChild(hr);
                });
            } else if (hasH2Border) {
                // Templates 165/167 style: border under each section heading (h2)
                // Inject rule immediately AFTER each h2 so it appears as an underline
                Array.from(document.querySelectorAll('section[data-section] h2')).forEach((h2: any) => {
                    if (h2.nextSibling && (h2.nextSibling as HTMLElement).classList?.contains('cp-docx-section-rule')) return;

                    const hr = document.createElement('div');
                    hr.className = 'cp-docx-section-rule';
                    hr.style.borderBottom = '1px solid #333';
                    hr.style.marginTop = '2px';
                    hr.style.marginBottom = '4px';
                    hr.style.height = '0';
                    hr.style.lineHeight = '0';
                    hr.style.fontSize = '0';
                    hr.innerHTML = '&nbsp;';

                    // Insert immediately after h2 = underline for section heading
                    if (h2.parentNode) {
                        h2.parentNode.insertBefore(hr, h2.nextSibling);
                    }
                });
            }

            if (hasFullDoc) {
                return dom.serialize();
            }

            return document.body?.innerHTML || html;
        } catch (error) {
            this.logger.warn(`DOCX layout pre-processing skipped: ${error instanceof Error ? error.message : error}`);
            return html;
        }
    }

    /**
     * Wrap the rendered HTML in a page-optimized container for download.
     */
    private wrapForDownload(html: string, format: 'pdf' | 'docx', font?: string): string {
        const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);
        const isDocx = format === 'docx';

        const fontConfig = font ? this.fontMap[font] : undefined;
        const fontFamily = fontConfig?.family || (font ? `'${font}', sans-serif` : '"Segoe UI", Arial, sans-serif');
        const fontImport = fontConfig?.importUrl
            ? `@import url('${fontConfig.importUrl}');`
            : '';

        const pdfOnlyCss = !isDocx ? `
            ${fontImport}
            @page { size: A4; margin: 10mm; }
            * { box-sizing: border-box; }
            html, body { margin: 0 !important; padding: 0 !important; width: 100%; }
            html, body, body * { font-family: ${fontFamily}; }
            
            /* Section spacing - consistent and minimal */
            section, [data-section] { 
                margin-top: 8px !important; 
                margin-bottom: 0 !important; 
                padding-top: 0 !important;
                padding-bottom: 6px !important; 
            }
            
            /* First section should have no top margin */
            section:first-of-type, [data-section]:first-of-type {
                margin-top: 0 !important;
            }
            
            /* Heading spacing */
            h2, h3 { 
                margin-top: 0 !important; 
                margin-bottom: 4px !important; 
                padding-top: 0 !important;
                padding-bottom: 2px !important; 
            }
            
            /* Item spacing */
            .experience-item, .education-item, .project-item,
            .certification-item, .publication-item { 
                margin-bottom: 8px !important;
                margin-top: 0 !important;
                padding-top: 0 !important;
            }
            
            /* Last item in section should have no bottom margin */
            .experience-item:last-child, .education-item:last-child, 
            .project-item:last-child, .certification-item:last-child, 
            .publication-item:last-child {
                margin-bottom: 0 !important;
            }
            
            /* Description spacing */
            .experience-description, .education-description,
            .project-description, .publication-description { 
                margin-top: 3px !important; 
                margin-bottom: 0 !important;
            }
            
            .experience-description p, .education-description p,
            .project-description p { 
                margin: 0 !important; 
                padding: 0 !important;
            }
            
            /* List spacing */
            ul, ol { 
                margin: 2px 0 !important; 
                padding-left: 18px !important;
            }
            li { 
                margin-bottom: 2px !important; 
                line-height: 1.4 !important;
            }
            
            /* Page break rules */
            .experience-item, .education-item, .project-item,
            .certification-item, .publication-item, .skill-category-group {
                break-inside: avoid; 
                page-break-inside: avoid;
            }
            
            /* Headings should stay with content */
            h1, h2, h3, h4 { 
                break-after: avoid-page; 
                page-break-after: avoid; 
                orphans: 3;
                widows: 3;
            }
            
            /* Keep heading with next element */
            h2 + *, h3 + * { 
                break-before: avoid-page; 
                page-break-before: avoid; 
            }
            
            /* Lists can break but items should stay together */
            ul, ol, .description-list { 
                break-inside: auto; 
                page-break-inside: auto; 
            }
            
            li { 
                break-inside: avoid-page; 
                page-break-inside: avoid; 
                orphans: 2; 
                widows: 2; 
            }
            
            p { 
                orphans: 3; 
                widows: 3; 
            }
            
            /* Print media rules */
            @media print {
                html, body { 
                    margin: 0 !important; 
                    padding: 0 !important; 
                }
                
                /* Remove any top margin/padding when element is at page start */
                section, [data-section], .experience-item, .education-item, 
                .project-item, .certification-item, .publication-item {
                    page-break-after: auto;
                }
                
                .experience-item, .education-item, .project-item,
                .certification-item, .publication-item, .skill-category-group {
                    break-inside: avoid-page; 
                    page-break-inside: avoid;
                }
                
                h1, h2, h3, h4 { 
                    break-after: avoid-page; 
                    page-break-after: avoid; 
                }
            }
        ` : '';

        const docxOnlyCss = isDocx ? `
            ${fontImport}
            * { box-sizing: border-box; }
            html, body {
                margin: 0; padding: 0;
                font-family: ${fontFamily};
                font-size: 10.5pt; line-height: 1.35; color: #1f2937;
            }
            section, [data-section] { margin: 0; padding: 0; border: none !important; border-bottom: none !important; border-top: none !important; }
            h1 { font-size: 20pt; font-weight: 700; margin: 0; padding: 0; text-align: center; line-height: 1.2; border: none !important; }
            h2, h3 {
                font-size: 10pt; font-weight: 700; text-transform: uppercase;
                margin: 6pt 0 0 0; padding: 0; line-height: 1.2;
                border: none !important; border-bottom: none !important; border-top: none !important;
            }
            .headline { font-size: 11pt; text-align: center; display: block; margin: 1pt 0 2pt 0; padding: 0; }
            .headline:empty { display: none; }
            .contact, .contact-info, [class*="contact"] {
                display: block !important; text-align: center !important;
                width: 100% !important; white-space: normal !important;
                font-size: 9.5pt; margin: 1pt 0 0 0; padding: 0;
            }
            .contact span, [class*="contact"] span { display: inline !important; }
            .experience-header strong, .education-header strong,
            .project-header strong, .certification-header strong,
            .publication-header strong {
                font-size: 11.5pt !important; font-weight: 700 !important; line-height: 1.2 !important;
            }
            .experience-item, .education-item, .project-item,
            .certification-item, .publication-item { margin: 0 0 5pt 0; padding: 0; }
            .experience-header, .education-header, .project-header, .certification-header { display: block !important; }
            .experience-item > .experience-header, .education-item > .education-header {
                float: left; width: 68%; display: block !important;
            }
            .experience-item > .experience-dates, .education-item > .education-dates {
                float: right; width: 32%; text-align: right; white-space: nowrap;
                font-size: 9.5pt; font-weight: 400; margin: 0; padding: 0;
            }
            .experience-item > .experience-description, .education-item > .education-description {
                clear: both; margin: 1pt 0 0 0; padding: 0;
            }
            .experience-item::after, .education-item::after { content: ''; display: block; clear: both; }
            .experience-description, .education-description,
            .project-description, .publication-description { font-size: 10.5pt; margin: 1pt 0 0 0; }
            .experience-description p, .education-description p,
            .project-description p, .publication-description p { margin: 0; padding: 0; line-height: 1.3; }
            .company, .institution, .certification-issuer { font-size: 10pt; font-weight: 400; }
            .experience-dates, .education-dates, .project-dates,
            .certification-dates, .publication-date { font-size: 9.5pt; font-weight: 400; }
            .skill-category-inline { display: block; font-size: 10.5pt; line-height: 1.4; }
            .skill-category-group { margin: 0 0 2pt 0; padding: 0; }
            .skill-tag { display: inline-block; background: #f0f0f0; padding: 1pt 4pt; border-radius: 3pt; margin: 1pt; font-size: 10pt; }
            ul, ol { margin: 1pt 0; padding-left: 14pt; }
            li { margin: 0; padding: 0; line-height: 1.3; font-size: 10.5pt; }
            .description-list { margin: 1pt 0; padding-left: 14pt; }
            .description-list li { margin: 0; line-height: 1.25; }
            .certification-item, .certification-item * { font-weight: 400; }
            .certification-header strong { font-weight: 700; font-size: 11.5pt !important; }
            .summary, .resume-summary-text {
                word-spacing: normal; letter-spacing: normal; text-align: left;
                line-height: 1.4; font-size: 10.5pt; margin: 0; padding: 0;
            }
            .cp-docx-centered-header { width: 100% !important; border-collapse: collapse !important; margin: 0 0 4pt 0 !important; }
            .cp-docx-centered-header td { text-align: center !important; width: 100% !important; padding: 0 !important; border: none !important; }
            .cp-docx-section-rule {
                display: block !important; border-bottom: 1px solid #333 !important;
                margin: 1pt 0 3pt 0 !important; height: 1px !important;
                line-height: 0 !important; font-size: 1px !important; overflow: hidden !important;
            }
            .header, .resume-header, .header-content { display: block !important; width: 100% !important; overflow: hidden !important; }
            .header-left { display: block !important; float: left !important; width: 62% !important; box-sizing: border-box !important; }
            .header-right { display: block !important; float: right !important; width: 38% !important; box-sizing: border-box !important; text-align: right !important; }
            .header::after, .resume-header::after, .header-content::after { content: ''; display: block; clear: both; }
            .cp-docx-header-table, .cp-docx-row-table {
                width: 100% !important; border-collapse: collapse !important; table-layout: fixed !important;
                margin: 0 !important; padding: 0 !important; border: none !important; outline: none !important; background: transparent !important;
            }
            .cp-docx-header-table tbody, .cp-docx-header-table tr,
            .cp-docx-row-table tbody, .cp-docx-row-table tr { border: none !important; outline: none !important; background: transparent !important; }
            .cp-docx-header-table td, .cp-docx-row-table td {
                border: none !important; outline: none !important; padding: 0 !important; vertical-align: top !important; background: transparent !important;
            }
            .cp-docx-header-table td:last-child, .cp-docx-row-table td:last-child { text-align: right !important; }
            .cp-docx-header-table .cp-docx-header-table__right { white-space: normal !important; word-break: break-word !important; }
            .cp-docx-row-table .cp-docx-row-table__right { white-space: nowrap !important; }
            .cp-docx-header-table .header-left, .cp-docx-header-table .header-right,
            .cp-docx-row-table .experience-header, .cp-docx-row-table .education-header,
            .cp-docx-row-table .project-header, .cp-docx-row-table .certification-header,
            .cp-docx-row-table .experience-dates, .cp-docx-row-table .education-dates,
            .cp-docx-row-table .project-dates, .cp-docx-row-table .certification-dates {
                float: none !important; width: auto !important; margin: 0 !important; clear: none !important;
            }
        ` : '';

        const injectCss = isDocx ? docxOnlyCss : pdfOnlyCss;

        if (hasFullDoc) {
            if (isDocx) {
                if (/<head/i.test(html)) {
                    return html.replace(/<head([^>]*)>/i, `<head$1><style>${injectCss}</style>`);
                }
                return html.replace(/<html([^>]*)>/i, `<html$1><head><style>${injectCss}</style></head>`);
            } else {
                // PDF: inject AFTER the last </style> so template CSS takes precedence
                const lastStyleEnd = html.lastIndexOf('</style>');
                if (lastStyleEnd !== -1) {
                    return html.slice(0, lastStyleEnd + '</style>'.length)
                        + `<style>${injectCss}</style>`
                        + html.slice(lastStyleEnd + '</style>'.length);
                }
                if (/<head/i.test(html)) {
                    return html.replace(/<head([^>]*)>/i, `<head$1><style>${injectCss}</style>`);
                }
                return html.replace(/<html([^>]*)>/i, `<html$1><head><style>${injectCss}</style></head>`);
            }
        }

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>${injectCss}</style>
</head>
<body>
    ${html}
</body>
</html>`;
    }

    async generatePDF(html: string, filename: string, font?: string): Promise<Buffer> {
        let browser: puppeteer.Browser | null = null;

        try {
            this.logger.log(`Generating PDF: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'pdf', font);

            const launchOptions: puppeteer.PuppeteerLaunchOptions = {
                headless: true,
                timeout: 60000,
                protocolTimeout: 60000,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--disable-gpu',
                    '--disable-extensions',
                    '--disable-background-networking',
                    '--disable-default-apps',
                    '--disable-sync',
                    '--no-first-run',
                    '--no-zygote',
                ],
            };

            if (process.env.PUPPETEER_EXECUTABLE_PATH) {
                launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
            }

            browser = await puppeteer.launch(launchOptions);

            this.logger.log('Browser launched successfully');

            const page = await browser.newPage();
            page.setDefaultNavigationTimeout(30000);
            page.setDefaultTimeout(30000);
            await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
            await page.emulateMediaType('print');

            await page.setContent(wrappedHTML, {
                waitUntil: 'domcontentloaded',
                timeout: 20000,
            });

            await new Promise(resolve => setTimeout(resolve, 500));

            const printablePageHeightPx = 1123 - (Math.round((10 / 25.4) * 96) * 2);
            await page.evaluate((pageHeightPx: number) => {
                const itemSelector = [
                    '[data-resume-item]',
                    '.experience-item',
                    '.education-item',
                    '.project-item',
                    '.certification-item',
                    '.publication-item',
                    '.skill-category-group',
                ].join(', ');
                const sectionLikeSelector = 'section, [data-section], [data-resume-section], .resume-section';

                const getTop = (el: Element): number => el.getBoundingClientRect().top + window.scrollY;
                const getBottom = (el: Element): number => el.getBoundingClientRect().bottom + window.scrollY;
                const getHeight = (el: Element): number => el.getBoundingClientRect().height;

                const getContentRoot = (): HTMLElement => {
                    const body = document.body;
                    if (!body) return document.documentElement as HTMLElement;
                    if (body.children.length === 1) {
                        const soleChild = body.firstElementChild as HTMLElement | null;
                        if (soleChild && soleChild.children.length > 1) {
                            return soleChild;
                        }
                    }
                    return body as HTMLElement;
                };

                const contentRoot = getContentRoot();
                const rootStyles = window.getComputedStyle(contentRoot);
                const rootPaddingTop = parseFloat(rootStyles.paddingTop || '0') || 0;
                const pageOffsetPx = getTop(contentRoot) + rootPaddingTop;

                const normalizeToPage = (value: number): number => {
                    const normalized = value - pageOffsetPx;
                    const mod = normalized % pageHeightPx;
                    return mod < 0 ? mod + pageHeightPx : mod;
                };

                const findSectionLikeBlocks = (): Element[] => {
                    const sections = Array.from(document.querySelectorAll(sectionLikeSelector));
                    if (sections.length > 0) return sections;
                    const body = document.body;
                    if (!body || body.children.length !== 1) return [];
                    const wrapper = body.firstElementChild as HTMLElement | null;
                    if (!wrapper || wrapper.children.length <= 1) return [];
                    return Array.from(wrapper.children).filter((child) => {
                        const hasHeading = Array.from(child.children).some((node) => /^H[1-4]$/.test(node.tagName));
                        const hasItems = Boolean(child.querySelector(itemSelector));
                        return hasHeading || hasItems;
                    });
                };

                const sections = findSectionLikeBlocks();

                sections.forEach((section) => {
                    const heading = section.querySelector('h1, h2, h3, h4');
                    const sectionItems = Array.from(section.querySelectorAll(itemSelector)).filter((item) => {
                        const nearestSectionLike = item.closest(sectionLikeSelector);
                        return nearestSectionLike ? nearestSectionLike === section : true;
                    });

                    if (heading) {
                        const headingTop = getTop(heading);
                        const headingHeight = getHeight(heading);
                        const yInPage = normalizeToPage(headingTop);

                        // If section has items, check if heading + first item fit together
                        if (sectionItems.length > 0) {
                            const firstItem = sectionItems[0];
                            const firstItemHeight = getHeight(firstItem);
                            const combinedHeight = Math.max(
                                getBottom(firstItem) - headingTop,
                                headingHeight + firstItemHeight
                            ) + 8;
                            const remaining = pageHeightPx - yInPage;

                            // If heading + first item don't fit on current page, move section to next page
                            if (combinedHeight > remaining && yInPage > 100) {
                                (section as HTMLElement).style.breakBefore = 'page';
                                (section as HTMLElement).style.pageBreakBefore = 'always';
                                (section as HTMLElement).style.marginTop = '0';
                                (section as HTMLElement).style.paddingTop = '0';
                            }
                        } else {
                            // Section has no items, just check if heading fits
                            const remaining = pageHeightPx - yInPage;
                            if (headingHeight + 40 > remaining && yInPage > 100) {
                                (section as HTMLElement).style.breakBefore = 'page';
                                (section as HTMLElement).style.pageBreakBefore = 'always';
                                (section as HTMLElement).style.marginTop = '0';
                                (section as HTMLElement).style.paddingTop = '0';
                            }
                        }
                    }

                    // Handle individual items within the section
                    sectionItems.forEach((item) => {
                        const itemTop = getTop(item);
                        const itemHeight = getHeight(item);

                        // For very tall items (>85% of page height), allow them to span multiple pages
                        if (itemHeight > pageHeightPx * 0.85) {
                            (item as HTMLElement).style.breakInside = 'auto';
                            (item as HTMLElement).style.pageBreakInside = 'auto';
                            return;
                        }

                        // Check if item fits on current page
                        const yInPage = normalizeToPage(itemTop);
                        const remaining = pageHeightPx - yInPage;

                        // If item doesn't fit and we're not at the very top of the page, move to next page
                        if (itemHeight > remaining && yInPage > 120) {
                            (item as HTMLElement).style.breakBefore = 'page';
                            (item as HTMLElement).style.pageBreakBefore = 'always';
                            (item as HTMLElement).style.marginTop = '0';
                            (item as HTMLElement).style.paddingTop = '0';
                        }
                    });
                });
            }, printablePageHeightPx);

            this.logger.log('Page content loaded, generating PDF...');

            const pdf = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
                timeout: 30000,
            });

            this.logger.log(`PDF generated: ${pdf.length} bytes`);

            await browser.close();
            browser = null;

            this.logger.log(`Successfully generated PDF: ${filename}`);
            return Buffer.from(pdf);
        } catch (error) {
            this.logger.error(`PDF generation error: ${error.message}`, error.stack);
            if (browser) {
                try { await browser.close(); } catch (closeError) {
                    this.logger.error(`Error closing browser: ${closeError.message}`);
                }
            }
            throw new InternalServerErrorException(`Failed to generate PDF: ${error.message}`);
        }
    }

    async generateDOCX(html: string, filename: string, font?: string): Promise<Buffer> {
        try {
            this.logger.log(`Generating DOCX: ${filename}`);

            const normalizedHtml = this.prepareHtmlForDocx(html);
            const wrappedHTML = this.wrapForDownload(normalizedHtml, 'docx', font);

            let buffer: Buffer;

            try {
                const nativeConverted = await htmlToDocx(
                    wrappedHTML,
                    null,
                    {
                        orientation: 'portrait',
                        pageSize: { width: 11906, height: 16838 },
                        margins: { top: 567, right: 567, bottom: 567, left: 567, header: 360, footer: 360, gutter: 0 },
                        font: font || 'Calibri',
                        fontSize: 22,
                        complexScriptFontSize: 22,
                    }
                );

                if (Buffer.isBuffer(nativeConverted)) {
                    buffer = nativeConverted;
                } else if (nativeConverted instanceof Uint8Array) {
                    buffer = Buffer.from(nativeConverted);
                } else if (nativeConverted && typeof nativeConverted.arrayBuffer === 'function') {
                    const arrayBuffer = await nativeConverted.arrayBuffer();
                    buffer = Buffer.from(arrayBuffer);
                } else if (nativeConverted instanceof ArrayBuffer) {
                    buffer = Buffer.from(nativeConverted);
                } else {
                    throw new Error(`Unexpected native conversion result type: ${typeof nativeConverted}`);
                }
            } catch (nativeError) {
                this.logger.warn(`html-to-docx failed, falling back to html-docx-js: ${nativeError instanceof Error ? nativeError.message : nativeError}`);

                const converted = htmlDocx.asBlob(wrappedHTML, {
                    orientation: 'portrait',
                    margins: { top: 567, right: 567, bottom: 567, left: 567 },
                });

                if (Buffer.isBuffer(converted)) {
                    buffer = converted;
                } else if (converted && typeof converted.arrayBuffer === 'function') {
                    const arrayBuffer = await converted.arrayBuffer();
                    buffer = Buffer.from(arrayBuffer);
                } else if (converted instanceof ArrayBuffer) {
                    buffer = Buffer.from(converted);
                } else if (typeof converted === 'string') {
                    buffer = Buffer.from(converted, 'binary');
                } else {
                    throw new Error(`Unexpected fallback conversion result type: ${typeof converted}`);
                }
            }

            this.logger.log(`Successfully generated DOCX: ${filename} (${buffer.length} bytes)`);
            return buffer;
        } catch (error) {
            this.logger.error(`DOCX generation error: ${error.message}`, error.stack);
            throw new InternalServerErrorException(`Failed to generate DOCX: ${error.message}`);
        }
    }
}
