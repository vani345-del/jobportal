import { useAuth } from '@clerk/clerk-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Loader2,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { useToast } from '../../../../context/ToastContext';
import { formatUtcToLocal } from '../../../../lib/dateTime';
import type { Post } from '../../../resources/services/resourceService';
import {
  approveArticleReview,
  fetchArticleReviewById,
  rejectArticleReview,
} from '../services/articleModerationService';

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

export default function ArticleReviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [article, setArticle] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<'approve' | 'reject' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const loadArticle = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    try {
      const token = await getToken();
      if (!token) return;
      const result = await fetchArticleReviewById(token, Number(id));
      setArticle(result);
      setReviewNotes(result.reviewNotes ?? '');
    } catch (error) {
      console.error('[ArticleReviewDetailPage] failed to load article', error);
      showToast('Failed to load article review details.', 'error');
      navigate('/admin/approvals');
    } finally {
      setLoading(false);
    }
  }, [getToken, id, navigate, showToast]);

  useEffect(() => {
    loadArticle();
  }, [loadArticle]);

  const reviewStatus = normalizeReviewStatus(article?.reviewStatus || article?.status);
  const canModerate = reviewStatus === 'in_review';

  const wordsCount = useMemo(() => {
    if (!article?.contentHtml) return 0;
    const text = article.contentHtml.replace(/<[^>]*>/g, ' ');
    return text.split(/\s+/).filter(Boolean).length;
  }, [article?.contentHtml]);

  const handleApprove = async () => {
    if (!article) return;

    setActionLoading('approve');
    try {
      const token = await getToken();
      if (!token) return;
      const updated = await approveArticleReview(token, article.id);
      setArticle(updated);
      showToast('Article approved and published.', 'success');
    } catch (error) {
      console.error('[ArticleReviewDetailPage] approve failed', error);
      showToast('Failed to approve article.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!article) return;

    setActionLoading('reject');
    try {
      const token = await getToken();
      if (!token) return;
      const updated = await rejectArticleReview(token, article.id, reviewNotes.trim() || undefined);
      setArticle(updated);
      showToast('Article rejected.', 'success');
    } catch (error) {
      console.error('[ArticleReviewDetailPage] reject failed', error);
      showToast('Failed to reject article.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <main className="max-w-300 mx-auto px-6 py-10 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#00A16A] animate-spin" />
        </main>
      </div>
    );
  }

  if (!article) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-330 mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-4">
          <Link to="/admin/approvals" className="inline-flex items-center gap-1 hover:text-slate-700">
            <ArrowLeft className="w-4 h-4" />
            Back to approvals
          </Link>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6">
          <section className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
            {article.thumbnailUrl ? (
              <img
                src={article.thumbnailUrl}
                alt={article.title}
                className="w-full h-64 object-cover"
              />
            ) : null}

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${reviewStatusClass(
                    reviewStatus,
                  )}`}
                >
                  {reviewStatus.replace('_', ' ')}
                </span>
                <span className="text-xs text-slate-400">
                  Submitted{' '}
                  {formatUtcToLocal(article.reviewSubmittedAt || article.createdOn, {
                    format: 'MMM D, YYYY, hh:mm A',
                    fallback: '-',
                  })}
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-900 leading-tight mb-3">{article.title}</h1>

              {article.excerpt ? (
                <p className="text-sm text-slate-500 leading-relaxed mb-6">{article.excerpt}</p>
              ) : null}

              <article
                className="prose max-w-none prose-headings:text-slate-900 prose-p:text-slate-700 prose-a:text-emerald-700"
                dangerouslySetInnerHTML={{ __html: article.contentHtml || '' }}
              />
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
              <h2 className="text-base font-bold text-slate-900 mb-4">Review Summary</h2>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Author</span>
                  <span className="text-slate-800 font-semibold text-right">
                    {article.author
                      ? `${article.author.first_name || ''} ${article.author.last_name || ''}`.trim()
                      : 'Author'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Word Count</span>
                  <span className="text-slate-800 font-semibold">{wordsCount}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Read Time</span>
                  <span className="text-slate-800 font-semibold">{article.readTimeMinutes ?? '-'} mins</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Submitted</span>
                  <span className="text-slate-800 font-semibold text-right">
                    {formatUtcToLocal(article.reviewSubmittedAt || article.createdOn, {
                      format: 'MMM D, YYYY, hh:mm A',
                      fallback: '-',
                    })}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
              <h2 className="text-base font-bold text-slate-900 mb-2">Moderation Notes</h2>
              <p className="text-xs text-slate-500 mb-3">
                These notes are shared with the author if the article is rejected.
              </p>

              <textarea
                value={reviewNotes}
                onChange={(event) => setReviewNotes(event.target.value)}
                disabled={!canModerate}
                rows={5}
                placeholder="Add optional feedback for the author..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 resize-none outline-none focus:border-[#00A16A] disabled:bg-slate-50 disabled:text-slate-400"
              />

              {article.reviewNotes && !canModerate ? (
                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] text-slate-500 uppercase tracking-wide font-semibold mb-1">Saved Notes</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{article.reviewNotes}</p>
                </div>
              ) : null}
            </section>

            <section className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
              <h2 className="text-base font-bold text-slate-900 mb-4">Actions</h2>

              {canModerate ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleReject}
                    disabled={Boolean(actionLoading)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 text-rose-600 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-rose-50 disabled:opacity-60"
                  >
                    {actionLoading === 'reject' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    Reject
                  </button>
                  <button
                    onClick={handleApprove}
                    disabled={Boolean(actionLoading)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A16A] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#008A59] disabled:opacity-60"
                  >
                    {actionLoading === 'approve' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Approve
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-600">
                  <div className="flex items-start gap-2">
                    <Clock3 className="w-4 h-4 mt-0.5 text-slate-400" />
                    <p>
                      This article has already been reviewed. To request changes, ask the author to submit a new revision.
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={() => navigate('/admin/approvals')}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-slate-600 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
              >
                <MessageSquare className="w-4 h-4" />
                Back to Queue
              </button>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
