const fs = require('fs');
const file = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/resources/public/ArticleDetailPage.tsx';
let code = fs.readFileSync(file, 'utf8');

if (!code.includes('editComment, deleteComment')) {
  code = code.replace(/addComment,/, 'addComment, editComment, deleteComment,');
}
if (!code.includes('MoreHorizontal, Pencil, Trash2')) {
  code = code.replace(/Heart, MessageCircle, Share2, FileText } from 'lucide-react';/, "Heart, MessageCircle, Share2, FileText, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';");
}
if (!code.includes('authorId?: string;')) {
  code = code.replace(/authorAvatar\?: string;/, "authorAvatar?: string;\n    authorId?: string;");
}

code = code.replace(/authorAvatar: comment\.user\?\.avatar \?\? undefined,/, "authorAvatar: comment.user?.avatar ?? undefined,\n              authorId: comment.user ? String(comment.user.id) : undefined,");

if (!code.includes('const currentUserId = ')) {
  code = code.replace(/const currentPlanName = useSelector/, "const currentUserId = useSelector((state: RootState) => state.user.profile?.id);\n    const currentPlanName = useSelector");
}

const handlers = `
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleEditComment = async (commentId: string) => {
    if (!editCommentText.trim()) return;
    const token = await getToken();
    if (!token) return;
    setSubmitting(true);
    try {
      await editComment(Number(commentId), editCommentText, token, 'article');
      setArticle((current: any) => {
        if (!current) return current;
        return {
          ...current,
          comments: current.comments?.map((c: any) => {
            if (c.id === commentId) return { ...c, content: editCommentText };
            if (c.replies) {
              return { ...c, replies: c.replies.map((r: any) => r.id === commentId ? { ...r, content: editCommentText } : r) };
            }
            return c;
          }),
        };
      });
      setEditingCommentId(null);
    } catch {}
    setSubmitting(false);
  };

  const handleDeleteComment = async (commentId: string) => {
    const token = await getToken();
    if (!token) return;
    try {
      await deleteComment(Number(commentId), token, 'article');
      setArticle((current: any) => {
        if (!current) return current;
        return {
          ...current,
          comments: current.comments?.filter((c: any) => c.id !== commentId).map((c: any) => {
             if (c.replies) {
               return { ...c, replies: c.replies.filter((r: any) => r.id !== commentId) };
             }
             return c;
          }),
        };
      });
    } catch {}
  };
`;

if (!code.includes('handleEditComment')) {
  code = code.replace(/const handleReply = async/, handlers + '\n  const handleReply = async');
}

// Replace comment parent render
const commentRenderStart = code.indexOf('<div className="flex-1">');
const commentRenderEnd = code.indexOf('{isSignedIn && (', commentRenderStart);

if (commentRenderStart !== -1 && commentRenderEnd !== -1) {
    const replacement = `<div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between mb-1">
                                <div>
                                  <span className="font-bold text-gray-900">{comment.authorName ?? 'User'}</span>
                                </div>
                                {currentUserId && comment.authorId === String(currentUserId) && (
                                  <div className="relative" ref={activeMenuId === comment.id ? menuRef : null}>
                                    <button 
                                      onClick={() => setActiveMenuId(activeMenuId === comment.id ? null : comment.id)}
                                      className="text-gray-300 hover:text-gray-500 transition p-0.5 rounded shrink-0"
                                    >
                                      <MoreHorizontal size={16} />
                                    </button>
                                    {activeMenuId === comment.id && (
                                      <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                                        <button 
                                          onClick={() => { setEditingCommentId(comment.id); setEditCommentText(comment.content); setActiveMenuId(null); }}
                                          className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                        >
                                          <Pencil size={12} /> Edit
                                        </button>
                                        <button 
                                          onClick={() => { handleDeleteComment(comment.id); setActiveMenuId(null); }}
                                          className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                                        >
                                          <Trash2 size={12} /> Delete
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                              {editingCommentId === comment.id ? (
                                <div className="mt-2 flex flex-col gap-2">
                                  <textarea
                                    value={editCommentText}
                                    onChange={(e) => setEditCommentText(e.target.value)}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                                    rows={2}
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => handleEditComment(comment.id)}
                                      disabled={submitting || !editCommentText.trim()}
                                      className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                                    >
                                      {submitting ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                      onClick={() => setEditingCommentId(null)}
                                      className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[15px] leading-relaxed text-gray-600">{comment.content}</p>
                              )}
                              `;
    const beforeStr = code.substring(0, commentRenderStart);
    const originalBlock = code.substring(commentRenderStart, commentRenderEnd);
    if (!originalBlock.includes('activeMenuId')) {
        code = beforeStr + replacement + code.substring(commentRenderEnd);
    }
}

// Replace reply render
const replyRenderStr = `<div>
                                    <p className="mb-0.5 text-sm font-bold text-gray-900">{reply.authorName ?? 'User'}</p>
                                    <p className="text-sm leading-relaxed text-gray-600">{reply.content}</p>
                                  </div>`;
const replyReplacement = `<div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between mb-1">
                                      <div>
                                        <span className="mb-0.5 text-sm font-bold text-gray-900">{reply.authorName ?? 'User'}</span>
                                      </div>
                                      {currentUserId && reply.authorId === String(currentUserId) && (
                                        <div className="relative" ref={activeMenuId === reply.id ? menuRef : null}>
                                          <button 
                                            onClick={() => setActiveMenuId(activeMenuId === reply.id ? null : reply.id)}
                                            className="text-gray-300 hover:text-gray-500 transition p-0.5 rounded shrink-0"
                                          >
                                            <MoreHorizontal size={14} />
                                          </button>
                                          {activeMenuId === reply.id && (
                                            <div className="absolute right-0 mt-1 w-32 bg-white border border-gray-100 shadow-lg rounded-xl overflow-hidden z-10">
                                              <button 
                                                onClick={() => { setEditingCommentId(reply.id); setEditCommentText(reply.content); setActiveMenuId(null); }}
                                                className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                              >
                                                <Pencil size={12} /> Edit
                                              </button>
                                              <button 
                                                onClick={() => { handleDeleteComment(reply.id); setActiveMenuId(null); }}
                                                className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2"
                                              >
                                                <Trash2 size={12} /> Delete
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    {editingCommentId === reply.id ? (
                                      <div className="mt-2 flex flex-col gap-2">
                                        <textarea
                                          value={editCommentText}
                                          onChange={(e) => setEditCommentText(e.target.value)}
                                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                                          rows={2}
                                        />
                                        <div className="flex gap-2">
                                          <button
                                            onClick={() => handleEditComment(reply.id)}
                                            disabled={submitting || !editCommentText.trim()}
                                            className="px-3 py-1.5 bg-panda-green text-white rounded-xl text-xs font-bold disabled:opacity-50 hover:bg-emerald-700 transition"
                                          >
                                            {submitting ? 'Saving...' : 'Save'}
                                          </button>
                                          <button
                                            onClick={() => setEditingCommentId(null)}
                                            className="px-3 py-1.5 border border-gray-200 text-gray-500 rounded-xl text-xs font-medium hover:bg-gray-50 transition"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-sm leading-relaxed text-gray-600">{reply.content}</p>
                                    )}
                                  </div>`;

if (!code.includes('handleDeleteComment(reply.id)')) {
    code = code.replace(replyRenderStr, replyReplacement);
}

fs.writeFileSync(file, code);
console.log('Successfully updated ArticleDetailPage.tsx');
