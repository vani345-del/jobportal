import { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentPlan } from '../../../store/slices/billingSlice';
import {
  fetchInterviewBySlug, toggleLike, addComment, editComment, deleteComment, fetchPublicInterviews, downloadInterviewPdf, followAuthor,
} from '../services/resourceService';
import type { Post, Comment, ArticleAccessState } from '../services/resourceService';
import {
  Code2, Heart, Eye, Clock, MessageSquare,
  CheckCircle, XCircle, ChevronDown, ChevronUp,
  Send, User, Download, Link2, Home, ChevronLeft, ChevronRight, ClipboardList, MoreHorizontal, UserPlus, Pencil, Trash2,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { ArticleAccessCard } from './ArticleComponents';
import { useToast } from '../../../context/ToastContext';
import type { RootState } from '../../../store';
import { formatUtcToLocal } from '../../../lib/dateTime';

function fmtNum(n: number) {
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n ?? 0);
}

// ── Types ─────────────────────────────────────────────────────────────────
interface MCQOption { id: string; text: string }
interface MCQItemData {
  id: string;
  question: string;
  options: MCQOption[];
  correctId: string;
  explanation: string;
}
interface Section {
  id: string;
  title: string;
  subItems: { id: string; title: string }[];
}

// ── Helpers ───────────────────────────────────────────────────────────────
function addHeadingIds(html: string): string {
  let i = 0;
  return html.replace(/<(h[123])(\s[^>]*)?>/gi, (_m, tag, attrs = '') => `<${tag}${attrs} id="h-${i++}">`);
}

function parseSections(html: string): Section[] {
  if (!html) return [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const sections: Section[] = [];
  let current: Section | null = null;
  doc.body.querySelectorAll('[id^="h-"]').forEach((el) => {
    const tag = el.tagName;
    if (tag === 'H1' || tag === 'H2') {
      if (current) sections.push(current);
      current = { id: el.id, title: el.textContent?.trim() ?? '', subItems: [] };
    } else if (tag === 'H3' && current) {
      current.subItems.push({ id: el.id, title: el.textContent?.trim() ?? '' });
    }
  });
  if (current) sections.push(current);
  return sections;
}

function getSectionHtml(html: string, sections: Section[], idx: number): string {
  if (!html || sections.length === 0) return html;
  const startId = sections[idx]?.id;
  if (!startId) return '';
  const startPos = html.search(new RegExp(`<[^>]+id="${startId}"`, 'i'));
  if (startPos === -1) return html;
  const tagStart = html.lastIndexOf('<', startPos);
  const endId = sections[idx + 1]?.id;
  let endPos = html.length;
  if (endId) {
    const nextPos = html.search(new RegExp(`<[^>]+id="${endId}"`, 'i'));
    if (nextPos !== -1) endPos = html.lastIndexOf('<', nextPos);
  }
  return html.substring(tagStart, endPos);
}

function stripEditorUI(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.querySelectorAll('[data-media-header], [data-delete-btn]').forEach((el) => el.remove());
  doc.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  doc.querySelectorAll('mark').forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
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
    if (el.attributes.length === 0 && el.parentNode) {
      const parent = el.parentNode;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
    }
  });
  return doc.body.innerHTML;
}

