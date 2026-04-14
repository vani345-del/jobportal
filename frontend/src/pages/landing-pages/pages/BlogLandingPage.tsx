import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublicArticles, fetchPublicTerms } from '../../resources/services/resourceService';
import type { Post } from '../../resources/services/resourceService';
import {
  Search, Eye, Heart, Clock, FileText, BookOpen, Star,
  ArrowUpRight, ChevronLeft, ChevronRight, ChevronDown,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import { formatUtcToLocal } from '../../../lib/dateTime';

function Breadcrumb() {
  return (
    <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
      <Link to="/" className="hover:text-panda-green transition">Home</Link>
      <span>&gt;</span>
      <Link to="/resources" className="hover:text-panda-green transition">Resources</Link>
      <span>&gt;</span>
      <span className="text-panda-green font-medium">Article</span>
    </nav>
  );
}

// Core fixed tabs — always visible
const CORE_TABS: { label: string; slug: string | null; sortBy?: 'trending' }[] = [
  { label: 'All', slug: null },
  { label: 'Jobs', slug: 'jobs-hiring' },
  { label: 'Trending Topics', slug: 'trending-topics' },
  { label: 'Career Guidance', slug: 'career-advice' },
  { label: 'Strategy', slug: 'strategy-growth' },
];
const CORE_SLUGS = new Set(CORE_TABS.map(t => t.slug).filter(Boolean));

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function fmtDate(d: string) {
  return formatUtcToLocal(d, { format: 'MMM D, YYYY, hh:mm A', fallback: '' });
}

function tagColor() {
  // New design: no BG, thin black border, black text
  return 'bg-transparent border border-black/10 text-black';
}

function ArticleGridCard({ post }: { post: Post }) {
  const terms = post.postTerms ?? [];
  const categoryTerms = Array.from(
    new Map(
      terms
        .filter((pt) => {
          const code = (pt.term as any)?.taxonomy?.code ?? (pt.term as any)?.taxonomyCode;
          return !code || code === 'category';
        })
        .map((pt) => [pt.term?.slug ?? pt.term?.id, pt.term])
    ).values()
  ).filter(Boolean) as Array<{ name?: string; slug?: string }>;

  const tagTerms = Array.from(
    new Map(
      terms
        .filter((pt) => {
          const code = (pt.term as any)?.taxonomy?.code ?? (pt.term as any)?.taxonomyCode;
          return code === 'tag';
        })
        .map((pt) => [pt.term?.slug ?? pt.term?.id, pt.term])
    ).values()
  ).filter(Boolean) as Array<{ name?: string; slug?: string }>;

  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : '?';
  return (
    <Link to={`/resources/articles/${post.slug}`} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow group flex flex-col h-full">
      <div className="relative h-44 bg-linear-to-br from-[#ECFDF5] to-[#D1FAE5] shrink-0 overflow-hidden">
        {post.thumbnailUrl ? (
          <img src={post.thumbnailUrl} alt={post.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <FileText size={40} className="text-panda-green opacity-30" />
          </div>
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
          <div className="flex gap-1.5 flex-wrap">
            {categoryTerms.length > 0 ? (
              categoryTerms.map((t) => (
                <span key={t.slug ?? t.name} className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-panda-green">
                  {t.name || 'Category'}
                </span>
              ))
            ) : (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500">Article</span>
            )}
          </div>
          {post.readTimeMinutes && (
            <span className="text-[10px] text-gray-400 flex items-center gap-0.5 whitespace-nowrap shrink-0">
              <Clock size={9} /> {post.readTimeMinutes} mins Read
            </span>
          )}
        </div>
        {tagTerms.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {tagTerms.map((t) => (
              <span key={t.slug ?? t.name} className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${tagColor()}`}>
                #{t.name || 'Tag'}
              </span>
            ))}
          </div>
        )}
        <span className="font-bold text-gray-900 text-sm leading-snug line-clamp-2 hover:text-panda-green transition mb-1.5">
          {post.title}
        </span>
        {post.excerpt && (
          <p className="text-xs text-gray-500 line-clamp-2 mb-3 leading-relaxed">{post.excerpt}</p>
        )}
        <div className="flex items-center justify-between mt-auto pt-2.5 border-t border-gray-50 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {post.author?.avatar ? (
              <img src={post.author.avatar} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-panda-green text-white text-[9px] font-bold flex items-center justify-center shrink-0">{initials}</div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-gray-700 truncate">{post.author ? `${post.author.first_name} ${post.author.last_name}` : 'CareerPanda'}</p>
              <p className="text-[10px] text-gray-400">{fmtDate(post.publishedAt ?? post.updatedOn)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-gray-400 shrink-0">
            <span className="flex items-center gap-0.5"><Eye size={10} />{fmtNum(post.viewCount)}</span>
            <span className="flex items-center gap-0.5"><Heart size={10} />{fmtNum(post.likeCount)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function FeaturedCard({ post, size = 'large' }: { post: Post; size?: 'large' | 'small' }) {
  return (
    <Link to={`/resources/articles/${post.slug}`} className="relative rounded-3xl overflow-hidden block group h-full shadow-lg">
      {post.thumbnailUrl ? (
        <img src={post.thumbnailUrl} alt={post.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-panda-green to-emerald-400" />
      )}

      {/* Glassy overlay for details */}
      <div className="absolute inset-x-3 bottom-3 p-4 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20">
        <div className="flex items-center justify-between mb-2">
          {post.postTerms.length > 0 && (
            <div className="flex gap-1.5 flex-wrap">
              {post.postTerms.slice(0, 1).map((pt) => (
                <span key={pt.term?.slug ?? pt.term?.id} className="text-[10px] bg-white text-black px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">{pt.term?.name}</span>
              ))}
            </div>
          )}
          {size === 'large' && (
            <span className="bg-white/90 text-black text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">Latest</span>
          )}
        </div>

        <div className="flex justify-between items-end gap-4">
          <div className="flex-1">
            <h3 className={`font-bold text-white leading-tight ${size === 'large' ? 'text-xl drop-shadow-sm' : 'text-sm'}`}>{post.title}</h3>
            {size === 'large' && post.author && (
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/10">
                <div className="w-7 h-7 rounded-full bg-white/20 text-white text-[10px] font-bold flex items-center justify-center shrink-0 border border-white/30">
                  {post.author.first_name?.[0]}{post.author.last_name?.[0]}
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-white leading-none">{post.author.first_name} {post.author.last_name}</span>
                  {post.publishedAt && <span className="text-[9px] text-white/70 mt-0.5">{fmtDate(post.publishedAt)}</span>}
                </div>
              </div>
            )}
          </div>
          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-black shadow-sm group-hover:bg-panda-green group-hover:text-white transition shrink-0">
            <ArrowUpRight size={16} />
          </div>
        </div>
      </div>
    </Link>
  );
}

function FreshArticlesSidebar({ posts }: { posts: Post[] }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-full bg-panda-green flex items-center justify-center shrink-0">
          <BookOpen size={13} className="text-white" />
        </div>
        <h3 className="font-bold text-gray-800 text-sm">Fresh Articles for Your Career</h3>
      </div>
      <div className="space-y-3">
        {posts.map((p) => (
          <Link key={p.id} to={`/resources/articles/${p.slug}`} className="flex gap-3 group items-start">
            {p.thumbnailUrl ? (
              <img src={p.thumbnailUrl} alt="" className="w-14 h-12 rounded-lg object-cover shrink-0" />
            ) : (
              <div className="w-14 h-12 rounded-lg bg-[#ECFDF5] flex items-center justify-center shrink-0">
                <FileText size={14} className="text-panda-green" />
              </div>
            )}
            <p className="text-xs font-medium text-gray-700 group-hover:text-panda-green line-clamp-2 leading-snug transition">{p.title}</p>
          </Link>
        ))}
        {posts.length === 0 && <p className="text-xs text-gray-400 text-center py-3">No articles yet.</p>}
      </div>
    </div>
  );
}

function TopEditorChoices({ posts }: { posts: Post[] }) {
  const colors = ['bg-indigo-500', 'bg-teal-500', 'bg-amber-500', 'bg-rose-500', 'bg-purple-500'];
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-full bg-amber-400 flex items-center justify-center shrink-0">
          <Star size={13} className="text-white" />
        </div>
        <h3 className="font-bold text-gray-800 text-sm">Top Editor's Choices</h3>
      </div>
      <div className="space-y-4">
        {posts.map((p, i) => {
          const initials = p.author ? `${p.author.first_name?.[0] ?? ''}${p.author.last_name?.[0] ?? ''}`.toUpperCase() : 'AU';
          return (
            <div key={p.id} className="pb-4 border-b border-gray-50 last:border-0 last:pb-0">
              {p.author && (
                <div className="flex items-center gap-2 mb-1.5">
                  <div className={`w-7 h-7 rounded-full ${colors[i % colors.length]} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}>
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-gray-800 truncate">{p.author.first_name} {p.author.last_name}</p>
                    {p.author.current_position && <p className="text-[10px] text-gray-400 truncate">{p.author.current_position}</p>}
                  </div>
                  <div className="ml-auto flex items-center gap-0.5 text-[10px] text-gray-400 shrink-0">
                    <Eye size={9} />{fmtNum(p.viewCount)}
                  </div>
                </div>
              )}
              <Link to={`/resources/articles/${p.slug}`} className="text-xs text-gray-700 hover:text-panda-green transition line-clamp-2 leading-snug font-medium">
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
    <div className="flex items-center justify-end gap-1.5 mt-8">
      <button onClick={() => onChange(page - 1)} disabled={page === 1} className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 transition">
        <ChevronLeft size={16} />
      </button>
      {pages.map((p, i) =>
        p < 0 ? (
          <span key={`e${i}`} className="w-9 h-9 flex items-center justify-center text-gray-400 text-sm">…</span>
        ) : (
          <button key={p} onClick={() => onChange(p)} className={`w-9 h-9 rounded-xl text-sm font-medium transition ${p === page ? 'bg-panda-green text-white shadow-sm' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            {p}
          </button>
        )
      )}
      <button onClick={() => onChange(page + 1)} disabled={page >= totalPages} className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 transition">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export default function ArticleListPage() {
  const [articles, setArticles] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [featured, setFeatured] = useState<Post[]>([]);
  const [fresh, setFresh] = useState<Post[]>([]);
  const [topChoices, setTopChoices] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [extraCategories, setExtraCategories] = useState<{ id: number; name: string; slug: string }[]>([]);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const moreDropdownRef = useRef<HTMLDivElement>(null);

  // Load extra (non-core) categories from DB
  useEffect(() => {
    fetchPublicTerms().then((terms) => {
      setExtraCategories(terms.filter(t => t.taxonomyCode === 'category' && !CORE_SLUGS.has(t.slug)));
    }).catch(() => { });
  }, []);

  // Close "More" dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (moreDropdownRef.current && !moreDropdownRef.current.contains(e.target as Node)) {
        setMoreDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Resolve active tab definition (could be core or extra)
  const activeTabDef = useMemo(() => {
    const coreMatch = CORE_TABS.find(t => t.label === activeTab);
    if (coreMatch) return coreMatch;
    const extraMatch = extraCategories.find(c => c.name === activeTab);
    if (extraMatch) return { label: extraMatch.name, slug: extraMatch.slug };
    return CORE_TABS[0];
  }, [activeTab, extraCategories]);

  // Is the active tab one of the extra categories?
  const activeIsExtra = !CORE_TABS.some(t => t.label === activeTab) && extraCategories.some(c => c.name === activeTab);

  const LIMIT = 9;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const tab = activeTabDef;
      const [mainRes, sideRes] = await Promise.all([
        fetchPublicArticles({
          page,
          limit: LIMIT,
          search: search || undefined,
          tag: tab.slug ?? undefined,
          sortBy: tab.sortBy,
        }),
        fetchPublicArticles({ page: 1, limit: 10 }),
      ]);
      setArticles(mainRes.data ?? []);
      setTotal(mainRes.total ?? 0);
      const sideData = sideRes.data ?? [];
      setFeatured(sideData.slice(0, 3));
      setFresh(sideData.slice(0, 5));
      setTopChoices([...sideData].sort((a, b) => b.viewCount - a.viewCount).slice(0, 5));
    } catch { /* no-op */ }
    setLoading(false);
  }, [page, search, activeTabDef]);

  useEffect(() => { setPage(1); }, [search, activeTab]);
  useEffect(() => { load(); }, [load]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />
      <div className="max-w-350 mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb />
        <div className="mb-7">
          <h1 className="text-3xl lg:text-5xl font-bold text-gray-900 leading-tight">
            Latest Articles & Blogs to<br />
            Grow <span className="text-panda-green">Your Career !</span>
          </h1>
          <p className="text-gray-500 text-sm mt-3 max-w-xl leading-relaxed">
            Explore expert-written articles, career guides, and job market insights to help you upskill, apply smarter, and land the right role.
          </p>
        </div>
        {/* ── Two-column: main content | sidebar ──────────────────── */}
        <div className="flex flex-col lg:flex-row lg:items-start gap-8">

          {/* ── LEFT: featured hero + filter + article grid ── */}
          <div className="flex-1 min-w-0">

            {/* Featured hero */}
            {loading ? (
              <>
                <div className="mb-8 hidden lg:grid lg:grid-cols-[3fr_2fr] gap-4" style={{ height: 460 }}>
                  <div className="bg-white/50 rounded-3xl animate-pulse" />
                  <div className="grid grid-rows-2 gap-4">
                    <div className="bg-white/50 rounded-3xl animate-pulse" />
                    <div className="bg-white/50 rounded-3xl animate-pulse" />
                  </div>
                </div>
                <div className="mb-6 lg:hidden h-65 bg-white/50 rounded-3xl animate-pulse" />
              </>
            ) : featured.length > 0 && (
              <div className="mb-8">
                {/* Desktop: 1 large left + 2 stacked right */}
                <div className="hidden lg:grid lg:grid-cols-[3fr_2fr] gap-4" style={{ height: 460 }}>
                  <div className="h-full">
                    <FeaturedCard post={featured[0]} size="large" />
                  </div>
                  <div className="grid grid-rows-2 gap-4 h-full">
                    {featured[1] ? <FeaturedCard post={featured[1]} size="small" /> : <div className="bg-gray-100/50 rounded-3xl" />}
                    {featured[2] ? <FeaturedCard post={featured[2]} size="small" /> : <div className="bg-gray-100/50 rounded-3xl" />}
                  </div>
                </div>
                {/* Mobile: single hero card */}
                <div className="lg:hidden h-65 sm:h-80">
                  <FeaturedCard post={featured[0]} size="large" />
                </div>
              </div>
            )}

            {/* Filter bar */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-3.5 mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5 sm:pb-0">
                {CORE_TABS.map((t) => (
                  <button key={t.label} onClick={() => { setActiveTab(t.label); }} className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${activeTab === t.label ? 'bg-panda-green text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                    {t.label}
                  </button>
                ))}

                {/* "More" dropdown for extra/custom categories */}
                {extraCategories.length > 0 && (
                  <div className="relative" ref={moreDropdownRef}>
                    <button
                      onClick={() => setMoreDropdownOpen(prev => !prev)}
                      className={`flex items-center gap-1 px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${activeIsExtra ? 'bg-panda-green text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                    >
                      {activeIsExtra ? activeTab : 'More'}
                      <ChevronDown size={13} className={`transition-transform ${moreDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {moreDropdownOpen && (
                      <div className="absolute left-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-lg z-30 min-w-40 max-h-56 overflow-y-auto">
                        {extraCategories.map(cat => (
                          <button
                            key={cat.slug}
                            onClick={() => { setActiveTab(cat.name); setMoreDropdownOpen(false); }}
                            className={`w-full text-left px-4 py-2.5 text-sm font-medium transition hover:bg-gray-50 ${activeTab === cat.name ? 'text-panda-green font-semibold bg-emerald-50/60' : 'text-gray-700'}`}
                          >
                            {cat.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                </div>{/* end tabs row */}
                <div className="relative w-full sm:w-auto sm:min-w-55 shrink-0">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search blog..." className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green transition-all" />
                </div>
              </div>
            </div>
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl h-85 animate-pulse" />
                ))}
              </div>
            ) : articles.length === 0 ? (
              <div className="bg-white rounded-2xl p-16 text-center">
                <FileText size={48} className="mx-auto mb-4 text-gray-200" />
                <p className="font-semibold text-gray-600 text-lg">No articles found</p>
                <p className="text-sm text-gray-400 mt-1">Try adjusting your search or filters.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {articles.map((post) => (
                    <ArticleGridCard key={post.id} post={post} />
                  ))}
                </div>
                <Pagination page={page} totalPages={totalPages} onChange={setPage} />
              </>
            )}
          </div>{/* end LEFT col */}

          {/* ── RIGHT: sidebar ── */}
          <div className="lg:w-70 xl:w-75 shrink-0 space-y-6">
            <FreshArticlesSidebar posts={fresh} />
            <TopEditorChoices posts={topChoices} />
          </div>

        </div>{/* end two-column */}

      </div>
      <Footer />
    </div>
  );
}