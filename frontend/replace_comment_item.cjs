const fs = require('fs');
const file = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/resources/public/InterviewDetailPage.tsx';
let code = fs.readFileSync(file, 'utf8');

const commentItemReplacement = `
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
    ? \`\${comment.user.first_name} \${comment.user.last_name}\`.trim()
    : 'Anonymous';
  const initials = comment.user
    ? \`\${comment.user.first_name?.[0] ?? ''}\${comment.user.last_name?.[0] ?? ''}\`.toUpperCase()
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
                  className="text-gray-300 hover:text-gray-500 transition p-0.5 rounded shrink-0"
                >
                  <MoreHorizontal size={16} />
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
                placeholder={\`Reply to \${name}...\`}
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
            const rName = reply.user ? \`\${reply.user.first_name} \${reply.user.last_name}\`.trim() : 'Anonymous';
            const rInitials = reply.user
              ? \`\${reply.user.first_name?.[0] ?? ''}\${reply.user.last_name?.[0] ?? ''}\`.toUpperCase()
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
                          className="text-gray-300 hover:text-gray-500 transition p-0.5 rounded shrink-0"
                        >
                          <MoreHorizontal size={14} />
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
`;

const startIdx = code.indexOf('function CommentItem({');
const endIdx = code.indexOf('function PromoCardJobs() {');

if (startIdx !== -1 && endIdx !== -1) {
  const newCode = code.substring(0, startIdx) + commentItemReplacement + '\n// ── Promo Cards ───────────────────────────────────────────────────────────\n' + code.substring(endIdx);
  fs.writeFileSync(file, newCode);
  console.log('Replaced CommentItem successfully');
} else {
  console.log('Could not find CommentItem boundaries');
}
