import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import * as puppeteer from 'puppeteer';

// html-to-docx generates native OOXML (better compatibility/fidelity than altChunk imports)

const htmlToDocx = require('html-to-docx');

// html-docx-js uses Word altChunk import; keep as fallback for resilience.

const htmlDocx = require('html-docx-js');

// Use jsdom to normalize fragile flex/floating layouts before DOCX conversion.

const { JSDOM } = require('jsdom');

@Injectable()
export class DownloadService {
  private readonly logger = new Logger(DownloadService.name);

  private readonly fontMap: Record<
    string,
    { family: string; importUrl?: string }
  > = {
    'Liberation Sans': { family: '"Liberation Sans", Arial, sans-serif' },
    'Noto Sans': {
      family: '"Noto Sans", sans-serif',
      importUrl:
        'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;700&display=swap',
    },
    'DejaVu Sans': { family: '"DejaVu Sans", Helvetica, Arial, sans-serif' },
    Roboto: {
      family: '"Roboto", sans-serif',
      importUrl:
        'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
    },
    'Liberation Serif': {
      family: '"Liberation Serif", "Times New Roman", serif',
    },
    'Noto Serif': {
      family: '"Noto Serif", serif',
      importUrl:
        'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;700&display=swap',
    },
    'DejaVu Serif': { family: '"DejaVu Serif", "Times New Roman", serif' },
    'Latin Modern Roman': {
      family: '"Latin Modern Roman", "Times New Roman", serif',
    },
    // t167 (Morgon) uses the Computer Modern web font via jsDelivr CDN.
    'Computer Modern': {
      family:
        '"Computer Modern", "CMU Serif", "Latin Modern Roman", Georgia, serif',
      importUrl:
        'https://cdn.jsdelivr.net/gh/dreampulse/computer-modern-web-font@master/fonts.css',
    },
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
        css = css.replace(
          /border(-\w+)?-color\s*:\s*[^;]+;?/gi,
          'border$1-color: #000;',
        );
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
        return (
          Array.from(parent?.children || []).find((node: any) =>
            node?.classList?.contains(className),
          ) || null
        );
      };

