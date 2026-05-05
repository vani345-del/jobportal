import { useState, useRef, useEffect } from 'react';
import type { ClipboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import {
  createInterview, updateInterview,
  fetchAuthorPostById, type CreatePostPayload,
} from '../../services/authorService';
import { uploadPostVideo, uploadPostFile } from '../../services/cloudinaryService';
import {
  Image as ImageIcon, X, Plus, Bold, Italic, Underline,
  List, ListOrdered, Link2, Code, ChevronDown, ChevronUp,
  CheckCircle, Trash2, MoveUp, MoveDown, BookOpen,
  FileText, HelpCircle, Layers, Film, Paperclip,
} from 'lucide-react';
import EditorSidebar, { type SidebarData } from '../../../../components/common/EditorSidebar';
import { useToast } from '../../../../context/ToastContext';

const CATEGORIES: { label: string; slug: string }[] = [
  { label: 'Software Engineering', slug: 'software-engineering' },
  { label: 'Product Management', slug: 'product-management' },
  { label: 'Data & Analytics', slug: 'data-analytics' },
  { label: 'Career Guidance', slug: 'interview-career-guidance' },
];

// ── Tiny icon button ───────────────────────────────────────────────────────
function ToolBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      className="w-7 h-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition text-xs font-bold"
    >
      {children}
    </button>
  );
}

const TECH_SUGGESTIONS = [
  'JavaScript', 'Python', 'Java', 'React', 'Node.js',
  'SQL', 'AWS', 'Docker', 'System Design', 'Data Structures',
  'TypeScript', 'Go', 'C++', 'Kubernetes', 'Git',
];

const CODE_LANGS = ['javascript', 'typescript', 'python', 'java', 'go', 'c++', 'sql', 'bash', 'json', 'html', 'css', 'other'];

// ══════════════════════════════════════════════════════════════════════════
//  DATA MODEL
// ══════════════════════════════════════════════════════════════════════════
interface QAItem { id: string; question: string; answer: string; expanded: boolean; }
interface ContentBlock {
  id: string;
  type: 'text' | 'code' | 'image' | 'video' | 'file';
  html?: string;
  language?: string;
  code?: string;
  url?: string;
  alt?: string;
  filename?: string;
  downloadUrl?: string;
}
interface Topic {
  id: string;
  title: string;
  blocks: ContentBlock[];
  qaItems: QAItem[];
  expanded: boolean;
}
interface Chapter {
  id: string;
  title: string;
  topics: Topic[];
  expanded: boolean;
}

function newChapter(): Chapter {
  return { id: `ch-${Date.now()}`, title: '', topics: [], expanded: true };
}
function newTopic(): Topic {
  return { id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: '', blocks: [], qaItems: [], expanded: true };
}
function newBlock(type: ContentBlock['type']): ContentBlock {
  return { id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type, html: '', language: 'javascript', code: '', url: '', alt: '' };
}

// ══════════════════════════════════════════════════════════════════════════
//  HTML GENERATION  (H2 per chapter, H3 per topic → public page parses it)
// ══════════════════════════════════════════════════════════════════════════
function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function chaptersToHtml(chapters: Chapter[]): string {
  return chapters.map(ch => {
    const topicsHtml = ch.topics.map(t => {
      const blocksHtml = t.blocks.map(b => {
        if (b.type === 'text') return b.html ?? '';
        if (b.type === 'code') return `<pre><code class="language-${b.language ?? 'text'}">${escapeHtml(b.code ?? '')}</code></pre>`;
        if (b.type === 'image') return `<img src="${b.url}" alt="${b.alt ?? ''}" />`;
        if (b.type === 'video') return `<video controls src="${b.url}" style="max-width:100%;width:100%;border-radius:8px;margin:12px 0;display:block;">Your browser does not support the video tag.</video>`;
        if (b.type === 'file') {
          const name = (b.filename ?? 'Download file').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          return `<div data-type="attachment" style="display:flex;align-items:center;gap:12px;padding:14px 18px;background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:10px;margin:14px 0;"><svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='#059669' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/><line x1='16' y1='13' x2='8' y2='13'/><line x1='16' y1='17' x2='8' y2='17'/><polyline points='10 9 9 9 8 9'/></svg><span style="font-size:13px;font-weight:600;color:#374151;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${name}</span><a href="${b.downloadUrl ?? b.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:5px;padding:7px 15px;background:#059669;color:white;border-radius:7px;font-size:12px;font-weight:700;text-decoration:none;flex-shrink:0;">&#8595; Download</a></div>`;
        }
        return '';
      }).join('');
      const qaHtml = t.qaItems.length > 0
        ? `<div class="qa-list">${t.qaItems.map(qa =>
          `<details class="qa-item"><summary class="qa-question">${escapeHtml(qa.question)}</summary><div class="qa-answer">${escapeHtml(qa.answer)}</div></details>`
        ).join('')}</div>`
        : '';
      return `<h3>${t.title}</h3>${blocksHtml}${qaHtml}`;
    }).join('');
    return `<h2>${ch.title}</h2>${topicsHtml}`;
  }).join('');
}

// ══════════════════════════════════════════════════════════════════════════
//  MCQ TYPES
// ══════════════════════════════════════════════════════════════════════════
// ── MCQ types ─────────────────────────────────────────────────────────────
interface MCQOption { id: string; text: string }
interface MCQItem {
  id: string;
  question: string;
  options: MCQOption[];
  correctId: string;
  explanation: string;
  expanded: boolean;
}

function newMCQ(): MCQItem {
  const id = `mcq-${Date.now()}`;
  return {
    id, question: '',
    options: [
      { id: `${id}-a`, text: '' }, { id: `${id}-b`, text: '' },
      { id: `${id}-c`, text: '' }, { id: `${id}-d`, text: '' },
    ],
    correctId: `${id}-a`, explanation: '', expanded: true,
  };
}

