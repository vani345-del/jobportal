import React, { useRef } from 'react';
import { Editor } from '@tinymce/tinymce-react';
import { uploadPostImage, uploadPostVideo, uploadPostFile } from '../../pages/resources/services/cloudinaryService';
import { useToast } from '../../context/ToastContext';

export interface ArticleRichEditorProps {
  /** Used as uncontrolled initial value. Pass a new `key` to reset/reload content. */
  initialValue?: string;
  onChange: (html: string) => void;
  articleTitle?: string;
  disabled?: boolean;
  direction?: 'auto' | 'ltr' | 'rtl';
}

// ── Content-area styles injected into the TinyMCE iframe ────────────────────
const EDITOR_CONTENT_STYLE = `
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 15px;
    line-height: 1.8;
    color: #1f2937;
    max-width: 100%;
    margin: 0;
    padding: 16px 20px 32px;
    background: #ffffff;
  }
  p { margin: 0 0 1.1em; }
  h1 { font-size: 2em; font-weight: 800; margin: 1.5em 0 0.5em; line-height: 1.15; color: #111827; }
  h2 { font-size: 1.55em; font-weight: 700; margin: 1.4em 0 0.45em; line-height: 1.2; color: #111827; }
  h3 { font-size: 1.25em; font-weight: 700; margin: 1.3em 0 0.4em; line-height: 1.25; color: #1f2937; }
  h4 { font-size: 1.1em; font-weight: 700; margin: 1.2em 0 0.35em; color: #1f2937; }
  h5, h6 { font-size: 1em; font-weight: 700; margin: 1.1em 0 0.3em; }
  a { color: #059669; text-decoration: underline; }
  a:hover { color: #047857; }
  strong, b { font-weight: 700; color: #111827; }
  em, i { font-style: italic; }
  blockquote {
    border-left: 4px solid #059669;
    padding: 10px 18px;
    margin: 1.2em 0;
    background: #f0fdf4;
    border-radius: 0 10px 10px 0;
    color: #374151;
    font-style: italic;
  }
  ul { list-style: disc; padding-left: 1.6em; margin: 0.8em 0 1.1em; }
  ol { list-style: decimal; padding-left: 1.6em; margin: 0.8em 0 1.1em; }
  li { margin: 0.3em 0; line-height: 1.75; }
  hr { border: none; border-top: 2px solid #e5e7eb; margin: 2em 0; }
  pre {
    background: #1e293b;
    color: #e2e8f0;
    border-radius: 10px;
    padding: 16px 20px;
    overflow-x: auto;
    font-size: 13px;
    line-height: 1.6;
    margin: 1.2em 0;
  }
  code {
    background: #f1f5f9;
    color: #0f172a;
    border-radius: 4px;
    padding: 2px 6px;
    font-size: 0.88em;
    font-family: 'Fira Code', 'Consolas', monospace;
  }
  pre code { background: none; color: inherit; padding: 0; font-size: inherit; }
  img {
    max-width: 100%;
    height: auto;
    border-radius: 10px;
    display: block;
    margin: 8px 0;
    box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  }
  video {
    max-width: 100%;
    width: 100%;
    height: auto;
    border-radius: 10px;
    display: block;
    margin: 10px 0;
    background: #000;
  }
  figure { margin: 1em 0; }
  figure img { margin: 0 auto; }
  figcaption { font-size: 12px; color: #6b7280; text-align: center; margin-top: 6px; }
  table { border-collapse: collapse; width: 100%; margin: 1.2em 0; font-size: 14px; }
  td, th { border: 1px solid #d1d5db; padding: 9px 13px; }
  th { background: #f9fafb; font-weight: 700; color: #111827; }
  tr:nth-child(even) td { background: #f9fafb; }
  /* ── Inline file attachment card ── */
  .tce-attachment {
    display: block;
    margin: 18px 0;
    border-radius: 14px;
    border: 1.5px solid #a7f3d0;
    background: linear-gradient(to right, #f0fdf4, #dcfce7);
    overflow: hidden;
  }
  .tce-attachment-inner {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 20px;
  }
  .tce-attachment-icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    width: 38px;
    height: 38px;
    border-radius: 9px;
    background: white;
    border: 1px solid #a7f3d0;
    justify-content: center;
  }
  .tce-attachment-name {
    flex: 1;
    font-size: 14px;
    font-weight: 600;
    color: #1f2937;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tce-download-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 18px;
    background: #059669;
    color: #ffffff !important;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 700;
    text-decoration: none !important;
    flex-shrink: 0;
    cursor: pointer;
    border: none;
    line-height: 1.4;
  }
  .tce-download-btn:hover { background: #047857; color: #ffffff !important; }
`;

