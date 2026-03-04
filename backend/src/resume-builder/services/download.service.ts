import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import * as puppeteer from 'puppeteer';

// html-docx-js uses CommonJS module.exports = { asBlob }
// eslint-disable-next-line @typescript-eslint/no-var-requires
const htmlDocx = require('html-docx-js');

@Injectable()
export class DownloadService {
    private readonly logger = new Logger(DownloadService.name);

    /**
     * Wrap the rendered HTML in a page-optimized container for download.
     */
    private wrapForDownload(html: string, format: 'pdf' | 'docx'): string {
        const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);

        const pageCSS = `
            @page {
                size: A4;
                margin: 15mm;
            }
            * {
                box-sizing: border-box;
            }
            html, body {
                margin: 0;
                padding: 0;
                font-family: 'Segoe UI', Arial, sans-serif;
                font-size: 11pt;
                line-height: 1.4;
                color: #1f2937;
            }
            body {
                padding: 0;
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

    async generatePDF(html: string, filename: string): Promise<Buffer> {
        let browser: puppeteer.Browser | null = null;

        try {
            this.logger.log(`Generating PDF: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'pdf');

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

            await page.setContent(wrappedHTML, {
                waitUntil: 'domcontentloaded',
                timeout: 20000,
            });

            await new Promise(resolve => setTimeout(resolve, 500));

            this.logger.log('Page content loaded, generating PDF...');

            const pdf = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '15mm',
                    right: '15mm',
                    bottom: '15mm',
                    left: '15mm',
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

    async generateDOCX(html: string, filename: string): Promise<Buffer> {
        try {
            this.logger.log(`Generating DOCX: ${filename}`);

            const wrappedHTML = this.wrapForDownload(html, 'docx');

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