// ══════════════════════════════════════════════════════════════════════════
//  CLOUDINARY HELPER
// ══════════════════════════════════════════════════════════════════════════
async function uploadToCloudinary(file: File, nameBase: string): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;
  if (!cloudName || !uploadPreset) throw new Error('Cloudinary is not configured (check VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET)');
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', uploadPreset);
  fd.append('folder', 'interviews');
  fd.append('public_id', nameBase);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: fd });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message ?? `Upload failed (${res.status})`);
  const url: string = json.secure_url ?? json.url;
  if (!url) throw new Error('No URL returned from Cloudinary');
  return url;
}

// ══════════════════════════════════════════════════════════════════════════
//  MINI RICH-TEXT TOOLBAR
// ══════════════════════════════════════════════════════════════════════════
function MiniToolbar({ onExec }: { onExec: (cmd: string, val?: string) => void }) {
  return (
    <div className="flex items-center gap-0.5 px-2 py-1.5 bg-gray-50 border border-b-0 border-gray-200 rounded-t-lg">
      <ToolBtn title="Bold" onClick={() => onExec('bold')}><Bold size={11} /></ToolBtn>
      <ToolBtn title="Italic" onClick={() => onExec('italic')}><Italic size={11} /></ToolBtn>
      <ToolBtn title="Underline" onClick={() => onExec('underline')}><Underline size={11} /></ToolBtn>
      <div className="w-px h-4 bg-gray-200 mx-1" />
      <ToolBtn title="Bullet list" onClick={() => onExec('insertUnorderedList')}><List size={11} /></ToolBtn>
      <ToolBtn title="Ordered list" onClick={() => onExec('insertOrderedList')}><ListOrdered size={11} /></ToolBtn>
      <div className="w-px h-4 bg-gray-200 mx-1" />
      <ToolBtn title="Insert link" onClick={() => { const u = prompt('URL:'); if (u) onExec('createLink', u); }}><Link2 size={11} /></ToolBtn>
      <ToolBtn title="Inline code" onClick={() => onExec('formatBlock', 'pre')}><Code size={11} /></ToolBtn>
    </div>
  );
}

const unwrapElement = (el: Element) => {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
};

const sanitizePastedHtml = (html: string): string => {
  if (!html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');

  doc.querySelectorAll('mark').forEach((el) => unwrapElement(el));
  doc.querySelectorAll('[style]').forEach((el) => {
    const style = el.getAttribute('style') || '';
    const cleaned = style
      .split(';')
      .map((rule) => rule.trim())
      .filter((rule) => rule && !/^background(-color)?\s*:/i.test(rule))
      .join('; ');

    if (cleaned) el.setAttribute('style', cleaned);
    else el.removeAttribute('style');
  });
  doc.querySelectorAll('span').forEach((el) => {
    if (el.attributes.length === 0) unwrapElement(el);
  });

  return doc.body.innerHTML;
};

// ══════════════════════════════════════════════════════════════════════════
//  BLOCK EDITORS
// ══════════════════════════════════════════════════════════════════════════
function TextBlockEditor({ block, onChange, onDelete }: {
  block: ContentBlock; onChange: (b: ContentBlock) => void; onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const exec = (cmd: string, val?: string) => { ref.current?.focus(); document.execCommand(cmd, false, val); };
  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData?.getData('text/html');
    const text = e.clipboardData?.getData('text/plain');
    if (!html && !text) return;

    e.preventDefault();
    if (html) {
      const cleaned = sanitizePastedHtml(html);
      document.execCommand('insertHTML', false, cleaned);
    } else if (text) {
      const inserted = document.execCommand('insertText', false, text);
      if (!inserted) {
        const escaped = escapeHtml(text).replace(/\r?\n/g, '<br />');
        document.execCommand('insertHTML', false, escaped);
      }
    }

    requestAnimationFrame(() => {
      onChange({ ...block, html: ref.current?.innerHTML ?? '' });
    });
  };

  // Set initial HTML only once on mount
  useEffect(() => {
    if (ref.current && !initializedRef.current && block.html) {
      ref.current.innerHTML = block.html;
      initializedRef.current = true;
    }
  }, []);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-2">
      <div className="flex items-center justify-between px-2 py-1 bg-blue-50 border-b border-gray-200">
        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wide flex items-center gap-1"><FileText size={10} /> Text Block</span>
        <button type="button" onClick={onDelete} className="text-gray-400 hover:text-red-500 transition p-0.5"><X size={12} /></button>
      </div>
      <MiniToolbar onExec={exec} />
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        data-placeholder="Write your content here…"
        className="min-h-20 px-3 py-2.5 text-sm text-gray-700 leading-relaxed focus:outline-none bg-white
          empty:before:content-[attr(data-placeholder)] empty:before:text-gray-300 empty:before:pointer-events-none
          [&_strong]:font-bold [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-panda-green [&_a]:underline"
        onInput={() => onChange({ ...block, html: ref.current?.innerHTML ?? '' })}
        onPaste={handlePaste}
      />
    </div>
  );
}

function CodeBlockEditor({ block, onChange, onDelete }: {
  block: ContentBlock; onChange: (b: ContentBlock) => void; onDelete: () => void;
}) {
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-800">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide flex items-center gap-1"><Code size={10} /> Code Block</span>
          <select
            value={block.language ?? 'javascript'}
            onChange={(e) => onChange({ ...block, language: e.target.value })}
            className="text-[10px] bg-gray-700 text-gray-200 border-none rounded px-2 py-0.5 focus:outline-none"
          >
            {CODE_LANGS.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <button type="button" onClick={onDelete} className="text-gray-500 hover:text-red-400 transition p-0.5"><X size={12} /></button>
      </div>
      <textarea
        value={block.code ?? ''}
        onChange={(e) => onChange({ ...block, code: e.target.value })}
        placeholder="// Paste or type your code here…"
        rows={6}
        spellCheck={false}
        className="w-full bg-gray-900 text-green-300 text-xs font-mono px-4 py-3 resize-y focus:outline-none block"
      />
    </div>
  );
}

function ImageBlockEditor({ block, onChange, onDelete, titleBase }: {
  block: ContentBlock; onChange: (b: ContentBlock) => void; onDelete: () => void; titleBase: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setErr('');
    try {
      const slug = (titleBase || 'img').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
      const url = await uploadToCloudinary(file, `${slug}-${Date.now()}`);
      onChange({ ...block, url });
    } catch (e: any) { setErr(e.message ?? 'Upload failed'); }
    finally { setUploading(false); }
  };
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-violet-50 border-b border-gray-200">
        <span className="text-[10px] font-bold text-violet-600 uppercase tracking-wide flex items-center gap-1"><ImageIcon size={10} /> Image Block</span>
        <button type="button" onClick={onDelete} className="text-gray-400 hover:text-red-500 transition p-0.5"><X size={12} /></button>
      </div>
      <div className="p-3 space-y-2">
        {block.url ? (
          <div className="relative">
            <img src={block.url} alt={block.alt ?? ''} className="w-full max-h-48 object-contain rounded-lg border border-gray-100" />
            <button type="button" onClick={() => onChange({ ...block, url: '' })}
              className="absolute top-1.5 right-1.5 bg-white rounded-full p-1 shadow border border-gray-200 hover:bg-red-50"><X size={11} /></button>
          </div>
        ) : (
          <label className={`flex flex-col items-center justify-center h-24 border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-violet-300 transition ${uploading ? 'opacity-60 cursor-wait' : ''}`}>
            {uploading
              ? <div className="w-5 h-5 border-2 border-violet-400/30 border-t-violet-500 rounded-full animate-spin" />
              : <><ImageIcon size={20} className="text-gray-300 mb-1" /><span className="text-xs text-gray-400">Click to upload image</span></>}
            <input type="file" accept="image/*" disabled={uploading} onChange={handleFile} className="hidden" />
          </label>
        )}
        {err && <p className="text-xs text-red-500">{err}</p>}
        <input value={block.alt ?? ''} onChange={(e) => onChange({ ...block, alt: e.target.value })}
          placeholder="Alt text / caption (optional)"
          className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-xs focus:outline-none" />
      </div>
    </div>
  );
}

