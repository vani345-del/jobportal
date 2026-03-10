import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchPublicArticles,
  fetchPublicRankings,
  fetchPublicInterviews,
  type Post,
} from '../services/resourceService';
import {
  BookOpen, Trophy, Code2, ArrowRight, Eye, Heart,
  Clock, Search, TrendingUp, FileText,
} from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}


// ── Article / Interview card ────────────────────────────────────────────────

function PostCard({
  post,
  to,
  icon: Icon = BookOpen,
}: {
  post: Post;
  to: string;
  icon?: React.ElementType;
}) {
  const authorName = post.author
    ? `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim()
    : 'CareerPanda';
  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : 'CP';
  const tag = post.postTerms?.[0]?.term?.name;

  return (
    <Link to={to} className="group block h-full">
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow h-full flex flex-col">
        {/* Thumbnail */}
        <div className="relative flex-shrink-0">
          {post.thumbnailUrl ? (
            <img
              src={post.thumbnailUrl}
              alt={post.title}
              className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-40 flex items-center justify-center" style={{ background: `linear-gradient(135deg, #ECFDF5, #D1FAE5)` }}>
              <Icon size={32} className="text-[#059669]" />
            </div>
          )}
        </div>

        <div className="p-4 flex flex-col flex-1">
          {tag && (
            <span className="text-[11px] font-semibold text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-full mb-2 inline-block self-start">
              {tag}
            </span>
          )}
          <h3 className="font-bold text-gray-800 text-sm leading-snug line-clamp-2 flex-1 mb-3 group-hover:text-[#059669] transition-colors">
            {post.title}
          </h3>
          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-auto">
            <div className="flex items-center gap-1.5">
              {post.author?.avatar ? (
                <img src={post.author.avatar} className="w-5 h-5 rounded-full object-cover" alt={authorName} />
              ) : (
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[9px] font-bold">
                  {initials}
                </span>
              )}
              <span className="truncate max-w-[90px]">{authorName}</span>
            </div>
            <div className="flex items-center gap-2.5 flex-shrink-0">
              {post.readTimeMinutes && (
                <span className="flex items-center gap-0.5"><Clock size={10} />{post.readTimeMinutes}m</span>
              )}
              <span className="flex items-center gap-0.5"><Eye size={10} />{fmtNum(post.viewCount)}</span>
              <span className="flex items-center gap-0.5"><Heart size={10} />{fmtNum(post.likeCount)}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── Ranking card ───────────────────────────────────────────────────────────

