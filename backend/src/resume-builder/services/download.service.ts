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
                margin-top: 8px;
                margin-bottom: 4px;
            }
            p {
                margin-top: 4px;
                margin-bottom: 6px;
                line-height: 1.45;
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
                margin: 4px 0;
                padding-left: 20px;
            }
            li {
                margin-bottom: 2px;
            }

            /* Keep content aligned and reduce awkward page breaks in downloads */
            section,
            .experience-item,
            .education-item,
            .project-item,
            .certification-item,
            .publication-item,
            .skill-category-group,
            .description-list,
            ul,
            ol,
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

            p, li {
                orphans: 3;
                widows: 3;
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
                margin-bottom: 16px;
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
                margin-bottom: 6px;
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
                margin-bottom: 16px;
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
                margin: 4px 0;
                padding-left: 20px;
            }
            .description-list li {
                margin-bottom: 2px;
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

            // Improve pagination by forcing a new page for sections that would start too close to the bottom.
            await page.evaluate(() => {
                const printablePageHeightPx = 1123 - Math.round((20 / 25.4) * 96); // A4 height minus top+bottom 10mm margins
                const minRemainingSpacePx = 140;

                const blocks = Array.from(
                    document.querySelectorAll(
                        'section, .experience-item, .education-item, .project-item, .certification-item, .publication-item, .skill-category-group'
                    )
                ) as HTMLElement[];

                blocks.forEach((block) => {
                    const rect = block.getBoundingClientRect();
                    const blockTop = rect.top + window.scrollY;
                    const blockHeight = rect.height;

                    if (blockTop <= 0 || blockHeight <= 0) return;

                    const yInPage = blockTop % printablePageHeightPx;
                    const remaining = printablePageHeightPx - yInPage;

                    // Only force-break if the block can reasonably fit on one page and would otherwise start at page bottom.
                    const canFitOnPage = blockHeight < printablePageHeightPx * 0.9;
                    const shouldBreak = remaining < minRemainingSpacePx && yInPage > 120;

                    if (canFitOnPage && shouldBreak) {
                        block.classList.add('force-page-break-before');
                    }
                });
            });

            await new Promise(resolve => setTimeout(resolve, 500));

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
