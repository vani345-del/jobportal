import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchAuthorPosts, deletePost } from '../../services/authorService';
import type { Post } from '../../services/resourceService';
import {
  Plus, MoreVertical, Eye, Heart, MessageSquare,
  Edit, Trash2, FileText, Search, Clock,
  ChevronDown,
} from 'lucide-react';

// ── Helpers ──────────────────────────────────────────────────────────────────
const TYPE_BADGE: Record<string, string> = {
  article: 'bg-purple-100 text-purple-700',
  ranking: 'bg-amber-100 text-amber-700',
  interview: 'bg-green-100 text-green-700',
};

const STATUS_BADGE: Record<string, string> = {
  published: 'bg-green-100 text-green-700',
  draft: 'bg-gray-100  text-gray-500',
  archived: 'bg-red-100   text-red-600',
};

function timeAgo(dateStr?: string | null) {
  if (!dateStr) return 'just now';

  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return 'just now';

  // Clamp future timestamps so UI never shows negative "ago" values.
  const diffMs = Math.max(0, Date.now() - parsed);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days !== 1 ? 's' : ''} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months !== 1 ? 's' : ''} ago`;

  const years = Math.floor(days / 365);
  return `${years} year${years !== 1 ? 's' : ''} ago`;
}

function fmtNum(n: number | undefined | null) {
  const val = n ?? 0;
  if (val >= 1_000_000) return (val / 1_000_000).toFixed(1) + 'M';
  if (val >= 1_000) return (val / 1_000).toFixed(1) + 'k';
  return String(val);
}

function getEditUrl(post: Post) {
  if (post.postType === 'ranking') return `/author/resources/rankings/edit/${post.id}`;
  return `/author/resources/posts/edit/${post.id}`;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ContentLibrary() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [posts, setPosts] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>(searchParams.get('type') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Post | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const limit = 10;

  // counts derived from ALL posts for stat cards — we fetch a big page once
  const [allCounts, setAllCounts] = useState({ article: 0, ranking: 0, interview: 0 });

  const load = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setLoading(true);
    try {
      // filtered page
      const res = await fetchAuthorPosts(
        { page, limit, search: search || undefined, postType: typeFilter as any || undefined, status: statusFilter as any || undefined },
        token,
      );
      setPosts(res.data ?? []);
      setTotal(res.total ?? 0);

      // fetch unfiltered counts once (page=1, limit=200 gives us enough for counts)
      if (page === 1 && !search && !typeFilter && !statusFilter) {
        const all = await fetchAuthorPosts({ page: 1, limit: 200 }, token);
        const c = { article: 0, ranking: 0, interview: 0 };
        (all.data ?? []).forEach((p: Post) => { if (p.postType in c) (c as any)[p.postType]++; });
        setAllCounts(c);
      }
    } catch {/* */ }
    setLoading(false);
  }, [getToken, page, search, typeFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  // close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpenMenu(null); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleDelete = async (post: Post) => {
    const token = await getToken();
    if (!token) return;
    try { await deletePost(post.id, token); setDeleteConfirm(null); load(); } catch {/* */ }
  };

  const totalPages = Math.ceil(total / limit);
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const statCards = [
    {
      label: 'Total Article',
      count: allCounts.article,
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #DAEAFF 100%)',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773028912/Adobe_Express_-_file_46_2_rkqzjc.png',
      countColor: 'text-blue-600',
    },
    {
      label: 'Total Ranking Builders',
      count: allCounts.ranking,
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #E6FFF7 100%)',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773028911/Adobe_Express_-_file_46_1_tp0rvp.png',
      countColor: 'text-green-600',
    },
    {
      label: 'Total Interview Question',
      count: allCounts.interview,
      gradient: 'linear-gradient(180deg, #FFFFFF 0%, #F4F4F4 100%)',
      image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773028857/Adobe_Express_-_file_47_1_kyifcz.png',
      countColor: 'text-rose-600',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-[1400px] mx-auto px-6 lg:px-8 py-8">

        {/* ── Header ──────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">Content Library</h1>
            <p className="text-gray-500 text-sm mt-1">Keep all your job applications neatly tracked</p>
          </div>
          <Link
            to="/author/resources/posts/new"
            className="inline-flex items-center gap-2 bg-[#059669] text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-[#047857] transition shadow-sm"
          >
            <Plus size={16} /> Create New Post
          </Link>
        </div>

        {/* ── Stat Cards ──────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {statCards.map(({ label, count, gradient, image, countColor }) => (
            <div
              key={label}
              className="rounded-2xl shadow-sm p-4 flex items-center justify-between transition-all hover:shadow-md border border-white"
              style={{ background: gradient }}
            >
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-gray-600 mb-0.5">{label}</p>
                <p className={`text-3xl font-black ${countColor}`}>{loading ? '—' : count}</p>
              </div>
              <div className="w-14 h-14 flex-shrink-0 flex items-center justify-center">
                <img src={image} alt={label} className="w-full h-full object-contain" />
              </div>
            </div>
          ))}
        </div>

        {/* ── Filter Bar ──────────────────────────────────────── */}
        <div className="bg-white rounded-xl shadow-sm p-3 mb-4 flex flex-wrap gap-3 items-center border border-gray-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by title..."
              className="pl-9 pr-4 py-2 border border-gray-100 rounded-lg w-full text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]/10 focus:border-[#059669] transition-all"
            />
          </div>

          <div className="flex gap-2">
            <div className="relative">
              <select
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                className="appearance-none pl-3 pr-8 py-2 border border-gray-100 rounded-lg text-sm text-gray-600 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-[#059669]/10 cursor-pointer transition-all"
              >
                <option value="">All Types</option>
                <option value="article">Article</option>
                <option value="ranking">Ranking</option>
                <option value="interview">Interview</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="appearance-none pl-3 pr-8 py-2 border border-gray-100 rounded-lg text-sm text-gray-600 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-[#059669]/10 cursor-pointer transition-all"
              >
                <option value="">All Status</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>

            {(search || typeFilter || statusFilter) && (
              <button
                onClick={() => { setSearch(''); setTypeFilter(''); setStatusFilter(''); setPage(1); }}
                className="text-xs font-semibold text-gray-500 hover:text-[#059669] px-2 transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* ── Table ───────────────────────────────────────────── */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {/* Table head */}
          <div className="grid grid-cols-[2fr_120px_80px_90px_85px_100px_80px] gap-2 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            <span>Post title</span>
            <span>Type</span>
            <span>Likes</span>
            <span>Comments</span>
            <span>Read Time</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>

          {/* Rows */}
          {loading ? (
            <div className="divide-y divide-gray-50">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="grid grid-cols-[2fr_120px_80px_90px_85px_100px_80px] gap-2 px-5 py-4 items-center animate-pulse">
                  <div className="flex gap-3 items-center">
                    <div className="w-5 h-5 rounded-full bg-gray-100" />
                    <div className="flex-1"><div className="h-3.5 bg-gray-100 rounded w-3/4 mb-2" /><div className="h-2.5 bg-gray-100 rounded w-1/2" /></div>
                  </div>
                  {[...Array(5)].map((_, j) => <div key={j} className="h-5 bg-gray-100 rounded-full w-16" />)}
                  <div className="h-5 bg-gray-100 rounded w-12 ml-auto" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-20 text-gray-400">
              <FileText size={44} className="mx-auto mb-3 opacity-30" />
              <p className="font-semibold text-gray-600">No posts found</p>
              <p className="text-sm mt-1">Try changing your filters or create a new post.</p>
              <Link to="/author/resources/posts/new" className="mt-4 inline-block text-[#059669] font-medium text-sm underline">
                Write your first post →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-50" ref={menuRef}>
              {posts.map((post) => (
                <div
                  key={post.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(getEditUrl(post))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(getEditUrl(post));
                    }
                  }}
                  className="grid grid-cols-[2fr_120px_80px_90px_85px_100px_80px] gap-2 px-5 py-3.5 items-center hover:bg-gray-50/60 transition group cursor-pointer"
                >
                  {/* Title + meta */}
                  <div className="flex items-start gap-3 min-w-0">
                    <Eye size={16} className="text-gray-300 group-hover:text-[#059669] mt-0.5 flex-shrink-0 transition" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate leading-snug">{post.title}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                        {fmtNum(post.viewCount ?? 0)} views &nbsp;·&nbsp; {post.status?.toLowerCase() === 'published' ? 'Published' : 'Updated'} {timeAgo(
                          post.status?.toLowerCase() === 'published'
                            ? (post.publishedAt ?? post.updatedOn ?? post.createdOn)
                            : (post.updatedOn ?? post.createdOn),
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Type */}
                  <span className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide w-fit ${TYPE_BADGE[post.postType] ?? 'bg-gray-100 text-gray-500'}`}>
                    {post.postType === 'interview' ? 'Interview Q.' : post.postType}
                  </span>

                  {/* Likes */}
                  <span className="flex items-center gap-1 text-sm text-gray-600">
                    <Heart size={13} className="text-rose-400" />
                    {fmtNum(post.likeCount ?? 0)}
                  </span>

                  {/* Comments */}
                  <span className="flex items-center gap-1 text-sm text-gray-600">
                    <MessageSquare size={13} className="text-blue-400" />
                    {fmtNum(post.commentCount ?? 0)}
                  </span>

                  {/* Read time */}
                  <span className="flex items-center gap-1 text-sm text-gray-600">
                    <Clock size={13} className="text-gray-400" />
                    {post.readTimeMinutes ? `${post.readTimeMinutes} min` : '—'}
                  </span>

                  {/* Status */}
                  <span className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide w-fit ${STATUS_BADGE[post.status?.toLowerCase()] ?? 'bg-gray-100 text-gray-500'}`}>
                    {post.status?.toLowerCase()}
                  </span>

                  {/* Action */}
                  <div
                    className="flex items-center justify-end gap-1 relative"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <Link
                      to={getEditUrl(post)}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-[#059669] px-2 py-1 rounded-lg hover:bg-green-50 transition"
                    >
                      <Edit size={13} /> Edit
                    </Link>
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenu(openMenu === post.id ? null : post.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      >
                        <MoreVertical size={15} />
                      </button>
                      {openMenu === post.id && (
                        <div className="absolute right-0 top-8 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 w-32 z-20">
                          <button
                            onClick={(e) => { e.stopPropagation(); setDeleteConfirm(post); setOpenMenu(null); }}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-left font-medium transition-colors"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Pagination ──────────────────────────────── */}
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 text-sm text-gray-500">
            <span>{total > 0 ? `Showing ${from} to ${to} of ${total} results` : 'No results'}</span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition text-sm font-medium"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition text-sm font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Delete Confirm Modal ─────────────────────────────── */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-[#051120]/10 backdrop-blur-md z-[100] flex items-center justify-center p-4 transition-all"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-white/50 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mb-6">
              <Trash2 size={32} className="text-red-500" />
            </div>
            <h3 className="font-black text-gray-900 text-2xl mb-2">Delete Post?</h3>
            <p className="text-gray-500 text-sm mb-8 leading-relaxed">
              Are you sure you want to permanently delete "<strong>{deleteConfirm.title}</strong>"? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-3.5 rounded-2xl border border-gray-100 text-gray-600 text-sm font-bold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 py-3.5 rounded-2xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 shadow-lg shadow-red-200 transition-all active:scale-95"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

