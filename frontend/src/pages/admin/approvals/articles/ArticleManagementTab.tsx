import { useAuth } from '@clerk/clerk-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../../../context/ToastContext';
import { formatUtcToLocal } from '../../../../lib/dateTime';
import type { Post } from '../../../resources/services/resourceService';
import {
  approveArticleReview,
  fetchArticleReviewQueue,
  rejectArticleReview,
} from '../services/articleModerationService';

const REVIEW_FILTERS: Array<{
  label: string;
  value: 'all' | 'in_review' | 'approved' | 'rejected';
}> = [
  { label: 'All', value: 'all' },
  { label: 'In Review', value: 'in_review' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
];

function normalizeReviewStatus(value?: string | null) {
  const status = String(value ?? '').toLowerCase();
  if (status === 'in_review' || status === 'pending') return 'in_review';
  if (status === 'approved' || status === 'published') return 'approved';
  if (status === 'rejected' || status === 'draft') return 'rejected';
  return 'none';
}

function reviewStatusClass(status: string) {
  if (status === 'approved') return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
  if (status === 'rejected') return 'bg-rose-50 text-rose-700 border border-rose-100';
  if (status === 'in_review') return 'bg-amber-50 text-amber-700 border border-amber-100';
  return 'bg-slate-100 text-slate-600 border border-slate-200';
}

interface ActionLoadingMap {
  [postId: number]: 'approve' | 'reject' | null;
}

export default function ArticleManagementTab() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [articles, setArticles] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_review' | 'approved' | 'rejected'>('in_review');
  const [searchText, setSearchText] = useState('');
  const [actionLoading, setActionLoading] = useState<ActionLoadingMap>({});

  const loadArticles = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) return;

      const response = await fetchArticleReviewQueue(token, {
        page: 1,
        limit: 50,
        reviewStatus: statusFilter,
        search: searchText.trim() || undefined,
      });

      setArticles(Array.isArray(response.data) ? response.data : []);
      setTotal(Number(response.total || 0));
    } catch (error) {
      const responseData = (error as any)?.response?.data;
      const serverMessage = responseData?.message || responseData?.detail;
      console.error('[ArticleManagementTab] failed to fetch article queue', {
        serverMessage,
        responseData,
        error,
      });
      showToast(
        serverMessage
          ? `Failed to load article review queue: ${serverMessage}`
          : 'Failed to load article review queue.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [getToken, searchText, showToast, statusFilter]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const pendingCount = useMemo(
    () => articles.filter((article) => normalizeReviewStatus(article.reviewStatus) === 'in_review').length,
    [articles],
  );

  const handleApprove = async (postId: number) => {
    setActionLoading((prev) => ({ ...prev, [postId]: 'approve' }));
    try {
      const token = await getToken();
      if (!token) return;
      await approveArticleReview(token, postId);
      showToast('Article approved and published.', 'success');
      await loadArticles();
    } catch (error) {
      console.error('[ArticleManagementTab] failed to approve article', error);
      showToast('Failed to approve article.', 'error');
    } finally {
      setActionLoading((prev) => ({ ...prev, [postId]: null }));
    }
  };

  const handleReject = async (postId: number) => {
    const notes = window.prompt('Optional rejection notes for the author:') ?? '';

    setActionLoading((prev) => ({ ...prev, [postId]: 'reject' }));
    try {
      const token = await getToken();
      if (!token) return;
      await rejectArticleReview(token, postId, notes || undefined);
      showToast('Article rejected.', 'success');
      await loadArticles();
    } catch (error) {
      console.error('[ArticleManagementTab] failed to reject article', error);
      showToast('Failed to reject article.', 'error');
    } finally {
      setActionLoading((prev) => ({ ...prev, [postId]: null }));
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 font-jakarta">Article Management</h2>
            <p className="text-xs text-slate-500 mt-1">
              Review queue for author-submitted articles before public publishing.
            </p>
          </div>
          <div className="relative w-full lg:w-84">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search article title..."
              className="w-full h-10 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#00A16A]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          {REVIEW_FILTERS.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setStatusFilter(filter.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                statusFilter === filter.value
                  ? 'bg-[#00A16A] text-white border-[#00A16A]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {filter.label}
            </button>
          ))}

          <button
            onClick={loadArticles}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#00A16A] animate-spin" />
        </div>
      ) : articles.length === 0 ? (
        <div className="px-6 py-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No articles found</p>
          <p className="text-xs mt-1">Try a different filter or search keyword.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
              <tr>
                <th className="text-left px-5 py-3">Article</th>
                <th className="text-left px-5 py-3">Author</th>
                <th className="text-left px-5 py-3">Submitted</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {articles.map((article) => {
                const reviewStatus = normalizeReviewStatus(article.reviewStatus || article.status);
                const submittedOn = article.reviewSubmittedAt || article.createdOn;
                const isInReview = reviewStatus === 'in_review';
                const rowAction = actionLoading[article.id];
                return (
                  <tr key={article.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                          {article.thumbnailUrl ? (
                            <img src={article.thumbnailUrl} alt={article.title} className="w-full h-full object-cover" />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{article.title}</p>
                          <p className="text-xs text-slate-400 truncate">/{article.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {article.author
                        ? `${article.author.first_name || ''} ${article.author.last_name || ''}`.trim()
                        : 'Author'}
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {formatUtcToLocal(submittedOn, {
                        format: 'MMM D, YYYY, hh:mm A',
                        fallback: '-',
                      })}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${reviewStatusClass(
                          reviewStatus,
                        )}`}
                      >
                        {reviewStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => navigate(`/admin/approvals/articles/${article.id}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>

                        {isInReview && (
                          <>
                            <button
                              onClick={() => handleReject(article.id)}
                              disabled={Boolean(rowAction)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                            >
                              {rowAction === 'reject' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              Reject
                            </button>
                            <button
                              onClick={() => handleApprove(article.id)}
                              disabled={Boolean(rowAction)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00A16A] text-white hover:bg-[#008A59] disabled:opacity-60"
                            >
                              {rowAction === 'approve' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              Approve
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-6 py-3 border-t border-slate-100 text-xs text-slate-500">
        Showing {articles.length} of {total} articles · {pendingCount} pending review
      </div>
    </section>
  );
}