function RankingCard({ post }: { post: Post }) {
  const authorName = post.author
    ? `${post.author.first_name ?? ''} ${post.author.last_name ?? ''}`.trim()
    : 'CareerPanda';

  return (
    <Link to={`/resources/rankings/${post.slug}`} className="group block">
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex gap-4 p-4 items-center">
        <div className="w-14 h-14 flex-shrink-0 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100 flex items-center justify-center">
          {post.thumbnailUrl ? (
            <img src={post.thumbnailUrl} alt={post.title} className="w-full h-full object-cover rounded-xl" />
          ) : (
            <Trophy size={22} className="text-amber-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-800 text-sm leading-snug line-clamp-2 group-hover:text-[#059669] transition-colors">
            {post.title}
          </p>
          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-gray-400">
            <span>{authorName}</span>
            {post.year && <span className="font-semibold text-amber-500">· {post.year}</span>}
            <span className="flex items-center gap-0.5 ml-auto"><Eye size={10} />{fmtNum(post.viewCount)}</span>
          </div>
        </div>
        <ArrowRight size={14} className="text-gray-300 group-hover:text-[#059669] transition-colors flex-shrink-0" />
      </div>
    </Link>
  );
}

// ── Section header ─────────────────────────────────────────────────────────

function SectionHeader({
  icon: Icon,
  label,
  count,
  viewAllTo,
  color = 'text-[#059669]',
  badgeColor = 'bg-[#ECFDF5] text-[#059669]',
}: {
  icon: React.ElementType;
  label: string;
  count?: number;
  viewAllTo: string;
  color?: string;
  badgeColor?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-2">
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${badgeColor}`}>
          <Icon size={16} />
        </span>
        <h2 className="font-bold text-gray-900 text-lg">{label}</h2>
        {count !== undefined && (
          <span className="text-xs text-gray-400 font-normal">({count})</span>
        )}
      </div>
      <Link
        to={viewAllTo}
        className={`flex items-center gap-1 text-sm font-semibold ${color} hover:opacity-80 transition`}
      >
        View all <ArrowRight size={14} />
      </Link>
    </div>
  );
}

// ── Main Hub Page ──────────────────────────────────────────────────────────

export default function ResourcesHubPage() {
  const [articles, setArticles] = useState<Post[]>([]);
  const [rankings, setRankings] = useState<Post[]>([]);
  const [interviews, setInterviews] = useState<Post[]>([]);

  const [artTotal, setArtTotal] = useState(0);
  const [rankTotal, setRankTotal] = useState(0);
  const [intTotal, setIntTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [artRes, rankRes, intRes] = await Promise.all([
          fetchPublicArticles({ page: 1, limit: 6, search: search || undefined }),
          fetchPublicRankings({ page: 1, limit: 4, search: search || undefined }),
          fetchPublicInterviews({ page: 1, limit: 6, search: search || undefined }),
        ]);
        setArticles(artRes.data ?? []);
        setArtTotal(artRes.total ?? 0);
        setRankings(rankRes.data ?? []);
        setRankTotal(rankRes.total ?? 0);
        setInterviews(intRes.data ?? []);
        setIntTotal(intRes.total ?? 0);
      } catch {/* no-op */ }
      setLoading(false);
    })();
  }, [search]);

  const featured = articles.slice(0, 2);
  const trending = [...articles].sort((a, b) => b.viewCount - a.viewCount).slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F3F1E4]">

      {/* ── Hero ───────────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-[#059669] via-emerald-600 to-teal-700 text-white py-14 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-white/15 border border-white/20 px-4 py-1.5 rounded-full text-sm font-medium mb-4">
            <TrendingUp size={14} /> Career Resource Hub
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold mb-3 leading-tight">
            Everything You Need to<br className="hidden sm:block" /> Grow Your Career
          </h1>
          <p className="text-emerald-100 text-sm mb-8 max-w-xl mx-auto">
            Expert articles, interview prep guides, and curated company rankings — all in one place.
          </p>

          {/* Search */}
          <div className="relative max-w-lg mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search articles, rankings, interview guides…"
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl text-gray-800 text-sm focus:outline-none shadow-lg"
            />
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap justify-center gap-2.5 mt-6">
            {[
              { label: 'Articles', to: '/resources/articles', icon: BookOpen },
              { label: 'Company Rankings', to: '/resources/rankings', icon: Trophy },
              { label: 'Interview Prep', to: '/resources/interviews', icon: Code2 },
            ].map(({ label, to, icon: Icon }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/20 px-4 py-2 rounded-full text-sm font-medium transition"
              >
                <Icon size={13} /> {label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl h-64 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* ── Featured Articles ─────────────────────────────── */}
            {featured.length > 0 && !search && (
              <section>
                <div className="flex items-center gap-2 mb-5">
                  <TrendingUp size={18} className="text-[#059669]" />
                  <h2 className="font-bold text-gray-900 text-xl">Featured</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {featured.map((post) => (
                    <Link
                      key={post.id}
                      to={`/resources/articles/${post.slug}`}
                      className="group relative rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-shadow block"
                    >
                      {post.thumbnailUrl ? (
                        <img
                          src={post.thumbnailUrl}
                          alt={post.title}
                          className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-56 bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] flex items-center justify-center">
                          <BookOpen size={40} className="text-[#059669]" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-5">
                        {post.postTerms?.[0]?.term?.name && (
                          <span className="text-[11px] font-semibold bg-[#059669] text-white px-2.5 py-0.5 rounded-full mb-2 inline-block">
                            {post.postTerms[0].term.name}
                          </span>
                        )}
                        <h3 className="text-white font-bold text-base leading-snug line-clamp-2">{post.title}</h3>
                        <div className="flex items-center gap-3 mt-2 text-white/70 text-[11px]">
                          <span>{post.author ? `${post.author.first_name} ${post.author.last_name}`.trim() : 'CareerPanda'}</span>
                          {post.readTimeMinutes && <span className="flex items-center gap-0.5"><Clock size={10} />{post.readTimeMinutes}m</span>}
                          <span className="flex items-center gap-0.5"><Eye size={10} />{fmtNum(post.viewCount)}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* ── Two-column main layout ────────────────────────── */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">

              {/* LEFT (2/3) ─ Articles + Interviews */}
              <div className="xl:col-span-2 space-y-14">

                {/* Articles */}
                <section>
                  <SectionHeader
                    icon={BookOpen}
                    label="Latest Articles"
                    count={artTotal}
                    viewAllTo="/resources/articles"
                    badgeColor="bg-[#ECFDF5] text-[#059669]"
                  />
                  {articles.length === 0 ? (
                    <p className="text-sm text-gray-400 py-6 text-center">No articles published yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {articles.slice(0, 6).map((post) => (
                        <PostCard
                          key={post.id}
                          post={post}
                          to={`/resources/articles/${post.slug}`}
                          icon={BookOpen}
                        />
                      ))}
                    </div>
                  )}
                  <div className="mt-5 text-center">
                    <Link
                      to="/resources/articles"
                      className="inline-flex items-center gap-2 border border-[#059669] text-[#059669] px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#059669] hover:text-white transition"
                    >
                      Browse all {artTotal} articles <ArrowRight size={14} />
                    </Link>
                  </div>
                </section>

                {/* Interview Questions */}
                <section>
                  <SectionHeader
                    icon={Code2}
                    label="Interview Prep"
                    count={intTotal}
                    viewAllTo="/resources/interviews"
                    color="text-violet-600"
                    badgeColor="bg-violet-50 text-violet-600"
                  />
                  {interviews.length === 0 ? (
                    <p className="text-sm text-gray-400 py-6 text-center">No interview guides published yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {interviews.slice(0, 6).map((post) => (
                        <PostCard
                          key={post.id}
                          post={post}
                          to={`/resources/interviews/${post.slug}`}
                          accentColor="#7c3aed"
                          icon={Code2}
                        />
                      ))}
                    </div>
                  )}
                  <div className="mt-5 text-center">
                    <Link
                      to="/resources/interviews"
                      className="inline-flex items-center gap-2 border border-violet-600 text-violet-600 px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-violet-600 hover:text-white transition"
                    >
                      Browse all {intTotal} guides <ArrowRight size={14} />
                    </Link>
                  </div>
                </section>

              </div>

              {/* RIGHT (1/3) ─ Rankings + Trending sidebar */}
              <div className="space-y-8">

                {/* Company Rankings */}
                <section>
                  <SectionHeader
                    icon={Trophy}
                    label="Company Rankings"
                    count={rankTotal}
                    viewAllTo="/resources/rankings"
                    color="text-amber-600"
                    badgeColor="bg-amber-50 text-amber-600"
                  />
                  {rankings.length === 0 ? (
                    <p className="text-sm text-gray-400 py-6 text-center">No rankings published yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {rankings.map((post) => (
                        <RankingCard key={post.id} post={post} />
                      ))}
                    </div>
                  )}
                  <div className="mt-4">
                    <Link
                      to="/resources/rankings"
                      className="flex items-center justify-center gap-2 border border-amber-400 text-amber-600 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-amber-50 transition w-full"
                    >
                      View all rankings <ArrowRight size={14} />
                    </Link>
                  </div>
                </section>

                {/* Trending sidebar */}
                {trending.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <TrendingUp size={15} className="text-[#059669]" />
                      <h3 className="font-bold text-gray-800 text-sm">Trending Posts</h3>
                    </div>
                    <div className="space-y-3">
                      {trending.map((post, idx) => (
                        <Link
                          key={post.id}
                          to={`/resources/articles/${post.slug}`}
                          className="flex gap-3 group items-start"
                        >
                          <span className="text-lg font-black text-gray-100 leading-none w-5 flex-shrink-0 mt-0.5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-gray-700 line-clamp-2 group-hover:text-[#059669] transition-colors">
                              {post.title}
                            </p>
                            <span className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                              <Eye size={9} />{fmtNum(post.viewCount)} views
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick nav card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                  <h3 className="font-bold text-gray-800 text-sm mb-4">Browse by Type</h3>
                  <div className="space-y-2">
                    {[
                      { icon: BookOpen, label: 'Articles', sub: `${artTotal} posts`, to: '/resources/articles', color: 'bg-emerald-50 text-emerald-600' },
                      { icon: Trophy, label: 'Company Rankings', sub: `${rankTotal} rankings`, to: '/resources/rankings', color: 'bg-amber-50 text-amber-600' },
                      { icon: Code2, label: 'Interview Prep', sub: `${intTotal} guides`, to: '/resources/interviews', color: 'bg-violet-50 text-violet-600' },
                    ].map(({ icon: Icon, label, sub, to, color }) => (
                      <Link key={label} to={to} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition group">
                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
                          <Icon size={16} />
                        </span>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-gray-700 group-hover:text-[#059669] transition-colors">{label}</p>
                          <p className="text-[11px] text-gray-400">{sub}</p>
                        </div>
                        <ArrowRight size={13} className="text-gray-300 group-hover:text-[#059669] transition-colors" />
                      </Link>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            {/* ── Empty state for search ────────────────────────── */}
            {search && articles.length === 0 && interviews.length === 0 && rankings.length === 0 && (
              <div className="text-center py-20">
                <FileText size={40} className="mx-auto text-gray-200 mb-3" />
                <p className="text-gray-500 font-semibold">No results for "{search}"</p>
                <p className="text-gray-400 text-sm mt-1">Try a different keyword.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