      const createTwoColTable = (
        leftNode: any,
        rightNode: any,
        className: string,
        rightWidthPercent: number,
        noWrapRight: boolean = true,
      ): any => {
        if (!leftNode || !rightNode || leftNode === rightNode) return null;
        if (leftNode.contains?.(rightNode) || rightNode.contains?.(leftNode))
          return null;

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
      Array.from(document.querySelectorAll('.header, .resume-header')).forEach(
        (header: any) => {
          // Skip if already has a two-column layout (header-left / header-right)
          if (
            header.querySelector('.header-left') ||
            header.querySelector('.header-right')
          )
            return;
          if (header.querySelector('table.cp-docx-centered-header')) return;

          // Apply center alignment directly to all child elements
          Array.from(header.children).forEach((child: any) => {
            child.style.textAlign = 'center';
            child.style.display = 'block';
            child.style.width = '100%';
            // For the contact row (flex), convert to inline text
            if (
              child.classList.contains('contact') ||
              child.classList.contains('contact-info')
            ) {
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
        },
      );

      // Ã¢â€â‚¬Ã¢â€â‚¬ Two-column header (old templates with header-left / header-right) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
      Array.from(
        document.querySelectorAll('.header, .resume-header, .header-content'),
      ).forEach((header: any) => {
        if (header.querySelector('table.cp-docx-header-table')) return;

        const left =
          getDirectChildByClass(header, 'header-left') ||
          header.querySelector('.header-left');
        const right =
          getDirectChildByClass(header, 'header-right') ||
          header.querySelector('.header-right');

        if (!left || !right) return;

        const table = createTwoColTable(
          left,
          right,
          'cp-docx-header-table',
          38,
          false,
        );
        if (!table) return;

        header.insertBefore(table, header.firstChild);
      });

      // Ã¢â€â‚¬Ã¢â€â‚¬ Experience / Education / Project rows Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
      const rowConfigs: Array<{
        itemClass: string;
        leftClass: string;
        rightClass: string;
        rightFallbackClass?: string;
      }> = [
        {
          itemClass: 'experience-item',
          leftClass: 'experience-header',
          rightClass: 'experience-dates',
        },
        {
          itemClass: 'project-item',
          leftClass: 'project-header',
          rightClass: 'project-dates',
        },
        {
          itemClass: 'certification-item',
          leftClass: 'certification-header',
          rightClass: 'certification-dates',
        },
        {
          itemClass: 'publication-item',
          leftClass: 'publication-header',
          rightClass: 'publication-date',
          rightFallbackClass: 'publication-publisher',
        },
      ];

      rowConfigs.forEach((cfg) => {
        Array.from(document.querySelectorAll(`.${cfg.itemClass}`)).forEach(
          (item: any) => {
            if (item.querySelector('table.cp-docx-row-table')) return;

            const left =
              getDirectChildByClass(item, cfg.leftClass) ||
              item.querySelector(`.${cfg.leftClass}`);
            let right =
              getDirectChildByClass(item, cfg.rightClass) ||
              item.querySelector(`.${cfg.rightClass}`);

            if (!right && cfg.rightFallbackClass) {
              right =
                getDirectChildByClass(item, cfg.rightFallbackClass) ||
                item.querySelector(`.${cfg.rightFallbackClass}`);
            }

            if (!left || !right) return;

            const table = createTwoColTable(
              left,
              right,
              'cp-docx-row-table',
              32,
            );
            if (!table) return;

            item.insertBefore(table, item.firstChild);
          },
        );
      });

      // ── Education items: 2-row table when GPA or location is present ─────────────
      // Templates 166/167 use a CSS Grid: row1=(header|gpa), row2=(institution|dates).
      // Template 165 uses: row1=(header|location), row2=(institution+GPA|dates).
      // DOCX does not support CSS Grid, so we build a 2×2 table manually.
      // When there is no GPA/location, fall back to a single-row (header | dates) table.
      Array.from(document.querySelectorAll('.education-item')).forEach(
        (item: any) => {
          if (item.querySelector('table.cp-docx-row-table')) return;

          const header =
            getDirectChildByClass(item, 'education-header') ||
            item.querySelector('.education-header');
          const gpa =
            getDirectChildByClass(item, 'education-gpa') ||
            item.querySelector('.education-gpa');
          const institution =
            getDirectChildByClass(item, 'institution') ||
            item.querySelector('.institution');
          const dates =
            getDirectChildByClass(item, 'education-dates') ||
            item.querySelector('.education-dates');
          const location =
            getDirectChildByClass(item, 'education-location') ||
            item.querySelector('.education-location');

          if (gpa) {
            // 2-row × 2-col table: row1=(header, gpa), row2=(institution, dates)
            const table = document.createElement('table');
            table.className = 'cp-docx-row-table';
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

            const tbody = document.createElement('tbody');
            tbody.style.border = 'none';

            const makeTd = (
              content: any,
              rightAligned: boolean,
              widthPercent: number,
            ): any => {
              const td = document.createElement('td');
              td.style.width = `${widthPercent}%`;
              td.style.verticalAlign = 'top';
              td.style.padding = '0';
              td.style.textAlign = rightAligned ? 'right' : 'left';
              td.style.whiteSpace = rightAligned ? 'nowrap' : 'normal';
              td.style.border = 'none';
              td.style.outline = 'none';
              td.style.background = 'transparent';
              if (content) {
                content.parentNode?.removeChild(content);
                td.appendChild(content);
              }
              return td;
            };

            // Row 1: education-header (left) | education-gpa (right, nowrap)
            const tr1 = document.createElement('tr');
            tr1.style.border = 'none';
            tr1.appendChild(makeTd(header, false, 68));
            tr1.appendChild(makeTd(gpa, true, 32));
            tbody.appendChild(tr1);

            // Row 2: institution (left) | education-dates (right, nowrap) — if present
            if (institution || dates) {
              const tr2 = document.createElement('tr');
              tr2.style.border = 'none';
              tr2.appendChild(makeTd(institution, false, 68));
              tr2.appendChild(makeTd(dates, true, 32));
              tbody.appendChild(tr2);
            }

            table.appendChild(tbody);
            item.insertBefore(table, item.firstChild);
          } else if (location) {
            // t165 layout: 2-row table: row1=(header, location), row2=(institution, dates)
            const table = document.createElement('table');
            table.className = 'cp-docx-row-table';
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

            const tbody = document.createElement('tbody');
            tbody.style.border = 'none';

            const makeTd = (
              content: any,
              rightAligned: boolean,
              widthPercent: number,
            ): any => {
              const td = document.createElement('td');
              td.style.width = `${widthPercent}%`;
              td.style.verticalAlign = 'top';
              td.style.padding = '0';
              td.style.textAlign = rightAligned ? 'right' : 'left';
              td.style.whiteSpace = rightAligned ? 'nowrap' : 'normal';
              td.style.border = 'none';
              td.style.outline = 'none';
              td.style.background = 'transparent';
              if (content) {
                content.parentNode?.removeChild(content);
                td.appendChild(content);
              }
              return td;
            };

            // Row 1: education-header (left) | education-location (right)
            const tr1 = document.createElement('tr');
            tr1.style.border = 'none';
            tr1.appendChild(makeTd(header, false, 68));
            tr1.appendChild(makeTd(location, true, 32));
            tbody.appendChild(tr1);

            // Row 2: institution (left) | education-dates (right)
            if (institution || dates) {
              const tr2 = document.createElement('tr');
              tr2.style.border = 'none';
              tr2.appendChild(makeTd(institution, false, 68));
              tr2.appendChild(makeTd(dates, true, 32));
              tbody.appendChild(tr2);
            }

            table.appendChild(tbody);
            item.insertBefore(table, item.firstChild);
          } else {
            // No GPA and no location: single-row fallback (header | dates)
            if (!header || !dates) return;
            const t = createTwoColTable(header, dates, 'cp-docx-row-table', 32);
            if (!t) return;
            item.insertBefore(t, item.firstChild);
          }
        },
      );
      // html-to-docx does not reliably render CSS border-bottom on <section> or <h2>
      // elements. We inject explicit <div> separators instead.
      //
      // Two patterns are detected:
      //   1. section { border-bottom } — template 166 style: inject rule at END of section.
      //   2. h2 { border-bottom }      — templates 165/167 style: inject rule AFTER h2 (section start).
      const styleBlocks = Array.from(document.querySelectorAll('style'));
      const templateCss = styleBlocks
        .map((s: any) => s.textContent || '')
        .join(' ');
      const hasSectionBorder = /section[^{]*\{[^}]*border-bottom/i.test(
        templateCss,
      );
      const hasH2Border = /\bh2\b[^{]*\{[^}]*border-bottom/i.test(templateCss);
      const isT165 = document.body?.classList?.contains('t165');
      const sectionRuleBorder = isT165 ? '2px solid #000' : '1px solid #333';

      if (hasSectionBorder) {
        // Template 166 style: bottom border on each section
        Array.from(document.querySelectorAll('section[data-section]')).forEach(
          (section: any) => {
            if (section.querySelector('.cp-docx-section-rule')) return;

            const hr = document.createElement('div');
            hr.className = 'cp-docx-section-rule';
            hr.style.borderBottom = sectionRuleBorder;
            hr.style.marginTop = '4px';
            hr.style.marginBottom = '0';
            hr.style.height = '0';
            hr.style.lineHeight = '0';
            hr.style.fontSize = '0';
            hr.innerHTML = '&nbsp;';

            // Append at END of section = bottom separator between sections
            section.appendChild(hr);
          },
        );
      } else if (hasH2Border) {
        // Templates 165/167 style: border under each section heading (h2)
        // Inject rule immediately AFTER each h2 so it appears as an underline
        Array.from(
          document.querySelectorAll('section[data-section] h2'),
        ).forEach((h2: any) => {
          if (
            h2.nextSibling &&
            (h2.nextSibling as HTMLElement).classList?.contains(
              'cp-docx-section-rule',
            )
          )
            return;

          const hr = document.createElement('div');
          hr.className = 'cp-docx-section-rule';
          hr.style.borderBottom = sectionRuleBorder;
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
      this.logger.warn(
        `DOCX layout pre-processing skipped: ${error instanceof Error ? error.message : error}`,
      );
      return html;
    }
  }

  /**
   * Wrap the rendered HTML in a page-optimized container for download.
   */
  private wrapForDownload(
    html: string,
    format: 'pdf' | 'docx',
    font?: string,
  ): string {
    const hasFullDoc = /<html/i.test(html) && /<body/i.test(html);
    const isDocx = format === 'docx';
    const isT165 =
      /class=["'][^"']*\bt165\b[^"']*["']/i.test(html) ||
      /body\.t165\b/i.test(html);
    // t167 detection — needed to put Noto Serif @import at the top of the stylesheet.
    // @import must be the FIRST rule; any CSS before it causes Puppeteer to discard it.
    const isT167 =
      /class=["'][^"']*\bt167\b[^"']*["']/i.test(html) ||
      /body\.t167\b/i.test(html);
    const isT204 =
      /class=["'][^"']*\b(t169|t204)\b[^"']*["']/i.test(html) ||
      /body\.(t169|t204)\b/i.test(html);

    const fontConfig = font ? this.fontMap[font] : undefined;
    const fontFamily = font
      ? fontConfig?.family || `'${font}', sans-serif`
      : null;
    const fontImport = fontConfig?.importUrl
      ? `@import url('${fontConfig.importUrl}');`
      : '';
    // t167 (Morgon): load Computer Modern from jsDelivr CDN.
    // @import must be the FIRST rule in the injected <style> block — baseParityCss
    // starts with this variable so it is guaranteed to appear before any other rule.
    const t167FontImport = isT167
      ? `@import url('https://cdn.jsdelivr.net/gh/dreampulse/computer-modern-web-font@master/fonts.css');`
      : '';

    const baseParityCss = `
            ${fontImport}
            ${t167FontImport}
            * { box-sizing: border-box; }
            html, body { margin: 0 !important; padding: 0 !important; width: 100%; }
            ${fontFamily ? `html, body, body * { font-family: ${fontFamily} !important; }` : ''}
            
            /* Section spacing - MUST match PDF_PARITY_CSS in PreviewPanel.tsx exactly
               so that page breaks occur at the same positions in both preview and PDF */
            section, [data-section] { 
                margin-top: 6px !important; 
                margin-bottom: 0 !important; 
                padding-bottom: 6px !important; 
                padding-top: 0 !important;
                padding-left: 0 !important;
                padding-right: 0 !important;
            }
            
            /* First section should have no top margin */
            section:first-of-type, [data-section]:first-of-type {
                margin-top: 0 !important;
            }
            
            /* Heading spacing - MUST match PDF_PARITY_CSS */
            h2, h3 { 
                margin-top: 0 !important; 
                margin-bottom: 3px !important; 
                padding-top: 0 !important;
                padding-bottom: 2px !important; 
            }
            
            .experience-header strong,
            .education-header strong,
            .project-header strong,
            .certification-header strong,
            .publication-header strong {
                font-size: 13px !important;
            }
            
            /* Item spacing - MUST match PDF_PARITY_CSS */
            .experience-item, .education-item, .project-item,
            .certification-item, .publication-item { 
                margin-bottom: 6px !important;
                margin-top: 0 !important;
                padding-top: 0 !important;
            }
            
            /* Last item in section should have no bottom margin */
            .experience-item:last-child, .education-item:last-child, 
            .project-item:last-child, .certification-item:last-child, 
            .publication-item:last-child {
                margin-bottom: 0 !important;
            }
            
            /* Description spacing - MUST match PDF_PARITY_CSS */
            .experience-description, .education-description,
            .project-description, .publication-description { 
                margin-top: 2px !important; 
                margin-bottom: 0 !important;
            }
            
            .experience-description p, .education-description p,
            .project-description p,
            .certification-description p,
            .publication-description p { 
                margin: 0 !important; 
                padding: 0 !important;
            }
            
            /* List spacing */
            ul, ol { 
                margin: 1px 0 !important; 
                padding-left: 28px !important; 
                list-style-position: outside !important;
            }
            li { 
                margin-bottom: 1px !important; 
                margin-left: 0 !important; 
                padding-left: 4px !important; 
                line-height: 1.4 !important;
            }
            .description-list { 
                margin: 0 !important; 
                padding-left: 28px !important; 
                list-style-type: disc !important; 
            }
            
            /* Page break rules — allow natural flow, match JS preview pagination */
            section, [data-section] {
                break-inside: auto;
                page-break-inside: auto;
            }

            /* Allow experience/project items to break across pages to prevent large gaps.
               When items have many bullet points (ATS-optimized resumes often have 10-15+),
               forcing break-inside:avoid pushes the entire item to the next page, leaving
               a visible gap at the bottom of the previous page.
               The heading stays with content via "h2 + * { break-before: avoid }" rule below.
               Education/certification items are short (2-3 lines) so they keep avoid. */
            .experience-item, .project-item {
                break-inside: auto;
                page-break-inside: auto;
            }
            .education-item, .certification-item, .publication-item {
                break-inside: avoid;
                page-break-inside: avoid;
            }

            /* skill-category-group must flow freely — avoid causes large gaps */
            .skill-category-group {
                break-inside: auto;
                page-break-inside: auto;
            }

            /* Prevent flex-reflow from swapping role/company/dates inside experience entries.
               flex-wrap:wrap can cause children to reorder when content is clipped at page bounds.
               Forcing nowrap keeps the header row intact in both preview and PDF. */
            .experience-header,
            body:not(.t165) .education-header,
            .project-header {
                flex-wrap: nowrap !important;
            }
            .experience-item,
            body:not(.t165) .education-item,
            .project-item {
                display: block !important;
            }
            .experience-dates,
            body:not(.t165) .education-dates,
            .project-dates {
                display: block !important;
            }

            /* Headings: allow section headings (h2) to appear at page bottom.
               When a section has long content (ATS-optimized resumes), forcing the heading
               to stay with content causes large gaps. Let headings flow naturally.
               The experience-header/project-header rules below handle item-level orphaning. */
            h1, h3, h4 {
                break-after: avoid;
                page-break-after: avoid;
                orphans: 3;
                widows: 3;
            }
            h2 {
                orphans: 3;
                widows: 3;
            }

            /* Lists can break but items should stay together */
            ul, ol, .description-list {
                break-inside: auto;
                page-break-inside: auto;
            }

            li {
                break-inside: avoid;
                page-break-inside: avoid;
                orphans: 2;
                widows: 2;
            }

            p {
                orphans: 3;
                widows: 3;
            }
            /* t165: restore template spacing after parity reset — matches PDF_PARITY_CSS in PreviewPanel.tsx */
            body.t165 {
                font-size: 14px !important;
                line-height: 1.38 !important;
                /* Use template's fixed width so layout matches preview */
                width: 794px !important;
                max-width: 794px !important;
                /* Match PreviewPanel.tsx PDF_PARITY_CSS exactly */
                padding: 20px 36px 28px 36px !important;
                margin: 0 auto !important;
            }
            body.t165 section,
            body.t165 [data-section] {
                margin-top: 8px !important;
                margin-bottom: 0 !important;
                padding-bottom: 0 !important;
                padding-top: 0 !important;
            }
            body.t165 section:first-of-type,
            body.t165 [data-section]:first-of-type {
                margin-top: 0 !important;
            }
            body.t165 h2,
            body.t165 section[data-section] > h2 {
                margin-bottom: 4px !important;
                padding-bottom: 0 !important;
                border-bottom-width: 2px !important;
            }
            /* Fix: zero out <p> and block-element margins for ALL t165 section content.
               Puppeteer print mode applies browser UA p { margin: 1em 0 } which creates
               visible vertical gaps between every paragraph — this removes them completely. */
            body.t165 p,
            body.t165 .summary p,
            body.t165 .resume-summary-text p,
            body.t165 [data-section="summary"] p,
            body.t165 .experience-description p,
            body.t165 .education-description p,
            body.t165 .project-description p,
            body.t165 .certification-description p,
            body.t165 .publication-description p {
                margin: 0 !important;
                padding: 0 !important;
                font-size: 14px !important;
                line-height: 1.38 !important;
            }
            /* Fix: ALL certification content must be normal weight in PDF (not bold).
               The wildcard rule (spec 0,2,0) is overridden by getPreviewStyles()
               which has body.t165 .certification-item .certification-header strong (spec 0,3,1).
               The explicit same-selector rule below wins via source order (injected later). */
            body.t165 .certification-item,
            body.t165 .certification-item * {
                font-weight: 400 !important;
            }
            body.t165 .certification-item .certification-header strong {
                font-weight: 400 !important;
            }
            body.t165 .certification-item {
                display: list-item !important;
                list-style-type: disc !important;
                list-style-position: outside !important;
                margin-left: 16px !important;
                padding-left: 0 !important;
            }
            /* Fix: skills spacing — matches getPreviewStyles() values for visual consistency */
            body.t165 .skill-category-inline {
                margin-bottom: 2px !important;
            }
            body.t165 .skill-category-group {
                margin-bottom: 8px !important;
                break-inside: auto !important;
                page-break-inside: auto !important;
            }
            /* Fix: Override template's h2 break-after:avoid which causes large gaps
               when the next section has long content (ATS-optimized resumes).
               Template uses "html body.t165 h2" (specificity 0,1,2) — we match it. */
            html body.t165 h2 {
                break-after: auto !important;
                page-break-after: auto !important;
            }
            /* Fix: Override template's experience-header break-after:avoid.
               When there's only a few lines left on a page after the section heading,
               the experience-header + description can't fit, pushing the entire item
               to the next page and leaving a gap. Allow the header to appear at page
               bottom — the description will continue on the next page naturally. */
            html body.t165 .experience-header,
            html body.t165 .project-header {
                break-after: auto !important;
                page-break-after: auto !important;
            }
            /* Fix: The DB-stored Krishna template may still have education-dates
               set to display:none from an older version. Force it visible here so
               the download always shows education start/end dates.
               Also restore the full grid layout for education items. */
            html body.t165 .education-item {
                display: grid !important;
                grid-template-columns: 1fr auto !important;
                grid-template-areas:
                    "eduhead eduloc"
                    "eduinst edudates"
                    "edudesc edudesc" !important;
                column-gap: 12px !important;
            }
            html body.t165 .education-header {
                grid-area: eduhead !important;
            }
            html body.t165 .education-location {
                display: block !important;
                grid-area: eduloc !important;
                text-align: right !important;
                white-space: nowrap !important;
                align-self: start !important;
            }
            html body.t165 .institution {
                grid-area: eduinst !important;
            }
            html body.t165 .education-gpa {
                display: none !important;
            }
            html body.t165 .education-dates {
                display: block !important;
                grid-area: edudates !important;
                font-size: 14px !important;
                font-style: italic !important;
                text-align: right !important;
                white-space: nowrap !important;
                align-self: start !important;
                color: #000 !important;
            }
            html body.t165 .education-description {
                grid-area: edudesc !important;
            }
            /* Universal orphaned heading prevention for PDF print:
               Forces the first item of a section to stick with the section heading,
               matching the preview's JS pagination grouping logic perfectly. */
            html body section > h2,
            html body .r-section-title,
            html body [data-section] > h2 {
                break-after: avoid !important;
                page-break-after: avoid !important;
            }
            html body section > h2 + *,
            html body .r-section-title + *,
            html body [data-section] > h2 + * {
                break-before: avoid !important;
                page-break-before: avoid !important;
            }

            /* t167 (Morgon/Michael): Override template's page-break-inside:avoid on experience/project items.
               The template forces each item to stay on one page, but ATS-optimized resumes have
               15+ bullet points per item which are too tall to fit. This causes large gaps.
               Allow items to break across pages naturally — same fix as Charlotte (t169/t204). */
            html body.t167 .experience-item,
            html body.t167 .project-item {
                page-break-inside: auto !important;
                break-inside: auto !important;
            }
            /* Keep education/certification items together (they are short) */
            html body.t167 .education-item,
            html body.t167 .certification-item {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            /* t167 (Morgon): Keep section headings (h2) with the first item of content.
               Without this, the heading can appear orphaned at the bottom of a page
               while all items start on the next page. */
            }
            /* t167 education: r-edu-row flex layout for 2x2 alignment */
            body.t167 .r-edu-item {
                margin-bottom: 6pt !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
            body.t167 .r-edu-row {
                display: flex !important;
                justify-content: space-between !important;
                align-items: baseline !important;
                flex-wrap: nowrap !important;
                gap: 0 12px !important;
            }
            body.t167 .r-edu-row .r-edu-left {
                font-size: 10.5pt !important;
                flex: 1 !important;
                min-width: 0 !important;
                color: #000 !important;
            }
            body.t167 .r-edu-row .r-edu-left strong {
                font-weight: bold !important;
                font-size: 10.5pt !important;
                color: #000 !important;
            }
            body.t167 .r-edu-row.meta-row .r-edu-left {
                font-style: italic !important;
                font-size: 10.5pt !important;
            }
            body.t167 .r-edu-row .r-edu-right {
                font-size: 10.5pt !important;
                font-style: italic !important;
                color: #000 !important;
                white-space: nowrap !important;
                text-align: right !important;
                flex-shrink: 0 !important;
            }
            body.t165 .skill-list {
                margin: 0 !important;
                padding: 0 !important;
            }
            @media print {
                /* body top/bottom padding is intentionally 0 here.
                   page.pdf() margin { top: '20px', bottom: '28px' } provides those
                   margins on EVERY page (including page 2+), while body padding only
                   applies at the start of the body (i.e., only page 1). */
                body.t165 {
                    width: 794px !important;
                    max-width: 794px !important;
                    padding: 0 36px !important;
                    margin: 0 auto !important;
                }
                /* Reinforce <p> margin removal inside @media print context */
                body.t165 p {
                    margin: 0 !important;
                    padding: 0 !important;
                }
                /* Consistent section spacing on page 2+ continuations */
                body.t165 section[data-section] {
                    margin-top: 8px !important;
                }
                body.t165 section[data-section]:first-of-type {
                    margin-top: 0 !important;
                }
            }
            /* t201 (Olivia Bennett): restore template bullet and body sizing.
               The global ul/li rules above inject padding-left:28px which shifts bullets right.
               The template uses 14px and list-style-position:outside — restore that here. */
            html body.t201 ul.r-exp-bullets {
                margin: 3px 0 0 0 !important;
                padding-left: 18px !important;
                list-style: disc !important;
                list-style-position: outside !important;
            }
            html body.t201 ul.r-exp-bullets li {
                font-size: 10.8pt !important;
                margin-bottom: 2px !important;
                padding-left: 0 !important;
                margin-left: 0 !important;
                line-height: 1.45 !important;
            }
            /* Let @page margin handle all spacing; body needs 0 padding in PDF */
            html body.t201 {
                padding: 0 !important;
                width: auto !important;
                max-width: none !important;
                margin: 0 auto !important;
            }
            html body.t169, html body.t204 {
                padding: 0 !important;
                width: auto !important;
                max-width: none !important;
                margin: 0 auto !important;
            }
            /* Charlotte (t169/t204): undo all page-break-inside: avoid rules from Charlotte.html.
               The template's own CSS (lines 129, 198, 270, 284, 322, 344) sets avoid on:
               .r-exp-item, .r-edu-item, .skill-item, .project-item, .cert-item, .publication-item
               These are specificity (0,2,0) which beats our generic (0,1,0) rules above.
               Using html body.t169 (specificity 0,1,1 + 0,1,0 = 0,2,1) wins the cascade.
               This lets Puppeteer split content naturally — matching the JS preview pagination. */
            html body.t169 .r-exp-item,
            html body.t204 .r-exp-item,
            html body.t169 .project-item,
            html body.t204 .project-item,
            html body.t169 .skill-item,
            html body.t204 .skill-item,
            html body.t169 .cert-item,
            html body.t204 .cert-item,
            html body.t169 .publication-item,
            html body.t204 .publication-item {
                break-inside: auto !important;
                page-break-inside: auto !important;
            }
            /* Keep education items together (they are short — 2 rows only) */
            html body.t169 .r-edu-item,
            html body.t204 .r-edu-item {
                break-inside: avoid !important;
                page-break-inside: avoid !important;
            }
            /* Charlotte (t169/t204): bullets span full width, date only on header row */
            html body.t169 .r-exp-bullets,
            html body.t204 .r-exp-bullets {
                grid-column: 1 / -1 !important;
            }
            html body.t169 .r-exp-right,
            html body.t204 .r-exp-right {
                grid-row: 1 !important;
            }

            /* t201: Garamond Classic overrides to match PreviewPanel.tsx exactly */
            body.t201 section[data-section] {
                margin-top: 0 !important;
                padding-bottom: 0 !important;
                padding-left: 0 !important;
                padding-right: 0 !important;
            }
            body.t201 .r-section { margin-top: 9px !important; }
            body.t201 .r-section-title {
                font-size: 10pt !important;
                font-weight: 700 !important;
                margin-bottom: 6px !important;
                padding-bottom: 2px !important;
                margin-top: 0 !important;
            }
            body.t201 .r-summary { font-size: 9.8pt !important; line-height: 1.45 !important; }
            body.t201 .r-exp-item { margin-bottom: 7px !important; }
            body.t201 .r-edu-item { margin-bottom: 3px !important; }
            body.t201 .publication-item { margin-bottom: 4px !important; }
            body.t201 .r-exp-company,
            body.t201 .r-exp-role { font-size: 9.8pt !important; }
            body.t201 .r-edu-degree,
            body.t201 .r-edu-school { font-size: 9.8pt !important; }
            body.t201 .experience-description,
            body.t201 .experience-description li { font-size: 9.6pt !important; line-height: 1.45 !important; }
            body.t201 .r-exp-bullets {
                margin-top: 3px !important;
                padding-left: 14px !important;
                list-style: disc !important;
                list-style-position: outside !important;
            }
            body.t201 .r-exp-bullets li {
                font-size: 9.6pt !important;
                margin-bottom: 2px !important;
                padding-left: 0 !important;
                margin-left: 0 !important;
                line-height: 1.45 !important;
            }
            body.t201 .r-skills-grid { display: flex !important; flex-wrap: wrap !important; gap: 2px 8px !important; }
            body.t201 .r-skills-grid .skill-item { width: 23% !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; font-size: 9.6pt !important; }
            body.t201 .r-cert-grid { display: flex !important; flex-wrap: wrap !important; gap: 3px 8px !important; }
            body.t201 .r-cert-grid .cert-item { width: 23% !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; font-size: 9.6pt !important; }
            body.t201 .cp-resume-page-content {
                top: 53px !important;
                bottom: 53px !important;
                left: 68px !important;
                right: 68px !important;
                height: auto !important;
            }

            /* t169 / t204 (Charlotte): restore correct project header strong font size in downloads */
            body.t169 .project-header,
            body.t204 .project-header,
            body.t169 .project-header strong,
            body.t204 .project-header strong {
                font-size: 11.5pt !important;
                font-weight: 700 !important;
            }
        `;

    // Use standard printable margins for template 165 so content doesn't
    // abut the physical page edge in generated PDFs.
    // FIX: was '0mm' for t165 which OVERRIDES Puppeteer's page.pdf() margin parameter.
    // Setting @page { margin } in CSS takes precedence over Puppeteer margin option in Chrome.
    // Use '20px 0 28px 0' (top right bottom left) so top/bottom spacing renders on every page.
    // Left/right is 0 here because body.t165 { padding: 0 36px } handles horizontal spacing.
    // For t167, use standard 10mm page margins; Computer Modern is loaded via CDN.
    // For t201/t202, use 46px 56px to match the template's own @media print { @page } rule exactly.
    const isT201 =
      /class=["'][^"']*\b(t201|t202)\b[^"']*["']/i.test(html) ||
      /body\.(t201|t202)\b/i.test(html);
    const pageMargin = isT165
      ? '20px 0 28px 0'
      : isT201
        ? '46px 56px'
        : isT204
          ? '13mm 16mm'
          : '12mm';
    const pdfOnlyCss = !isDocx
      ? `
            ${baseParityCss}
            @page { size: A4; margin: ${pageMargin}; }
            /* Print media rules */
            @media print {
                html, body { 
                    margin: 0 !important; 
                    padding: 0 !important; 
                }
                
                /* Allow natural flow — must match JS preview pagination */
                section, [data-section] {
                    page-break-after: auto;
                    break-after: auto;
                    page-break-inside: auto;
                    break-inside: auto;
                }

                /* Allow experience/project items to break across pages (same as base CSS).
                   Education/certification items are short so they keep avoid. */
                .experience-item, .project-item {
                    break-inside: auto;
                    page-break-inside: auto;
                }
                .education-item, .certification-item, .publication-item {
                    break-inside: avoid;
                    page-break-inside: avoid;
                }

                /* skill-category-group must flow — avoid causes large empty gaps */
                .skill-category-group {
                    break-inside: auto;
                    page-break-inside: auto;
                }

                /* Prevent Puppeteer flex-reflow from swapping role/company/dates inside experience entries.
                   flex-wrap:wrap in preview CSS can cause children to reorder at page breaks in print mode.
                   Forcing nowrap + normal block display keeps the experience header row intact. */
                .experience-header,
                body:not(.t165) .education-header,
                .project-header {
                    flex-wrap: nowrap !important;
                    display: flex !important;
                }
                .experience-item,
                body:not(.t165) .education-item,
                .project-item {
                    display: block !important;
                }
                .experience-dates,
                body:not(.t165) .education-dates,
                .project-dates {
                    display: block !important;
                }

                /* Keep headings with content — but allow h2 section headings to flow naturally
                   to prevent large gaps when the next section has long content */
                h1, h3, h4 {
                    break-after: avoid;
                    page-break-after: avoid;
                }

                /* t165 (Krishna): override template's break-after:avoid on h2 and experience-header.
                   These rules cause large gaps when content is too long to fit on the current page. */
                html body.t165 h2 {
                    break-after: auto !important;
                    page-break-after: auto !important;
                }
                html body.t165 .experience-header,
                html body.t165 .project-header {
                    break-after: auto !important;
                    page-break-after: auto !important;
                }

                /* t165 education: ensure grid layout and dates visibility in print */
                html body.t165 .education-item {
                    display: grid !important;
                    grid-template-columns: 1fr auto !important;
                    grid-template-areas:
                        "eduhead eduloc"
                        "eduinst edudates"
                        "edudesc edudesc" !important;
                    column-gap: 12px !important;
                }
                html body.t165 .education-dates {
                    display: block !important;
                    grid-area: edudates !important;
                    text-align: right !important;
                    white-space: nowrap !important;
                    color: #000 !important;
                }
                html body.t165 .education-gpa {
                    display: none !important;
                }


                /* t167 (Morgon/Michael): override template's page-break-inside:avoid on items */
                html body.t167 .experience-item,
                html body.t167 .project-item {
                    page-break-inside: auto !important;
                    break-inside: auto !important;
                }
                /* t167 (Morgon): Keep section headings with first content item in print */
                html body.t167 section > h2 {
                    break-after: avoid !important;
                    page-break-after: avoid !important;
                }
                html body.t167 section > h2 + * {
                    break-before: avoid !important;
                    page-break-before: avoid !important;
                }

                /* Charlotte (t169/t204): undo template-level page-break-inside: avoid.
                   Charlotte.html sets avoid on project-item, skill-item, r-exp-item, etc.
                   with specificity (0,2,0). Override with (0,2,1) + !important here. */
                html body.t169 .r-exp-item,
                html body.t204 .r-exp-item,
                html body.t169 .project-item,
                html body.t204 .project-item,
                html body.t169 .skill-item,
                html body.t204 .skill-item,
                html body.t169 .cert-item,
                html body.t204 .cert-item,
                html body.t169 .publication-item,
                html body.t204 .publication-item {
                    break-inside: auto !important;
                    page-break-inside: auto !important;
                }
                html body.t169 .r-edu-item,
                html body.t204 .r-edu-item {
                    break-inside: avoid !important;
                    page-break-inside: avoid !important;
                }
                /* Charlotte (t169/t204): bullets span full width, date only on header row */
                html body.t169 .r-exp-bullets,
                html body.t204 .r-exp-bullets {
                    grid-column: 1 / -1 !important;
                }
                html body.t169 .r-exp-right,
                html body.t204 .r-exp-right {
                    grid-row: 1 !important;
                }
            }
        `
      : '';

    const docxOnlyCss = isDocx
      ? `
            ${baseParityCss}
            /* Reset the row-header containers to plain blocks for items the
               DOCX pre-processor did NOT wrap into a 2-col table (e.g. project
               without dates, certification without dates). Templates may apply
               flex/floats which Word's HTML import handles poorly. */
            .experience-header, .education-header, .project-header,
            .certification-header, .publication-header {
                display: block !important;
                margin: 0 !important;
                padding: 0 !important;
                position: static !important;
            }
            /* Neutralize any float / negative-margin tricks template CSS may
               apply to dates on items that are NOT in a row-table. The
               row-table layout (cp-docx-row-table) handles alignment for
               wrapped items; this rule covers the remainder so dates do not
               overlap or float into the previous line in Word. */
            .experience-dates, .education-dates, .project-dates,
            .certification-dates, .publication-date {
                margin: 0 !important; padding: 0 !important;
                float: none; clear: none; position: static;
            }
            .experience-description, .education-description,
            .project-description, .publication-description {
                margin: 1pt 0 0 0 !important; padding: 0 !important;
                clear: both !important;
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
            /* Inside row tables, fully reset float/width/margin/positioning on
               wrapped header & date elements so they sit naturally inside the
               <td> cells. Covers all five item types now (was previously only
               experience + education + project + certification — publications
               were missing, which caused misaligned publication dates). */
            .cp-docx-header-table .header-left, .cp-docx-header-table .header-right,
            .cp-docx-row-table .experience-header, .cp-docx-row-table .education-header,
            .cp-docx-row-table .project-header, .cp-docx-row-table .certification-header,
            .cp-docx-row-table .publication-header,
            .cp-docx-row-table .education-gpa,
            .cp-docx-row-table .experience-dates, .cp-docx-row-table .education-dates,
            .cp-docx-row-table .project-dates, .cp-docx-row-table .certification-dates,
            .cp-docx-row-table .publication-date, .cp-docx-row-table .publication-publisher {
                float: none !important; width: auto !important; margin: 0 !important;
                clear: none !important; position: static !important;
                display: block !important;
            }
        `
      : '';

    const injectCss = isDocx ? docxOnlyCss : pdfOnlyCss;

    if (hasFullDoc) {
      // For BOTH formats, inject our parity/alignment CSS AFTER the
      // template's own <style> block so the injected rules win the CSS
      // cascade. Templates often ship layout tricks that work in a
      // browser (e.g. `.experience-dates { float: right; margin-top:
      // -16px }`) but render incorrectly inside Word's HTML→DOCX
      // converter; the row-table layout in `prepareHtmlForDocx` plus the
      // injected `float: none !important` reset only takes effect when
      // it appears AFTER the template style. Previously DOCX inserted
      // before <head>, so template quirks bled through and produced
      // misaligned dates / headers in the .docx output.
      const lastStyleEnd = html.lastIndexOf('</style>');
      if (lastStyleEnd !== -1) {
        return (
          html.slice(0, lastStyleEnd + '</style>'.length) +
          `<style>${injectCss}</style>` +
          html.slice(lastStyleEnd + '</style>'.length)
        );
      }
      if (/<head/i.test(html)) {
        return html.replace(
          /<head([^>]*)>/i,
          `<head$1><style>${injectCss}</style>`,
        );
      }
      return html.replace(
        /<html([^>]*)>/i,
        `<html$1><head><style>${injectCss}</style></head>`,
      );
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

  async generatePDF(
    html: string,
    filename: string,
    font?: string,
  ): Promise<Buffer> {
    let browser: puppeteer.Browser | null = null;

    try {
      this.logger.log(`Generating PDF: ${filename}`);

      const isT165 =
        /class=["'][^"']*\bt165\b[^"']*["']/i.test(html) ||
        /body\.t165\b/i.test(html);
      const enablePdfDebug = process.env.RESUME_PDF_DEBUG === 'true';
      const isT204 =
        /class=["'][^"']*\b(t169|t204)\b[^"']*["']/i.test(html) ||
        /body\.(t169|t204)\b/i.test(html);
      // t201/202 (Garamond): use 46px 56px to match the @page rule already injected
      // by wrapForDownload (download.service.ts:1138-1139). Without this, the
      // page.pdf({ margin }) default of 12mm conflicts with the @page CSS,
      // and the preview viewport (which uses 46/56) won't match the PDF page boundaries.
      const isT201 =
        /class=["'][^"']*\b(t201|t202)\b[^"']*["']/i.test(html) ||
        /body\.(t201|t202)\b/i.test(html);
      const pageMargin = isT165
        ? '0mm'
        : isT204
          ? '13mm 16mm'
          : isT201
            ? '46px 56px'
            : '12mm';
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
      await page.setViewport({
        width: 794,
        height: 1123,
        deviceScaleFactor: 1,
      });
      await page.emulateMediaType('print');

      await page.setContent(wrappedHTML, {
        waitUntil: 'domcontentloaded',
        timeout: 20000,
      });

      // Wait for CSS web-font @imports (e.g. Noto Serif for t167) to finish
      // downloading. document.fonts.ready resolves only after ALL fonts defined
      // via @import url() / @font-face are loaded and available for layout.
      await page.evaluate(() => (document as any).fonts.ready);
      await new Promise((resolve) => setTimeout(resolve, 200));

      if (enablePdfDebug) {
        const layoutInfo = await page.evaluate(() => {
          const body = document.body;
          const docEl = document.documentElement;
          const cs = body ? window.getComputedStyle(body) : null;
          const innerHeight = window.innerHeight || 0;
          const scrollHeight = body?.scrollHeight || 0;
          const estimatedPages =
            innerHeight > 0
              ? Math.max(1, Math.ceil(scrollHeight / innerHeight))
              : null;

          // ── Extended spacing debug ──────────────────────────────────────
          const firstSection = document.querySelector('section[data-section]');
          const firstSectionRect = firstSection?.getBoundingClientRect();
          const firstSectionCs = firstSection
            ? window.getComputedStyle(firstSection)
            : null;

          // Detect @page margin from any style rule in the document
          const pageMarginFromCss = (() => {
            try {
              for (const sheet of Array.from(document.styleSheets)) {
                try {
                  for (const rule of Array.from(sheet.cssRules || [])) {
                    if (rule.type === CSSRule.PAGE_RULE) {
                      return (rule as CSSPageRule).cssText;
                    }
                  }
                } catch {
                  /* cross-origin sheet */
                }
              }
            } catch {
              /* no sheets */
            }
            return 'none detected';
          })();

          const sampleFull = (selector: string) => {
            const el = document.querySelector(selector);
            if (!el) return null;
            const st = window.getComputedStyle(el);
            return {
              selector,
              fontSize: st.fontSize,
              lineHeight: st.lineHeight,
              fontWeight: st.fontWeight,
              marginTop: st.marginTop,
              marginBottom: st.marginBottom,
              paddingTop: st.paddingTop,
              paddingBottom: st.paddingBottom,
              marginBlockStart: st.marginBlockStart,
              marginBlockEnd: st.marginBlockEnd,
            };
          };

          return {
            bodyClass: body?.className || '',
            bodyWidth: cs?.width || null,
            bodyPaddingTop: cs?.paddingTop || null,
            bodyPaddingRight: cs?.paddingRight || null,
            bodyPaddingBottom: cs?.paddingBottom || null,
            bodyPaddingLeft: cs?.paddingLeft || null,
            bodyMarginTop: cs?.marginTop || null,
            bodyMarginBottom: cs?.marginBottom || null,
            bodyOffsetHeight: body?.offsetHeight || null,
            fontSize: cs?.fontSize || null,
            lineHeight: cs?.lineHeight || null,
            docClient: { width: docEl.clientWidth, height: docEl.clientHeight },
            bodyScroll: { width: body?.scrollWidth || 0, height: scrollHeight },
            viewport: {
              innerWidth: window.innerWidth,
              innerHeight,
              dpr: window.devicePixelRatio,
            },
            estimatedPages,
            sectionCount: document.querySelectorAll('section[data-section]')
              .length,
            firstSection: firstSection
              ? {
                  tagName: firstSection.tagName,
                  offsetTop: (firstSection as any).offsetTop,
                  boundingTop: firstSectionRect?.top,
                  marginTop: firstSectionCs?.marginTop,
                  paddingTop: firstSectionCs?.paddingTop,
                }
              : null,
            pageMarginFromCss,
            spacingSamples: {
              body: sampleFull('body'),
              summary: sampleFull('.summary'),
              summaryP: sampleFull('.summary p'),
              li: sampleFull('li'),
              experienceDesc: sampleFull('.experience-description'),
              experienceDescP: sampleFull('.experience-description p'),
              h2: sampleFull('section[data-section] h2'),
              section: sampleFull('section[data-section]'),
            },
          };
        });
        const pdfMargins = isT165
          ? { top: '20px', right: '0px', bottom: '28px', left: '0px' }
          : isT204
            ? { top: '13mm', right: '16mm', bottom: '13mm', left: '16mm' }
            : isT201
              ? { top: '46px', right: '56px', bottom: '46px', left: '56px' }
              : { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' };
        this.logger.log(`[PDF DEBUG] t165=${isT165} htmlLength=${html.length}`);
        this.logger.log(`[PDF DEBUG] pdfMargins=${JSON.stringify(pdfMargins)}`);
        this.logger.log(
          `[PDF DEBUG] pageMargin(injected @page CSS)=${pageMargin}`,
        );
        this.logger.log(
          `[PDF DEBUG] bodyPaddingTop=${layoutInfo.bodyPaddingTop} bodyPaddingBottom=${layoutInfo.bodyPaddingBottom}`,
        );
        this.logger.log(
          `[PDF DEBUG] bodyOffsetHeight=${layoutInfo.bodyOffsetHeight}`,
        );
        this.logger.log(
          `[PDF DEBUG] firstSection=${JSON.stringify(layoutInfo.firstSection)}`,
        );
        this.logger.log(
          `[PDF DEBUG] pageMarginFromCss=${layoutInfo.pageMarginFromCss}`,
        );
        this.logger.log(
          `[PDF DEBUG] spacingSamples=${JSON.stringify(layoutInfo.spacingSamples)}`,
        );
      }

      // DISABLED: Aggressive JavaScript pagination that causes poor page breaks
      // Let CSS page-break rules handle pagination naturally for better results
      // The browser's native pagination with CSS rules produces better, more compact PDFs

      this.logger.log('Page content loaded, generating PDF...');

      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        // t165: top/bottom page margins apply on EVERY page (including page 2+)
        // so content never abuts the top/bottom edge on continuation pages.
        // Left/right margins are 0 because body.t165 { padding: 0 36px } handles sides.
        margin: isT165
          ? { top: '20px', right: '0px', bottom: '28px', left: '0px' }
          : isT204
            ? { top: '13mm', right: '16mm', bottom: '13mm', left: '16mm' }
            : isT201
              ? { top: '46px', right: '56px', bottom: '46px', left: '56px' }
              : { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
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
      throw new InternalServerErrorException(
        `Failed to generate PDF: ${error.message}`,
      );
    }
  }

  async generateDOCX(
    html: string,
    filename: string,
    font?: string,
  ): Promise<Buffer> {
    try {
      this.logger.log(`Generating DOCX: ${filename}`);

      // t167 (Morgon) uses Computer Modern at 10.5pt (21 half-points).
      // Without this detection, html-to-docx sets the Word document's
      // Normal-style default to Calibri/11pt, which bleeds through on
      // any text node that lacks an explicit CSS font-family/font-size.
      // Computer Modern is a web font and not available in Word, so we
      // use Times New Roman as the closest DOCX document-level fallback.
      const isT167 =
        /class=["'][^"']*\bt167\b[^"']*["']/i.test(html) ||
        /body\.t167\b/i.test(html);

      const normalizedHtml = this.prepareHtmlForDocx(html);
      const wrappedHTML = this.wrapForDownload(normalizedHtml, 'docx', font);

      let buffer: Buffer;

      try {
        const nativeConverted = await htmlToDocx(wrappedHTML, null, {
          orientation: 'portrait',
          pageSize: { width: 11906, height: 16838 },
          margins: {
            top: 567,
            right: 567,
            bottom: 567,
            left: 567,
            header: 360,
            footer: 360,
            gutter: 0,
          },
          font: font || (isT167 ? 'Times New Roman' : 'Calibri'),
          fontSize: isT167 ? 21 : 22,
          complexScriptFontSize: isT167 ? 21 : 22,
        });

        if (Buffer.isBuffer(nativeConverted)) {
          buffer = nativeConverted;
        } else if (nativeConverted instanceof Uint8Array) {
          buffer = Buffer.from(nativeConverted);
        } else if (
          nativeConverted &&
          typeof nativeConverted.arrayBuffer === 'function'
        ) {
          const arrayBuffer = await nativeConverted.arrayBuffer();
          buffer = Buffer.from(arrayBuffer);
        } else if (nativeConverted instanceof ArrayBuffer) {
          buffer = Buffer.from(nativeConverted);
        } else {
          throw new Error(
            `Unexpected native conversion result type: ${typeof nativeConverted}`,
          );
        }
      } catch (nativeError) {
        this.logger.warn(
          `html-to-docx failed, falling back to html-docx-js: ${nativeError instanceof Error ? nativeError.message : nativeError}`,
        );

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
          throw new Error(
            `Unexpected fallback conversion result type: ${typeof converted}`,
          );
        }
      }

      this.logger.log(
        `Successfully generated DOCX: ${filename} (${buffer.length} bytes)`,
      );
      return buffer;
    } catch (error) {
      this.logger.error(`DOCX generation error: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Failed to generate DOCX: ${error.message}`,
      );
    }
  }
}
