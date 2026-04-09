import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchAuthorInterviews, deleteInterview } from '../../services/authorService';
import { fetchPublicInterviews } from '../../services/resourceService';
import type { Post } from '../../services/resourceService';
import {
  MoreVertical, Eye, Heart,
  Trash2, ChevronLeft, ChevronRight, Pencil, BookOpen, Clock, MessageSquare
} from 'lucide-react';
import { formatUtcToLocal } from '../../../../lib/dateTime';

const DEFAULT_IMAGE = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773031224/Frame_4577_1_1_hwot7d.png';
const LIMIT = 10;
const LIMIT_COMM = 6;

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

// ── Interview Card (Horizontal) ──────────────────────────────────────────────
function InterviewCard({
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

  return (
    <div
      onClick={() => navigate(`/author/resources/interviews/edit/${post.id}`)}
      className="bg-white rounded-[16px] shadow-sm border border-gray-100 overflow-hidden flex flex-col sm:flex-row hover:shadow-lg transition-all duration-300 group cursor-pointer"
    >
      <div className="w-full sm:w-[180px] h-[120px] flex-shrink-0 bg-gray-50 overflow-hidden m-4 sm:mr-0 rounded-[10px] flex items-center justify-center">
        <img
          src={post.thumbnailUrl || DEFAULT_IMAGE}
          alt={post.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      <div className="flex-1 p-4 sm:p-5 flex flex-col min-w-0 relative">
        <div className="flex items-start justify-between gap-2 mb-1">
          <span className="px-2.5 py-0.5 bg-green-50 text-[#059669] text-[10px] font-bold rounded-full uppercase tracking-wide">
            {post.status}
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
          <p className="text-[13px] text-gray-500 line-clamp-2 leading-relaxed mb-2">
            {post.excerpt || 'Common system design questions for senior roles'}
          </p>
          <div className="flex flex-wrap gap-2">
            {post.postTerms?.slice(0, 2).map((pt) => (
              <span key={pt.term?.id} className="px-2.5 py-0.5 border border-gray-200 text-gray-600 text-[10px] font-bold rounded-full">
                {pt.term?.name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 mt-3 text-[12px] text-gray-400 font-medium whitespace-nowrap overflow-hidden">
          <span className="flex items-center gap-1.5"><Heart size={14} className="text-gray-300" /> {fmtNum(post.likeCount)}</span>
          <span className="flex items-center gap-1.5"><MessageSquare size={14} className="text-gray-300" /> {fmtNum(post.commentCount)}</span>
          <span className="flex items-center gap-1.5"><Clock size={14} className="text-gray-300" /> {post.readTimeMinutes ?? 10} mins read</span>
        </div>
      </div>
    </div>
  );
}

// ── Community Interview Card (Vertical) ───────────────────────────────────────
function CommunityInterviewCard({ post }: { post: Post }) {
  const navigate = useNavigate();
  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : 'AU';

  return (
    <div
      onClick={() => navigate(`/resources/interviews/${post.slug}`)}
      className="bg-white rounded-[24px] border border-gray-100 overflow-hidden hover:shadow-xl transition-all duration-500 group cursor-pointer flex flex-col h-full"
    >
      <div className="aspect-[16/10] overflow-hidden bg-gray-50 relative">
        <img
          src={post.thumbnailUrl || DEFAULT_IMAGE}
          alt={post.title}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-xs font-bold">
              {initials}
            </div>
            <span className="text-sm font-semibold text-gray-700">
              {post.author?.first_name || 'Author'}
            </span>
          </div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
            {formatUtcToLocal(post.publishedAt || post.createdOn, { format: 'MMM YYYY', fallback: '' })}
          </span>
        </div>

        <h3 className="font-bold text-gray-900 text-lg leading-tight mb-3 group-hover:text-[#059669] transition line-clamp-2">
          {post.title}
        </h3>

        <div className="mt-auto pt-4 flex items-center justify-between border-t border-gray-50 text-[12px] text-gray-400 font-bold">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5"><Heart size={14} /> {fmtNum(post.likeCount)}</span>
            <span className="flex items-center gap-1.5"><MessageSquare size={14} /> {fmtNum(post.commentCount)}</span>
          </div>
          <span className="flex items-center gap-1.5"><Clock size={14} /> {post.readTimeMinutes ?? 5} min</span>
        </div>
      </div>
    </div>
  );
}

// ── Trending Sidebar ─────────────────────────────────────────────────────────
function TrendingGuides({ posts }: { posts: Post[] }) {
  const navigate = useNavigate();
  return (
    <div className="sticky top-24">
      <div className="flex items-center gap-2.5 mb-6 h-7">
        <div className="w-6 h-6 rounded-full bg-[#059669]/10 text-[#059669] flex items-center justify-center">
          <Eye size={14} />
        </div>
        <h3 className="font-semibold text-gray-900 text-[16px]">Trending This Week</h3>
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
              onClick={() => navigate(`/resources/interviews/${p.slug}`)}
            >
              <h4 className="text-[13px] font-semibold text-gray-800 line-clamp-2 leading-tight group-hover:text-[#059669] transition mb-2">
                {p.title}
              </h4>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {p.postTerms?.slice(0, 2).map((pt) => (
                  <span key={pt.term?.slug} className="px-2 py-0.5 border border-gray-100 text-gray-400 text-[9px] font-bold rounded-full uppercase">
                    {pt.term?.name}
                  </span>
                ))}
              </div>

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
          <p className="text-[12px] text-gray-400 text-center py-4 italic">No trending guides yet.</p>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────
export default function AuthorInterviewsPage() {
  const menuRef = useRef<HTMLDivElement>(null);
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [myGuides, setMyGuides] = useState<Post[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myPage, setMyPage] = useState(1);
  const [loadingMy, setLoadingMy] = useState(true);

  const [community, setCommunity] = useState<Post[]>([]);
  const [commTotal, setCommTotal] = useState(0);
  const [commPage, setCommPage] = useState(1);
  const [loadingComm, setLoadingComm] = useState(true);

  const [trending, setTrending] = useState<Post[]>([]);
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Post | null>(null);

  const loadMy = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setLoadingMy(true);
    try {
      const res = await fetchAuthorInterviews({ page: myPage, limit: LIMIT }, token);
      setMyGuides(res.data ?? []);
      setMyTotal(res.total ?? 0);
    } catch { /* */ }
    setLoadingMy(false);
  }, [getToken, myPage]);

  const loadCommunity = useCallback(async () => {
    setLoadingComm(true);
    try {
      const [trendRes, commRes] = await Promise.all([
        fetchPublicInterviews({ page: 1, limit: 5, sortBy: 'trending' }),
        fetchPublicInterviews({ page: commPage, limit: LIMIT_COMM })
      ]);
      setTrending(trendRes.data ?? []);
      setCommunity(commRes.data ?? []);
      setCommTotal(commRes.total ?? 0);
    } catch { /* */ }
    setLoadingComm(false);
  }, [commPage]);

  useEffect(() => { loadMy(); }, [loadMy]);
  useEffect(() => { loadCommunity(); }, [loadCommunity]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleDelete = async (post: Post) => {
    const token = await getToken();
    if (!token) return;
    try {
      await deleteInterview(post.id, token);
      setDeleteConfirm(null);
      loadMy();
    } catch { /* */ }
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 lg:py-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <h1 className="text-4xl font-bold text-[#1F2937] tracking-tight leading-tight mb-4">
              My Interview Prep Guides
            </h1>
            <p className="text-gray-500 font-medium text-[16px] leading-relaxed">
              All your published articles, organized and easy to access.
            </p>
          </div>
          <button
            onClick={() => navigate('/author/resources/interviews/new')}
            className="inline-flex items-center gap-2.5 bg-[#059669] text-white px-7 py-3.5 rounded-xl font-bold text-[15px] hover:bg-[#047857] transition-all shadow-lg shadow-emerald-900/10 active:scale-95 whitespace-nowrap"
          >
            Write New One
            <Pencil size={18} />
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main List (70%) */}
          <div className="lg:w-[70%] space-y-8">
            <section>
              <div className="flex items-center justify-between mb-8">
                <h2 className="font-semibold text-gray-900 text-xl tracking-tight">
                  My Published
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    disabled={myPage === 1}
                    onClick={() => setMyPage(p => p - 1)}
                    className="p-2 rounded-lg border border-gray-100 text-gray-400 hover:text-gray-600 disabled:opacity-30 transition"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    disabled={myPage * LIMIT >= myTotal}
                    onClick={() => setMyPage(p => p + 1)}
                    className="p-2 rounded-lg border border-gray-100 text-gray-400 hover:text-gray-600 disabled:opacity-30 transition"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>

              {loadingMy ? (
                <div className="space-y-6">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl h-36 animate-pulse border border-gray-100 shadow-sm" />
                  ))}
                </div>
              ) : myGuides.length === 0 ? (
                <div className="bg-white rounded-3xl border-2 border-dashed border-gray-100 p-24 text-center">
                  <div className="w-20 h-20 rounded-3xl bg-emerald-50 flex items-center justify-center mx-auto mb-8 text-emerald-300">
                    <BookOpen size={40} />
                  </div>
                  <p className="font-bold text-gray-900 text-2xl mb-2">No guides published yet</p>
                  <p className="text-gray-500 text-base max-w-sm mx-auto leading-relaxed">
                    Start sharing your knowledge by creating your first interview preparation guide.
                  </p>
                  <button
                    onClick={() => navigate('/author/resources/interviews/new')}
                    className="mt-6 inline-flex items-center gap-2 text-[#059669] font-bold text-lg hover:underline"
                  >
                    Create Guide Now →
                  </button>
                </div>
              ) : (
                <div className="space-y-4" ref={menuRef}>
                  {myGuides.map((post) => (
                    <InterviewCard
                      key={post.id}
                      post={post}
                      showMenu={openMenu === post.id}
                      onToggleMenu={() => setOpenMenu(openMenu === post.id ? null : post.id)}
                      onDelete={(p) => { setDeleteConfirm(p); setOpenMenu(null); }}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sidebar (30%) */}
          <div className="lg:w-[30%]">
            <TrendingGuides posts={trending} />
          </div>
        </div>

        {/* Community Section */}
        <div className="mt-24 border-t border-gray-100 pt-20">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 tracking-tight mb-2">Community Preparation Guides</h2>
              <p className="text-gray-500 font-medium">Top interview preparation paths from around the community.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                disabled={commPage === 1}
                onClick={() => setCommPage(p => p - 1)}
                className="w-12 h-12 flex items-center justify-center rounded-2xl border border-gray-100 text-gray-400 hover:text-[#059669] hover:bg-emerald-50 disabled:opacity-20 transition-all duration-300"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                disabled={commPage * LIMIT_COMM >= commTotal}
                onClick={() => setCommPage(p => p + 1)}
                className="w-12 h-12 flex items-center justify-center rounded-2xl border border-gray-100 text-gray-400 hover:text-[#059669] hover:bg-emerald-50 disabled:opacity-20 transition-all duration-300"
              >
                <ChevronRight size={22} />
              </button>
            </div>
          </div>

          {loadingComm ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-[24px] aspect-[4/5] animate-pulse border border-gray-100" />
              ))}
            </div>
          ) : community.length === 0 ? (
            <p className="text-center text-gray-400 py-12 italic">No community guides available yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {community.map((post) => (
                <CommunityInterviewCard key={post.id} post={post} />
              ))}
            </div>
          )}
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
            <h3 className="font-black text-gray-900 text-2xl mb-2">Delete Guide?</h3>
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
