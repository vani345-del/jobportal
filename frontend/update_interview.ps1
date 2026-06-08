$content = Get-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\InterviewDetailPage.tsx'

$content = $content -replace 'text-gray-300 hover:text-gray-500', 'text-gray-400 hover:text-gray-600'

if ($content -notmatch 'import \{ useToast \}') {
    $content = $content -replace "import \{ ArticleAccessCard \} from '\./ArticleComponents';", "import { ArticleAccessCard } from './ArticleComponents';
import { useToast } from '../../../context/ToastContext';"
}

if ($content -notmatch 'const \{ showToast \} = useToast\(\);') {
    $content = $content -replace "const currentUserId = useSelector\(\(state: RootState\) => state\.user\.profile\?\.id\);", "const currentUserId = useSelector((state: RootState) => state.user.profile?.id);
  const { showToast } = useToast();"
}

$content = $content -replace "      \}\)\);
    \} catch \(e\)", "      }));
      showToast('Comment updated successfully', 'success');
    } catch (e)"
$content = $content -replace "Number\(c\.parentId\) !== commentId\)\);
    \} catch \(e\)", "Number(c.parentId) !== commentId));
      showToast('Comment deleted', 'success');
    } catch (e)"

Set-Content -Path 'C:\Users\vanib\Projects\CareerPanda\frontend\src\pages\resources\public\InterviewDetailPage.tsx' -Value $content