function VideoBlockEditor({ block, onChange, onDelete, titleBase }: {
  block: ContentBlock; onChange: (b: ContentBlock) => void; onDelete: () => void; titleBase: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setErr('');
    try {
      const url = await uploadPostVideo(file, titleBase || 'interview-video');
      onChange({ ...block, url });
    } catch (ex: any) { setErr(ex.message ?? 'Video upload failed'); }
    finally { setUploading(false); }
  };
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-orange-50 border-b border-gray-200">
        <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wide flex items-center gap-1"><Film size={10} /> Video Block</span>
        <button type="button" onClick={onDelete} className="text-gray-400 hover:text-red-500 transition p-0.5"><X size={12} /></button>
      </div>
      <div className="p-3 space-y-2">
        {block.url ? (
          <div className="relative">
            <video controls src={block.url} className="w-full max-h-48 rounded-lg border border-gray-100" />
            <button type="button" onClick={() => onChange({ ...block, url: '' })}
              className="absolute top-1.5 right-1.5 bg-white rounded-full p-1 shadow border border-gray-200 hover:bg-red-50"><X size={11} /></button>
          </div>
        ) : (
          <label className={`flex flex-col items-center justify-center h-24 border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-orange-300 transition ${uploading ? 'opacity-60 cursor-wait' : ''}`}>
            {uploading
              ? <div className="w-5 h-5 border-2 border-orange-400/30 border-t-orange-500 rounded-full animate-spin" />
              : <><Film size={20} className="text-gray-300 mb-1" /><span className="text-xs text-gray-400">Click to upload video</span></>}
            <input type="file" accept="video/*" disabled={uploading} onChange={handleFile} className="hidden" />
          </label>
        )}
        {err && <p className="text-xs text-red-500">{err}</p>}
      </div>
    </div>
  );
}

