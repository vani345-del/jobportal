import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublicRankings } from '../services/resourceService';
import type { Post } from '../services/resourceService';
import {
  Search, Eye, Trophy, Star,
  ArrowUpRight, ChevronLeft, ChevronRight, FileText, TrendingUp
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

function fmtNum(n: number | undefined | null) {
  const val = n ?? 0;
  if (val >= 1_000_000) return (val / 1_000_000).toFixed(1) + 'M';
  if (val >= 1_000) return (val / 1_000).toFixed(1) + 'k';
  return String(val);
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function RankingGridCard({ post }: { post: Post }) {
  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : 'CP';
  return (
    <Link to={`/resources/rankings/${post.slug}`} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow group flex flex-col h-full">
      <div className="relative h-44 bg-linear-to-br from-[#ECFDF5] to-[#D1FAE5] shrink-0 overflow-hidden">
        {post.thumbnailUrl ? (
          <img src={post.thumbnailUrl} alt={post.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Trophy size={40} className="text-panda-green opacity-30" />
          </div>
        )}
        {post.year && (
          <span className="absolute top-3 left-3 bg-panda-green text-white text-[10px] font-bold px-2 py-0.5 rounded-full ring-2 ring-white/20">
            {post.year}
          </span>
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="mb-2">
          <span className="font-bold text-gray-900 text-sm leading-snug line-clamp-2 hover:text-panda-green transition mb-1.5">
            {post.title}
          </span>
          {post.excerpt && (
            <p className="text-xs text-gray-500 line-clamp-2 mb-3 leading-relaxed">{post.excerpt}</p>
          )}
        </div>
        <div className="flex items-center justify-between mt-auto pt-2.5 border-t border-gray-50 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {post.author?.avatar ? (
              <img src={post.author.avatar} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-panda-green text-white text-[9px] font-bold flex items-center justify-center shrink-0">{initials}</div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-gray-700 truncate">{post.author ? `${post.author.first_name} ${post.author.last_name}` : 'CareerPanda'}</p>
              <p className="text-[10px] text-gray-400">{fmtDate(post.publishedAt ?? post.createdOn)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-gray-400 shrink-0">
            <span className="flex items-center gap-0.5"><Eye size={10} />{fmtNum(post.viewCount)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function FeaturedCard({ post, size = 'large' }: { post: Post; size?: 'large' | 'small' }) {
  return (
    <Link to={`/resources/rankings/${post.slug}`} className="relative rounded-2xl overflow-hidden block group h-full">
      {post.thumbnailUrl ? (
        <img src={post.thumbnailUrl} alt={post.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-panda-green to-emerald-400" />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-transparent" />
      <span className="absolute top-3 left-3 bg-panda-green text-white text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/20">Featured</span>
      <span className="absolute top-3 right-3 w-8 h-8 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition duration-300">
        <ArrowUpRight size={16} />
      </span>
      <div className="absolute bottom-0 left-0 right-0 p-5">
        <div className="flex items-center gap-2 mb-2">
          {post.year && <span className="text-[10px] bg-white/30 text-white px-2 py-0.5 rounded-full backdrop-blur-sm border border-white/10">{post.year}</span>}
        </div>
        <h3 className={`font-bold text-white leading-tight ${size === 'large' ? 'text-xl md:text-2xl line-clamp-2' : 'text-base line-clamp-2'}`}>{post.title}</h3>
        {size === 'large' && post.author && (
          <div className="flex items-center gap-2 mt-3">
            <div className="w-7 h-7 rounded-full bg-white/30 text-white text-[10px] font-bold flex items-center justify-center shrink-0 border border-white/20">
              {post.author.first_name?.[0]}{post.author.last_name?.[0]}
            </div>
            <span className="text-xs text-white/90 font-medium">{post.author.first_name} {post.author.last_name}</span>
            <span className="text-[10px] text-white/60">· {fmtDate(post.publishedAt ?? post.createdOn)}</span>
          </div>
        )}
      </div>
    </Link>
  );
}

function FreshRankingsSidebar({ posts }: { posts: Post[] }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] flex items-center justify-center shrink-0">
          <Trophy size={14} className="text-panda-green" />
        </div>
        <h3 className="font-bold text-gray-800 text-sm">Fresh Rankings</h3>
      </div>
      <div className="space-y-4">
        {posts.map((p) => (
          <Link key={p.id} to={`/resources/rankings/${p.slug}`} className="flex gap-3 group items-center">
            {p.thumbnailUrl ? (
              <img src={p.thumbnailUrl} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-[#F9FAFB] flex items-center justify-center shrink-0 border border-gray-50">
                <Trophy size={16} className="text-panda-green opacity-30" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-800 group-hover:text-panda-green line-clamp-2 leading-snug transition">{p.title}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{fmtDate(p.publishedAt ?? p.createdOn)}</p>
            </div>
          </Link>
        ))}
        {posts.length === 0 && <p className="text-xs text-gray-400 text-center py-3">No rankings available.</p>}
      </div>
    </div>
  );
}

function TopEditorChoices({ posts }: { posts: Post[] }) {
  const colors = ['bg-indigo-500', 'bg-teal-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500'];
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
          <Star size={14} className="text-amber-500" />
        </div>
        <h3 className="font-bold text-gray-800 text-sm">Editor's Choice</h3>
      </div>
      <div className="space-y-4">
        {posts.map((p, i) => {
          const initials = p.author ? `${p.author.first_name?.[0] ?? ''}${p.author.last_name?.[0] ?? ''}`.toUpperCase() : 'AU';
          return (
            <div key={p.id} className="pb-4 border-b border-gray-50 last:border-0 last:pb-0">
              {p.author && (
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-7 h-7 rounded-full ${colors[i % colors.length]} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}>
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-gray-800 truncate">{p.author.first_name} {p.author.last_name}</p>
                  </div>
                  <div className="flex items-center gap-0.5 text-[10px] text-gray-400 shrink-0">
                    <Eye size={10} />{fmtNum(p.viewCount)}
                  </div>
                </div>
              )}
              <Link to={`/resources/rankings/${p.slug}`} className="text-xs text-gray-700 hover:text-panda-green hover:underline transition-all line-clamp-2 leading-snug font-semibold block">
                {p.title}
              </Link>
            </div>
          );
        })}
        {posts.length === 0 && <p className="text-xs text-gray-400 text-center py-3">No articles yet.</p>}
      </div>
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const pages: number[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push(-1);
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push(-2);
    pages.push(totalPages);
  }
  return (
    <div className="flex items-center justify-center gap-1.5 mt-10">
      <button onClick={() => onChange(page - 1)} disabled={page === 1} className="w-10 h-10 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-panda-green hover:text-white disabled:opacity-40 transition-all shadow-sm">
        <ChevronLeft size={18} />
      </button>
      {pages.map((p, i) =>
        p < 0 ? (
          <span key={`e${i}`} className="w-10 h-10 flex items-center justify-center text-gray-400 text-sm">…</span>
        ) : (
          <button key={p} onClick={() => onChange(p)} className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${p === page ? 'bg-panda-green text-white shadow-md' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 shadow-sm'}`}>
            {p}
          </button>
        )
      )}
      <button onClick={() => onChange(page + 1)} disabled={page >= totalPages} className="w-10 h-10 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-panda-green hover:text-white disabled:opacity-40 transition-all shadow-sm">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

export default function RankingListPage() {
  const [rankings, setRankings] = useState<Post[]>([]);
  const [featured, setFeatured] = useState<Post[]>([]);
  const [fresh, setFresh] = useState<Post[]>([]);
  const [topChoices, setTopChoices] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeYear, setActiveYear] = useState('All');

  const LIMIT = 9;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mainRes, sideRes] = await Promise.all([
        fetchPublicRankings({ page, limit: LIMIT, search: search || undefined }),
        fetchPublicRankings({ page: 1, limit: 12 })
      ]);

      setRankings(mainRes.data ?? []);
      setTotal(mainRes.total ?? 0);

      const sideData = sideRes.data ?? [];
      setFeatured(sideData.slice(0, 3));
      setFresh(sideData.slice(0, 5));
      setTopChoices([...sideData].sort((a, b) => b.viewCount - a.viewCount).slice(0, 5));
    } catch { /* no-op */ }
    setLoading(false);
  }, [page, search]);

  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => { loadData(); }, [loadData]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-360 mx-auto px-4 sm:px-8 lg:px-12 pt-28 pb-10">
        {/* Page Title & Intro */}
        <div className="mb-10 lg:mb-12">
          <div className="inline-flex items-center gap-2 bg-[#ECFDF5] text-panda-green px-4 py-1.5 rounded-full text-xs font-bold mb-4 shadow-sm border border-panda-green/10">
            <Trophy size={14} /> Official Company Rankings
          </div>
          <h1 className="text-3xl lg:text-5xl font-black text-gray-900 leading-[1.1] tracking-tight">
            Top Company Rankings to<br />
            <span className="text-panda-green">Find Your Next Dream Role!</span>
          </h1>
          <p className="text-gray-500 text-base mt-4 max-w-2xl leading-relaxed">
            Discover curated company lists, industry comparisons, and career success scores to help you make informed decisions about your future.
          </p>
        </div>

        {/* Featured Section */}
        {loading ? (
          <div className="mb-12 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-100">
            <div className="bg-white rounded-2xl animate-pulse min-h-75" />
            <div className="grid grid-rows-2 gap-6">
              <div className="bg-white rounded-2xl animate-pulse" />
              <div className="bg-white rounded-2xl animate-pulse" />
            </div>
          </div>
        ) : featured.length > 0 && (
          <div className="mb-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-100">
              <div className="min-h-75 lg:min-h-full">
                <FeaturedCard post={featured[0]} size="large" />
              </div>
              <div className="grid grid-rows-2 gap-6 min-h-100">
                {featured[1] ? <FeaturedCard post={featured[1]} size="small" /> : <div className="bg-gray-100 rounded-3xl" />}
                {featured[2] ? <FeaturedCard post={featured[2]} size="small" /> : <div className="bg-gray-100 rounded-3xl" />}
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-4 mb-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex gap-2.5 overflow-x-auto scrollbar-hide w-full md:w-auto">
            {['All', '2025', '2024', '2023'].map((y) => (
              <button
                key={y}
                onClick={() => setActiveYear(y)}
                className={`px-5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${activeYear === y ? 'bg-panda-green text-white shadow-md' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'}`}
              >
                {y === 'All' ? 'All Rankings' : y}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-87.5">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies or rankings..."
              className="w-full pl-12 pr-5 py-3 border border-gray-100 bg-[#F9FAFB] rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green transition-all"
            />
          </div>
        </div>

        {/* Main Content & Sidebar */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-10">
          <div>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl h-90 animate-pulse shadow-sm" />
                ))}
              </div>
            ) : rankings.length === 0 ? (
              <div className="bg-white rounded-3xl p-20 text-center border border-gray-100 shadow-sm">
                <FileText size={56} className="mx-auto mb-6 text-gray-100" />
                <p className="font-black text-gray-800 text-2xl">No rankings found</p>
                <p className="text-gray-400 mt-2">Try adjusting your search terms or filters.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {rankings.map((post) => (
                    <RankingGridCard key={post.id} post={post} />
                  ))}
                </div>
                <Pagination page={page} totalPages={totalPages} onChange={setPage} />
              </>
            )}
          </div>

          <aside className="space-y-8">
            <div className="bg-panda-green rounded-3xl p-6 text-white shadow-lg overflow-hidden relative group">
              <div className="absolute -right-8 -bottom-8 opacity-10 group-hover:scale-110 transition-transform duration-500">
                <Trophy size={160} />
              </div>
              <TrendingUp className="mb-4" size={28} />
              <h3 className="text-xl font-black mb-2 leading-tight">Trending Career Paths</h3>
              <p className="text-emerald-50 text-sm mb-6 font-medium">Get exclusive insights into the fastest growing industries and companies.</p>
              <button className="w-full py-3 bg-white text-panda-green font-black rounded-xl text-sm hover:bg-emerald-50 transition-colors shadow-sm">Explore Trends</button>
            </div>

            <FreshRankingsSidebar posts={fresh} />
            <TopEditorChoices posts={topChoices} />
          </aside>
        </div>
      </div>
    </div>
  );
}
