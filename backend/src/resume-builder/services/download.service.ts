import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import * as puppeteer from 'puppeteer';

// html-docx-js uses CommonJS module.exports = { asBlob }
// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlDocx = require('html-docx-js');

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
     * Wrap the rendered HTML in a page-optimized container for download.
     */
    private wrapForDownload(html: string, format: 'pdf' | 'docx', font?: string): string {
        const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);

        const fontConfig = font ? this.fontMap[font] : undefined;
        const fontFamily = fontConfig?.family || (font ? `'${font}', sans-serif` : '"Segoe UI", Arial, sans-serif');
        const fontImport = fontConfig?.importUrl
            ? `@import url('${fontConfig.importUrl}');`
            : '';

        const pageCSS = `
            ${fontImport}
            @page {
                size: A4;
                margin: 10mm;
            }
            * {
                box-sizing: border-box;
            }
            html, body {
                margin: 0;
                padding: 0;
                font-family: ${fontFamily};
                font-size: 11pt;
                line-height: 1.4;
                color: #1f2937;
            }
            body {
                padding: 0;
                width: 100%;
            }
            h1, h2, h3, h4 {
                margin-top: 6px;
                margin-bottom: 3px;
            }
            p {
                margin-top: 4px;
                margin-bottom: 4px;
                line-height: 1.4;
            }
            /* Keep personal/contact lines compact so header does not consume extra page height. */
            .contact,
            .contact-info,
            .contact-details,
            .personal-info,
            .personal_info,
            .header-left,
            .header-right,
            [class*="contact"],
            [class*="personal-info"],
            [class*="personal_info"] {
                line-height: 1.2 !important;
            }
            .contact p,
            .contact-info p,
            .contact-details p,
            .personal-info p,
            .personal_info p,
            .header-left p,
            .header-right p,
            [class*="contact"] p,
            [class*="personal-info"] p,
            [class*="personal_info"] p {
                margin-top: 0 !important;
                margin-bottom: 1px !important;
                line-height: 1.2 !important;
            }
            table {
                border-collapse: collapse;
            }
            td, th {
                padding: 2px 4px;
            }
            .header, .resume-header, [class*="header"] {
                padding-top: 4px !important;
                margin-top: 0 !important;
            }
            img {
                max-height: 40px;
                max-width: 120px;
            }
            .content, .body, .resume-body, [class*="body"], [class*="content"] {
                padding: 8px 0 !important;
            }
            ul, ol {
                margin: 3px 0;
                padding-left: 20px;
            }
            li {
                margin-bottom: 1px;
            }

            /* Keep content aligned and reduce awkward page breaks in downloads */
            .experience-item,
            .education-item,
            .project-item,
            .certification-item,
            .publication-item,
            .skill-category-group,
            .description-list,
            table,
            tr,
            td,
            th {
                break-inside: avoid;
                page-break-inside: avoid;
            }

            h1, h2, h3, h4 {
                break-after: avoid-page;
                page-break-after: avoid;
            }

            h1 + *,
            h2 + *,
            h3 + *,
            h4 + * {
                break-before: avoid-page;
                page-break-before: avoid;
            }

            p {
                orphans: 3;
                widows: 3;
            }

            /* Let long lists flow naturally while keeping each bullet item intact. */
            ul,
            ol,
            .description-list {
                break-inside: auto;
                page-break-inside: auto;
            }

            li {
                break-inside: avoid-page;
                page-break-inside: avoid;
                orphans: 1;
                widows: 1;
            }

            @media print {
                html, body {
                    margin: 0 !important;
                    padding: 0 !important;
                }

                .force-page-break-before {
                    break-before: page;
                    page-break-before: always;
                }

                /* Improve consistency between PDF pages and DOCX print previews */
                .experience-item,
                .education-item,
                .project-item,
                .certification-item,
                .publication-item,
                .skill-category-group {
                    break-inside: avoid-page;
                    page-break-inside: avoid;
                }

                h1, h2, h3, h4 {
                    break-after: avoid-page;
                    page-break-after: avoid;
                }
            }

            /* Resume section styles matching frontend preview */
            .experience-item, .education-item, .project-item, .certification-item {
                margin-bottom: 10px;
            }
            .experience-header, .education-header, .project-header, .certification-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .experience-dates, .education-dates, .project-dates, .certification-dates {
                color: #666;
                font-size: 0.9em;
            }
            .experience-description, .education-description, .project-description {
                margin-top: 4px;
            }
            .skill-tag {
                display: inline-block;
                background: #f0f0f0;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 2px;
                font-size: 0.9em;
            }
            .skill-category-group {
                margin-bottom: 4px;
            }
            .skill-category-inline {
                display: block;
                font-size: 0.9em;
                line-height: 1.6;
            }
            .skill-category-title {
                font-size: 0.95em;
                font-weight: 700;
                color: #1f2937;
                margin-bottom: 6px;
                padding-bottom: 3px;
                border-bottom: 1px solid #e5e7eb;
            }
            .skill-list {
                display: flex;
                flex-wrap: wrap;
                gap: 4px;
            }
            .skill-list.has-bars {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .skill-item {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .skill-name {
                min-width: 100px;
                font-size: 0.9em;
                color: #374151;
            }
            .skill-bar-container {
                flex: 1;
                height: 6px;
                background: #e5e7eb;
                border-radius: 3px;
                overflow: hidden;
                max-width: 150px;
            }
            .skill-bar-fill {
                height: 100%;
                background: #10B981;
                border-radius: 3px;
            }
            .company, .institution, .field, .certification-issuer {
                color: #555;
            }
            .project-link, .credential-link {
                color: #0066cc;
                text-decoration: none;
            }
            .credential-id {
                font-size: 0.85em;
                color: #666;
            }
            .publication-item {
                margin-bottom: 10px;
            }
            .publication-header {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: baseline;
            }
            .publication-publisher {
                color: #555;
                font-size: 0.9em;
            }
            .publication-date {
                color: #666;
                font-size: 0.9em;
            }
            .publication-link {
                color: #0066cc;
                text-decoration: none;
                font-size: 0.85em;
            }
            .publication-description {
                margin-top: 4px;
            }
            .description-list {
                margin: 2px 0;
                padding-left: 20px;
            }
            .description-list li {
                margin-bottom: 1px;
            }
        `;

        if (hasFullDoc) {
            if (/<head/i.test(html)) {
                return html.replace(
                    /<head([^>]*)>/i,
                    `<head$1><style>${pageCSS}</style>`
                );
            } else {
                return html.replace(
                    /<html([^>]*)>/i,
                    `<html$1><head><style>${pageCSS}</style></head>`
                );
            }
        }

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>${pageCSS}</style>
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

            await page.setContent(wrappedHTML, {
                waitUntil: 'domcontentloaded',
                timeout: 20000,
            });

            await new Promise(resolve => setTimeout(resolve, 500));

            // Insert dynamic page-break markers before export so headings stay with content
            // and item blocks avoid splitting across page boundaries.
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

                const findSectionLikeBlocks = (): Element[] => {
                    const sections = Array.from(document.querySelectorAll(sectionLikeSelector));
                    if (sections.length > 0) {
                        return sections;
                    }

                    const body = document.body;
                    if (!body || body.children.length !== 1) {
                        return [];
                    }

                    const wrapper = body.firstElementChild as HTMLElement | null;
                    if (!wrapper || wrapper.children.length <= 1) {
                        return [];
                    }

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

                    // Keep heading with at least one item when possible.
                    if (heading && sectionItems.length > 0) {
                        const headingTop = getTop(heading);
                        const firstItemBottom = getBottom(sectionItems[0]);
                        const yInPage = headingTop % pageHeightPx;
                        const remaining = pageHeightPx - yInPage;
                        const required = firstItemBottom - headingTop;

                        if (required > remaining && yInPage > 80) {
                            section.classList.add('force-page-break-before');
                        }
                    }

                    // Keep each item together where feasible.
                    sectionItems.forEach((item) => {
                        const itemTop = getTop(item);
                        const itemBottom = getBottom(item);
                        const itemHeight = itemBottom - itemTop;

                        if (itemHeight > pageHeightPx * 0.92) {
                            return;
                        }

                        const yInPage = itemTop % pageHeightPx;
                        const remaining = pageHeightPx - yInPage;
                        if (remaining < itemHeight && yInPage > 120) {
                            item.classList.add('force-page-break-before');
                        }
                    });
                });
            }, printablePageHeightPx);

            this.logger.log('Page content loaded, generating PDF...');

            const pdf = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '10mm',
                    right: '10mm',
                    bottom: '10mm',
                    left: '10mm',
                },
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
                try {
                    await browser.close();
                } catch (closeError) {
                    this.logger.error(`Error closing browser: ${closeError.message}`);
                }
            }

            throw new InternalServerErrorException(`Failed to generate PDF: ${error.message}`);
        }
    }

    async generateDOCX(html: string, filename: string, font?: string): Promise<Buffer> {
        try {
            this.logger.log(`Generating DOCX: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'docx', font);

            const converted = htmlDocx.asBlob(wrappedHTML);

            let buffer: Buffer;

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
                throw new Error(`Unexpected conversion result type: ${typeof converted}`);
            }

            this.logger.log(`Successfully generated DOCX: ${filename} (${buffer.length} bytes)`);
            return buffer;
        } catch (error) {
            this.logger.error(`DOCX generation error: ${error.message}`, error.stack);
            throw new InternalServerErrorException(`Failed to generate DOCX: ${error.message}`);
        }
    }
}