function FileBlockEditor({ block, onChange, onDelete, titleBase }: {
  block: ContentBlock; onChange: (b: ContentBlock) => void; onDelete: () => void; titleBase: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setErr('');
    try {
      const result = await uploadPostFile(file, titleBase || 'interview-file');
      onChange({ ...block, url: result.url, downloadUrl: result.downloadUrl, filename: result.filename });
    } catch (ex: any) { setErr(ex.message ?? 'File upload failed'); }
    finally { setUploading(false); }
  };
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden mb-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-emerald-50 border-b border-gray-200">
        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide flex items-center gap-1"><Paperclip size={10} /> File Attachment</span>
        <button type="button" onClick={onDelete} className="text-gray-400 hover:text-red-500 transition p-0.5"><X size={12} /></button>
      </div>
      <div className="p-3 space-y-2">
        {block.url ? (
          <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-lg border border-emerald-100">
            <Paperclip size={16} className="text-emerald-600 shrink-0" />
            <span className="text-xs font-semibold text-gray-700 flex-1 truncate">{block.filename ?? 'Attached file'}</span>
            <a href={block.downloadUrl ?? block.url} target="_blank" rel="noopener noreferrer"
              className="text-xs text-emerald-700 font-bold hover:underline">Preview</a>
            <button type="button" onClick={() => onChange({ ...block, url: '', downloadUrl: '', filename: '' })}
              className="text-gray-400 hover:text-red-500 p-0.5"><X size={11} /></button>
          </div>
        ) : (
          <label className={`flex flex-col items-center justify-center h-24 border-2 border-dashed border-gray-200 rounded-lg cursor-pointer hover:border-emerald-300 transition ${uploading ? 'opacity-60 cursor-wait' : ''}`}>
            {uploading
              ? <div className="w-5 h-5 border-2 border-emerald-400/30 border-t-emerald-500 rounded-full animate-spin" />
              : <><Paperclip size={20} className="text-gray-300 mb-1" /><span className="text-xs text-gray-400">Click to upload file (PDF, Doc…)</span></>}
            <input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx" disabled={uploading} onChange={handleFile} className="hidden" />
          </label>
        )}
        {err && <p className="text-xs text-red-500">{err}</p>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  TOPIC CARD
// ══════════════════════════════════════════════════════════════════════════
function TopicCard({ topic, topicIdx, onChange, onDelete, onMoveUp, onMoveDown, titleBase }: {
  topic: Topic; topicIdx: number; onChange: (t: Topic) => void;
  onDelete: () => void; onMoveUp?: () => void; onMoveDown?: () => void; titleBase: string;
}) {
  const updateBlock = (id: string, b: ContentBlock) =>
    onChange({ ...topic, blocks: topic.blocks.map(x => x.id === id ? b : x) });
  const removeBlock = (id: string) =>
    onChange({ ...topic, blocks: topic.blocks.filter(x => x.id !== id) });
  const addBlock = (type: ContentBlock['type']) =>
    onChange({ ...topic, blocks: [...topic.blocks, newBlock(type)] });
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-3 bg-white">
      <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50 border-b border-gray-200">
        <span className="text-xs font-black text-gray-400 w-6 shrink-0">Q{topicIdx + 1}</span>
        <input
          value={topic.title}
          onChange={(e) => onChange({ ...topic, title: e.target.value })}
          placeholder={`Question ${topicIdx + 1} title…`}
          className="flex-1 bg-transparent text-sm font-semibold text-gray-800 focus:outline-none placeholder-gray-300"
        />
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={onMoveUp} disabled={!onMoveUp} title="Move up"
            className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 transition"><MoveUp size={13} /></button>
          <button type="button" onClick={onMoveDown} disabled={!onMoveDown} title="Move down"
            className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 transition"><MoveDown size={13} /></button>
          <button type="button" onClick={() => onChange({ ...topic, expanded: !topic.expanded })}
            className="p-1 text-gray-400 hover:text-gray-700 transition">
            {topic.expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button type="button" onClick={onDelete} title="Delete topic"
            className="p-1 text-gray-400 hover:text-red-500 transition"><Trash2 size={13} /></button>
        </div>
      </div>
      {topic.expanded && (
        <div className="p-3">
          {topic.blocks.map(b => {
            if (b.type === 'text') return (
              <TextBlockEditor key={b.id} block={b}
                onChange={(nb) => updateBlock(b.id, nb)} onDelete={() => removeBlock(b.id)} />
            );
            if (b.type === 'code') return (
              <CodeBlockEditor key={b.id} block={b}
                onChange={(nb) => updateBlock(b.id, nb)} onDelete={() => removeBlock(b.id)} />
            );
            if (b.type === 'image') return (
              <ImageBlockEditor key={b.id} block={b} titleBase={titleBase}
                onChange={(nb) => updateBlock(b.id, nb)} onDelete={() => removeBlock(b.id)} />
            );
            if (b.type === 'video') return (
              <VideoBlockEditor key={b.id} block={b} titleBase={titleBase}
                onChange={(nb) => updateBlock(b.id, nb)} onDelete={() => removeBlock(b.id)} />
            );
            if (b.type === 'file') return (
              <FileBlockEditor key={b.id} block={b} titleBase={titleBase}
                onChange={(nb) => updateBlock(b.id, nb)} onDelete={() => removeBlock(b.id)} />
            );
            return null;
          })}
          <div className="flex flex-wrap gap-2 mt-2 pb-1">
            <button type="button" onClick={() => addBlock('text')}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 transition">
              <FileText size={11} /> Add Text
            </button>
            <button type="button" onClick={() => addBlock('code')}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition">
              <Code size={11} /> Add Code
            </button>
            <button type="button" onClick={() => addBlock('image')}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-violet-200 text-violet-600 hover:bg-violet-50 transition">
              <ImageIcon size={11} /> Add Image
            </button>
            <button type="button" onClick={() => addBlock('video')}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-orange-200 text-orange-600 hover:bg-orange-50 transition">
              <Film size={11} /> Add Video
            </button>
            <button type="button" onClick={() => addBlock('file')}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-emerald-200 text-emerald-600 hover:bg-emerald-50 transition">
              <Paperclip size={11} /> Add File
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  CHAPTER CARD
// ══════════════════════════════════════════════════════════════════════════
function ChapterCard({ chapter, chIdx, onChange, onDelete, onMoveUp, onMoveDown, titleBase }: {
  chapter: Chapter; chIdx: number; onChange: (c: Chapter) => void;
  onDelete: () => void; onMoveUp?: () => void; onMoveDown?: () => void; titleBase: string;
}) {
  const updateTopic = (id: string, t: Topic) =>
    onChange({ ...chapter, topics: chapter.topics.map(x => x.id === id ? t : x) });
  const removeTopic = (id: string) =>
    onChange({ ...chapter, topics: chapter.topics.filter(x => x.id !== id) });
  const moveTopic = (idx: number, dir: -1 | 1) => {
    const arr = [...chapter.topics];
    const swap = idx + dir;
    if (swap < 0 || swap >= arr.length) return;
    [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
    onChange({ ...chapter, topics: arr });
  };
  return (
    <div className="border-2 border-panda-green/20 rounded-2xl overflow-hidden mb-4 bg-white shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3 bg-linear-to-r from-panda-green/5 to-emerald-50 border-b border-panda-green/10">
        <BookOpen size={16} className="text-panda-green shrink-0" />
        <span className="text-xs font-black text-panda-green uppercase tracking-wide shrink-0">Ch {chIdx + 1}</span>
        <input
          value={chapter.title}
          onChange={(e) => onChange({ ...chapter, title: e.target.value })}
          placeholder={`Chapter ${chIdx + 1} title… (e.g. "Basic Questions")`}
          className="flex-1 bg-transparent text-sm font-bold text-gray-800 focus:outline-none placeholder-gray-300"
        />
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={onMoveUp} disabled={!onMoveUp} title="Move chapter up"
            className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 transition"><MoveUp size={14} /></button>
          <button type="button" onClick={onMoveDown} disabled={!onMoveDown} title="Move chapter down"
            className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-25 transition"><MoveDown size={14} /></button>
          <button type="button" onClick={() => onChange({ ...chapter, expanded: !chapter.expanded })}
            className="p-1 text-gray-400 hover:text-gray-700 transition">
            {chapter.expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button type="button" onClick={onDelete} title="Delete chapter"
            className="p-1 text-gray-400 hover:text-red-500 transition"><Trash2 size={14} /></button>
        </div>
      </div>
      {chapter.expanded && (
        <div className="p-4">
          {chapter.topics.length === 0 && (
            <p className="text-xs text-gray-400 italic text-center py-4">No questions yet — click \"Add Question\" below.</p>
          )}
          {chapter.topics.map((t, ti) => (
            <TopicCard key={t.id} topic={t} topicIdx={ti} titleBase={titleBase}
              onChange={(nt) => updateTopic(t.id, nt)}
              onDelete={() => removeTopic(t.id)}
              onMoveUp={ti > 0 ? () => moveTopic(ti, -1) : undefined}
              onMoveDown={ti < chapter.topics.length - 1 ? () => moveTopic(ti, 1) : undefined}
            />
          ))}
          <button type="button"
            onClick={() => onChange({ ...chapter, topics: [...chapter.topics, newTopic()] })}
            className="flex items-center gap-2 text-sm px-4 py-2 border border-dashed border-panda-green/40 text-panda-green rounded-xl hover:bg-panda-green/5 transition w-full justify-center mt-2">
            <Plus size={14} /> Add Question
          </button>
        </div>
      )}
      {!chapter.expanded && (
        <div className="px-4 py-2 text-xs text-gray-400">
          {chapter.topics.length} question{chapter.topics.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  MCQ EDITOR
// ══════════════════════════════════════════════════════════════════════════
function MCQEditor({ mcqs, onChange }: { mcqs: MCQItem[]; onChange: (u: MCQItem[]) => void }) {
  const update = (id: string, patch: Partial<MCQItem>) =>
    onChange(mcqs.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const updateOpt = (mcqId: string, optId: string, text: string) =>
    onChange(mcqs.map((m) => m.id === mcqId
      ? { ...m, options: m.options.map((o) => (o.id === optId ? { ...o, text } : o)) }
      : m));
  const remove = (id: string) => onChange(mcqs.filter((m) => m.id !== id));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-gray-700">MCQ Questions ({mcqs.length})</h4>
        <button type="button" onClick={() => onChange([...mcqs, newMCQ()])}
          className="text-xs flex items-center gap-1.5 px-3 py-1.5 bg-panda-green text-white rounded-lg hover:bg-[#047857] transition">
          <Plus size={12} /> Add Question
        </button>
      </div>
      {mcqs.map((mcq, idx) => (
        <div key={mcq.id} className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50 cursor-pointer"
            onClick={() => update(mcq.id, { expanded: !mcq.expanded })}>
            <span className="text-sm font-bold text-gray-700">
              Q{idx + 1}{mcq.question ? `: ${mcq.question.slice(0, 55)}${mcq.question.length > 55 ? '…' : ''}` : ' (new question)'}
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={(e) => { e.stopPropagation(); remove(mcq.id); }} className="text-red-400 hover:text-red-600 p-1"><X size={14} /></button>
              {mcq.expanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
            </div>
          </div>
          {mcq.expanded && (
            <div className="p-4 space-y-3">
              <textarea value={mcq.question} onChange={(e) => update(mcq.id, { question: e.target.value })}
                placeholder="Enter the question…" rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {mcq.options.map((opt, oi) => (
                  <div key={opt.id} className="flex items-center gap-2">
                    <input type="radio" checked={mcq.correctId === opt.id}
                      onChange={() => update(mcq.id, { correctId: opt.id })} className="accent-panda-green" />
                    <span className="text-xs font-bold text-gray-500 w-4">{String.fromCharCode(65 + oi)}.</span>
                    <input value={opt.text} onChange={(e) => updateOpt(mcq.id, opt.id, e.target.value)}
                      placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                      className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none" />
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-gray-400">Select the radio button next to the correct answer.</p>
              <textarea value={mcq.explanation} onChange={(e) => update(mcq.id, { explanation: e.target.value })}
                placeholder="Explanation (shown after answering)…" rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none resize-none" />
            </div>
          )}
        </div>
      ))}
      {mcqs.length === 0 && (
        <p className="text-xs text-gray-400 text-center py-6 italic">No questions yet — click "Add Question" to start.</p>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════
export default function InterviewBuilder() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const { postId } = useParams<{ postId?: string }>();
  const isEditing = Boolean(postId);

  const [form, setForm] = useState<Partial<CreatePostPayload>>({
    title: '', postType: 'interview', status: 'draft',
    enableComments: true,
    subscriptionPlan: 'free',
    excerpt: '', thumbnailUrl: '', categorySlugs: ['interviews'], tagSlugs: [],
    slug: '',
  });

  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [thumbnailPreview, setThumbnailPreview] = useState('');
  const [error, setError] = useState('');
  const [loadingPost, setLoadingPost] = useState(isEditing);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfLabel, setPdfLabel] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [mcqs, setMcqs] = useState<MCQItem[]>([]);
  const [activeTab, setActiveTab] = useState<'chapters' | 'mcq'>('chapters');

  const set = (k: keyof CreatePostPayload, v: any) => setForm((f) => ({ ...f, [k]: v }));

  // Auto-generate slug from title
  useEffect(() => {
    if (isEditing) return;
    if (!form.slug && form.title) {
      const autoSlug = form.title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 200);
      set('slug', autoSlug);
    }
  }, [form.title]);

  // ── Load existing post ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isEditing) return;
    (async () => {
      const token = await getToken();
      if (!token) return;
      try {
        const post = await fetchAuthorPostById(parseInt(postId!), token);
        const allTermSlugs = post.postTerms?.map((pt) => pt.term.slug) ?? [];
        const categorySlugsSet = new Set(CATEGORIES.map(c => c.slug));
        setForm({
          title: post.title ?? '', postType: 'interview',
          status: (post.status as any) ?? 'draft',
          enableComments: post.enableComments ?? true,
          subscriptionPlan: (post as any).subscriptionPlan ?? 'free',
          excerpt: post.excerpt ?? '',
          thumbnailUrl: post.thumbnailUrl ?? '',
          categorySlugs: allTermSlugs.filter(s => categorySlugsSet.has(s)),
          tagSlugs: allTermSlugs.filter(s => !categorySlugsSet.has(s)),
        });
        if (post.thumbnailUrl) setThumbnailPreview(post.thumbnailUrl);
        if ((post as any).pdfUrl) { setPdfUrl((post as any).pdfUrl); setPdfFileName((post as any).pdfLabel || 'Attached PDF'); }
        if ((post as any).pdfLabel) setPdfLabel((post as any).pdfLabel);
        const cj = (post as any).contentJson;
        if (Array.isArray(cj?.chapters)) {
          setChapters(cj.chapters.map((ch: any) => ({
            ...ch, expanded: true,
            topics: (ch.topics ?? []).map((t: any) => ({
              ...t, expanded: false,
              qaItems: t.qaItems ?? [],
              blocks: t.blocks ?? [],
            })),
          })));
        }
        if (Array.isArray(cj?.mcqs)) {
          setMcqs(cj.mcqs.map((m: any) => ({ ...m, expanded: false })));
        }
      } catch (e: any) {
        setError(e.response?.data?.message ?? 'Failed to load guide');
      } finally {
        setLoadingPost(false);
      }
    })();
  }, [isEditing, postId, getToken]);

  // ── Tags ────────────────────────────────────────────────────────────────
  const addTag = (tag: string) => {
    const slug = tag.trim().toLowerCase().replace(/\s+/g, '-');
    if (!slug) return;
    if (!form.tagSlugs?.includes(slug)) set('tagSlugs', [...(form.tagSlugs ?? []), slug]);
  };
  const removeTag = (slug: string) => set('tagSlugs', form.tagSlugs?.filter((t) => t !== slug) ?? []);

  const sidebarData: SidebarData = {
    title: form.title || '',
    slug: form.slug || '',
    excerpt: form.excerpt || '',
    categories: form.categorySlugs || [],
    tagSlugs: form.tagSlugs || [],
    thumbnailUrl: form.thumbnailUrl || '',
    status: form.status as any,
    enableComments: !!form.enableComments,
    subscriptionPlan: form.subscriptionPlan ?? 'free',
  };

  const handleSidebarChange = (field: keyof SidebarData, value: any) => {
    if (field === 'categories') {
      set('categorySlugs', value);
      return;
    }
    if (field === 'tagSlugs') {
      set('tagSlugs', value);
      return;
    }
    set(field as any, value);
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset the input so the same file can be selected again after an error
    e.target.value = '';
    const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
    const titleVal = titleRef.current?.value?.trim() || form.title?.trim();
    const nameBase = titleVal ? slugify(titleVal) : `interview-${Date.now()}`;
    const localPreview = URL.createObjectURL(file);
    setThumbnailPreview(localPreview);
    setError('');
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file, nameBase);
      set('thumbnailUrl', url);
      setThumbnailPreview(url);
    } catch (err: any) {
      setThumbnailPreview(''); set('thumbnailUrl', '');
    } finally {
      setUploading(false);
      URL.revokeObjectURL(localPreview);
    }
  };

  // ── Save ────────────────────────────────────────────────────────────────
  const stripChapters = (chs: Chapter[]) =>
    chs.map(({ expanded: _e, ...c }) => ({
      ...c,
      topics: c.topics.map(({ expanded: _te, ...t }) => ({
        ...t,
        qaItems: t.qaItems.map(({ expanded: _qe, ...q }) => q),
      })),
    }));

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    showToast('Uploading PDF…', 'info');
    try {
      const { downloadUrl, filename } = await uploadPostFile(file, form.title || 'guide');
      setPdfUrl(downloadUrl);
      setPdfFileName(filename);
      showToast('PDF uploaded successfully!', 'success');
    } catch {
      showToast('PDF upload failed', 'error');
    }
    setUploadingPdf(false);
    e.target.value = '';
  };

  const handlePublish = async (status: 'draft' | 'published') => {
    // Read title from DOM ref first (catches browser-autofill that bypasses onChange)
    const titleVal = titleRef.current?.value?.trim() || form.title?.trim();
    if (!titleVal) { setError('Title is required — please fill in the Guide Title at the top.'); return; }
    // Sync to form state if it was only in the DOM
    if (titleVal !== form.title) set('title', titleVal);
    const token = await getToken();
    if (!token) { setError('You must be signed in to save.'); return; }
    setSaving(true); setSavingAction(status === 'published' ? 'publish' : 'draft'); setError('');
    try {
      const contentHtml = chaptersToHtml(chapters);
      const serializedMcqs = mcqs.map(({ expanded: _e, ...rest }) => rest);
      const contentJson = {
        chapters: stripChapters(chapters),
        ...(serializedMcqs.length > 0 ? { mcqs: serializedMcqs } : {}),
      };
      const payload: CreatePostPayload = {
        ...(form as CreatePostPayload),
        title: titleVal,
        postType: 'interview', status, contentHtml, contentJson,
        categorySlugs: form.categorySlugs || [],
        tagSlugs: form.tagSlugs || [],
        pdfUrl: pdfUrl || undefined,
        pdfLabel: pdfLabel.trim() || undefined,
      };
      if (isEditing) {
        await updateInterview(parseInt(postId!), payload, token);
      } else {
        await createInterview(payload, token);
      }
      if (status === 'published') {
        showToast('Interview guide published successfully!', 'success');
      } else {
        showToast('Draft saved successfully!', 'success');
      }
      navigate('/author/resources/interviews');
    } catch (e: any) {
      const msg = e.response?.data?.message ?? 'Failed to save guide';
      setError(msg);
      showToast(msg, 'error');
    }
    setSaving(false); setSavingAction(null);
  };

  const moveChapter = (idx: number, dir: -1 | 1) => {
    const arr = [...chapters];
    const swap = idx + dir;
    if (swap < 0 || swap >= arr.length) return;
    [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
    setChapters(arr);
  };

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loadingPost) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="flex items-center justify-center h-[60vh]">
          <div className="text-center space-y-3">
            <div className="w-10 h-10 border-4 border-panda-green/30 border-t-panda-green rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500 font-medium">Loading guide…</p>
          </div>
        </div>
      </div>
    );
  }

  const totalTopics = chapters.reduce((s, c) => s + c.topics.length, 0);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Breadcrumb */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span className="cursor-pointer hover:text-gray-800" onClick={() => navigate('/author/resources/interviews')}>
              Interview Guides
            </span>
            <span>/</span>
            <span className="text-gray-800 font-medium">{isEditing ? 'Edit Guide' : 'Create New Guide'}</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachmentModalOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${pdfUrl ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}
          >
            <FileText size={12} />
            {pdfUrl ? 'PDF Attached ✓' : 'Add Attachment'}
          </button>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">{error}</div>}

        {/* Title block */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-4">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Guide Title <span className="text-red-400">*</span></label>
          <input
            ref={titleRef}
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Top 50 React Interview Questions & Answers"
            className="w-full text-xl font-bold text-gray-800 focus:outline-none placeholder-gray-300 border-b-2 border-transparent focus:border-panda-green pb-1 transition-colors"
          />
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-2">Quick Tags</p>
            <div className="flex flex-wrap gap-1.5">
              {TECH_SUGGESTIONS.map((tech) => (
                <button key={tech} type="button" onClick={() => addTag(tech)}
                  className="text-[11px] px-2.5 py-1 rounded-full border border-panda-green/25 text-panda-green hover:bg-panda-green hover:text-white transition">
                  {tech} +
                </button>
              ))}
            </div>
            {(form.tagSlugs?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.tagSlugs?.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 bg-panda-green text-white text-[11px] px-2.5 py-0.5 rounded-full">
                    {tag}<button type="button" onClick={() => removeTag(tag)}><X size={10} /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-6 flex-col lg:flex-row items-stretch">

          {/* ── Main editor ── */}
          <div className="flex-1 min-w-0 flex flex-col">

            {/* Tab switcher */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-4">
              <div className="flex">
                <button type="button" onClick={() => setActiveTab('chapters')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold transition border-b-2
                    ${activeTab === 'chapters' ? 'text-panda-green border-panda-green bg-panda-green/5' : 'text-gray-400 border-transparent hover:text-gray-700'}`}>
                  <Layers size={15} />
                  Chapters &amp; Topics
                  {chapters.length > 0 && (
                    <span className="bg-panda-green text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">
                      {chapters.length}ch · {totalTopics}q
                    </span>
                  )}
                </button>
                <button type="button" onClick={() => setActiveTab('mcq')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 text-sm font-bold transition border-b-2
                    ${activeTab === 'mcq' ? 'text-panda-green border-panda-green bg-panda-green/5' : 'text-gray-400 border-transparent hover:text-gray-700'}`}>
                  <CheckCircle size={15} />
                  MCQ Builder
                  {mcqs.length > 0 && (
                    <span className="bg-panda-green text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">{mcqs.length}</span>
                  )}
                </button>
              </div>
            </div>

            {/* ── CHAPTERS TAB ── */}
            {activeTab === 'chapters' && (
              <div>
                <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 mb-4 flex gap-3 items-start">
                  <BookOpen size={16} className="text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-blue-700 mb-0.5">How it works</p>
                    <p className="text-[11px] text-blue-600 leading-relaxed">
                      <strong>Chapters</strong> become accordion sections on the left sidebar.&nbsp;
                      <strong>Questions</strong> are items inside each chapter.&nbsp;
                      Inside a question, add <strong>Text</strong>, <strong>Code</strong>, or <strong>Image</strong> blocks to fully explain the answer.
                    </p>
                  </div>
                </div>

                {chapters.length === 0 && (
                  <div className="bg-white rounded-2xl border-2 border-dashed border-gray-200 p-10 text-center mb-4">
                    <BookOpen size={36} className="text-gray-200 mx-auto mb-3" />
                    <p className="font-bold text-gray-400 mb-1">No chapters yet</p>
                    <p className="text-xs text-gray-400 mb-4">Click "Add New Chapter" to get started.</p>
                  </div>
                )}

                {chapters.map((ch, ci) => (
                  <ChapterCard key={ch.id} chapter={ch} chIdx={ci} titleBase={form.title ?? ''}
                    onChange={(nc) => setChapters(chapters.map(x => x.id === ch.id ? nc : x))}
                    onDelete={() => setChapters(chapters.filter(x => x.id !== ch.id))}
                    onMoveUp={ci > 0 ? () => moveChapter(ci, -1) : undefined}
                    onMoveDown={ci < chapters.length - 1 ? () => moveChapter(ci, 1) : undefined}
                  />
                ))}

                <button type="button" onClick={() => setChapters([...chapters, newChapter()])}
                  className="flex items-center justify-center gap-2 w-full py-3.5 border-2 border-dashed border-panda-green/30 text-panda-green font-bold text-sm rounded-2xl hover:bg-panda-green/5 transition">
                  <Plus size={16} /> Add New Chapter
                </button>
              </div>
            )}

            {/* ── MCQ TAB ── */}
            {activeTab === 'mcq' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-center gap-3 mb-1">
                  <CheckCircle size={20} className="text-panda-green" />
                  <h2 className="font-bold text-gray-900 text-xl">MCQ Builder</h2>
                </div>
                <p className="text-gray-500 text-sm mb-3 ml-8">
                  Multiple-choice questions with 4 options, a correct answer, and explanation.
                  Readers click to answer, and get instant correct/wrong feedback with the explanation.
                </p>
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-2.5 mb-5 flex gap-2 items-start">
                  <HelpCircle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-amber-700">
                    <strong>Tip:</strong> MCQs are different from Q&amp;A pairs.
                    Q&amp;A pairs are open-ended reading content inside topics.
                    MCQs here are an interactive quiz at the end of the guide with A/B/C/D options.
                  </p>
                </div>
                <MCQEditor mcqs={mcqs} onChange={setMcqs} />
              </div>
            )}
          </div>

          {/* ── Post Settings sidebar ── */}
          <div className="lg:w-[320px] shrink-0 w-full">
            <EditorSidebar
              data={sidebarData}
              thumbnailPreview={thumbnailPreview}
              uploading={uploading}
              saving={saving}
              savingAction={savingAction}
              isEditing={isEditing}
              postType="interview"
              categories={CATEGORIES}
              onChange={handleSidebarChange}
              onPublish={() => handlePublish('published')}
              onSaveDraft={() => handlePublish('draft')}
              onFileChange={handleFileChange}
              customTopSection={
                (chapters.length > 0 || mcqs.length > 0) && (
                  <div className="mb-6 pb-6 border-b border-gray-100 space-y-1.5">
                    <p className="text-xs font-bold text-gray-800 uppercase tracking-tight mb-2">Guide Summary</p>
                    {chapters.length > 0 && <p className="text-sm text-gray-600 font-medium flex items-center gap-2"><span>📚</span> {chapters.length} chapter{chapters.length > 1 ? 's' : ''}</p>}
                    {totalTopics > 0 && <p className="text-sm text-gray-600 font-medium flex items-center gap-2"><span>📝</span> {totalTopics} question{totalTopics > 1 ? 's' : ''}</p>}
                    {mcqs.length > 0 && <p className="text-sm text-gray-600 font-medium flex items-center gap-2"><span>✅</span> {mcqs.length} MCQ{mcqs.length > 1 ? 's' : ''}</p>}
                  </div>
                )
              }
            />
          </div>
        </div>
      </div>
      {attachmentModalOpen && (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setAttachmentModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <FileText size={18} className="text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">PDF Attachment</h3>
                  <p className="text-xs text-gray-400">Attach a downloadable PDF for readers</p>
                </div>
              </div>
              <button type="button" onClick={() => setAttachmentModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition">
                <X size={18} />
              </button>
            </div>
            <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Download Button Label</label>
            <textarea
              value={pdfLabel}
              onChange={(e) => setPdfLabel(e.target.value)}
              placeholder="e.g. Download full report, View PDF guide, Get the checklist…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none mb-4 transition"
            />
            {pdfUrl ? (
              <div className="flex items-center gap-3 bg-emerald-50 rounded-xl px-4 py-3 border border-emerald-100 mb-4">
                <FileText size={18} className="text-emerald-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-emerald-600 font-bold mb-0.5">Uploaded Successfully ✓</p>
                  <span className="text-sm font-semibold text-gray-800 truncate block">{pdfFileName || 'PDF attached'}</span>
                </div>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-600 font-bold hover:underline shrink-0">Preview</a>
                <button type="button" onClick={() => { setPdfUrl(''); setPdfFileName(''); }} className="text-gray-400 hover:text-red-500 ml-2 transition shrink-0"><X size={14} /></button>
              </div>
            ) : (
              <label className={`flex flex-col items-center justify-center gap-2 h-24 border-2 border-dashed rounded-xl cursor-pointer transition mb-4 ${uploadingPdf ? 'border-gray-200 bg-gray-50 cursor-wait' : 'border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/30'}`}>
                {uploadingPdf ? (
                  <><div className="w-6 h-6 border-2 border-emerald-400/30 border-t-emerald-500 rounded-full animate-spin" /><span className="text-xs text-gray-400 font-medium">Uploading…</span></>
                ) : (
                  <><FileText size={22} className="text-gray-300" /><span className="text-xs text-gray-400 font-medium">Click to upload PDF</span></>
                )}
                <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} disabled={uploadingPdf} />
              </label>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={() => setAttachmentModalOpen(false)} className="px-5 py-2 rounded-xl text-sm font-bold bg-gray-900 text-white hover:bg-gray-800 transition">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

