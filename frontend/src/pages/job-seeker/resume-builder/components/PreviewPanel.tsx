import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import type { RootState, AppDispatch } from '../../../../store';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';
import TemplateCard from './TemplateCard';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../../../store/slices/resume-builder/templatesSlice';
import {
    selectPreviewContent,
    selectIsPreviewLoading,
    selectIsSaving,
    selectSelectedFont,
    selectTemplateId,
    selectHiddenSections,
    selectSectionOrder,
    selectResumeId,
    selectCompleteness,
    selectTemplateHtml as selectReduxTemplateHtml,
    setSelectedFont,
    setTemplateId,
    setPreviewLoading,
} from '../../../../store/slices/resume-builder/editorSlice';
import type { ResumeContent } from '../types';
import { useAuth } from '@clerk/clerk-react';
import { resumeBuilderApi } from '../api/resumeBuilderApi';

/**
 * A4 document dimensions in pixels at 96 DPI
 * A4 is 210mm x 297mm = 8.27in x 11.69in
 * At 96 DPI: 794px x 1123px
 */
const A4_WIDTH = 794;
const A4_HEIGHT = 1123;
const MM_TO_PX = 96 / 25.4;
const PAGE_MARGIN_MM = 12; // Increased from 10mm to give more clearance for bullets
const PAGE_MARGIN_PX = Math.round(PAGE_MARGIN_MM * MM_TO_PX);
const A4_CONTENT_HEIGHT = A4_HEIGHT - (PAGE_MARGIN_PX * 2);

const PDF_PARITY_CSS = `
    @page { size: A4; margin: 12mm; }
    body, body * {
        box-sizing: border-box !important;
    }
    section, [data-section] {
        margin-top: 6px !important;
        margin-bottom: 0 !important;
        padding-bottom: 6px !important;
        padding-top: 0 !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
    }
    section:first-of-type, [data-section]:first-of-type {
        margin-top: 0 !important;
    }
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
    .experience-item,
    .education-item,
    .project-item,
    .certification-item,
    .publication-item {
        margin-bottom: 6px !important;
        margin-top: 0 !important;
        padding-top: 0 !important;
    }
    .experience-item:last-child,
    .education-item:last-child,
    .project-item:last-child,
    .certification-item:last-child,
    .publication-item:last-child {
        margin-bottom: 0 !important;
    }
    .experience-description,
    .education-description,
    .project-description,
    .publication-description {
        margin-top: 2px !important;
        margin-bottom: 0 !important;
    }
    .experience-description p,
    .education-description p,
    .project-description p,
    .certification-description p,
    .publication-description p {
        margin: 0 !important;
        padding: 0 !important;
    }
    /* t165: zero out <p> margins AND lock font-size/line-height so that
       fontOverrideStyles "section p { font-size: 11pt }" (specificity 0,0,2) cannot
       make preview text slightly larger than the PDF (which uses 14px throughout).
       This is the root cause of preview showing 2 pages while the PDF shows 1 page. */
    body.t165 p {
        margin: 0 !important;
        padding: 0 !important;
        font-size: 14px !important;
        line-height: 1.38 !important;
    }
    ul, ol { margin: 1px 0 !important; padding-left: 28px !important; list-style-position: outside !important; }
    li { margin-bottom: 1px !important; margin-left: 0 !important; padding-left: 4px !important; line-height: 1.4 !important; }
    .description-list { margin: 0 !important; padding-left: 28px !important; list-style-type: disc !important; }

    /* Prevent flex-reflow from swapping role/company/dates inside experience entries.
       flex-wrap:wrap can cause children to appear reordered when content is clipped.
       nowrap keeps the header row stable in both preview and PDF. */
    .experience-header,
    .education-header,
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

    /* t165: restore classic enterprise spacing and borders */
    body.t165 {
        font-size: 14px !important;
        line-height: 1.38 !important;
        color: #000 !important;
        background: #fff !important;
        padding: 20px 36px 28px 36px !important;
        width: 794px !important;
        max-width: 794px !important;
        margin: 0 auto !important;
    }
    body.t165 section[data-section] {
        margin-top: 8px !important;
        padding-bottom: 0 !important;
    }
    body.t165 section[data-section] > h2 {
        margin-bottom: 4px !important;
        padding-bottom: 0 !important;
        letter-spacing: 0.3px !important;
    }
    body.t165 .experience-item,
    body.t165 .project-item {
        margin-bottom: 8px !important;
        break-inside: auto !important;
        page-break-inside: auto !important;
    }
    html body.t165 .education-item {
        display: grid !important;
        grid-template-columns: 1fr auto !important;
        grid-template-areas:
            "eduhead eduloc"
            "eduinst edudates"
            "edudesc edudesc" !important;
        column-gap: 12px !important;
        margin-bottom: 5px !important;
        page-break-inside: avoid !important;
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
        text-align: right !important;
        white-space: nowrap !important;
        align-self: start !important;
    }
    html body.t165 .education-description {
        grid-area: edudesc !important;
    }
    body.t165 .certification-item {
        margin-bottom: 3px !important;
    }
    body.t165 .publication-item {
        margin-bottom: 4px !important;
    }
    body.t165 .experience-header strong,
    body.t165 .education-header strong,
    body.t165 .project-header strong,
    body.t165 .certification-header strong {
        font-size: 16px !important;
    }
    /* t165: cert content is normal weight — same-specificity (0,3,1) override of
       getPreviewStyles cert-header-strong-700 rule; later source order wins. */
    body.t165 .certification-item .certification-header strong {
        font-weight: 400 !important;
    }
    /* t165: skills spacing — must match baseParityCss in download.service.ts
       so preview page count and layout are identical to the downloaded PDF. */
    body.t165 .skill-category-group {
        margin-bottom: 8px !important;
        /* Match PDF DL-BASE (download.service.ts:843): auto, not avoid.
           Otherwise preview pushes the whole skills list to next page while PDF doesn't. */
        break-inside: auto !important;
        page-break-inside: auto !important;
    }
    body.t165 .skill-category-inline {
        margin-bottom: 2px !important;
    }
    body.t165 .skill-list {
        margin: 0 !important;
        padding: 0 !important;
    }
    /* t165: per-section <p> margin + font locks for higher-specificity override */
    body.t165 section p,
    body.t165 .summary p,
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

    /* t201/t202: Garamond Classic & Olivia Bennett use .r-section wrappers inside <section> elements.
       Override generic section/h2 rules so template-native spacing is preserved. */
    body.t201 section[data-section], body.t202 section[data-section] {
        margin-top: 0 !important;
        padding-bottom: 0 !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
    }
    /* The actual visual section block is .r-section, not the <section> tag */
    body.t201 .r-section, body.t202 .r-section { margin-top: 9px !important; }
    body.t201 .r-section-title, body.t202 .r-section-title {
        font-size: 10pt !important;
        font-weight: 700 !important;
        margin-bottom: 6px !important;
        padding-bottom: 2px !important;
        margin-top: 0 !important;
    }
    body.t201 .r-summary, body.t202 .r-summary { font-size: 9.8pt !important; line-height: 1.45 !important; }
    body.t201 .r-exp-item, body.t202 .r-exp-item { margin-bottom: 7px !important; }
    body.t201 .r-edu-item, body.t202 .r-edu-item { margin-bottom: 3px !important; }
    body.t201 .publication-item, body.t202 .publication-item { margin-bottom: 4px !important; }
    /* Restore correct font sizes (undo generic 13px override) */
    body.t201 .r-exp-company, body.t202 .r-exp-company,
    body.t201 .r-exp-role, body.t202 .r-exp-role { font-size: 9.8pt !important; }
    body.t201 .r-edu-degree, body.t202 .r-edu-degree,
    body.t201 .r-edu-school, body.t202 .r-edu-school { font-size: 9.8pt !important; }
    body.t201 .experience-description, body.t202 .experience-description,
    body.t201 .experience-description li, body.t202 .experience-description li { font-size: 9.6pt !important; line-height: 1.45 !important; }
    /* Undo generic ul/li padding overrides so bullet lists align correctly in preview */
    body.t201 .r-exp-bullets, body.t202 .r-exp-bullets {
        margin-top: 3px !important;
        padding-left: 14px !important;
        list-style: disc !important;
        list-style-position: outside !important;
    }
    body.t201 .r-exp-bullets li, body.t202 .r-exp-bullets li {
        font-size: 9.6pt !important;
        margin-bottom: 2px !important;
        padding-left: 0 !important;
        margin-left: 0 !important;
        line-height: 1.45 !important;
    }
    /* Skills and cert grids: flex keeps DOM order, defeats any residual grid behaviour */
    body.t201 .r-skills-grid, body.t202 .r-skills-grid { display: flex !important; flex-wrap: wrap !important; gap: 2px 8px !important; }
    body.t201 .r-skills-grid .skill-item, body.t202 .r-skills-grid .skill-item { width: 23% !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; font-size: 9.6pt !important; }
    body.t201 .r-cert-grid, body.t202 .r-cert-grid { display: flex !important; flex-wrap: wrap !important; gap: 3px 8px !important; }
    body.t201 .r-cert-grid .cert-item, body.t202 .r-cert-grid .cert-item { width: 23% !important; display: flex !important; align-items: flex-start !important; gap: 5px !important; font-size: 9.6pt !important; }
    /* Sync preview pagination offsets to the @page margins used in the PDF.
       Actual PDF @page is { margin: 46px 56px } (download.service.ts:1138-1139),
       which is what Chromium honors over page.pdf({ margin }). Match here so
       preview viewport matches PDF page boundaries exactly. */
    body.t201 .cp-resume-page-content {
        top: 46px !important;
        bottom: 46px !important;
        left: 56px !important;
        right: 56px !important;
        height: auto !important;
    }
    body.t202 .cp-resume-page-content {
        top: 46px !important;
        bottom: 46px !important;
        left: 56px !important;
        right: 56px !important;
        height: auto !important;
    }
    /* Sync preview pagination offsets to the @page margins used in the PDF for t165.
       In PDF: @page { margin: 20px 0 28px 0; } and body.t165 { padding: 0 36px; }
       This yields top: 20px, bottom: 28px, left/right: 36px. */
    body.t165 .cp-resume-page-content {
        top: 20px !important;
        bottom: 28px !important;
        left: 36px !important;
        right: 36px !important;
        height: auto !important;
    }
    /* Sync preview pagination offsets to the @page margins used in the PDF for t167.
       Download (puppeteer) uses @page { margin: 12mm } and @media print { body.t167
       { padding: 0 } }, so the page-content box is 794 - 90.7 = 703.3px wide and
       1123 - 90.7 = 1032.3px tall on every page (continuation pages included).
       Preview iframe must use the same insets so wrap and page-break positions match. */
    body.t167 .cp-resume-page-content {
        top: 45.35px !important;
        bottom: 45.35px !important;
        left: 45.35px !important;
        right: 45.35px !important;
        height: auto !important;
    }
    /* In the preview iframe, body padding is zero so the iframe's
       cp-resume-page-content insets above are the only horizontal/vertical gutter,
       matching the download's @media print body.t167 padding: 0 rule. */
    body.t167 {
        padding: 0 !important;
        max-width: 100% !important;
        margin: 0 !important;
        width: 100% !important;
    }
    /* Charlotte (t169/t204): PDF uses @page { margin: 13mm 16mm }.
       13mm = ~49px top/bottom. 16mm = ~60px left/right.
       The bottom inset is shaved by ~14px (one bullet line) to compensate for
       puppeteer rendering ~1 bullet of additional vertical content per page
       compared to the iframe preview's clientHeight measurement (subpixel
       rounding + render quantization). Without this, preview tends to break
       one bullet earlier than the downloaded PDF, causing visible mismatch. */
    body.t169 .cp-resume-page-content,
    body.t204 .cp-resume-page-content {
        top: 49.13px !important;
        bottom: 35.13px !important;
        left: 60.47px !important;
        right: 60.47px !important;
        height: auto !important;
    }
    body.t169,
    body.t204 {
        padding: 0 !important;
        max-width: 100% !important;
        margin: 0 !important;
    }
    body.t167 .experience-item,
    body.t167 .project-item,
    body.t167 .r-exp-item {
        break-inside: auto !important;
        page-break-inside: auto !important;
    }
    body.t167 .education-item,
    body.t167 .r-edu-item,
    body.t167 .certification-item,
    body.t167 .publication-item {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
    }
    /* t169 / t204 (Charlotte): undo the generic ".project-header strong { font-size: 13px }"
       override above. Charlotte uses .r-exp-header for experience items (not .experience-header),
       so experience is unaffected by that global rule — but .project-header IS affected, making
       project titles visually smaller than experience titles in the preview only.
       Restore to the 10.9pt the template CSS declares (matches PDF output exactly). */
    body.t169 .project-header,
    body.t204 .project-header,
    body.t169 .project-header strong,
    body.t204 .project-header strong {
        font-size: 10.9pt !important;
        font-weight: 700 !important;
    }
    /* t169 / t204 (Charlotte): bullets span full width, date only on header row.
       This ensures bullet text uses the entire page width instead of stopping
       at the date column boundary. */
    body.t169 .r-exp-bullets,
    body.t204 .r-exp-bullets {
        grid-column: 1 / -1 !important;
    }
    body.t169 .r-exp-right,
    body.t204 .r-exp-right {
        grid-row: 1 !important;
    }
`;