export default function ArticleRichEditor({
  initialValue = '',
  onChange,
  articleTitle,
  disabled,
  direction = 'auto',
}: ArticleRichEditorProps) {
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // TinyMCE editor instance (set via onInit)
  const editorInstanceRef = useRef<{ insertContent: (html: string) => void } | null>(null);
  const { showToast } = useToast();
  const directionStyle =
    direction === 'auto'
      ? ''
      : `
  body {
    direction: ${direction};
    text-align: ${direction === 'rtl' ? 'right' : 'left'};
    unicode-bidi: plaintext;
  }
`;

  // ── Upload video via Cloudinary, insert <video> into editor ────────────
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Uploading video…', 'info');
    try {
      const url = await uploadPostVideo(file, articleTitle);
      editorInstanceRef.current?.insertContent(
        `<p><video controls src="${url}" style="max-width:100%;width:100%;border-radius:10px;display:block;background:#000;"></video></p><p></p>`,
      );
      showToast('Video inserted!', 'success');
    } catch {
      showToast('Video upload failed', 'error');
    }
    e.target.value = '';
  };

  // ── Upload file via Cloudinary, insert styled download card ────────────
  const handleFileAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Uploading file…', 'info');
    try {
      const { downloadUrl, filename } = await uploadPostFile(file, articleTitle);
      const escaped = filename.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      editorInstanceRef.current?.insertContent(`
        <div class="tce-attachment" data-type="attachment">
          <div class="tce-attachment-inner">
            <div class="tce-attachment-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
            </div>
            <span class="tce-attachment-name">${escaped}</span>
            <a href="${downloadUrl}" target="_blank" rel="noopener noreferrer" class="tce-download-btn">&#8595; Download</a>
          </div>
        </div><p></p>
      `);
      showToast('File attached!', 'success');
    } catch {
      showToast('File upload failed', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="article-tinymce-wrapper rounded-xl overflow-hidden border border-gray-200 shadow-sm h-full" style={{ outline: 'none' }}>
      {/* Hidden inputs — outside the TinyMCE iframe */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoUpload}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="*/*"
        className="hidden"
        onChange={handleFileAttachment}
      />

      <Editor
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        licenseKey="gpl"
        initialValue={initialValue}
        onEditorChange={(content) => onChange(content)}
        disabled={disabled}
        onInit={(_evt, editor) => {
          editorInstanceRef.current = editor;
        }}
        init={{

          // ── Layout ──────────────────────────────────────────────────
          height: '100%',
          min_height: 500,
          resize: false,
          promotion: false,

          // ── Toolbar & Menus ─────────────────────────────────────────
          menubar: 'edit insert format table',
          plugins: [
            'advlist', 'autolink', 'lists', 'link', 'image',
            'anchor', 'searchreplace', 'visualblocks', 'code',
            'fullscreen', 'wordcount', 'table', 'media',
          ],
          toolbar:
            'blocks | ' +
            'bold italic underline strikethrough | ' +
            'forecolor backcolor | ' +
            'alignleft aligncenter alignright | ' +
            'bullist numlist | blockquote | ' +
            'link image uploadVideo attachFile | ' +
            'table | removeformat | code fullscreen',
          toolbar_mode: 'wrap',

          // ── Skin & Styling ──────────────────────────────────────────
          // Skin is loaded automatically from /tinymce/ since scriptSrc="/tinymce/tinymce.min.js"
          content_css: false,
          content_style: `${EDITOR_CONTENT_STYLE}\n${directionStyle}`,
          body_class: 'article-editor-body',

          // ── Image upload ────────────────────────────────────────────
          images_upload_handler: async (blobInfo) => {
            const blob = blobInfo.blob();
            const file =
              blob instanceof File
                ? blob
                : new File([blob], blobInfo.filename(), { type: blob.type });
            return await uploadPostImage(file, articleTitle);
          },
          image_advtab: true,
          image_uploadtab: true,
          automatic_uploads: true,

          // ── Link defaults ────────────────────────────────────────────
          link_default_target: '_blank',
          link_assume_external_targets: true,

          // ── Allow custom HTML elements (attachment card, video, svg) ─
          extended_valid_elements: [
            'div[*]',
            'span[*]',
            'a[*|download]',
            'video[*]',
            'source[*]',
            'svg[*|xmlns|viewBox|width|height]',
            'path[d|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin]',
            'polyline[points|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin]',
            'line[x1|y1|x2|y2|stroke|stroke-width|stroke-linecap|stroke-linejoin]',
          ].join(','),

          // ── Custom toolbar buttons ────────────────────────────────────
          setup: (editor) => {
            editor.on('init', () => {
              if (direction === 'auto') {
                return;
              }

              const body = editor.getBody();
              if (!body) {
                return;
              }

              body.setAttribute('dir', direction);
              body.style.direction = direction;
              body.style.textAlign = direction === 'rtl' ? 'right' : 'left';
            });

            // Video upload icon (camera/video SVG)
            editor.ui.registry.addIcon(
              'upload-video',
              `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="23 7 16 12 23 17 23 7"/>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
              </svg>`,
            );
            // File attachment icon (paperclip SVG)
            editor.ui.registry.addIcon(
              'attach-file',
              `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
              </svg>`,
            );

            // Upload Video toolbar button
            editor.ui.registry.addButton('uploadVideo', {
              icon: 'upload-video',
              tooltip: 'Upload video (Cloudinary)',
              onAction: () => videoInputRef.current?.click(),
            });

            // Attach File toolbar button
            editor.ui.registry.addButton('attachFile', {
              icon: 'attach-file',
              tooltip: 'Attach file (creates a download card)',
              onAction: () => fileInputRef.current?.click(),
            });
          },
        }}
      />
    </div>
  );
}