function splitPreviewContent(html?: string | null): { leadHtml: string | null; remainingHtml: string | null } {
  if (!html) {
    return { leadHtml: null, remainingHtml: null };
  }

  if (typeof DOMParser === 'undefined') {
    return { leadHtml: html, remainingHtml: null };
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<body>${html}</body>`, 'text/html');
  const body = parsed.body;
  const leadElement = Array.from(body.children).find((element) => {
    return element.tagName.toLowerCase() === 'p' && element.textContent?.trim();
  }) ?? Array.from(body.children).find((element) => element.textContent?.trim());

  if (!leadElement) {
    return { leadHtml: html, remainingHtml: null };
  }

  const leadHtml = leadElement.outerHTML;
  leadElement.remove();

  return {
    leadHtml,
    remainingHtml: body.innerHTML.trim() || null,
  };
}

// ── Prose classes ─────────────────────────────────────────────────────────
const PROSE = [
  'prose prose-sm max-w-none text-gray-700',
  '[&_h1]:text-2xl [&_h1]:font-black [&_h1]:text-gray-900 [&_h1]:mt-8 [&_h1]:mb-4',
  '[&_h2]:text-xl [&_h2]:font-black [&_h2]:text-gray-900 [&_h2]:mt-7 [&_h2]:mb-3',
  '[&_h3]:text-base [&_h3]:font-bold [&_h3]:text-gray-800 [&_h3]:mt-5 [&_h3]:mb-2',
  '[&_p]:leading-relaxed [&_p]:mb-4',
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_li]:mb-1',
  '[&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4',
  '[&_blockquote]:border-l-4 [&_blockquote]:border-panda-green/40 [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:text-gray-500 [&_blockquote]:my-4',
  '[&_pre]:bg-gray-900 [&_pre]:text-green-300 [&_pre]:rounded-2xl [&_pre]:p-5 [&_pre]:text-sm [&_pre]:font-mono [&_pre]:overflow-x-auto [&_pre]:my-4 [&_pre]:leading-relaxed',
  '[&_code]:bg-gray-100 [&_code]:text-violet-700 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono',
  '[&_pre_code]:bg-transparent [&_pre_code]:text-green-300 [&_pre_code]:p-0 [&_pre_code]:rounded-none [&_pre_code]:text-sm [&_pre_code]:font-mono',
  '[&_strong]:font-bold [&_strong]:text-gray-900',
  '[&_a]:text-panda-green [&_a]:underline [&_a]:font-semibold',
  '[&_img]:rounded-2xl [&_img]:shadow-sm [&_img]:my-4 [&_img]:w-full',
  '[&_video]:rounded-2xl [&_video]:shadow-sm [&_video]:my-4 [&_video]:w-full [&_video]:max-w-full [&_video]:block',
  '[&_table]:w-full [&_table]:text-sm [&_th]:bg-gray-50 [&_th]:p-3 [&_td]:p-3 [&_td]:border-t [&_td]:border-gray-100',
  '[&_hr]:border-gray-200 [&_hr]:my-6',
].join(' ');

// ── MCQ Block ─────────────────────────────────────────────────────────────
function MCQBlock({ mcq, idx, selected, onSelect }: {
  mcq: MCQItemData; idx: number;
  selected: string | null;
  onSelect: (optId: string) => void;
}) {
  const answered = selected !== null;
  const correct = selected === mcq.correctId;
  return (
    <div className="border border-gray-100 rounded-2xl p-5 mb-4">
      <div className="flex items-start gap-3 mb-4">
        <span className="shrink-0 w-7 h-7 rounded-lg bg-emerald-100 text-panda-green text-xs font-black flex items-center justify-center">
          {idx + 1}
        </span>
        <p className="font-semibold text-gray-800 text-sm leading-snug">{mcq.question}</p>
      </div>
      <div className="space-y-2">
        {mcq.options.map((opt, oi) => {
          const isSel = selected === opt.id;
          const isCorr = opt.id === mcq.correctId;
          let cls = 'border-gray-200 bg-gray-50 hover:border-panda-green/40 hover:bg-emerald-50/30';
          if (answered) {
            if (isCorr) cls = 'border-emerald-400 bg-emerald-50';
            else if (isSel) cls = 'border-red-400 bg-red-50';
            else cls = 'border-gray-100 bg-gray-50 opacity-50';
          }
          return (
            <button
              key={opt.id}
              onClick={() => !answered && onSelect(opt.id)}
              disabled={answered}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${cls}`}
            >
              <span className="w-6 h-6 rounded-full border-2 border-gray-300 flex items-center justify-center text-xs font-bold shrink-0 text-gray-400">
                {String.fromCharCode(65 + oi)}
              </span>
              <span className="text-sm text-gray-700 flex-1">{opt.text}</span>
              {answered && isCorr && <CheckCircle size={15} className="text-emerald-500 shrink-0" />}
              {answered && isSel && !isCorr && <XCircle size={15} className="text-red-500 shrink-0" />}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={`mt-4 p-3 rounded-xl text-sm ${correct ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          <p className="font-bold mb-1">{correct ? '✓ Correct!' : '✗ Incorrect'}</p>
          {mcq.explanation && <p className="text-xs leading-relaxed opacity-90">{mcq.explanation}</p>}
        </div>
      )}
    </div>
  );
}

// ── Score Card ────────────────────────────────────────────────────────────
function ScoreCard({ score, total, onRetry }: { score: number; total: number; onRetry: () => void }) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const emoji = pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '📚';
  const msg = pct >= 80 ? 'Excellent work!' : pct >= 60 ? 'Good job! Keep it up.' : "Keep practicing — you'll get there!";
  const barColor = pct >= 80 ? 'bg-panda-green' : pct >= 60 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="mt-6 rounded-2xl border-2 border-panda-green/20 overflow-hidden">
      <div className="bg-linear-to-r from-panda-green to-emerald-500 p-6 text-center">
        <div className="text-5xl mb-2">{emoji}</div>
        <p className="text-4xl font-black text-white mb-1">{score}<span className="text-xl font-bold text-white/70"> / {total}</span></p>
        <p className="text-white/90 font-semibold text-sm">{msg}</p>
      </div>
      <div className="bg-white p-5 text-center">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full ${barColor} rounded-full transition-all duration-1000`} style={{ width: `${pct}%` }} />
          </div>
          <span className="text-sm font-black text-gray-700 shrink-0">{pct}%</span>
        </div>
        <div className="flex items-center justify-center gap-6 text-sm mb-5">
          <div className="flex items-center gap-1.5">
            <CheckCircle size={14} className="text-emerald-500" />
            <span className="font-semibold text-gray-700">{score} Correct</span>
          </div>
          <div className="flex items-center gap-1.5">
            <XCircle size={14} className="text-red-400" />
            <span className="font-semibold text-gray-700">{total - score} Wrong</span>
          </div>
        </div>
        <button onClick={onRetry} className="px-6 py-2.5 bg-panda-green text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition">
          Try Again
        </button>
      </div>
    </div>
  );
}

// ── MCQ Quiz Section ──────────────────────────────────────────────────────
function MCQQuizSection({ mcqList }: { mcqList: MCQItemData[] }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const allAnswered = mcqList.length > 0 && Object.keys(answers).length === mcqList.length;
  const score = mcqList.filter((m) => answers[m.id] === m.correctId).length;
  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-gray-900">Test your knowledge ✓</h2>
        <span className="text-xs text-gray-400">{Object.keys(answers).length} / {mcqList.length} answered</span>
      </div>
      {mcqList.map((mcq, i) => (
        <MCQBlock
          key={mcq.id} mcq={mcq} idx={i}
          selected={answers[mcq.id] ?? null}
          onSelect={(optId) => setAnswers((prev) => ({ ...prev, [mcq.id]: optId }))}
        />
      ))}
      {allAnswered && <ScoreCard score={score} total={mcqList.length} onRetry={() => setAnswers({})} />}
    </div>
  );
}

// ── Comment ────────────────────────────────────────────────────────────────

