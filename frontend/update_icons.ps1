$content = Get-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\InterviewDetailPage.tsx'

$content = $content -replace 'text-gray-400 hover:text-gray-600', 'text-gray-700 hover:text-gray-900'
$content = $content -replace '<MoreHorizontal size=\{16\} />', '<MoreHorizontal size={18} strokeWidth={3} />'
$content = $content -replace '<MoreHorizontal size=\{14\} />', '<MoreHorizontal size={16} strokeWidth={3} />'

Set-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\InterviewDetailPage.tsx' -Value $content

$content2 = Get-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\ArticleDetailPage.tsx'

$content2 = $content2 -replace 'text-gray-400 hover:text-gray-600', 'text-gray-700 hover:text-gray-900'
$content2 = $content2 -replace '<MoreHorizontal size=\{16\} />', '<MoreHorizontal size={18} strokeWidth={3} />'
$content2 = $content2 -replace '<MoreHorizontal size=\{14\} />', '<MoreHorizontal size={16} strokeWidth={3} />'

Set-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\ArticleDetailPage.tsx' -Value $content2
