import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import AuthorNavbar from '../../../../components/layout/AuthorNavbar';
import { fetchAuthorPosts, deletePost } from '../../services/authorService';
import { fetchPublicRankings } from '../../services/resourceService';
import type { Post } from '../../services/resourceService';
import {
  MoreVertical, Eye, Heart, Trophy,
  Trash2, Pencil, List
} from 'lucide-react';

const _DEFAULT_IMAGE = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773031224/Frame_4577_1_1_hwot7d.png';

// ── helpers ─────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function timeAgo(_d: string) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const STATUS_STYLE: Record<string, string> = {
  published: 'border-green-400 text-green-600',
  draft: 'border-amber-400 text-amber-600',
  archived: 'border-gray-400 text-gray-500',
};

// ── Ranking Card ─────────────────────────────────────────────────────────────

// ── Ranking Card (Horizontal) ──────────────────────────────────────────────
function RankingCard({
  post,
  onDelete,
  showMenu,
  onToggleMenu,
  isOwn = false,
}: {
  post: Post;
  onDelete?: (p: Post) => void;
  showMenu?: boolean;
  onToggleMenu?: () => void;
  isOwn?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => isOwn ? navigate(`/author/resources/rankings/edit/${post.id}`) : navigate(`/resources/rankings/${post.slug}`)}
      className="bg-white rounded-[16px] shadow-sm border border-gray-100 overflow-hidden flex flex-col sm:flex-row hover:shadow-lg transition-all duration-300 group cursor-pointer"
    >
      {/* Thumbnail */}
      <div className="w-full sm:w-[180px] h-[120px] flex-shrink-0 bg-gray-50 overflow-hidden m-4 sm:mr-0 rounded-[10px] flex items-center justify-center">
        {post.thumbnailUrl ? (
          <img
            src={post.thumbnailUrl}
            alt={post.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center grayscale opacity-40">
            <Trophy size={48} className="text-gray-300" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 p-4 sm:p-5 flex flex-col min-w-0 relative">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="flex gap-2">
            {isOwn && (
              <span className={`px-2.5 py-0.5 border rounded-full text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLE[post.status] ?? 'border-gray-200 text-gray-400'}`}>
                {post.status}
              </span>
            )}
          </div>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={onToggleMenu}
              className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 transition"
            >
              <MoreVertical size={16} />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-7 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 w-32 z-20">
                <button
                  onClick={() => onDelete?.(post)}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-left font-medium"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            )}
          </div>
        </div>

        <h3 className="font-semibold text-gray-900 text-lg leading-tight line-clamp-1 group-hover:text-[#059669] transition mb-1">
          {post.title}
        </h3>

        <div className="flex-1">
          <p className="text-[13px] text-gray-500 line-clamp-2 leading-relaxed mb-2">
            {post.excerpt || 'Exploring the top-performing entities and services in the current market landscape...'}
          </p>
          {post.postTerms?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {post.postTerms.slice(0, 1).map((pt) => (
                <span key={pt.term?.id} className="px-2.5 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] font-bold rounded-full uppercase tracking-wide">
                  {pt.term?.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Stats Row */}
        <div className="flex items-center gap-4 mt-3 text-[12px] text-gray-400 font-medium whitespace-nowrap overflow-hidden">
          <span className="flex items-center gap-1.5"><List size={14} className="text-gray-300" /> {post.listPosts?.length || 0} companies</span>
          <span className="flex items-center gap-1.5"><Eye size={14} className="text-gray-300" /> {fmtNum(post.viewCount)} View</span>
          <span className="flex items-center gap-1.5"><Heart size={14} className="text-gray-300" /> {fmtNum(post.likeCount)}</span>
        </div>
      </div>
    </div>
  );
}

// ── Community Ranking Card (Vertical Grid) ──────────────────────────────────
function CommunityRankingCard({ post }: { post: Post }) {
  const navigate = useNavigate();
  const category = post.postTerms?.find(pt => (pt.term as any)?.taxonomy?.code === 'category')?.term?.name || 'Rankings';

  return (
    <div
      onClick={() => navigate(`/resources/rankings/${post.slug}`)}
      className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 group flex flex-col h-full cursor-pointer"
    >
      <div className="h-48 bg-gray-50 relative overflow-hidden shrink-0 flex items-center justify-center">
        {post.thumbnailUrl ? (
          <img
            src={post.thumbnailUrl}
            alt={post.title}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
          />
        ) : (
          <Trophy size={48} className="text-gray-200 grayscale opacity-40" />
        )}
        <div className="absolute top-3 left-3">
          <span className="px-3 py-1 bg-[#059669] text-white text-[10px] font-bold uppercase tracking-wider rounded-full shadow-lg">
            {category}
          </span>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h4 className="font-semibold text-gray-900 text-[15px] leading-tight line-clamp-2 mb-2 group-hover:text-[#059669] transition">
          {post.title}
        </h4>

        {/* Author & Stats Row */}
        <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-[#4F46E5] text-[10px] overflow-hidden shrink-0">
              {post.author?.avatar ? (
                <img src={post.author.avatar} alt="Author" className="w-full h-full object-cover" />
              ) : (
                `${post.author?.first_name?.[0] || 'A'}${post.author?.last_name?.[0] || 'U'}`
              )}
            </div>
            <div className="flex flex-col justify-center min-w-0">
              <span className="text-[12px] font-bold text-gray-800 leading-tight truncate">
                {post.author?.first_name} {post.author?.last_name}
              </span>
              <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                {new Date(post.publishedAt || post.createdOn).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-[10px] text-gray-400 font-bold shrink-0">
            <span className="flex items-center gap-1"><Eye size={12} /> {fmtNum(post.viewCount)}</span>
            <span className="flex items-center gap-1"><Heart size={12} /> {fmtNum(post.likeCount)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Trending Sidebar ─────────────────────────────────────────────────────────

// ── Trending Sidebar ─────────────────────────────────────────────────────────
function TrendingRankings({ posts }: { posts: Post[] }) {
  const navigate = useNavigate();
  return (
    <div className="sticky top-24">
      <div className="flex items-center gap-2.5 mb-6 h-7">
        <div className="w-6 h-6 rounded-full bg-[#059669]/10 text-[#059669] flex items-center justify-center">
          <Trophy size={14} />
        </div>
        <h3 className="font-semibold text-gray-900 text-[16px]">Trending Rankings</h3>
      </div>

      <div className="space-y-3">
        {posts.map((p) => {
          const initials = p.author
            ? `${p.author.first_name?.[0] ?? ''}${p.author.last_name?.[0] ?? ''}`.toUpperCase()
            : 'AU';
          return (
            <div
              key={p.id}
              className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 cursor-pointer group"
              onClick={() => navigate(`/resources/rankings/${p.slug}`)}
            >
              <h4 className="text-[13px] font-semibold text-gray-800 line-clamp-2 leading-tight group-hover:text-[#059669] transition mb-2">
                {p.title}
              </h4>
              {p.postTerms?.length > 0 && (
                <div className="mb-3">
                  <span className="px-2 py-0.5 bg-gray-50 text-gray-500 text-[9px] font-bold rounded uppercase tracking-wider">
                    {p.postTerms[0]?.term?.name}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center text-[10px] font-bold">
                    {initials}
                  </div>
                  <span className="text-[11px] text-gray-500 font-medium">
                    {p.author?.first_name || 'Author'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[10px] text-gray-400 font-bold">
                  <span className="flex items-center gap-1"><Eye size={11} /> {fmtNum(p.viewCount)}</span>
                  <span className="flex items-center gap-1"><Heart size={11} /> {fmtNum(p.likeCount)}</span>
                </div>
              </div>
            </div>
          );
        })}

        {posts.length === 0 && (
          <p className="text-[12px] text-gray-400 text-center py-4 italic">No trending rankings yet.</p>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AuthorRankingsPage() {
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [myRankings, setMyRankings] = useState<Post[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myPage, setMyPage] = useState(1);

  const [community, setCommunity] = useState<Post[]>([]);
  const [communityTotal, setCommunityTotal] = useState(0);
  const [communityPage, setCommunityPage] = useState(1);

  const [trending, setTrending] = useState<Post[]>([]);

  const [loadingMy, setLoadingMy] = useState(true);
  const [loadingComm, setLoadingComm] = useState(true);

  const [search, _setSearch] = useState('');
  const [statusFilter, _setStatusFilter] = useState('');
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Post | null>(null);

  const LIMIT = 6;

  const loadMy = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setLoadingMy(true);
    try {
      const res = await fetchAuthorPosts(
        { page: myPage, limit: LIMIT, postType: 'ranking', search: search || undefined, status: statusFilter as any || undefined },
        token,
      );
      const filtered = (res.data ?? []).filter((p: any) => p.postType === 'ranking');
      setMyRankings(filtered);
      setMyTotal(res.total ?? 0);
    } catch { /* */ }
    setLoadingMy(false);
  }, [getToken, myPage, search, statusFilter]);

  const loadCommunity = useCallback(async () => {
    setLoadingComm(true);
    try {
      const [commRes, trendRes] = await Promise.all([
        fetchPublicRankings({ page: communityPage, limit: LIMIT }),
        fetchPublicRankings({ page: 1, limit: 5, sortBy: 'trending' }),
      ]);
      const filtered = (commRes.data ?? []).filter((p: any) => p.postType === 'ranking');
      setCommunity(filtered);
      setCommunityTotal(commRes.total ?? 0);
      setTrending(trendRes.data ?? []);
    } catch { /* */ }
    setLoadingComm(false);
  }, [communityPage]);

  useEffect(() => { loadMy(); }, [loadMy]);
  useEffect(() => { loadCommunity(); }, [loadCommunity]);

  const handleDelete = async (post: Post) => {
    const token = await getToken();
    if (!token) return;
    try { await deletePost(post.id, token); setDeleteConfirm(null); loadMy(); } catch { /* */ }
  };

  const myTotalPages = Math.ceil(myTotal / LIMIT);
  const commTotalPages = Math.ceil(communityTotal / LIMIT);

  return (
    <div className="min-h-screen bg-[#FDFCF7]">
      <AuthorNavbar />

      <main className="max-w-[1400px] mx-auto px-6 lg:px-8 py-8 lg:py-10">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Your Published Ranking</h1>
            <p className="text-gray-500 text-sm mt-1">All your published articles, organized and easy to access.</p>
          </div>
          <Link
            to="/author/resources/rankings/new"
            className="inline-flex items-center gap-2 bg-[#059669] text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-[#047857] transition shadow-sm"
          >
            <Pencil size={18} /> Write New One
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 mb-16">
          {/* Main List (70%) */}
          <div className="lg:w-[70%] space-y-8">
            <section>
              <h2 className="font-semibold text-gray-900 text-xl tracking-tight mb-6">My Rankings</h2>

              {loadingMy ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl h-36 animate-pulse border border-gray-100" />
                  ))}
                </div>
              ) : myRankings.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-gray-100 p-16 text-center">
                  <p className="font-semibold text-gray-800 text-lg">No rankings yet</p>
                  <button onClick={() => navigate('/author/resources/rankings/new')} className="text-[#059669] font-semibold text-sm mt-2 hover:underline">
                    Create your first ranking →
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {myRankings.map((post) => (
                    <RankingCard
                      key={post.id}
                      post={post}
                      isOwn
                      showMenu={openMenu === post.id}
                      onToggleMenu={() => setOpenMenu(openMenu === post.id ? null : post.id)}
                      onDelete={(p) => { setDeleteConfirm(p); setOpenMenu(null); }}
                    />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {myTotalPages > 1 && (
                <div className="flex items-center justify-between mt-8 text-sm text-gray-500 px-2 font-medium">
                  <span>Showing {(myPage - 1) * LIMIT + 1}–{Math.min(myPage * LIMIT, myTotal)} of {myTotal}</span>
                  <div className="flex gap-2">
                    <button
                      disabled={myPage === 1}
                      onClick={() => setMyPage((p) => p - 1)}
                      className="px-4 py-2 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition font-bold"
                    >
                      Previous
                    </button>
                    <button
                      disabled={myPage >= myTotalPages}
                      onClick={() => setMyPage((p) => p + 1)}
                      className="px-4 py-2 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition font-bold"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Community Rankings Section */}
            <section className="pt-8">
              <h2 className="font-semibold text-gray-900 text-xl tracking-tight mb-8">Community Rankings</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
                {loadingComm ? (
                  [...Array(6)].map((_, i) => (
                    <div key={i} className="bg-white rounded-[20px] h-[320px] animate-pulse border border-gray-100" />
                  ))
                ) : community.map(post => (
                  <CommunityRankingCard key={post.id} post={post} />
                ))}

                {commTotalPages > 1 && (
                  <div className="flex items-center justify-between mt-8 text-sm text-gray-500 px-2 font-medium col-span-full">
                    <span>Showing {(communityPage - 1) * LIMIT + 1}–{Math.min(communityPage * LIMIT, communityTotal)} of {communityTotal}</span>
                    <div className="flex gap-2">
                      <button disabled={communityPage === 1} onClick={() => setCommunityPage((p) => p - 1)}
                        className="px-4 py-2 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition font-bold">
                        Previous
                      </button>
                      <button disabled={communityPage >= commTotalPages} onClick={() => setCommunityPage((p) => p + 1)}
                        className="px-4 py-2 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition font-bold">
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Sidebar (30%) */}
          <div className="lg:w-[30%]">
            <TrendingRankings posts={trending} />
          </div>
        </div>
      </main>

      {/* Delete Modal */}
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
            <h3 className="font-black text-gray-900 text-2xl mb-2">Delete Ranking?</h3>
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