const RESUME_ITEM_SELECTOR = [
    '[data-resume-item]',
    '.experience-item',
    '.r-exp-item',
    '.education-item',
    '.r-edu-item',
    '.project-item',
    '.certification-item',
    '.cert-item',
    '.publication-item',
    '.skill-category-group',
    '.skill-item',
].join(', ');

interface FontOption {
    value: string;
    name: string;
    description: string;
    atsLabel: 'Excellent ATS' | 'Good ATS';
    familyType: 'Sans-serif' | 'Serif';
    previewFamily: string;
    importUrl?: string;
}

const FONT_OPTIONS: FontOption[] = [
    {
        value: 'Liberation Sans',
        name: 'Liberation Sans',
        description: 'Top ATS choice, Arial equivalent',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Liberation Sans", Arial, sans-serif',
    },
    {
        value: 'Noto Sans',
        name: 'Noto Sans',
        description: 'Default font, excellent for all ATS systems',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Noto Sans", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;700&display=swap',
    },
    {
        value: 'DejaVu Sans',
        name: 'DejaVu Sans',
        description: 'Helvetica equivalent, clean and professional',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"DejaVu Sans", Helvetica, Arial, sans-serif',
    },
    {
        value: 'Roboto',
        name: 'Roboto',
        description: 'Modern professional look, great readability',
        atsLabel: 'Excellent ATS',
        familyType: 'Sans-serif',
        previewFamily: '"Roboto", sans-serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
    },
    {
        value: 'Liberation Serif',
        name: 'Liberation Serif (Times New Roman equivalent)',
        description: 'Times New Roman equivalent, traditional style',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Liberation Serif", "Times New Roman", serif',
    },
    {
        value: 'Noto Serif',
        name: 'Noto Serif',
        description: 'Professional serif, conservative industries',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Noto Serif", serif',
        importUrl: 'https://fonts.googleapis.com/css2?family=Noto+Serif:wght@400;500;700&display=swap',
    },
    {
        value: 'DejaVu Serif',
        name: 'DejaVu Serif',
        description: 'Classic serif, traditional look',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"DejaVu Serif", "Times New Roman", serif',
    },
    {
        value: 'Latin Modern Roman',
        name: 'Latin Modern Roman',
        description: 'Classic LaTeX font, academic and professional',
        atsLabel: 'Good ATS',
        familyType: 'Serif',
        previewFamily: '"Latin Modern Roman", "Times New Roman", serif',
    },
];

const getFontOption = (font?: string): FontOption | undefined => {
    return FONT_OPTIONS.find((item) => item.value === font);
};

const getFontImportCss = (font?: string): string => {
    const option = getFontOption(font);
    if (!option?.importUrl) return '';
    return `@import url('${option.importUrl}');`;
};

const getFontFamilyCss = (font?: string): string => {
    return getFontOption(font)?.previewFamily || 'Arial, sans-serif';
};