function CommentItem({
  comment, replies, postId, postType, isSignedIn, getToken, onReplyAdded, currentUserId, onEdit, onDelete,
}: {
  comment: Comment;
  replies: Comment[];
  postId: number;
  postType: 'article' | 'interview';
  isSignedIn: boolean | undefined;
  getToken: () => Promise<string | null>;
  onReplyAdded: (c: Comment) => void;
  currentUserId?: number;
  onEdit: (commentId: number, content: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
}) {
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  
  const [activeReplyMenu, setActiveReplyMenu] = useState<number | null>(null);
  const [editingReplyId, setEditingReplyId] = useState<number | null>(null);
  const [replyEditContent, setReplyEditContent] = useState('');
  const [submittingReplyEdit, setSubmittingReplyEdit] = useState(false);
  const replyMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
      if (replyMenuRef.current && !replyMenuRef.current.contains(e.target as Node)) {
        setActiveReplyMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const name = comment.user
    ? `${comment.user.first_name} ${comment.user.last_name}`.trim()
    : 'Anonymous';
  const initials = comment.user
    ? `${comment.user.first_name?.[0] ?? ''}${comment.user.last_name?.[0] ?? ''}`.toUpperCase()
    : '?';
  const date = formatUtcToLocal(comment.createdOn, {
    format: 'MMM D, YYYY',
    fallback: 'Just now',
  });

  const handleSubmitReply = async () => {
    if (!replyText.trim()) return;
    const token = await getToken();
    if (!token) return;
    setSubmitting(true);
    try {
      const nc = await addComment(postId, replyText.trim(), token, postType, comment.id);
      onReplyAdded(nc);
      setReplyText('');
      setShowReplyBox(false);
    } catch { /* no-op */ }
    setSubmitting(false);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    setSubmittingEdit(true);
    try {
      await onEdit(comment.id, editContent);
      setIsEditing(false);
    } catch {}
    setSubmittingEdit(false);
  };

  const handleSaveReplyEdit = async (replyId: number) => {
    if (!replyEditContent.trim()) return;
    setSubmittingReplyEdit(true);
    try {
      await onEdit(replyId, replyEditContent);
      setEditingReplyId(null);
    } catch {}
    setSubmittingReplyEdit(false);
  };

  const isMyComment = currentUserId === comment.userId;

  return (
    <div className="py-4 border-b border-gray-100 last:border-0">
      <div className="flex gap-3">
        {/* Avatar */}
        <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-emerald-100 flex items-center justify-center text-sm font-black text-panda-green">
          {comment.user?.avatar
            ? <img src={comment.user.avatar} alt={name} className="w-full h-full object-cover" />
            : initials}
        </div>
        {/* Body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between mb-1">
            <div>
              <span className="text-sm font-bold text-gray-800">{name}</span>
              <span className="text-xs text-gray-400 ml-2">{date}</span>
            </div>
            {isMyComment && (
              <div className="relative" ref={menuRef}>
                <button 
                  onClick={() => setShowMenu(!showMenu)}
                  className="text-gray-700 hover:text-gray-900 transition p-0.5 rounded shrink-0"
                >
                  <MoreHorizontal size={18} strokeWidth={3} />
                </button>
                {showMenu && (
                  <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                    <button 
                      onClick={() => { setIsEditing(true); setEditContent(comment.content); setShowMenu(false); }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                    >
                      <Pencil size={12} /> Edit
                    </button>
                    <button 
                      onClick={() => { onDelete(comment.id); setShowMenu(false); }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          
          {isEditing ? (
            <div className="mt-2 flex flex-col gap-2">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                rows={2}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveEdit}
                  disabled={submittingEdit || !editContent.trim()}
                  className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                >
                  {submittingEdit ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-900 leading-relaxed italic">&ldquo;{comment.content}&rdquo;</p>
          )}

          {isSignedIn && !isEditing && (
            <button
              onClick={() => setShowReplyBox((v) => !v)}
              className="flex items-center gap-1.5 text-xs text-gray-400 mt-2 hover:text-panda-green transition font-semibold"
            >
              <MessageSquare size={13} /> Reply
            </button>
          )}
          {showReplyBox && (
            <div className="mt-3 flex gap-2 items-start">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Reply to ${name}...`}
                rows={2}
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
              />
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  onClick={handleSubmitReply}
                  disabled={!replyText.trim() || submitting}
                  className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                >
                  {submitting ? '...' : 'Post'}
                </button>
                <button
                  onClick={() => { setShowReplyBox(false); setReplyText(''); }}
                  className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Nested replies */}
      {replies.length > 0 && (
        <div className="mt-3 pl-13 space-y-3">
          {replies.map((reply) => {
            const rName = reply.user ? `${reply.user.first_name} ${reply.user.last_name}`.trim() : 'Anonymous';
            const rInitials = reply.user
              ? `${reply.user.first_name?.[0] ?? ''}${reply.user.last_name?.[0] ?? ''}`.toUpperCase()
              : '?';
            const rDate = formatUtcToLocal(reply.createdOn, {
              format: 'MMM D, YYYY',
              fallback: 'Just now',
            });
            const isMyReply = currentUserId === reply.userId;

            return (
              <div key={reply.id} className="flex gap-3 border-l-2 border-emerald-100 pl-4">
                <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-emerald-50 flex items-center justify-center text-xs font-black text-panda-green">
                  {reply.user?.avatar
                    ? <img src={reply.user.avatar} alt={rName} className="w-full h-full object-cover" />
                    : rInitials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between mb-1">
                    <div>
                      <span className="text-sm font-bold text-gray-800">{rName}</span>
                      <span className="text-xs text-gray-400 ml-2">{rDate}</span>
                    </div>
                    {isMyReply && (
                      <div className="relative" ref={activeReplyMenu === reply.id ? replyMenuRef : null}>
                        <button 
                          onClick={() => setActiveReplyMenu(activeReplyMenu === reply.id ? null : reply.id)}
                          className="text-gray-700 hover:text-gray-900 transition p-0.5 rounded shrink-0"
                        >
                          <MoreHorizontal size={16} strokeWidth={3} />
                        </button>
                        {activeReplyMenu === reply.id && (
                          <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                            <button 
                              onClick={() => { setEditingReplyId(reply.id); setReplyEditContent(reply.content); setActiveReplyMenu(null); }}
                              className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            <button 
                              onClick={() => { onDelete(reply.id); setActiveReplyMenu(null); }}
                              className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {editingReplyId === reply.id ? (
                    <div className="mt-2 flex flex-col gap-2">
                      <textarea
                        value={replyEditContent}
                        onChange={(e) => setReplyEditContent(e.target.value)}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveReplyEdit(reply.id)}
                          disabled={submittingReplyEdit || !replyEditContent.trim()}
                          className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                        >
                          {submittingReplyEdit ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          onClick={() => setEditingReplyId(null)}
                          className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-900 leading-relaxed italic">&ldquo;{reply.content}&rdquo;</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Promo Cards ───────────────────────────────────────────────────────────
function PromoCardJobs() {
  return (
    <div
      className="rounded-2xl overflow-hidden flex items-center gap-4 p-5 mb-5 shadow-sm border border-emerald-100"
      style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D0EDE4 100%)' }}
    >
      <img
        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772795405/Frame_12_yg79l6.png"
        alt=""
        className="w-24 h-24 object-contain shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className="font-black text-gray-900 text-base leading-tight mb-1.5">
          Are you actively seeking new opportunities at this time?
        </p>
        <p className="text-sm text-gray-500 leading-relaxed mb-3">
          Tell us so we can tailor jobs and career guidance just for you.
        </p>
        <div className="flex gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 text-xs font-semibold text-blue-600 bg-[#E0F2FE] cursor-pointer hover:bg-white transition-colors">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> Job with AI
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 text-xs font-semibold text-emerald-600 bg-[#D1FAE5] cursor-pointer hover:bg-white transition-colors">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Skill Based Alert
          </span>
        </div>
      </div>
      <Link
        to="/jobs"
        className="shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white whitespace-nowrap"
        style={{ background: 'linear-gradient(180deg, #141821 0%, #56575B 100%)' }}
      >
        <ClipboardList size={16} /> Explore Jobs Now!
      </Link>
    </div>
  );
}

function PromoCardResume() {
  return (
    <div
      className="rounded-2xl overflow-hidden flex items-center gap-4 p-5 mb-5 shadow-sm border border-emerald-100"
      style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D0EDE4 100%)' }}
    >
      <img
        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772795425/Frame_1335_segzpk.png"
        alt=""
        className="w-24 h-24 object-contain shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className="font-black text-gray-900 text-base leading-tight mb-1.5">
          Your resume is the key
        </p>
        <p className="text-sm text-gray-500 leading-relaxed">
          Check how well your resume performs against Applicant Tracking Systems used by top companies.
        </p>
      </div>
      <Link
        to="/ats-check"
        className="shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white whitespace-nowrap"
        style={{ background: 'linear-gradient(180deg, #141821 0%, #56575B 100%)' }}
      >
        Check ATS Score
      </Link>
    </div>
  );
}

function PromoCardPDF({ title, onDownload, downloading }: { title: string; onDownload: () => void; downloading: boolean }) {
  return (
    <div
      className="rounded-2xl overflow-hidden flex items-center gap-4 p-5 mb-5 shadow-sm border border-emerald-100"
      style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D0EDE4 100%)' }}
    >
      <div className="w-14 h-14 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0 border border-emerald-50">
        <div className="relative">
          <div className="w-8 h-10 border-2 border-emerald-200 rounded-sm relative">
            <div className="absolute top-1 left-1 right-1 h-0.5 bg-emerald-100" />
            <div className="absolute top-3 left-1 right-1 h-0.5 bg-emerald-100" />
            <div className="absolute top-5 left-1 right-3 h-0.5 bg-emerald-100" />
          </div>
          <div className="absolute -bottom-1 -right-1 bg-panda-green text-[7px] text-white px-1 py-0.5 rounded font-black">PDF</div>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-black text-gray-800 text-base leading-tight">
          You can download a PDF version of <span className="text-panda-green">{title}</span>
        </p>
      </div>
      <button
        onClick={onDownload}
        disabled={downloading}
        className="shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-gray-900 hover:bg-black transition whitespace-nowrap disabled:opacity-60"
      >
        <Download size={16} /> {downloading ? 'Generating…' : 'Download Now!'}
      </button>
    </div>
  );
}

function PromoCardResources() {
  const links = [
    { title: 'Learn Coding', url: '#' },
    { title: 'How To Become Block Chain Developer', url: '#' },
    { title: 'Block Chain Developer Salary', url: '#' },
    { title: 'Difference Between Block and Blockchain', url: '#' },
  ];
  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-5">
      <h3 className="text-base font-black text-gray-900 mb-4">Learning & Career Resources</h3>
      <div className="space-y-2.5">
        {links.map((link, i) => (
          <a key={i} href={link.url} className="flex items-center gap-2 text-sm text-panda-green font-semibold hover:underline group">
            {link.title} <Link2 size={13} className="opacity-0 group-hover:opacity-100 transition-opacity" />
          </a>
        ))}
      </div>
    </div>
  );
}

// ── Accordion Sidebar ─────────────────────────────────────────────────────


function AccordionSidebar({
  sections, activeChapterIdx, viewMode, onSelectChapter, onSelectMCQ, hasMcqs, mcqCount,
}: {
  sections: Section[];
  activeChapterIdx: number;
  viewMode: 'chapter' | 'mcq';
  onSelectChapter: (idx: number) => void;
  onSelectMCQ: () => void;
  hasMcqs?: boolean;
  mcqCount?: number;
}) {
  const [openIdx, setOpenIdx] = useState<number>(0);

  // Auto-open the active chapter
  useEffect(() => { setOpenIdx(activeChapterIdx); }, [activeChapterIdx]);

  if (sections.length === 0) return null;

  return (
    <aside className="w-64 shrink-0 hidden lg:block">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden sticky top-20">
        {sections.map((sec, si) => {
          const isActive = si === activeChapterIdx && viewMode === 'chapter';
          const isOpen = si === openIdx;
          return (
            <div key={sec.id} className="border-b border-gray-100 last:border-0">
              <button
                onClick={() => {
                  setOpenIdx(si === openIdx ? -1 : si);
                  onSelectChapter(si);
                }}
                className={`w-full flex items-center gap-3 px-3 py-3 text-left transition ${isActive ? 'bg-emerald-50/70' : 'hover:bg-gray-50'
                  }`}
              >
                <span className="shrink-0 w-8 h-8 flex items-center justify-center">
                  <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772810386/file_1946053_1_ljwbnr.png" alt="" className="w-6 h-6 object-contain" />
                </span>
                <span className={`flex-1 text-sm font-bold leading-snug ${isActive ? 'text-panda-green' : 'text-gray-800'
                  }`}>
                  {sec.title}
                </span>
                {isOpen
                  ? <ChevronUp size={13} className="text-gray-400 shrink-0" />
                  : <ChevronDown size={13} className="text-gray-400 shrink-0" />}
              </button>
              {isOpen && sec.subItems.length > 0 && (
                <div className="bg-gray-50/70">
                  {sec.subItems.map((item, idx) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectChapter(si);
                        requestAnimationFrame(() => {
                          const el = document.getElementById(item.id);
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        });
                      }}
                      className="w-full text-left text-xs px-4 py-2.5 border-t border-gray-100 transition leading-snug text-gray-600 hover:text-gray-900 hover:bg-white/80"
                    >
                      {idx + 1}. {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {hasMcqs && (
          <div className="border-t border-gray-100">
            <button
              onClick={onSelectMCQ}
              className={`w-full flex items-center gap-3 px-3 py-3 text-left transition ${viewMode === 'mcq' ? 'bg-red-50/70' : 'hover:bg-gray-50'
                }`}
            >
              <span className="shrink-0 w-8 h-8 rounded-xl bg-red-50 flex items-center justify-center">
                <ClipboardList size={14} className={viewMode === 'mcq' ? 'text-red-600' : 'text-red-400'} />
              </span>
              <span className={`flex-1 text-sm font-bold leading-snug ${viewMode === 'mcq' ? 'text-red-600' : 'text-gray-800'
                }`}>
                Test your knowledge with a few MCQs
              </span>
              {mcqCount && mcqCount > 0 && (
                <span className="text-[10px] bg-panda-green text-white px-1.5 py-0.5 rounded-full font-black shrink-0">{mcqCount}</span>
              )}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────
export default function InterviewDetailPage() {
  const dispatch = useDispatch();
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { getToken, isSignedIn } = useAuth();
  const { user } = useUser();
  const userFirstName = user?.firstName ?? '';
  const currentPlanName = useSelector((state: RootState) => state.billing.currentPlan?.name?.toLowerCase() ?? null);
  const currentUserId = useSelector((state: RootState) => state.user.profile?.id);
  const { showToast } = useToast();

  const [post, setPost] = useState<Post | null>(null);
  const [access, setAccess] = useState<ArticleAccessState | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [related, setRelated] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [processedHtml, setProcessedHtml] = useState('');
  const [sections, setSections] = useState<Section[]>([]);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'chapter' | 'mcq'>('chapter');
  const [carouselOffset, setCarouselOffset] = useState(0);

  const isFullAccess = access?.mode === 'full';
  const isLockedAccess = access?.mode === 'locked';

  const contentRef = useRef<HTMLDivElement>(null);
  const mcqList: MCQItemData[] = (post as any)?.contentJson?.mcqs ?? [];
  const viewParam = useMemo(() => new URLSearchParams(location.search).get('view'), [location.search]);

  const activeChapterHtml = useMemo(
    () => getSectionHtml(processedHtml, sections, activeChapterIdx),
    [processedHtml, sections, activeChapterIdx],
  );

  const previewChapterHtml = useMemo(
    () => getSectionHtml(processedHtml, sections, 0),
    [processedHtml, sections],
  );

  const previewChapterContent = useMemo(
    () => splitPreviewContent(previewChapterHtml),
    [previewChapterHtml],
  );

  const hasPreviewChapterRemainder = Boolean(
    previewChapterContent.remainingHtml?.replace(/<[^>]+>/g, ' ').trim(),
  );

  useEffect(() => {
    if (viewParam !== 'mcq') return;
    if (!isFullAccess || mcqList.length === 0) return;
    setViewMode('mcq');
  }, [viewParam, isFullAccess, mcqList.length]);

  useEffect(() => {
    if (!isSignedIn) return;

    let cancelled = false;

    const syncPlan = async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      await dispatch(fetchCurrentPlan(token) as any);
    };

    void syncPlan();

    const handleWindowFocus = () => {
      void syncPlan();
    };

    window.addEventListener('focus', handleWindowFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [dispatch, getToken, isSignedIn]);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      setLoading(true);
      try {
        const token = isSignedIn ? (await getToken() ?? undefined) : undefined;
        const res = await fetchInterviewBySlug(slug, token);
        setPost(res.post);
        setAccess(res.access ?? null);
        setComments(res.comments ?? []);
        setLiked((res as any).liked ?? false);
        setLikeCount(Number(res.post.likeCount ?? 0));
        setFollowing((res as any).following ?? false);
        setFollowersCount((res as any).followersCount ?? 0);
        const relRes = await fetchPublicInterviews({ limit: 5, page: 1 });
        setRelated((relRes.data ?? []).filter((p) => p.slug !== slug).slice(0, 4));
        const html = stripEditorUI(res.post.contentHtml ?? '');
        const withIds = addHeadingIds(html);
        setProcessedHtml(withIds);
        setSections(parseSections(withIds));
      } catch {
        setPost(null);
        setAccess(null);
      }
      setLoading(false);
    })();
  }, [slug, isSignedIn, getToken, currentPlanName]);

  // ── SEO: update page title + meta description when post loads ──────
  useEffect(() => {
    if (!post) return;
    const prev = document.title;
    document.title = post.title ? `${post.title} | CareerPanda` : 'CareerPanda';
    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    const prevContent = metaDesc.content;
    metaDesc.content = post.excerpt?.slice(0, 160) ?? '';
    return () => {
      document.title = prev;
      if (metaDesc) metaDesc.content = prevContent;
    };
  }, [post]);

  useEffect(() => {
    if (!access || access.mode === 'full') return;

    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdMeta = !robotsMeta;

    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }

    const previousRobots = robotsMeta.content;
    robotsMeta.content = 'noindex, noarchive, nosnippet';

    return () => {
      if (createdMeta) {
        robotsMeta?.remove();
        return;
      }
      robotsMeta!.content = previousRobots;
    };
  }, [access]);

  // Enhance code blocks: language label + copy button (re-run on chapter change)
  useEffect(() => {
    const container = contentRef.current;
    if (!container) return;
    container.querySelectorAll('pre').forEach((pre) => {
      const code = pre.querySelector('code');
      const lang = code?.className?.match(/language-(\w+)/)?.[1] ?? 'Code';
      const wrapper = document.createElement('div');
      wrapper.className = 'rounded-2xl overflow-hidden my-4';
      const header = document.createElement('div');
      header.className = 'flex items-center justify-between px-4 py-2.5 bg-gray-800 text-xs text-gray-400';
      const langSpan = document.createElement('span');
      langSpan.className = 'font-semibold text-gray-300';
      langSpan.textContent = lang.charAt(0).toUpperCase() + lang.slice(1);
      const copyBtn = document.createElement('button');
      copyBtn.className = 'flex items-center gap-1 hover:text-white transition font-medium';
      copyBtn.textContent = '⎘ Copy Code';
      copyBtn.onclick = () => {
        navigator.clipboard?.writeText(code?.textContent ?? '');
        copyBtn.textContent = '✓ Copied!';
        setTimeout(() => { copyBtn.textContent = '⎘ Copy Code'; }, 2000);
      };
      header.appendChild(langSpan);
      header.appendChild(copyBtn);
      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
      pre.classList.remove('rounded-2xl');
      pre.style.marginTop = '0';
      pre.style.borderRadius = '0 0 1rem 1rem';
    });
  }, [activeChapterHtml, viewMode]);

  const selectChapter = (idx: number) => {
    setActiveChapterIdx(idx);
    setViewMode('chapter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!post || downloading) return;
    setDownloading(true);
    try {
      await downloadInterviewPdf(post.slug);
    } catch {/* no-op */ }
    setDownloading(false);
  };

  const handleLike = async () => {
    if (!post || !isSignedIn || !isFullAccess) return;
    // Optimistic update — flip immediately so user sees instant feedback
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((c) => c + (wasLiked ? -1 : 1));
    try {
      const token = await getToken();
      if (!token) throw new Error('no token');
      await toggleLike(post.id, token, 'interview');
    } catch {
      // Revert on failure
      setLiked(wasLiked);
      setLikeCount((c) => c + (wasLiked ? 1 : -1));
    }
  };

  const handleFollow = async () => {
    if (!post?.authorId || !isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    const wasFollowing = following;
    setFollowing(!wasFollowing);
    setFollowersCount((c) => c + (wasFollowing ? -1 : 1));
    try {
      await followAuthor(post.authorId, token);
    } catch {
      setFollowing(wasFollowing);
      setFollowersCount((c) => c + (wasFollowing ? 1 : -1));
    }
  };

  const handleEditComment = async (commentId: number, newContent: string) => {
    const token = await getToken();
    if (!token) return;
    try {
      await editComment(post.id, commentId, newContent, token, 'interview');
      setComments((prev) => prev.map((c) => {
        if (c.id === commentId) return { ...c, content: newContent };
        return c;
      }));
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    const token = await getToken();
    if (!token) return;
    try {
      await deleteComment(post.id, commentId, token, 'interview');
      setComments((prev) => prev.filter((c) => c.id !== commentId && Number(c.parentId) !== commentId));
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const handleComment = async () => {
    if (!post || !commentText.trim() || !isSignedIn || !isFullAccess) return;
    const token = await getToken();
    if (!token) return;
    setSubmittingComment(true);
    try {
      const nc = await addComment(post.id, commentText.trim(), token, 'interview');
      setComments((prev) => [nc, ...prev]);
      setCommentText('');
    } catch {/* no-op */ }
    setSubmittingComment(false);
  };

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  if (loading) return (
    <div className="min-h-screen bg-[#F3F1E4] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-panda-green/30 border-t-panda-green rounded-full animate-spin" />
    </div>
  );

  if (!post) return (
    <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center gap-3">
      <Code2 size={40} className="text-gray-300" />
      <p className="font-bold text-gray-600">Guide not found</p>
      <Link to="/resources/interviews" className="text-panda-green font-semibold text-sm hover:underline">← Back to guides</Link>
    </div>
  );

  const chapCount = sections.length;

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      {/* ── Breadcrumb ── */}
      <div className="bg-white border-b border-gray-100 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center gap-2 text-sm text-gray-400">
          <Link to="/" className="hover:text-panda-green transition font-medium flex items-center gap-1">
            <Home size={13} /> Home
          </Link>
          <span className="text-gray-300">›</span>
          <Link to="/resources" className="hover:text-panda-green transition font-medium">Resource</Link>
          <span className="text-gray-300">›</span>
          <span className="text-gray-700 font-semibold">Interview Question</span>
        </div>
      </div>

      {/* ── Hero ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-0">
        <div
          className="rounded-2xl p-6 sm:p-8"
          style={{ background: '#059669' }}
        >
          <div className="flex items-start gap-4 mb-5">
            <h1 className="flex-1 text-2xl sm:text-3xl font-black text-white leading-tight">
              {post.title}
            </h1>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ background: 'linear-gradient(180deg, #141821 0%, #56575B 100%)' }}
            >
              <Download size={14} /> {downloading ? 'Generating…' : 'Download PDF'}
            </button>
          </div>

          {/* Social share */}
          <div className="flex items-center gap-2.5 mb-5">
            <a
              href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`}
              target="_blank" rel="noreferrer"
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            >
              <svg className="w-3.5 h-3.5 text-white fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.74l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank" rel="noreferrer"
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            >
              <svg className="w-3.5 h-3.5 text-white fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
            <a
              href="https://www.instagram.com" target="_blank" rel="noreferrer"
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            >
              <svg className="w-3.5 h-3.5 text-white fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
            <a
              href="https://github.com" target="_blank" rel="noreferrer"
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            >
              <svg className="w-3.5 h-3.5 text-white fill-current" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
            <button
              onClick={() => { navigator.clipboard?.writeText(shareUrl); }}
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition"
            >
              <Link2 size={14} className="text-white" />
            </button>
          </div>

          {/* Meta tags */}
          <div className="flex flex-wrap items-center gap-3">
            {post.publishedAt && (
              <span className="text-xs text-emerald-200 font-medium">
                {formatUtcToLocal(post.publishedAt, { format: 'MMM D, YYYY', fallback: '' })}
              </span>
            )}
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs text-white font-semibold">
              <Clock size={11} /> {post.readTimeMinutes ?? 8} mins Read
            </span>
            {chapCount > 0 && (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/80 text-xs text-white font-semibold">
                📚 {chapCount} Chapter{chapCount > 1 ? 's' : ''}
              </span>
            )}
            <div className="flex items-center gap-3 ml-auto">
              <button
                onClick={handleLike}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${liked ? 'bg-red-400/80 text-white' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
              >
                <Heart size={11} className={liked ? 'fill-white' : ''} /> {fmtNum(likeCount)}
              </button>
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/15 text-white">
                <Eye size={11} /> {fmtNum(post.viewCount ?? 0)}
              </span>
            </div>
          </div>

          {/* Author info row */}
          {post.author && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-white/20">
              <div className="flex items-center gap-2">
                {post.author.avatar ? (
                  <img src={post.author.avatar} alt="" className="w-7 h-7 rounded-full" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white text-xs font-bold">
                    {post.author.first_name?.slice(0, 1)}
                  </div>
                )}
                <span className="text-sm text-white font-semibold">
                  {post.author.first_name} {post.author.last_name}
                </span>
                <span className="text-xs text-emerald-200 font-medium">{followersCount.toLocaleString()} followers</span>
              </div>
              {isSignedIn && (
                <button
                  onClick={handleFollow}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${following ? 'bg-white/20 text-white' : 'bg-white text-panda-green hover:bg-emerald-50'}`}
                >
                  <UserPlus size={11} /> {following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Body ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex gap-6 items-start">

        {/* Accordion Sidebar */}
        <AccordionSidebar
          sections={sections}
          activeChapterIdx={activeChapterIdx}
          viewMode={viewMode}
          onSelectChapter={selectChapter}
          onSelectMCQ={() => { if (isFullAccess) setViewMode('mcq'); }}
          hasMcqs={isFullAccess && mcqList.length > 0}
          mcqCount={mcqList.length}
        />

        {/* Main */}
        <main className="flex-1 min-w-0">

          {viewMode === 'mcq' && isFullAccess ? (
            /* ── MCQ view ── */
            <>
              <PromoCardJobs />
              <div className="mb-5">
                <MCQQuizSection mcqList={mcqList} />
              </div>
            </>
          ) : (
            /* ── Chapter view ── */
            <>
              {/* Chapter navigation */}
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => selectChapter(Math.max(0, activeChapterIdx - 1))}
                  disabled={activeChapterIdx === 0 || !isFullAccess}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <span className="text-xs text-gray-400 font-medium">
                  {isFullAccess ? `Chapter ${activeChapterIdx + 1} of ${sections.length}` : 'Preview Chapter'}
                </span>
                <button
                  onClick={() => {
                    if (!isFullAccess) return;
                    if (activeChapterIdx < sections.length - 1) selectChapter(activeChapterIdx + 1);
                    else if (isFullAccess) setViewMode('mcq');
                  }}
                  disabled={sections.length === 0 || !isFullAccess}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition"
                >
                  {activeChapterIdx < sections.length - 1 ? 'Next' : 'Take Quiz'} <ChevronRight size={13} />
                </button>
              </div>

              {/* Active chapter content */}
              <div ref={contentRef} className="mb-6">
                {!isFullAccess ? (
                  <>
                    <div className={PROSE}>
                      <div dangerouslySetInnerHTML={{ __html: stripEditorUI(previewChapterContent.leadHtml ?? previewChapterHtml) }} />
                    </div>
                    <div className="relative mt-1 overflow-hidden">
                      <div className="pointer-events-none max-h-36 overflow-hidden opacity-50 blur-sm">
                        {hasPreviewChapterRemainder ? (
                          <div className={PROSE}>
                            <div dangerouslySetInnerHTML={{ __html: stripEditorUI(previewChapterContent.remainingHtml ?? '') }} />
                          </div>
                        ) : (
                          <div className="space-y-3 pt-2">
                            <div className="h-4 rounded-full bg-[#b5b09a]" />
                            <div className="h-4 w-11/12 rounded-full bg-[#b5b09a]" />
                            <div className="h-4 w-4/5 rounded-full bg-[#b5b09a]" />
                          </div>
                        )}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-[#F3F1E4] to-transparent" />
                    </div>
                  </>
                ) : (
                  <div className={PROSE} dangerouslySetInnerHTML={{ __html: activeChapterHtml }} />
                )}
              </div>

              {!isFullAccess && (
                <div className="-mx-4 sm:-mx-6 lg:-mx-8 mt-2 mb-6">
                  <ArticleAccessCard
                    variant={isLockedAccess ? 'pro' : 'basic'}
                    userName={userFirstName}
                    authorName={post.author ? `${post.author.first_name} ${post.author.last_name}`.trim() : undefined}
                    onUpgrade={() => window.location.assign(isSignedIn ? '/pricing' : '/login')}
                  />
                </div>
              )}

              {/* Compulsory Promo Cards Container */}
              <div className="space-y-4">
                <PromoCardJobs />
                <PromoCardResume />
                <PromoCardPDF title={post.title} onDownload={handleDownload} downloading={downloading} />
                <PromoCardResources />
              </div>

              {/* Prev / Next footer */}
              <div className="flex items-center justify-between mt-4">
                <button
                  onClick={() => {
                    if (!isFullAccess) return;
                    selectChapter(Math.max(0, activeChapterIdx - 1));
                  }}
                  disabled={activeChapterIdx === 0 || !isFullAccess}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition"
                >
                  <ChevronLeft size={14} /> Previous Chapter
                </button>
                <button
                  onClick={() => {
                    if (!isFullAccess) return;
                    if (activeChapterIdx < sections.length - 1) selectChapter(activeChapterIdx + 1);
                    else if (isFullAccess) setViewMode('mcq');
                  }}
                  disabled={sections.length === 0 || !isFullAccess}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-panda-green text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-30 transition"
                >
                  {activeChapterIdx < sections.length - 1 ? 'Next Chapter' : 'Take the Quiz'} <ChevronRight size={14} />
                </button>
              </div>
            </>
          )}

          {/* Comments */}
          {post.enableComments && isFullAccess && (
            <div className="rounded-2xl p-6 mb-5">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-black text-gray-900 text-lg flex items-center gap-2">
                  <MessageSquare size={18} className="text-gray-400" />
                  Comments ({comments.filter((c) => !c.parentId).length})
                </h2>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-1.5">
                  <span className="text-xs text-gray-500 font-medium">Most popular</span>
                  <ChevronDown size={12} className="text-gray-400" />
                </div>
              </div>
              <div>
                {comments.filter((c) => !c.parentId).length === 0
                  ? <p className="text-sm text-gray-400 text-center py-6 italic">No comments yet. Be the first!</p>
                  : comments
                    .filter((c) => !c.parentId)
                    .map((c) => (
                      <CommentItem
                        key={c.id}
                        comment={c}
                        replies={comments.filter((r) => Number(r.parentId) === Number(c.id))}
                        postId={post.id}
                        postType="interview"
                        isSignedIn={isSignedIn}
                        getToken={getToken}
                        onReplyAdded={(nc) => setComments((prev) => [...prev, nc])}
                        currentUserId={currentUserId}
                        onEdit={handleEditComment}
                        onDelete={handleDeleteComment}
                      />
                    ))}
              </div>
              {isSignedIn ? (
                <div className="mt-5 flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                    <User size={14} className="text-panda-green" />
                  </div>
                  <div className="flex-1">
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a comment…"
                      rows={3}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                    />
                    <button
                      onClick={handleComment}
                      disabled={!commentText.trim() || submittingComment}
                      className="mt-2 flex items-center gap-2 px-4 py-2 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                    >
                      <Send size={11} /> {submittingComment ? 'Posting…' : 'Post Comment'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-center p-4 bg-gray-50 rounded-xl">
                  <p className="text-sm text-gray-500 mb-2">Sign in to join the discussion</p>
                  <Link to="/login" className="text-panda-green font-bold text-sm hover:underline">Sign In →</Link>
                </div>
              )}
            </div>
          )}


        </main>
      </div>

      {/* Latest Interview Questions — full width */}
      {related.length > 0 && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-10">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-black text-gray-900 text-lg">
                Latest Interview Questions 📋
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCarouselOffset((o) => Math.max(0, o - 1))}
                  disabled={carouselOffset === 0}
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30 transition"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  onClick={() => setCarouselOffset((o) => Math.min(related.length - 1, o + 1))}
                  disabled={carouselOffset >= related.length - 1}
                  className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-30 transition"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            <div className="w-16 h-0.5 bg-gray-100 mb-5" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {related.slice(carouselOffset, carouselOffset + 3).map((r) => (
                <Link
                  key={r.id}
                  to={`/resources/interviews/${r.slug}`}
                  className="block border border-gray-100 rounded-2xl p-4 hover:shadow-md transition group"
                >
                  <span className="text-[10px] font-bold text-panda-green bg-emerald-50 px-2 py-0.5 rounded-full">
                    Interview Question
                  </span>
                  <h3 className="font-bold text-gray-800 text-sm leading-snug mt-2 mb-2 line-clamp-3 group-hover:text-panda-green transition">
                    {r.title}
                  </h3>
                  {r.excerpt && (
                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed mb-3">{r.excerpt}</p>
                  )}
                  <span className="text-xs font-bold text-panda-green group-hover:underline">Read Now!</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




