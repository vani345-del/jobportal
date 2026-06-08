const fs = require('fs');
const file = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/resources/public/InterviewDetailPage.tsx';
let code = fs.readFileSync(file, 'utf8');

const handlers = `
  const handleEditComment = async (commentId: number, newContent: string) => {
    const token = await getToken();
    if (!token) return;
    try {
      await editComment(commentId, newContent, token, 'interview');
      setComments((prev) => prev.map((c) => c.id === commentId ? { ...c, content: newContent } : c));
      setComments((prev) => prev.map((c) => {
        if (c.id === commentId) return { ...c, content: newContent };
        if (c.replies) {
           return { ...c, replies: c.replies.map(r => r.id === commentId ? { ...r, content: newContent } : r) };
        }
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
      await deleteComment(commentId, token, 'interview');
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentId !== commentId));
    } catch (e) {
      console.error(e);
      throw e;
    }
  };
`;

code = code.replace(/const handleAddComment = async \(\) => {/, handlers + '\n  const handleAddComment = async () => {');

code = code.replace(/<CommentItem\s+key={c\.id}\s+comment={c}\s+replies={comments\.filter\(\(r\) => Number\(r\.parentId\) === Number\(c\.id\)\)}\s+postId={post\.id}\s+postType="interview"\s+isSignedIn={isSignedIn}\s+getToken={getToken}\s+onReplyAdded={\(nc\) => setComments\(\(prev\) => \[\.\.\.prev, nc\]\)}\s+\/>/g, 
`<CommentItem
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
                        />`);

fs.writeFileSync(file, code);
console.log('Modified InterviewDetailPage successfully');
