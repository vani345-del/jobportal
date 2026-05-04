import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchAuthorPosts, deletePost } from '../../services/authorService';
import { fetchPublicArticles } from '../../services/resourceService';
import type { Post } from '../../services/resourceService';
import {
  MoreVertical, Eye, Heart, Clock,
  Trash2,
  Pencil,
  MessageCircle
} from 'lucide-react';
import { formatUtcToLocal } from '../../../../lib/dateTime';

const DEFAULT_IMAGE = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773031224/Frame_4577_1_1_hwot7d.png';

// -- helpers ----------------------------------------------------------------
function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function getModerationBadge(post: Post) {
  const reviewStatus = String(post.reviewStatus || 'none').toLowerCase();
  if (reviewStatus === 'in_review') {
    return { label: 'In Review', className: 'bg-amber-50 text-amber-700' };
  }
  if (reviewStatus === 'rejected') {
    return { label: 'Rejected', className: 'bg-rose-50 text-rose-700' };
  }
  if (reviewStatus === 'approved') {
    return { label: 'Approved', className: 'bg-emerald-50 text-emerald-700' };
  }

  return {
    label: String(post.status || 'draft'),
    className: 'bg-slate-100 text-slate-600',
  };
}

// -- Article Card (Horizontal) ----------------------------------------------
function ArticleCard({
  post,
  onDelete,
  showMenu,
  onToggleMenu,
}: {
  post: Post;
  onDelete?: (p: Post) => void;
  showMenu?: boolean;
  onToggleMenu?: () => void;
}) {
  const navigate = useNavigate();
  const badge = getModerationBadge(post);

  return (
    <div
      onClick={() => navigate(`/author/resources/posts/edit/${post.id}`)}
      className="bg-white rounded-[16px] shadow-sm border border-gray-100 overflow-hidden flex flex-col sm:flex-row hover:shadow-lg transition-all duration-300 group cursor-pointer"
    >
      {/* Thumbnail */}
      <div className="w-full sm:w-[180px] h-[120px] flex-shrink-0 bg-gray-50 overflow-hidden m-4 sm:mr-0 rounded-[10px] flex items-center justify-center">
        <img
          src={post.thumbnailUrl || DEFAULT_IMAGE}
          alt={post.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      {/* Content */}
      <div className="flex-1 p-4 sm:p-5 flex flex-col min-w-0 relative">
        <div className="flex items-start justify-between gap-2 mb-1">
          <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide ${badge.className}`}>
            {badge.label}
          </span>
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
          <p className="text-[13px] text-gray-500 line-clamp-3 leading-relaxed">
            {post.excerpt || 'Focusing on quality and strategic application is key to breaking into modern competitive careers...'}
          </p>
        </div>

        {/* Stats Row */}
        <div className="flex items-center gap-4 mt-3 text-[12px] text-gray-400 font-medium">
          <span className="flex items-center gap-1.5"><Heart size={14} className="text-gray-300" /> {fmtNum(post.likeCount)} Likes</span>
          <span className="flex items-center gap-1.5"><Eye size={14} className="text-gray-300" /> {fmtNum(post.viewCount)} Views</span>
          <span className="flex items-center gap-1.5"><Clock size={14} className="text-gray-300" /> {post.readTimeMinutes ?? 10} mins read</span>
        </div>
      </div>
    </div>
  );
}

// -- Community Grid Card ---------------------------------------------------
function CommunityGridCard({ post }: { post: Post }) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (post.slug) {
      navigate(`/resources/articles/${post.slug}`);
    }
  };

  return (
    <div
      onClick={handleClick}
      className="bg-white rounded-[20px] shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 group flex flex-col h-full cursor-pointer"
    >
      <div className="h-48 bg-gray-50 relative overflow-hidden shrink-0">
        <img
          src={post.thumbnailUrl || DEFAULT_IMAGE}
          alt={post.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
        />
        <div className="absolute top-3 left-3">
          <span className="px-3 py-1 bg-[#059669] text-white text-[10px] font-bold uppercase tracking-wider rounded-full shadow-lg">
            Technology
          </span>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h4 className="font-semibold text-gray-900 text-[15px] leading-tight line-clamp-2 mb-2 group-hover:text-[#059669] transition">
          {post.title}
        </h4>
        <div className="flex items-center gap-3 mt-auto pt-4 border-t border-gray-50">
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-[#4F46E5] text-[10px] overflow-hidden">
            {post.author?.avatar ? (
              <img src={post.author.avatar} alt="Author" className="w-full h-full object-cover" />
            ) : (
              `${post.author?.first_name?.[0] || 'A'}${post.author?.last_name?.[0] || 'U'}`
            )}
          </div>
          <div className="flex flex-col justify-center">
            <span className="text-[12px] font-bold text-gray-800 leading-tight">
              {post.author?.first_name} {post.author?.last_name}
            </span>
            <span className="text-[10px] text-gray-400 font-medium">
              {formatUtcToLocal(post.publishedAt || post.createdOn, { format: 'MMM D, YYYY', fallback: '' })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// -- Trending Sidebar ------------------------------------------------------
function TrendingArticles({ posts }: { posts: Post[] }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-center gap-2.5 mb-6">
        <div className="w-7 h-7 rounded-full bg-[#059669]/10 text-[#059669] flex items-center justify-center">
          <Eye size={14} />
        </div>
        <h3 className="font-semibold text-gray-900 text-[16px]">Trending This Week</h3>
      </div>

      <div className="space-y-3">
        {posts.map((p) => (
          <div key={p.id} className="group cursor-pointer bg-white p-3 rounded-xl border border-gray-100 hover:shadow-md transition-all duration-300">
            <h4 className="text-[13px] font-semibold text-gray-800 line-clamp-2 leading-tight group-hover:text-[#059669] transition mb-2">
              {p.title}
            </h4>
            <div className="flex items-center justify-between text-[11px] text-gray-500">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full bg-gray-100 overflow-hidden flex items-center justify-center text-[9px] font-bold text-gray-600">
                  {p.author?.avatar ? (
                    <img src={p.author.avatar} alt="Author" className="w-full h-full object-cover" />
                  ) : (
                    `${p.author?.first_name?.[0] || 'A'}${p.author?.last_name?.[0] || ''}`
                  )}
                </div>
                <span className="font-medium text-gray-600 truncate">{p.author?.first_name || 'Author'} {p.author?.last_name || ''}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-400">
                <span className="flex items-center gap-1 font-bold"><Heart size={11} className="text-red-400" /> {fmtNum(p.likeCount)}</span>
                <span className="flex items-center gap-1 font-bold"><MessageCircle size={11} /> {fmtNum(p.commentCount)}</span>
              </div>
            </div>
          </div>
        ))}

        {posts.length === 0 && (
          <p className="text-[12px] text-gray-400 text-center py-4 italic">No trending articles yet.</p>
        )}
      </div>
    </div>
  );
}

// -- Main Page -------------------------------------------------------------
export default function AuthorArticlesPage() {
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [myArticles, setMyArticles] = useState<Post[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myPage, setMyPage] = useState(1);

  const [community, setCommunity] = useState<Post[]>([]);
  const [trending, setTrending] = useState<Post[]>([]);

  const [loadingMy, setLoadingMy] = useState(true);
  const [loadingComm, setLoadingComm] = useState(true);

  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Post | null>(null);

  const LIMIT = 6;

  const loadMy = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setLoadingMy(true);
    try {
      const res = await fetchAuthorPosts({ page: myPage, limit: LIMIT, postType: 'article' }, token);
      const filtered = (res.data ?? []).filter((p: any) => p.postType === 'article');
      setMyArticles(filtered);
      setMyTotal(res.total ?? 0);
    } catch { /* */ }
    setLoadingMy(false);
  }, [getToken, myPage]);

  const loadCommunity = useCallback(async () => {
    setLoadingComm(true);
    try {
      const [commRes, trendRes] = await Promise.all([
        fetchPublicArticles({ page: 1, limit: 6 }),
        fetchPublicArticles({ page: 1, limit: 5, sortBy: 'trending' }),
      ]);
      setCommunity(commRes.data ?? []);
      setTrending(trendRes.data ?? []);
    } catch { /* */ }
    setLoadingComm(false);
  }, []);

  useEffect(() => { loadMy(); }, [loadMy]);
  useEffect(() => { loadCommunity(); }, [loadCommunity]);

  const handleDelete = async (post: Post) => {
    const token = await getToken();
    if (!token) return;
    try { await deletePost(post.id, token); setDeleteConfirm(null); loadMy(); } catch { /* */ }
  };

  const myTotalPages = Math.ceil(myTotal / LIMIT);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-[1400px] mx-auto px-6 lg:px-8 py-8 lg:py-10">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Your Published Articles</h1>
            <p className="text-gray-500 text-sm mt-1">All your published articles, organized and easy to access.</p>
          </div>
          <button
            onClick={() => navigate('/author/resources/posts/new')}
            className="inline-flex items-center gap-2 bg-[#059669] text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-[#047857] transition shadow-sm"
          >
            <Pencil size={18} /> Write New One
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 mb-10">
          {/* Main List (70%) */}
          <div className="lg:w-[70%] space-y-8">
            <section>
              <h2 className="font-semibold text-gray-900 text-xl tracking-tight mb-6">My Articles</h2>

              {loadingMy ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl h-36 animate-pulse border border-gray-100" />
                  ))}
                </div>
              ) : myArticles.length === 0 ? (
                <div className="bg-white rounded-2xl border-2 border-dashed border-gray-100 p-16 text-center">
                  <p className="font-semibold text-gray-800 text-lg">No articles yet</p>
                  <button onClick={() => navigate('/author/resources/posts/new')} className="text-[#059669] font-semibold text-sm mt-2 hover:underline">
                    Create your first post ?
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {myArticles.map((post) => (
                    <ArticleCard
                      key={post.id}
                      post={post}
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
                  <span>Showing {(myPage - 1) * LIMIT + 1}�{Math.min(myPage * LIMIT, myTotal)} of {myTotal}</span>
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

          </div>

          {/* Sidebar (30%) */}
          <div className="lg:w-[30%]">
            <TrendingArticles posts={trending.slice(0, 5)} />
          </div>
        </div>

        {/* Community Publish Section */}
        <section className="pt-2 pb-10">
          <h2 className="font-semibold text-gray-900 text-xl tracking-tight mb-8">Community Posts</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {loadingComm ? (
              [...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-[20px] h-[320px] animate-pulse border border-gray-100" />
              ))
            ) : community.slice(0, 3).map(post => (
              <CommunityGridCard key={post.id} post={post} />
            ))}
          </div>
        </section>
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
            <h3 className="font-black text-gray-900 text-2xl mb-2">Delete Article?</h3>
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
