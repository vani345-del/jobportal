$content = Get-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\ArticleDetailPage.tsx'

$content = $content -replace 'text-gray-300 hover:text-gray-500', 'text-gray-400 hover:text-gray-600'
$content = $content -replace "await editComment\(Number\(commentId\), editCommentText, token, 'article'\);", "await editComment(Number(article.id), Number(commentId), editCommentText, token, 'article');"
$content = $content -replace "await deleteComment\(Number\(commentId\), token, 'article'\);", "await deleteComment(Number(article.id), Number(commentId), token, 'article');"

$content = $content -replace "article'\);
      setArticle", "article');
      showToast('Comment updated successfully', 'success');
      setArticle"
$content = $content -replace "article'\);
      setArticle\(\(current: any\)", "article');
      showToast('Comment deleted', 'success');
      setArticle((current: any)"

Set-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\ArticleDetailPage.tsx' -Value $content
