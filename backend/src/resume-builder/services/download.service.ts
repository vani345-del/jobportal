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

            const getDirectChildByClass = (parent: any, className: string): any => {
                return Array.from(parent?.children || []).find((node: any) => node?.classList?.contains(className)) || null;
            };

            const createTwoColTable = (
                leftNode: any,
                rightNode: any,
                className: string,
                rightWidthPx: number,
                noWrapRight: boolean = true,
            ): any => {
                if (!leftNode || !rightNode || leftNode === rightNode) return null;
                if (leftNode.contains?.(rightNode) || rightNode.contains?.(leftNode)) return null;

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
                leftTd.style.width = '100%';
                leftTd.style.verticalAlign = 'top';
                leftTd.style.padding = '0';
                leftTd.style.textAlign = 'left';
                leftTd.style.border = 'none';
                leftTd.style.outline = 'none';
                leftTd.style.background = 'transparent';

                const rightTd = document.createElement('td');
                rightTd.className = `${className}__right`;
                rightTd.style.width = `${rightWidthPx}px`;
                rightTd.style.minWidth = `${rightWidthPx}px`;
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

            // Header: keep name/left content and right contact content in a stable two-column table.
            Array.from(document.querySelectorAll('.header, .resume-header, .header-content')).forEach((header: any) => {
                if (header.querySelector('table.cp-docx-header-table')) return;

                const left = getDirectChildByClass(header, 'header-left') || header.querySelector('.header-left');
                const right = getDirectChildByClass(header, 'header-right') || header.querySelector('.header-right');

                if (!left || !right) return;

                const table = createTwoColTable(left, right, 'cp-docx-header-table', 260, false);
                if (!table) return;

                header.insertBefore(table, header.firstChild);
            });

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

                    const table = createTwoColTable(left, right, 'cp-docx-row-table', 210);
                    if (!table) return;

                    item.insertBefore(table, item.firstChild);
                });
            });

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

        const docxLayoutCss = isDocx
            ? `
            /* DOCX fallback rules: Word conversion is more reliable with floats than flex. */
            .experience-item,
            .education-item,
            .project-item,
            .certification-item,
            .publication-item {
                margin-bottom: 10px !important;
            }

            .experience-header,
            .education-header,
            .project-header,
            .certification-header,
            .publication-header {
                display: block !important;
            }

            .experience-header strong,
            .education-header strong,
            .project-header strong,
            .certification-header strong,
            .publication-header strong {
                font-size: 11.5pt !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
            }

            .experience-item > .experience-header,
            .education-item > .education-header {
                float: left;
                width: 68%;
                display: block !important;
            }

            .experience-item .company,
            .education-item .field {
                margin-left: 6px !important;
            }

            .experience-item > .experience-dates,
            .education-item > .education-dates {
                float: right;
                width: 32%;
                text-align: right;
                white-space: nowrap;
                margin-top: 0 !important;
                margin-bottom: 1px !important;
                line-height: 1.2 !important;
            }

            .experience-item > .experience-description,
            .education-item > .education-description {
                clear: both;
                margin-top: 2px !important;
            }

            .experience-item::after,
            .education-item::after {
                content: '';
                display: block;
                clear: both;
            }

            .experience-description p,
            .education-description p,
            .project-description p,
            .publication-description p {
                margin-top: 1px !important;
                margin-bottom: 1px !important;
                line-height: 1.3 !important;
            }

            .experience-dates,
            .education-dates,
            .project-dates,
            .certification-dates,
            .publication-date,
            .publication-publisher,
            .institution,
            .company,
            .field,
            .project-link,
            .credential-id,
            .credential-link,
            .publication-link,
            .skill-name,
            .skill-category-inline {
                font-size: 11pt !important;
                font-weight: 400 !important;
            }

            /* Certification details must match other section body text (not bold). */
            .certification-item,
            .certification-item * {
                font-weight: 400 !important;
            }

            .certification-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }

            .description-list {
                margin-top: 1px !important;
                margin-bottom: 2px !important;
                padding-left: 16px !important;
            }

            .description-list li {
                margin-bottom: 0 !important;
                line-height: 1.25 !important;
            }

            /* Keep template two-column header layouts stable in DOCX (Word has weaker flex support). */
            .header,
            .resume-header,
            .header-content {
                display: block !important;
                width: 100% !important;
                overflow: hidden !important;
            }

            .header-left {
                display: block !important;
                float: left !important;
                width: 62% !important;
                box-sizing: border-box !important;
            }

            .header-right {
                display: block !important;
                float: right !important;
                width: 38% !important;
                box-sizing: border-box !important;
                text-align: right !important;
                white-space: normal !important;
            }

            .header::after,
            .resume-header::after,
            .header-content::after {
                content: '';
                display: block;
                clear: both;
            }

            .header-right .contact,
            .header-right .contact-info,
            .header-right .contact-details {
                display: block !important;
                width: 100% !important;
                text-align: right !important;
            }

            /* Normalize contact blocks that were designed with flex so DOCX keeps predictable inline text flow. */
            .contact,
            .contact-info,
            .contact-details,
            [class*="contact"] {
                display: block !important;
                width: 100% !important;
                white-space: normal !important;
            }

            .contact span,
            .contact-info span,
            .contact-details span,
            [class*="contact"] span {
                display: inline !important;
                float: none !important;
            }

            .contact .separator,
            .contact-info .separator,
            .contact-details .separator,
            [class*="contact"] .separator {
                display: inline !important;
                margin-left: 4px !important;
                margin-right: 4px !important;
            }

            .cp-docx-header-table,
            .cp-docx-row-table {
                width: 100% !important;
                border-collapse: collapse !important;
                table-layout: fixed !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                outline: none !important;
                background: transparent !important;
            }

            .cp-docx-header-table tbody,
            .cp-docx-header-table tr,
            .cp-docx-row-table tbody,
            .cp-docx-row-table tr {
                border: none !important;
                outline: none !important;
                background: transparent !important;
            }

            .cp-docx-header-table td,
            .cp-docx-row-table td {
                border: none !important;
                outline: none !important;
                padding: 0 !important;
                vertical-align: top !important;
                background: transparent !important;
            }

            .cp-docx-header-table td:last-child,
            .cp-docx-row-table td:last-child {
                text-align: right !important;
            }

            .cp-docx-header-table .cp-docx-header-table__left {
                width: auto !important;
            }

            .cp-docx-header-table .cp-docx-header-table__right {
                white-space: normal !important;
                word-break: break-word !important;
            }

            .cp-docx-row-table .cp-docx-row-table__right {
                white-space: nowrap !important;
            }

            .cp-docx-header-table .header-left,
            .cp-docx-header-table .header-right,
            .cp-docx-row-table .experience-header,
            .cp-docx-row-table .education-header,
            .cp-docx-row-table .project-header,
            .cp-docx-row-table .certification-header,
            .cp-docx-row-table .publication-header,
            .cp-docx-row-table .experience-dates,
            .cp-docx-row-table .education-dates,
            .cp-docx-row-table .project-dates,
            .cp-docx-row-table .certification-dates,
            .cp-docx-row-table .publication-date,
            .cp-docx-row-table .publication-publisher {
                float: none !important;
                width: auto !important;
                margin: 0 !important;
                clear: none !important;
            }

            /* Fix summary text spacing so words don't look stretched compared to other sections. */
            .summary,
            .resume-summary-text,
            [data-section="summary"] p,
            [data-section="summary"] li,
            [class*="summary"] p,
            [class*="profile"] p,
            [class*="about"] p {
                word-spacing: normal !important;
                letter-spacing: normal !important;
                text-align: left !important;
                line-height: 1.5 !important;
            }
            `
            : '';

        const pageCSS = `
            ${fontImport}
            @page {
                size: A4;
                margin: 10mm;
            }
            :root {
                --cp-export-base-font-size: 11pt;
                --cp-export-main-headline-font-size: 20pt;
                --cp-export-section-heading-font-size: 13pt;
                --cp-export-item-heading-font-size: 11.5pt;
            }
            * {
                box-sizing: border-box;
            }
            html, body {
                margin: 0;
                padding: 0;
                font-family: ${fontFamily};
                font-size: var(--cp-export-base-font-size);
                line-height: 1.4;
                color: #1f2937;
            }
            body {
                padding: 0;
                width: 100%;
            }
            h1,
            .full-name,
            .full_name,
            .resume-name,
            .candidate-name,
            [class*="full-name"],
            [class*="resume-name"],
            [class*="candidate-name"] {
                font-size: var(--cp-export-main-headline-font-size) !important;
                line-height: 1.15 !important;
                font-weight: 700 !important;
                margin-top: 0 !important;
                margin-bottom: 4px !important;
            }
            section > h2,
            section > h3,
            [data-section] > h2,
            [data-section] > h3,
            .section-title,
            .section-heading {
                font-size: var(--cp-export-section-heading-font-size) !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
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
            .experience-header strong,
            .education-header strong,
            .project-header strong,
            .certification-header strong,
            .publication-header strong {
                font-size: var(--cp-export-item-heading-font-size) !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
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

            ${docxLayoutCss}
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

            const normalizedHtml = this.prepareHtmlForDocx(html);
            const wrappedHTML = this.wrapForDownload(normalizedHtml, 'docx', font);

            let buffer: Buffer;

            try {
                // Primary path: native DOCX generation for closer parity with browser/PDF rendering.
                const nativeConverted = await htmlToDocx(
                    wrappedHTML,
                    null,
                    {
                        orientation: 'portrait',
                        pageSize: {
                            // A4 size in twips
                            width: 11906,
                            height: 16838,
                        },
                        margins: {
                            top: 567,
                            right: 567,
                            bottom: 567,
                            left: 567,
                            header: 360,
                            footer: 360,
                            gutter: 0,
                        },
                        font: font || 'Calibri',
                        // 11pt in half-points (HIP)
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
                    margins: {
                        top: 567,
                        right: 567,
                        bottom: 567,
                        left: 567,
                    },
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