/** Per-template-ID native font metadata shown in the "Template Default" option */
const TEMPLATE_DEFAULT_FONT_META: Record<number, { name: string; previewFamily: string; description: string }> = {
    165: {
        name: 'PT Serif',
        previewFamily: '"PT Serif", Georgia, "Times New Roman", serif',
        description: 'Classic serif - native font for this template',
    },
    167: {
        name: 'Computer Modern',
        previewFamily: '"Computer Modern Serif", "CMU Serif", Georgia, serif',
        description: 'LaTeX-style academic serif — native font for this template',
    },
    201: {
        name: 'EB Garamond / Source Sans 3',
        previewFamily: '"EB Garamond", Georgia, serif',
        description: 'Garamond display with Source Sans 3 body — native fonts for this template',
    },
    202: {
        name: 'EB Garamond / Source Sans 3',
        previewFamily: '"EB Garamond", Georgia, serif',
        description: 'Garamond display with Source Sans 3 body — native fonts for this template',
    },
};

/** Per-template-type fallback native font metadata */
const TEMPLATE_TYPE_DEFAULT_FONT_META: Record<string, { name: string; previewFamily: string; description: string }> = {
    professional: {
        name: 'Cambria',
        previewFamily: 'Cambria, "Times New Roman", Georgia, serif',
        description: 'Classic professional serif ΓÇö native font for this template',
    },
};

/** Returns display metadata for a template's native/default font */
function getTemplateNativeFontMeta(
    tplId: number | null | undefined,
    tplType: string | undefined,
): { name: string; previewFamily: string; description: string } {
    if (tplId && TEMPLATE_DEFAULT_FONT_META[tplId]) return TEMPLATE_DEFAULT_FONT_META[tplId];
    if (tplType && TEMPLATE_TYPE_DEFAULT_FONT_META[tplType]) return TEMPLATE_TYPE_DEFAULT_FONT_META[tplType];
    return { name: 'Arial', previewFamily: 'Arial, sans-serif', description: 'Default system font for this template' };
}

const FONT_IMPORTS_CSS = Array.from(
    new Set(FONT_OPTIONS.map((font) => font.importUrl).filter(Boolean) as string[])
)
    .map((url) => `@import url('${url}');`)
    .join('\n');

interface PreviewPanelProps {
    /** Template HTML with {{placeholder}} syntax. If not provided, reads from Redux. */
    templateHtml?: string | null;
    /** Resume content data. If not provided, reads from Redux. */
    content?: ResumeContent | null;
    /** Selected font family. If not provided, reads from Redux. */
    selectedFont?: string;
    /** Can undo */
    canUndo?: boolean;
    /** Can redo */
    canRedo?: boolean;
    /** Undo handler */
    onUndo?: () => void;
    /** Redo handler */
    onRedo?: () => void;
    /** Refresh preview handler ΓÇö saves to DB, fetches, and updates previewContent */
    onRefreshPreview?: () => void;
}

