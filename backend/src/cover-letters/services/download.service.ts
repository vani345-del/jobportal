import { Injectable, Logger } from '@nestjs/common';
import * as puppeteer from 'puppeteer';

// html-docx-js uses CommonJS module.exports = { asBlob }
// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlDocx = require('html-docx-js');

@Injectable()
export class DownloadService {
    private readonly logger = new Logger(DownloadService.name);

    /**
     * Wrap the rendered HTML in a single-page-optimized container.
     * This prevents the cover letter from overflowing onto 2 pages.
     */
    private wrapForDownload(html: string, format: 'pdf' | 'docx'): string {
        // If the HTML already has <html> and <body>, inject CSS into the existing structure
        const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);

        const pageCSS = `
            @page {
                size: A4;
                margin: ${format === 'pdf' ? '12mm' : '10mm'};
            }
            * {
                box-sizing: border-box !important;
            }
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                font-family: 'Segoe UI', Arial, sans-serif !important;
                font-size: 11pt !important;
                line-height: 1.45 !important;
                color: #1f2937 !important;
                width: 100% !important;
                max-width: 100% !important;
            }
            body.cl-one-page {
                overflow: hidden !important;
                max-height: 273mm !important;
            }
            .cl-page {
                width: 100% !important;
                max-width: 100% !important;
                max-height: ${format === 'pdf' ? '273mm' : 'none'} !important;
                overflow: hidden !important;
            }
            /* Reduce excessive spacing from templates */
            h1, h2, h3, h4 {
                margin-top: 0 !important;
                margin-bottom: 6px !important;
                line-height: 1.2 !important;
            }
            p {
                margin-top: 0 !important;
                margin-bottom: 10px !important;
                line-height: 1.5 !important;
                white-space: pre-line !important;
            }
            p + p {
                margin-top: 4px !important;
            }
            section, article, [class*="section"] {
                margin-bottom: 10px !important;
            }
            li {
                margin-bottom: 6px !important;
                line-height: 1.45 !important;
            }
            /* Compact table/div layouts */
            table {
                border-collapse: collapse !important;
                width: 100% !important;
            }
            td, th {
                padding: 2px 3px !important;
            }
            /* Remove extra top padding that pushes content down */
            .header, .cover-letter-header, [class*="header"] {
                padding-top: 0 !important;
                margin-top: 0 !important;
                margin-bottom: 4px !important;
            }
            /* Shrink images/logos if they exist */
            img {
                max-height: 28px !important;
                max-width: 90px !important;
            }
            /* Ensure content fits one page */
            .content, .body, .cover-letter-body, [class*="body"], [class*="content"] {
                padding: 0 !important;
                margin: 0 !important;
                line-height: 1.45 !important;
            }
            .cl-page {
                padding: 0 !important;
            }
            br {
                line-height: 1.35 !important;
            }
            /* Avoid overflowing long paragraphs in print/download */
            p, li, div {
                word-break: break-word !important;
                overflow-wrap: break-word !important;
            }
        `;

        if (hasFullDoc) {
            let updatedHtml = html;

            // Inject the CSS into the existing <head>
            if (/<head/i.test(updatedHtml)) {
                updatedHtml = updatedHtml.replace(
                    /<head([^>]*)>/i,
                    `<head$1><style>${pageCSS}</style>`
                );
            } else {
                updatedHtml = updatedHtml.replace(
                    /<html([^>]*)>/i,
                    `<html$1><head><style>${pageCSS}</style></head>`
                );
            }

            // Force one-page wrapper even for full HTML templates.
            updatedHtml = updatedHtml.replace(/<body([^>]*)>/i, '<body$1 class="cl-one-page"><div class="cl-page">');
            updatedHtml = updatedHtml.replace(/<\/body>/i, '</div></body>');

            return updatedHtml;
        }

        // Wrap fragment HTML in a full document
        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>${pageCSS}</style>
</head>
<body>
    <div class="cl-page">${html}</div>
</body>
</html>`;
    }

    async generatePDF(html: string, filename: string): Promise<Buffer> {
        let browser: puppeteer.Browser | null = null;

        try {
            this.logger.log(`Generating PDF: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'pdf');

            // Launch browser with robust settings for Windows and Docker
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

            // Use the system Chromium if specified (e.g., in Docker/Railway), otherwise default
            if (process.env.PUPPETEER_EXECUTABLE_PATH) {
                launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
            }

            browser = await puppeteer.launch(launchOptions);

            this.logger.log('Browser launched successfully');

            const page = await browser.newPage();
            page.setDefaultNavigationTimeout(30000);
            page.setDefaultTimeout(30000);

            await page.setContent(wrappedHTML, {
                waitUntil: 'domcontentloaded',
                timeout: 20000,
            });

            // Small delay to ensure styles are applied
            await new Promise(resolve => setTimeout(resolve, 500));

            // Fit content into a single A4 page by applying a dynamic scale if needed.
            // A4 height at ~96dpi is ~1123px. With 12mm top+bottom margins, printable height is ~1030px.
            const fitResult = await page.evaluate(() => {
                const body = document.body as HTMLElement | null;
                if (!body) {
                    return { scale: 1, contentHeight: 0, targetHeight: 1030 };
                }

                body.style.transform = 'none';
                body.style.transformOrigin = 'top left';
                body.style.width = '100%';

                const contentHeight = Math.max(
                    document.documentElement.scrollHeight || 0,
                    body.scrollHeight || 0,
                    body.getBoundingClientRect().height || 0,
                );

                const targetHeight = 1030;
                const computedScale = contentHeight > targetHeight
                    ? Math.max(0.72, Math.min(1, targetHeight / contentHeight))
                    : 1;

                if (computedScale < 1) {
                    body.style.transform = `scale(${computedScale})`;
                    body.style.transformOrigin = 'top left';
                    body.style.width = `${100 / computedScale}%`;
                    body.style.overflow = 'hidden';
                }

                return {
                    scale: computedScale,
                    contentHeight,
                    targetHeight,
                };
            });

            this.logger.log(`One-page fit scaling applied: scale=${fitResult.scale}, contentHeight=${fitResult.contentHeight}`);

            this.logger.log('Page content loaded, generating PDF...');

            // Generate single-page PDF with tight margins
            const pdf = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '12mm',
                    right: '12mm',
                    bottom: '12mm',
                    left: '12mm',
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

            throw new Error(`Failed to generate PDF: ${error.message}`);
        }
    }

    async generateDOCX(html: string, filename: string): Promise<Buffer> {
        try {
            this.logger.log(`Generating DOCX: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'docx');

            // html-docx-js asBlob() converts HTML string to a Blob-like buffer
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
            throw new Error(`Failed to generate DOCX: ${error.message}`);
        }
    }
}