/**
 * PreviewPanel component for the Resume Builder.
 * 
 * Renders the selected template HTML with user-entered data injected into placeholders.
 * Displays the preview in an iframe with proper A4 document scaling.
 * 
 * Features:
 * - Real-time preview updates on content changes
 * - Proper A4 document proportions with responsive scaling
 * - Font application from Redux state or props
 * - XSS-safe rendering via useTemplateRenderer hook
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */
const PreviewPanel: React.FC<PreviewPanelProps> = ({
    templateHtml: templateHtmlProp,
    content: contentProp,
    selectedFont: selectedFontProp,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    onRefreshPreview,
}) => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();
    const containerRef = useRef<HTMLDivElement>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [scale, setScale] = useState(1);
    const [iframeHeight, setIframeHeight] = useState<number>(A4_HEIGHT);
    const [isAtsCardVisible, setIsAtsCardVisible] = useState(true);
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
    const [isFontPickerOpen, setIsFontPickerOpen] = useState(false);
    const [atsWarning, setAtsWarning] = useState(false);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const lastTemplateSwitchClickRef = useRef(0);

    // Read from Redux if props not provided
    const reduxContent = useSelector((state: RootState) => selectPreviewContent(state));
    const reduxSelectedFont = useSelector((state: RootState) => selectSelectedFont(state));
    const reduxTemplateHtml = useSelector((state: RootState) => selectReduxTemplateHtml(state));
    const hiddenSections = useSelector((state: RootState) => selectHiddenSections(state));
    const sectionOrder = useSelector((state: RootState) => selectSectionOrder(state));
    const templates = useSelector((state: RootState) => selectResumeTemplates(state));
    const templatesStatus = useSelector((state: RootState) => selectResumeTemplatesStatus(state));
    const isPreviewLoading = useSelector((state: RootState) => selectIsPreviewLoading(state));
    const isSaving = useSelector((state: RootState) => selectIsSaving(state));
    const templateId = useSelector((state: RootState) => selectTemplateId(state));
    const resumeId = useSelector((state: RootState) => selectResumeId(state));
    const completenessPercent = useSelector((state: RootState) => selectCompleteness(state));
    const isPreviewBusy = isPreviewLoading || isSaving;

    // Use props if provided, otherwise fall back to Redux
    const content = contentProp ?? reduxContent;
    const selectedFont = selectedFontProp ?? reduxSelectedFont;
    // For templateHtml: prefer prop, then Redux state (which is set when templates load)
    // This ensures the preview renders correctly even when the prop is temporarily null
    const templateHtml = templateHtmlProp ?? reduxTemplateHtml ?? null;
    const selectedFontOption = getFontOption(selectedFont) || FONT_OPTIONS[0];

    // Derive the current template's native font for the "Default" entry in the picker
    const currentTemplate = templates.find((t) => Number(t.id) === Number(templateId));
    const nativeFontMeta = getTemplateNativeFontMeta(templateId ?? undefined, currentTemplate?.template_type);
    const isUsingTemplateDefault = !selectedFont;

    // Debug: Log content changes
    console.log('PreviewPanel - Content updated:', {
        hasContent: !!content,
        firstName: content?.personal_info?.first_name,
        experiencesCount: content?.experiences?.length,
        skillsCount: content?.skills?.length,
    });

    // Use the template renderer hook to get sanitized HTML with placeholders replaced
    // Pass the template's `template_type` (when available) so template-specific
    // rendering rules (e.g. t165 two-column skills grid) are applied.
    const { renderedHtml } = useTemplateRenderer(
        templateHtml,
        content,
        selectedFont,
        // Pass numeric templateId so template-specific rendering rules (t165, t167, t201, etc.) are detected
        templateId,
        hiddenSections,
        sectionOrder,
    );

    // Debug: Log rendered HTML
    console.log('PreviewPanel - Rendered HTML:', {
        hasRenderedHtml: !!renderedHtml,
        renderedHtmlLength: renderedHtml?.length,
        renderedHtmlPreview: renderedHtml?.substring(0, 200),
    });

    useEffect(() => {
        setIframeHeight(A4_HEIGHT);
    }, [renderedHtml, selectedFont, hiddenSections, sectionOrder]);

    /**
     * Calculate the scale factor to fit A4 document in the container
     * while maintaining proper proportions.
     */
    const calculateScale = useCallback(() => {
        if (!containerRef.current) return;

        const containerWidth = containerRef.current.clientWidth;

        // Calculate scale to fit width with padding on left and right
        const horizontalPadding = 64; // 32px on each side
        const availableWidth = containerWidth - horizontalPadding;
        const scaleByWidth = availableWidth / A4_WIDTH;

        // Use width-based scale only, allow vertical scrolling
        // Limit maximum scale to 0.95 for better appearance
        const newScale = Math.min(scaleByWidth, 0.95);
        setScale(Math.max(newScale, 0.2)); // Minimum scale of 0.2
    }, []);

    // Recalculate scale on mount and window resize
    useEffect(() => {
        calculateScale();

        const handleResize = () => {
            calculateScale();
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [calculateScale]);

    // Load templates and default template id when modal opens.
    useEffect(() => {
        if (!isTemplateModalOpen) return;

        const loadTemplateModalData = async () => {
            const token = await getToken();
            if (!token) return;

            if (templatesStatus === 'idle') {
                dispatch(fetchResumeTemplates(token));
            }

            try {
                const defaultTemplateResponse = await resumeBuilderApi.fetchDefaultTemplate(token);
                setDefaultTemplateId(defaultTemplateResponse.data.data.default_resume_template_id ?? null);
            } catch (error) {
                console.warn('Failed to fetch default template id for template modal:', error);
            }
        };

        loadTemplateModalData();
    }, [isTemplateModalOpen, templatesStatus, dispatch, getToken]);

    const handleTemplateSelect = async (templateId: number) => {
        // Guard against accidental rapid double-clicks on template cards.
        const now = Date.now();
        if (isPreviewBusy || now - lastTemplateSwitchClickRef.current < 1500) {
            return;
        }
        lastTemplateSwitchClickRef.current = now;

        try {
            console.log('Template selected:', templateId);
            setIsTemplateModalOpen(false);
            dispatch(setPreviewLoading(true));

            if (!resumeId) {
                console.error('No resume ID in Redux');
                setIsTemplateModalOpen(false);
                return;
            }

            const token = await getToken();
            if (!token) {
                console.error('No auth token');
                setIsTemplateModalOpen(false);
                return;
            }

            await resumeBuilderApi.switchTemplate(resumeId, { template_id: templateId }, token);
            console.log('Template switched successfully');

            // Find the new template HTML from templates array
            const newTemplate = templates.find((t) => Number(t.id) === Number(templateId));

            // Update Redux state with new template ID and HTML
            // This will trigger section order update via the Redux action
            if (newTemplate) {
                dispatch(setTemplateId({ templateId, templateHtml: newTemplate.html_code }));
            } else {
                // Fallback: just update template ID without HTML
                dispatch(setTemplateId({ templateId }));
            }
        } catch (error) {
            console.error('Error switching template:', error);
            setIsTemplateModalOpen(false);
        } finally {
            dispatch(setPreviewLoading(false));
        }
    };

    // Recalculate when container size might change
    useEffect(() => {
        const resizeObserver = new ResizeObserver(() => {
            calculateScale();
        });

        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }

        return () => resizeObserver.disconnect();
    }, [calculateScale]);

    const paginateIframeDocument = useCallback((doc: Document): number => {
        const styleId = 'cp-resume-pagination-styles';
        let styleEl = doc.getElementById(styleId);
        if (!styleEl) {
            styleEl = doc.createElement('style');
            styleEl.id = styleId;
            doc.head.appendChild(styleEl);
        }
        
        styleEl.textContent = `
            html, body {
                width: 100% !important;
                min-height: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #f3f1e4 !important;
                overflow: hidden !important;
                display: flex !important;
                justify-content: center !important;
                align-items: flex-start !important;
            }
            .cp-resume-pages-root {
                width: ${A4_WIDTH}px;
                margin: 0 auto;
                padding: 0;
                display: flex;
                flex-direction: column;
                gap: 24px;
            }
            .cp-resume-page {
                width: ${A4_WIDTH}px;
                height: ${A4_HEIGHT}px;
                background: #ffffff;
                border-radius: 4px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
                position: relative;
                overflow: hidden;
            }
            .cp-resume-page-content {
                position: absolute;
                top: ${PAGE_MARGIN_PX}px;
                left: ${PAGE_MARGIN_PX}px;
                right: ${PAGE_MARGIN_PX}px;
                height: ${A4_CONTENT_HEIGHT}px;
                overflow: hidden;
            }
            .cp-oversized-item {
                break-inside: auto !important;
                page-break-inside: auto !important;
            }
            .cp-section-fragment {
                margin: 0 0 12px;
            }
            .cp-section-fragment:last-child {
                margin-bottom: 0;
            }
            .cp-continuation-chunk .r-exp-header,
            .cp-continuation-chunk .r-exp-row,
            .cp-continuation-chunk .r-exp-headline,
            .cp-continuation-chunk .r-exp-right,
            .cp-continuation-chunk .experience-header,
            .cp-continuation-chunk .experience-dates,
            .cp-continuation-chunk .r-exp-meta,
            .cp-continuation-chunk .education-header,
            .cp-continuation-chunk .education-dates,
            .cp-continuation-chunk .project-header,
            .cp-continuation-chunk .project-dates,
            .cp-continuation-chunk .certification-header,
            .cp-continuation-chunk .publication-header,
            .cp-continuation-chunk .r-edu-row {
                display: none !important;
            }
            .cp-fallback-slice {
                position: relative;
                width: 100%;
            }
        `;

        const body = doc.body;
        if (!body) {
            return A4_HEIGHT;
        }

        type PaginatedBody = HTMLBodyElement & { __cpSourceHtml?: string };
        const cachedBody = body as PaginatedBody;
        if (!cachedBody.__cpSourceHtml) {
            cachedBody.__cpSourceHtml = body.innerHTML;
        }
        body.innerHTML = cachedBody.__cpSourceHtml;

        const sectionLikeSelector = 'section, [data-section], [data-resume-section], .resume-section';
        const allSections = Array.from(body.querySelectorAll(sectionLikeSelector)) as HTMLElement[];
        const sectionParent = allSections.length > 0 ? allSections[0].parentElement : null;
        const hasSingleSectionParent = Boolean(
            sectionParent && allSections.every((section) => section.parentElement === sectionParent),
        );

        // Fallback for legacy templates: if there are no <section>-like nodes and body has
        // one main wrapper, paginate its children instead of treating the whole resume as one block.
        const bodySingleContainer = body.children.length === 1
            ? (body.firstElementChild as HTMLElement | null)
            : null;
        const shouldUseBodySingleContainer = Boolean(
            bodySingleContainer
            && bodySingleContainer.children.length > 1
            && (allSections.length === 0 || !hasSingleSectionParent),
        );

        let flowTemplate: HTMLElement | null = null;
        let sourceBlocks: HTMLElement[] = [];

        if (hasSingleSectionParent && sectionParent) {
            flowTemplate = sectionParent !== body ? (sectionParent.cloneNode(false) as HTMLElement) : null;
            sourceBlocks = Array.from(sectionParent.children).map((el) => el.cloneNode(true) as HTMLElement);
        } else if (shouldUseBodySingleContainer && bodySingleContainer) {
            flowTemplate = bodySingleContainer.cloneNode(false) as HTMLElement;
            sourceBlocks = Array.from(bodySingleContainer.children).map((el) => el.cloneNode(true) as HTMLElement);
        } else if (allSections.length > 0) {
            // If sections are spread across multiple wrappers, paginate by sections directly
            // instead of treating the entire wrapper tree as one unsplittable block.
            sourceBlocks = allSections.map((section) => section.cloneNode(true) as HTMLElement);
        } else {
            const bodyChildren = Array.from(body.children) as HTMLElement[];
            if (bodyChildren.length === 1) {
                const loneContainer = bodyChildren[0];
                const nestedChildren = Array.from(loneContainer.children) as HTMLElement[];
                if (nestedChildren.length > 1) {
                    flowTemplate = loneContainer.cloneNode(false) as HTMLElement;
                    sourceBlocks = nestedChildren.map((el) => el.cloneNode(true) as HTMLElement);
                } else {
                    sourceBlocks = [loneContainer.cloneNode(true) as HTMLElement];
                }
            } else {
                sourceBlocks = bodyChildren.map((el) => el.cloneNode(true) as HTMLElement);
            }
        }

        if (sourceBlocks.length === 0) {
            sourceBlocks = Array.from(body.children).map((el) => el.cloneNode(true) as HTMLElement);
        }

        const pagesRoot = doc.createElement('div');
        pagesRoot.className = 'cp-resume-pages-root';

        // Attach pages root before measurements so scrollHeight/clientHeight are reliable.
        body.innerHTML = '';
        body.appendChild(pagesRoot);

        const createPageElements = () => {
            const pageEl = doc.createElement('div');
            pageEl.className = 'cp-resume-page';

            const contentEl = doc.createElement('div');
            contentEl.className = 'cp-resume-page-content';

            pageEl.appendChild(contentEl);
            return { pageEl, contentEl };
        };

        let currentPage = createPageElements();
        pagesRoot.appendChild(currentPage.pageEl);

        let currentFlowContainer: HTMLElement = currentPage.contentEl;
        const attachFlowContainerToCurrentPage = () => {
            if (flowTemplate) {
                const shell = flowTemplate.cloneNode(false) as HTMLElement;
                currentPage.contentEl.appendChild(shell);
                currentFlowContainer = shell;
                return;
            }
            currentFlowContainer = currentPage.contentEl;
        };

        attachFlowContainerToCurrentPage();

        const startNewPage = () => {
            currentPage = createPageElements();
            pagesRoot.appendChild(currentPage.pageEl);
            attachFlowContainerToCurrentPage();
        };

        const isCurrentPageEmpty = () => currentFlowContainer.childElementCount === 0;

        const isPageOverflowing = () => currentPage.contentEl.scrollHeight > currentPage.contentEl.clientHeight + 1;

        const canFitCandidate = (candidate: HTMLElement) => {
            const probe = candidate.cloneNode(true) as HTMLElement;
            currentFlowContainer.appendChild(probe);
            const fits = !isPageOverflowing();
            currentFlowContainer.removeChild(probe);
            return fits;
        };

        const buildSectionShell = (sectionSource: HTMLElement, includeHeading: boolean) => {
            const marker = 'data-cp-item-target';
            const shell = sectionSource.cloneNode(true) as HTMLElement;
            shell.classList.add('cp-section-fragment');

            const shellItems = Array.from(shell.querySelectorAll(RESUME_ITEM_SELECTOR)) as HTMLElement[];
            const sharedParent = shellItems.length > 0
                ? shellItems.every((item) => item.parentElement === shellItems[0].parentElement)
                    ? shellItems[0].parentElement as HTMLElement | null
                    : null
                : null;

            if (sharedParent && sharedParent !== shell) {
                sharedParent.setAttribute(marker, 'true');
            }

            shellItems.forEach((item) => item.remove());

            if (!includeHeading) {
                shell.querySelectorAll('h1, h2, h3, h4').forEach((heading) => heading.remove());
            }

            const itemTarget = (shell.querySelector(`[${marker}="true"]`) as HTMLElement | null) ?? shell;
            itemTarget.removeAttribute(marker);

            return { shell, itemTarget };
        };

        const appendAtomicBlock = (block: HTMLElement) => {
            if (canFitCandidate(block)) {
                currentFlowContainer.appendChild(block);
                return;
            }

            if (!isCurrentPageEmpty()) {
                startNewPage();
                if (canFitCandidate(block)) {
                    currentFlowContainer.appendChild(block);
                    return;
                }
            }

            // If block is still too large for an empty page, split by direct child elements.
            const directChildren = Array.from(block.children) as HTMLElement[];
            if (directChildren.length > 1) {
                let blockShell = block.cloneNode(false) as HTMLElement;
                currentFlowContainer.appendChild(blockShell);

                directChildren.forEach((childSource) => {
                    const child = childSource.cloneNode(true) as HTMLElement;
                    blockShell.appendChild(child);

                    if (isPageOverflowing()) {
                        blockShell.removeChild(child);

                        startNewPage();
                        blockShell = block.cloneNode(false) as HTMLElement;
                        currentFlowContainer.appendChild(blockShell);
                        blockShell.appendChild(child);

                        if (isPageOverflowing()) {
                            child.classList.add('cp-oversized-item');
                        }
                    }
                });

                return;
            }

            currentFlowContainer.appendChild(block);
            if (isPageOverflowing()) {
                block.classList.add('cp-oversized-item');
            }
        };

        const appendOversizedItem = (
            item: HTMLElement,
            sectionSource: HTMLElement,
            initialTarget: HTMLElement,
        ): HTMLElement => {
            let target = initialTarget;
            const listCandidates = Array.from(item.querySelectorAll('ul, ol, .description-list')) as HTMLElement[];
            const listIndex = listCandidates.findIndex((list) =>
                Array.from(list.children).some((child) => (child as HTMLElement).tagName.toLowerCase() === 'li')
            );

            if (listIndex === -1) {
                target.appendChild(item);
                if (isPageOverflowing()) {
                    item.classList.add('cp-oversized-item');
                }
                return target;
            }

            const bullets = Array.from(listCandidates[listIndex].children)
                .filter((child) => (child as HTMLElement).tagName.toLowerCase() === 'li')
                .map((child) => child.cloneNode(true) as HTMLElement);

            if (bullets.length === 0) {
                target.appendChild(item);
                if (isPageOverflowing()) {
                    item.classList.add('cp-oversized-item');
                }
                return target;
            }

            let cursor = 0;

            while (cursor < bullets.length) {
                const chunk = item.cloneNode(true) as HTMLElement;
                if (cursor > 0) {
                    chunk.classList.add('cp-continuation-chunk');
                    // Explicitly remove headers from the DOM to guarantee they don't render on continuation pages
                    const headersToRemove = chunk.querySelectorAll(
                        '.r-exp-header, .r-exp-row, .r-exp-headline, .r-exp-right, .experience-header, .experience-dates, .r-exp-meta, .education-header, .education-dates, .project-header, .project-dates, .certification-header, .publication-header, .r-edu-row'
                    );
                    headersToRemove.forEach(h => h.remove());
                }
                const chunkLists = Array.from(chunk.querySelectorAll('ul, ol, .description-list')) as HTMLElement[];
                chunkLists.forEach((list) => {
                    while (list.firstChild) {
                        list.removeChild(list.firstChild);
                    }
                });

                const chunkList = chunkLists[listIndex];
                target.appendChild(chunk);

                if (!chunkList) {
                    chunk.classList.add('cp-oversized-item');
                    return target;
                }

                let addedInChunk = 0;
                while (cursor < bullets.length) {
                    const nextBullet = bullets[cursor].cloneNode(true) as HTMLElement;
                    chunkList.appendChild(nextBullet);
                    if (isPageOverflowing()) {
                        chunkList.removeChild(nextBullet);
                        break;
                    }
                    cursor += 1;
                    addedInChunk += 1;
                }

                if (addedInChunk === 0 && cursor < bullets.length) {
                    // If no bullet fits in the current chunk, move to a fresh page
                    // instead of forcing an overflowed list marker at the page boundary.
                    target.removeChild(chunk);
                    startNewPage();
                    const continuation = buildSectionShell(sectionSource, false);
                    currentPage.contentEl.appendChild(continuation.shell);
                    target = continuation.itemTarget;
                    continue;
                }

                if (isPageOverflowing()) {
                    chunk.classList.add('cp-oversized-item');
                }

                if (cursor < bullets.length) {
                    startNewPage();
                    const continuation = buildSectionShell(sectionSource, false);
                    currentPage.contentEl.appendChild(continuation.shell);
                    target = continuation.itemTarget;
                }
            }

            return target;
        };

        const paginateSection = (sectionSource: HTMLElement) => {
            const sourceItems = Array.from(sectionSource.querySelectorAll(RESUME_ITEM_SELECTOR)) as HTMLElement[];
            if (sourceItems.length === 0) {
                appendAtomicBlock(sectionSource);
                return;
            }

            // Guard: if items live in multiple different parent containers (e.g. the
            // two-column .skills-grid for template 165 where .skill-category-group
            // items are split between .skills-col-left and .skills-col-right), we
            // cannot safely interleave them into a single target element without
            // destroying the column layout. Treat the whole section as atomic so the
            // grid structure is preserved — exactly as the PDF download does it.
            const itemsShareOneParent = sourceItems.every(
                (item) => item.parentElement === sourceItems[0].parentElement,
            );
            if (!itemsShareOneParent) {
                appendAtomicBlock(sectionSource);
                return;
            }

            const startSection = buildSectionShell(sectionSource, true);
            const firstItem = sourceItems[0].cloneNode(true) as HTMLElement;
            startSection.itemTarget.appendChild(firstItem);

            if (!canFitCandidate(startSection.shell) && !isCurrentPageEmpty()) {
                const allowSplit = firstItem.classList.contains('cp-allow-split');
                let splitHandled = false;
                if (allowSplit) {
                    const hasBullets = Array.from(firstItem.querySelectorAll('ul, ol, .description-list'))
                        .some((list) => list.querySelector('li'));
                    if (hasBullets) {
                        // Only allow splitting across the page boundary if the section heading
                        // + at least the first bullet would fit on the current page.
                        // If even the first bullet won't fit after the heading, the heading
                        // would be orphaned at the bottom with all content on the next page.
                        const probeShell = buildSectionShell(sectionSource, true);
                        const firstBulletProbe = firstItem.cloneNode(true) as HTMLElement;
                        // Keep only the first bullet in the probe item so we test minimum viable fit
                        (Array.from(firstBulletProbe.querySelectorAll('ul, ol, .description-list')) as HTMLElement[])
                            .forEach((list) => {
                                Array.from(list.querySelectorAll('li')).slice(1).forEach((li) => li.parentNode?.removeChild(li));
                            });
                        probeShell.itemTarget.appendChild(firstBulletProbe);
                        if (canFitCandidate(probeShell.shell)) {
                            splitHandled = true;
                        }
                    }
                }
                
                if (!splitHandled) {
                    startNewPage();
                }
            }

            let currentTarget = startSection.itemTarget;
            currentFlowContainer.appendChild(startSection.shell);

            if (isPageOverflowing()) {
                startSection.itemTarget.removeChild(firstItem);
                currentTarget = appendOversizedItem(firstItem, sectionSource, startSection.itemTarget);
            }

            for (let index = 1; index < sourceItems.length; index += 1) {
                const item = sourceItems[index].cloneNode(true) as HTMLElement;
                currentTarget.appendChild(item);

                if (isPageOverflowing()) {
                    currentTarget.removeChild(item);

                    const allowSplit = item.classList.contains('cp-allow-split');
                    let splitHandled = false;
                    
                    if (allowSplit) {
                        const hasBullets = Array.from(item.querySelectorAll('ul, ol, .description-list'))
                            .some((list) => list.querySelector('li'));
                        if (hasBullets) {
                            currentTarget = appendOversizedItem(item, sectionSource, currentTarget);
                            splitHandled = true;
                        }
                    }

                    if (!splitHandled) {
                        startNewPage();
                        const continuation = buildSectionShell(sectionSource, false);
                        currentFlowContainer.appendChild(continuation.shell);
                        currentTarget = continuation.itemTarget;

                        currentTarget.appendChild(item);
                        if (isPageOverflowing()) {
                            currentTarget.removeChild(item);
                            currentTarget = appendOversizedItem(item, sectionSource, currentTarget);
                        }
                    }
                }
            }
        };

        const isSectionLikeBlock = (block: HTMLElement) => {
            if (block.matches(sectionLikeSelector)) {
                return true;
            }

            const hasDirectHeading = Array.from(block.children).some((child) => /^H[1-4]$/.test(child.tagName));
            const hasResumeItems = Boolean(block.querySelector(RESUME_ITEM_SELECTOR));

            // Some templates render section wrappers without direct headings.
            // If block contains resume items, still treat it as paginatable.
            return hasDirectHeading || hasResumeItems;
        };

        sourceBlocks.forEach((block) => {
            if (isSectionLikeBlock(block)) {
                paginateSection(block);
                return;
            }
            appendAtomicBlock(block);
        });

        const applySinglePageOverflowSlicingFallback = (): number | null => {
            if (pagesRoot.children.length !== 1) {
                return null;
            }

            const firstPage = pagesRoot.firstElementChild as HTMLElement | null;
            const firstContent = firstPage?.querySelector('.cp-resume-page-content') as HTMLElement | null;
            if (!firstContent) {
                return null;
            }

            const viewportHeight = firstContent.clientHeight;
            const contentHeight = firstContent.scrollHeight;
            if (!viewportHeight || contentHeight <= viewportHeight + 1) {
                return null;
            }

            const fallbackPageCount = Math.ceil(contentHeight / viewportHeight);
            if (fallbackPageCount <= 1) {
                return null;
            }

            const sliceChildren = Array.from(firstContent.children).map((node) => node.cloneNode(true) as HTMLElement);
            if (sliceChildren.length === 0) {
                return null;
            }

            pagesRoot.innerHTML = '';

            for (let pageIndex = 0; pageIndex < fallbackPageCount; pageIndex += 1) {
                const { pageEl, contentEl } = createPageElements();
                const slice = doc.createElement('div');
                slice.className = 'cp-fallback-slice';
                slice.style.top = `${-(pageIndex * viewportHeight)}px`;

                sliceChildren.forEach((child) => {
                    slice.appendChild(child.cloneNode(true));
                });

                contentEl.appendChild(slice);
                pagesRoot.appendChild(pageEl);
            }

            return fallbackPageCount;
        };

        const fallbackPageCount = applySinglePageOverflowSlicingFallback();

        const cleanupEmptyTrailingPages = () => {
            let lastPage = pagesRoot.lastElementChild as HTMLElement | null;
            while (lastPage && pagesRoot.children.length > 1) {
                const content = lastPage.querySelector('.cp-resume-page-content') as HTMLElement | null;
                if (!content || content.childElementCount === 0 || content.textContent?.trim() === '') {
                    pagesRoot.removeChild(lastPage);
                    lastPage = pagesRoot.lastElementChild as HTMLElement | null;
                    continue;
                }
                break;
            }
        };

        cleanupEmptyTrailingPages();

        // Remove any empty list items or empty list containers that may have been
        // introduced by slicing during pagination. This prevents stray bullets
        // appearing at the top of continuation pages in the generated PDF.
        // Only remove empty <li> elements
        Array.from(pagesRoot.querySelectorAll('li')).forEach((li) => {
            if (!li.textContent || li.textContent.trim() === '') {
                li.parentElement?.removeChild(li);
            }
        });
        // Only remove completely empty lists (no children at all, not even whitespace-only items)
        Array.from(pagesRoot.querySelectorAll('ul, ol, .description-list')).forEach((list) => {
            // Only remove if it has zero children (empty list after li cleanup)
            if (list.children.length === 0) {
                list.parentElement?.removeChild(list);
            }
        });

        const pageCount = pagesRoot.querySelectorAll('.cp-resume-page').length;
        const firstPageContent = pagesRoot.querySelector('.cp-resume-page-content') as HTMLElement | null;
        const firstPageOverflow = firstPageContent
            ? Math.max(firstPageContent.scrollHeight - firstPageContent.clientHeight, 0)
            : 0;

        if (pageCount === 1 && firstPageOverflow > 1) {
            console.warn('[ResumePreviewPagination] Single-page overflow remains after pagination', {
                sectionCount: allSections.length,
                sourceBlockCount: sourceBlocks.length,
                hasSingleSectionParent,
                shouldUseBodySingleContainer,
                firstPageOverflow,
            });
        } else {
            console.debug('[ResumePreviewPagination] Pagination complete', {
                sectionCount: allSections.length,
                sourceBlockCount: sourceBlocks.length,
                hasSingleSectionParent,
                shouldUseBodySingleContainer,
                pageCount,
                fallbackPageCount,
                firstPageOverflow,
            });
        }

        const totalHeight = Math.max(pagesRoot.scrollHeight, pageCount * A4_HEIGHT + (pageCount - 1) * 24 + 40, A4_HEIGHT);
        return totalHeight;
    }, []);

    const runPaginationForDoc = useCallback((iframeDoc: Document) => {
        const height = paginateIframeDocument(iframeDoc);
        setIframeHeight(Math.max(height, A4_HEIGHT));
    }, [paginateIframeDocument]);

    const schedulePagination = useCallback((iframeDoc: Document) => {
        runPaginationForDoc(iframeDoc);
        window.setTimeout(() => runPaginationForDoc(iframeDoc), 250);

        if (iframeDoc.fonts?.ready) {
            iframeDoc.fonts.ready
                .then(() => {
                    runPaginationForDoc(iframeDoc);
                })
                .catch(() => {
                    // Ignore font readiness failures and keep current pagination.
                });
        }
    }, [runPaginationForDoc]);

    const handleIframeLoad = useCallback(() => {
        const iframeDoc = iframeRef.current?.contentDocument;
        if (!iframeDoc) {
            return;
        }

        schedulePagination(iframeDoc);
    }, [schedulePagination]);

    useEffect(() => {
        if (!renderedHtml) return;
        const iframeDoc = iframeRef.current?.contentDocument;
        if (!iframeDoc || !iframeDoc.body) return;
        if (iframeDoc.readyState !== 'complete') return;
        schedulePagination(iframeDoc);
    }, [renderedHtml, selectedFont, hiddenSections, sectionOrder, schedulePagination]);

    /**
     * Generate the complete HTML document for the iframe.
     * Includes font styling and proper document structure.
     */
    const getIframeContent = (): string => {
        if (!renderedHtml) {
            return getEmptyStateHtml();
        }

        // The useTemplateRenderer already injects styles, but we ensure font is applied
        let result = renderedHtml;

        // Only apply font override if user explicitly selected a font (not empty string)
        const hasSelectedFont = selectedFont && selectedFont.trim().length > 0;
        const fontImport = hasSelectedFont ? getFontImportCss(selectedFont) : '';
        const fontFamily = hasSelectedFont ? getFontFamilyCss(selectedFont) : null;

        // When user explicitly picks a font (selectedFont !== ''), we need a rule with the same
        // specificity as the body.t167 override in getPreviewStyles (0,1,9) but appearing LATER
        // in source order so it wins for templates like 167 that lock in their own font via body.tNNN.
        const explicitFontOverride = hasSelectedFont
            ? `body.t167,
                body.t167 *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                    font-family: ${fontFamily} !important;
                }`
            : '';

        // Additional font override to ensure consistency - only when font is explicitly selected
        const fontOverrideStyles = `
            <style>
                html, body {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                body {
                    background: #F3F1E4;
                    min-height: 100%;
                    overflow: hidden;
                }
                ${PDF_PARITY_CSS}
                
                ${hasSelectedFont ? `
                ${fontImport}
                html,
                body,
                body *:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon):not(g) {
                    font-family: ${fontFamily} !important;
                }
                ${explicitFontOverride}
                ` : ''}
            </style>
        `;

        // Insert font override styles
        if (result.includes('</head>')) {
            result = result.replace('</head>', `${fontOverrideStyles}</head>`);
        } else if (result.includes('<body')) {
            result = result.replace('<body', `${fontOverrideStyles}<body`);
        } else {
            result = fontOverrideStyles + result;
        }

        return result;
    };

    /**
     * Generate HTML for the empty state when no template is selected.
     */
    const getEmptyStateHtml = (): string => {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {
                        font-family: ${selectedFont}, Arial, sans-serif;
                        margin: 0;
                        padding: 40px;
                        background: white;
                        color: #6b7280;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        min-height: calc(100vh - 80px);
                        text-align: center;
                    }
                    .icon {
                        width: 64px;
                        height: 64px;
                        margin-bottom: 16px;
                        opacity: 0.5;
                    }
                    h3 {
                        margin: 0 0 8px;
                        font-size: 18px;
                        color: #374151;
                    }
                    p {
                        margin: 0;
                        font-size: 14px;
                    }
                </style>
            </head>
            <body>
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                <h3>No Template Selected</h3>
                <p>Select a template to see your resume preview</p>
            </body>
            </html>
        `;
    };

    return (
        <div
            ref={containerRef}
            className="preview-panel-container"
            style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#F3F1E4',
                overflowY: 'auto',
                overflowX: 'hidden',
                minHeight: 0,
                height: '100%',
                position: 'relative',
            }}
        >
            <style>{FONT_IMPORTS_CSS}</style>

            {/* ATS Score Card */}
            {isAtsCardVisible && (
                <div style={{
                    backgroundColor: '#F4FFFC',
                    border: '1px solid #10B981',
                    borderRadius: '8px',
                    padding: '16px',
                    margin: '16px 24px 0 24px',
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '16px'
                }}>
                    <button
                        onClick={() => setIsAtsCardVisible(false)}
                        style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#6b7280',
                            padding: '4px'
                        }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>

                    <div style={{ width: '60px', height: '60px', flexShrink: 0 }}>
                        <img
                            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772459985/Adobe_Express_-_file_16_1_aat7ae.png"
                            alt="ATS Meter"
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                    </div>

                    <div style={{ flex: 1, paddingRight: '24px' }}>
                        <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: 600, color: '#1f2937' }}>
                            Ensure your resume stands out from the crowd
                        </h3>
                        <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#4b5563', lineHeight: 1.4 }}>
                            Unlock an AI resume review, ATS analysis, and job match score to improve your chances.
                        </p>
                        {atsWarning && (
                            <div style={{
                                background: '#fef3c7',
                                border: '1px solid #f59e0b',
                                borderRadius: '6px',
                                padding: '8px 12px',
                                marginBottom: '10px',
                                fontSize: '12px',
                                color: '#92400e',
                                lineHeight: 1.4,
                            }}>
                                ΓÜá∩╕Å Please fill at least <strong>90%</strong> of your resume before checking the ATS score. Currently at <strong>{completenessPercent}%</strong>.
                            </div>
                        )}
                        <button style={{
                            backgroundColor: '#10B981',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 16px',
                            fontSize: '13px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}
                            onClick={() => {
                                if (!resumeId) return;
                                if (completenessPercent < 90) {
                                    setAtsWarning(true);
                                    setTimeout(() => setAtsWarning(false), 5000);
                                    return;
                                }
                                setAtsWarning(false);
                                navigate('/ats-check/generating', {
                                    state: {
                                        resume_id: resumeId,
                                        from_editor: true,
                                        editor_resume_id: resumeId,
                                    }
                                });
                            }}>
                            Check Score
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Top Controls Bar - Matching Cover Letter Editor */}
            <div style={{
                padding: '16px 24px',
                borderBottom: '1px solid #e5e7eb',
                background: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                position: 'sticky',
                top: 0,
                zIndex: 10,
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                    {/* Font Selection Dropdown */}
                    <div style={{ position: 'relative' }}>
                        <button
                            type="button"
                            onClick={() => setIsFontPickerOpen((prev) => !prev)}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: '#f9fafb',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                border: '1px solid #e5e7eb',
                                cursor: 'pointer',
                                maxWidth: '380px',
                            }}
                            title="Choose resume font"
                        >
                            <span style={{ fontSize: '14px', fontWeight: 600, color: '#6b7280' }}>Aa</span>
                            <span style={{
                                fontSize: '13px',
                                color: '#111827',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                maxWidth: '280px',
                            }}>
                                {isUsingTemplateDefault ? nativeFontMeta.name : selectedFontOption.name}
                            </span>
                            <span style={{
                                fontSize: '11px',
                                color: isUsingTemplateDefault ? '#92400e' : (selectedFontOption.atsLabel === 'Excellent ATS' ? '#166534' : '#1e40af'),
                                background: isUsingTemplateDefault ? '#fef3c7' : (selectedFontOption.atsLabel === 'Excellent ATS' ? '#dcfce7' : '#dbeafe'),
                                padding: '2px 8px',
                                borderRadius: '999px',
                                fontWeight: 600,
                            }}>
                                {isUsingTemplateDefault ? 'Default' : selectedFontOption.atsLabel}
                            </span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" style={{ marginLeft: 'auto' }}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                    </div>

                    {/* Change Template Button */}
                    <button
                        onClick={() => setIsTemplateModalOpen(true)}
                        disabled={isPreviewBusy}
                        style={{
                            background: '#f9fafb',
                            border: '1px solid #e5e7eb',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: isPreviewBusy ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                            color: '#374151',
                            opacity: isPreviewBusy ? 0.6 : 1,
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        Change Template
                    </button>

                    <div style={{ width: '1px', height: '24px', background: '#e5e7eb', margin: '0 4px' }} />

                    {/* Undo/Redo Buttons */}
                    <button
                        onClick={onUndo}
                        disabled={!canUndo}
                        style={{
                            background: canUndo ? '#f3f4f6' : '#f9fafb',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px',
                            cursor: canUndo ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canUndo ? 1 : 0.4,
                            flexShrink: 0,
                        }}
                        title="Undo"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l-4-4m0 0l4-4m-4 4h12.5a2.5 2.5 0 010 5H13" />
                        </svg>
                    </button>
                    <button
                        onClick={onRedo}
                        disabled={!canRedo}
                        style={{
                            background: canRedo ? '#f3f4f6' : '#f9fafb',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px',
                            cursor: canRedo ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: canRedo ? 1 : 0.4,
                            flexShrink: 0,
                        }}
                        title="Redo"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 14l4-4m0 0l-4-4m4 4H7a2.5 2.5 0 000 5h6.5" />
                        </svg>
                    </button>
                </div>

                {/* Refresh Preview Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <button
                        onClick={onRefreshPreview}
                        disabled={isPreviewBusy}
                        style={{
                            background: '#10B981',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            cursor: isPreviewBusy ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '13px',
                            fontWeight: 500,
                            opacity: isPreviewBusy ? 0.6 : 1,
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                            style={{ animation: isPreviewBusy ? 'spin 1s linear infinite' : 'none' }}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {isPreviewBusy ? (isSaving ? 'Saving...' : 'Refreshing...') : 'Refresh Preview'}
                    </button>
                </div>
            </div>

            {/* Centered Font Selection Modal */}
            {isFontPickerOpen && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.45)',
                        zIndex: 10050,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                    }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setIsFontPickerOpen(false);
                        }
                    }}
                >
                    <div style={{
                        width: 'min(920px, 95vw)',
                        maxHeight: '84vh',
                        background: '#fff',
                        borderRadius: '14px',
                        border: '1px solid #e5e7eb',
                        boxShadow: '0 18px 40px rgba(0, 0, 0, 0.22)',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                    }}>
                        <div style={{
                            padding: '16px 18px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            background: '#f8fafc',
                        }}>
                            <div>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>Choose Font Family</div>
                                <div style={{ fontSize: '12px', color: '#64748b' }}>ATS-friendly fonts with live preview for resume and download.</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsFontPickerOpen(false)}
                                style={{
                                    border: '1px solid #e2e8f0',
                                    background: '#fff',
                                    borderRadius: '8px',
                                    padding: '6px 10px',
                                    cursor: 'pointer',
                                    color: '#475569',
                                    fontWeight: 600,
                                }}
                            >
                                Close
                            </button>
                        </div>

                        <div style={{ padding: '14px 16px', overflowY: 'auto' }}>
                            {/* ΓöÇΓöÇ Template Default option ΓöÇΓöÇ */}
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>Template Default</div>
                            <button
                                type="button"
                                onClick={() => {
                                    dispatch(setSelectedFont(''));
                                    setIsFontPickerOpen(false);
                                }}
                                style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    border: isUsingTemplateDefault ? '2px solid #d97706' : '1px solid #e5e7eb',
                                    borderRadius: '10px',
                                    padding: '10px 12px',
                                    marginBottom: '16px',
                                    background: isUsingTemplateDefault ? '#fffbeb' : '#ffffff',
                                    cursor: 'pointer',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>{nativeFontMeta.name}</div>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <span style={{ fontSize: '11px', color: '#92400e', background: '#fef3c7', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>Default</span>
                                        {isUsingTemplateDefault && (
                                            <span style={{ fontSize: '11px', color: '#d97706', fontWeight: 600 }}>Γ£ô Active</span>
                                        )}
                                    </div>
                                </div>
                                <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{nativeFontMeta.description}</div>
                                <div style={{ fontSize: '22px', lineHeight: 1.2, color: '#111827', marginTop: '6px', fontFamily: nativeFontMeta.previewFamily }}>The quick brown fox jumps over the lazy dog</div>
                            </button>

                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>Sans-serif Fonts (Best for ATS)</div>
                            {FONT_OPTIONS.filter((font) => font.familyType === 'Sans-serif').map((font) => {
                                const isSelected = selectedFont === font.value;
                                return (
                                    <button
                                        key={font.value}
                                        type="button"
                                        onClick={() => {
                                            dispatch(setSelectedFont(font.value));
                                            setIsFontPickerOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            border: isSelected ? '2px solid #2563eb' : '1px solid #e5e7eb',
                                            borderRadius: '10px',
                                            padding: '10px 12px',
                                            marginBottom: '8px',
                                            background: isSelected ? '#eff6ff' : '#ffffff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                            <div style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>{font.name}</div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{ fontSize: '11px', color: '#166534', background: '#dcfce7', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>{font.atsLabel}</span>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>{font.familyType}</span>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{font.description}</div>
                                        <div style={{ fontSize: '22px', lineHeight: 1.2, color: '#111827', marginTop: '6px', fontFamily: font.previewFamily }}>The quick brown fox jumps over the lazy dog</div>
                                    </button>
                                );
                            })}

                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827', margin: '12px 0 8px' }}>Serif Fonts (Traditional)</div>
                            {FONT_OPTIONS.filter((font) => font.familyType === 'Serif').map((font) => {
                                const isSelected = selectedFont === font.value;
                                return (
                                    <button
                                        key={font.value}
                                        type="button"
                                        onClick={() => {
                                            dispatch(setSelectedFont(font.value));
                                            setIsFontPickerOpen(false);
                                        }}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            border: isSelected ? '2px solid #2563eb' : '1px solid #e5e7eb',
                                            borderRadius: '10px',
                                            padding: '10px 12px',
                                            marginBottom: '8px',
                                            background: isSelected ? '#eff6ff' : '#ffffff',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                            <div style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>{font.name}</div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{ fontSize: '11px', color: '#1e40af', background: '#dbeafe', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>{font.atsLabel}</span>
                                                <span style={{ fontSize: '11px', color: '#6b7280' }}>{font.familyType}</span>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{font.description}</div>
                                        <div style={{ fontSize: '22px', lineHeight: 1.2, color: '#111827', marginTop: '6px', fontFamily: font.previewFamily }}>The quick brown fox jumps over the lazy dog</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Document Container with A4 Scaling */}
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start',
                padding: '12px 16px 16px',
                backgroundColor: '#F3F1E4',
                position: 'relative',
            }}>
                <div style={{
                    width: A4_WIDTH,
                    height: 'auto',
                    minHeight: A4_HEIGHT,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top center',
                    backgroundColor: 'transparent',
                    boxShadow: 'none',
                    borderRadius: 0,
                    overflow: 'visible',
                    flexShrink: 0,
                    position: 'relative',
                }}>
                    {/* Loading Spinner Overlay ΓÇö covers only the resume card */}
                    {isPreviewBusy && (
                        <div style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: 'rgba(255, 255, 255, 0.82)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            zIndex: 10,
                        }}>
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                            <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: 500 }}>
                                {isSaving ? 'Saving changes...' : 'Refreshing preview...'}
                            </span>
                        </div>
                    )}

                    <iframe
                        ref={iframeRef}
                        srcDoc={getIframeContent()}
                        title="Resume Preview"
                        sandbox="allow-scripts allow-same-origin"
                        scrolling="no"
                        onLoad={handleIframeLoad}
                        style={{
                            width: '100%',
                            height: `${iframeHeight}px`,
                            minHeight: A4_HEIGHT + 'px',
                            border: 'none',
                            display: 'block',
                            overflow: 'hidden',
                        }}
                    />
                </div>
            </div>

            {/* Template Selection Modal */}
            {isTemplateModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    zIndex: 100,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '24px'
                }}>
                    <div style={{
                        backgroundColor: 'white',
                        borderRadius: '12px',
                        width: '100%',
                        maxWidth: '800px',
                        maxHeight: '90vh',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                        position: 'relative'
                    }}>
                        <div style={{
                            padding: '20px 24px',
                            borderBottom: '1px solid #e5e7eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                        }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827' }}>Change Template</h2>
                                <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#6b7280' }}>Your content will be preserved when switching templates.</p>
                            </div>
                            <button
                                onClick={() => setIsTemplateModalOpen(false)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#6b7280',
                                    padding: '8px',
                                    opacity: 1,
                                }}
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div style={{
                            padding: '24px',
                            overflowY: 'auto',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                            gap: '16px'
                        }}>
                            {templatesStatus === 'loading' ? (
                                <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', padding: '40px' }}>
                                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                                </div>
                            ) : templates.length > 0 ? (
                                templates.map(template => {
                                    const isActiveTemplate = Number(template.id) === Number(templateId);
                                    const isDefaultTemplate = Number(template.id) === Number(defaultTemplateId);
                                    return (
                                        <div key={template.id} style={{
                                            border: isActiveTemplate ? '2px solid #10B981' : '1px solid #e5e7eb',
                                            borderRadius: '8px',
                                            overflow: 'hidden',
                                            opacity: isPreviewBusy ? 0.5 : 1,
                                            pointerEvents: isPreviewBusy ? 'none' : 'auto',
                                            boxShadow: isActiveTemplate ? '0 0 0 2px rgba(16, 185, 129, 0.15)' : 'none',
                                        }}>
                                            <TemplateCard
                                                template={template}
                                                isSelected={isActiveTemplate}
                                                isDefault={isDefaultTemplate}
                                                onClick={handleTemplateSelect}
                                            />
                                        </div>
                                    )
                                })
                            ) : (
                                <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
                                    No templates found.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Animation keyframes */}
            <style>
                {`
                    @keyframes pulse {
                        0%, 100% { opacity: 1; }
                        50% { opacity: 0.4; }
                    }
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                `}
            </style>
        </div>
    );
};

export default PreviewPanel;

