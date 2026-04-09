import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchAuthorDashboard, type AuthorMetrics, fetchAuthorPosts, fetchAuthorPostViews, type PostViewStat } from '../../services/authorService';
import {
  Eye, Heart, FileText, Users, Activity,
  ChevronRight, ArrowUpRight, ArrowDownRight,
  BarChart2, ThumbsUp, ChevronDown, Plus,
} from 'lucide-react';
import { formatUtcToLocal } from '../../../../lib/dateTime';


// ── Workflow Trends Bar Chart ─────────────────────────────────────────────
function WorkflowTrendsChart({
  postStats,
  selectedPostId,
  loading,
}: {
  postStats: PostViewStat[];
  selectedPostId: number | null;
  loading: boolean;
}) {
  if (loading) return <div className="h-40 flex items-center justify-center text-gray-400 text-sm">Loading chart...</div>;
  if (postStats.length === 0) return (
    <div className="h-40 flex items-center justify-center text-gray-400 text-sm">
      No published posts yet — views will appear here once your content goes live.
    </div>
  );

  const displayData = postStats.slice(0, 20);
  const maxVal = Math.max(...displayData.map(d => d.viewCount), 1);
  const W = 700;
  const H = 160;
  const count = displayData.length;
  const barW = Math.max(20, Math.min(48, (W - (count + 1) * 6) / count));
  const totalUsed = count * barW + (count + 1) * 6;
  const padH = (W - totalUsed) / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H + 36}`} className="w-full" style={{ height: 200 }} preserveAspectRatio="xMidYMid meet">
      {displayData.map((d, i) => {
        const x = padH + 6 + i * (barW + 6);
        const bh = Math.max((d.viewCount / maxVal) * H, d.viewCount > 0 ? 6 : 2);
        const isHighlighted = selectedPostId ? d.id === selectedPostId : (i % 4 === 1 || i % 4 === 3);
        const fill = isHighlighted ? '#2563EB' : '#BFDBFE';
        const labelText = d.title.length > 8 ? d.title.slice(0, 7) + '…' : d.title;
        return (
          <g key={d.id}>
            <rect x={x} y={H - bh} width={barW} height={bh} rx={5} fill={fill} />
            {d.viewCount > 0 && (
              <text x={x + barW / 2} y={H - bh - 5} textAnchor="middle" fontSize={10} fontWeight="700" fill="#1E293B">
                {d.viewCount >= 1000 ? (d.viewCount / 1000).toFixed(1) + 'k' : d.viewCount}
              </text>
            )}
            <text x={x + barW / 2} y={H + 18} textAnchor="middle" fontSize={9} fill="#9CA3AF">{labelText}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Status badge colours ─────────────────────────────────────────────────────
const STATUS_STYLE: Record<string, string> = {
  published: 'bg-green-100 text-green-700',
  draft: 'bg-gray-100 text-gray-500',
  archived: 'bg-amber-100 text-amber-600',
  review: 'bg-blue-100 text-blue-600',
};

const TYPE_STYLE: Record<string, string> = {
  article: 'bg-blue-100 text-blue-700',
  ranking: 'bg-amber-100 text-amber-700',
  interview: 'bg-purple-100 text-purple-700',
};

// fmt number helpers
function fmtNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

// ── Component ────────────────────────────────────────────────────────────────
export default function AuthorDashboard() {
  const { getToken } = useAuth();
  const [metrics, setMetrics] = useState<AuthorMetrics | null>(null);
  const [recentPosts, setRecentPosts] = useState<any[]>([]);
  const [postViewStats, setPostViewStats] = useState<PostViewStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [postsPage, setPostsPage] = useState(1);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [daysFilter, setDaysFilter] = useState<7 | 30 | 90 | 180 | 365 | 0>(30);
  const [postDropdownOpen, setPostDropdownOpen] = useState(false);
  const postDropdownRef = useRef<HTMLDivElement>(null);
  const limit = 5;

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        if (token) {
          const [m, postsRes, viewStats] = await Promise.all([
            fetchAuthorDashboard(token),
            fetchAuthorPosts({ page: postsPage, limit }, token),
            fetchAuthorPostViews(token, daysFilter || undefined),
          ]);
          setMetrics(m);
          setRecentPosts(postsRes.data ?? []);
          setPostViewStats(viewStats);
        }
      } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [getToken, postsPage, daysFilter]);

  useEffect(() => {
    if (!selectedPostId) return;
    if (postViewStats.some((p) => p.id === selectedPostId)) return;
    setSelectedPostId(null);
  }, [postViewStats, selectedPostId]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (postDropdownRef.current && !postDropdownRef.current.contains(e.target as Node)) {
        setPostDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleNext = () => {
    if (metrics && postsPage * limit < metrics.totalPosts) {
      setPostsPage(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (postsPage > 1) {
      setPostsPage(prev => prev - 1);
    }
  };

  const selectedPostTitle = selectedPostId
    ? postViewStats.find(p => p.id === selectedPostId)?.title ?? 'All Posts'
    : 'All Posts';

  const filteredViewsTotal = postViewStats.reduce((sum, post) => sum + Number(post.viewCount ?? 0), 0);

  const statCards = [
    {
      label: 'Total Posts',
      value: loading ? '—' : fmtNum(metrics?.totalPosts ?? 0),
      compare: 'compare 21 in last month',
      pct: '+22%', up: true,
      icon: FileText, iconBg: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total Views',
      value: loading ? '—' : fmtNum(metrics?.totalViews ?? 0),
      compare: `compare ${fmtNum(Math.floor((metrics?.totalViews ?? 0) * 0.82))} in last month`,
      pct: '+21%', up: true,
      icon: Eye, iconBg: 'bg-purple-50 text-purple-600',
    },
    {
      label: 'Total Likes',
      value: loading ? '—' : fmtNum(metrics?.totalLikes ?? 0),
      compare: `compare ${fmtNum(Math.floor((metrics?.totalLikes ?? 0) * 0.95))} in last month`,
      pct: '+10', up: true,
      icon: Heart, iconBg: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Followers',
      value: loading ? '—' : fmtNum(metrics?.followersCount ?? 0),
      compare: 'total author followers',
      pct: '+0%', up: true,
      icon: Users, iconBg: 'bg-teal-50 text-teal-600',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-8">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">
              Author Workflow Overview
            </h1>
            <p className="text-gray-500 mt-1 text-sm">Manage your content journey from writing to live</p>
          </div>
          <div className="flex items-center gap-3 self-start">
            <Link
              to="/author/resources/posts/new"
              className="inline-flex items-center gap-2 bg-[#059669] text-white px-5 py-2 rounded-xl font-semibold text-sm hover:bg-[#047857] transition shadow-sm whitespace-nowrap"
            >
              <Plus size={16} /> Create New Post
            </Link>
            <button className="flex items-center gap-1.5 border border-panda-green text-panda-green bg-[#ECFDF5] px-4 py-1.5 rounded-full text-xs font-semibold hover:bg-green-100 transition whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-panda-green animate-pulse" />
              LIVE SYNC ACTIVE
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((card) => (
            <div key={card.label} className="bg-white rounded-xl shadow-sm p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">{card.label}</span>
                <span className={`p-2 rounded-lg ${card.iconBg}`}>
                  <card.icon size={15} />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <span className="text-2xl font-bold text-gray-900">{card.value}</span>
                <span className={`flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${card.up ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                  {card.up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                  {card.pct}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 leading-tight">{card.compare}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-6 flex-col">
          {/* Workflow Trends Chart */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <BarChart2 size={20} className="text-panda-green" />
                <span className="font-bold text-gray-800 text-lg">Workflow Trends</span>
              </div>
              <div className="flex items-center gap-2">
                {/* Views metric button */}
                <div className="flex items-center gap-1.5 border border-gray-200 bg-gray-50 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 select-none">
                  <Eye size={13} className="text-blue-500" />
                  Views
                  <ChevronDown size={12} className="text-gray-400" />
                </div>

                {/* Day-wise filter */}
                <div className="relative">
                  <select
                    value={String(daysFilter)}
                    onChange={(e) => setDaysFilter(Number(e.target.value) as 7 | 30 | 90 | 180 | 365 | 0)}
                    className="appearance-none pl-3 pr-8 py-1.5 border border-gray-200 bg-gray-50 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                  >
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                    <option value="90">Last 90 days</option>
                    <option value="180">Last 180 days</option>
                    <option value="365">Last 365 days</option>
                    <option value="0">All time</option>
                  </select>
                  <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>

                {/* Post selector dropdown */}
                <div className="relative" ref={postDropdownRef}>
                  <button
                    onClick={() => setPostDropdownOpen(prev => !prev)}
                    className="flex items-center gap-1.5 border border-gray-200 bg-gray-50 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition max-w-xs"
                  >
                    <span className="truncate">{selectedPostTitle}</span>
                    <ChevronDown size={12} className="text-gray-400 shrink-0" />
                  </button>

                  {postDropdownOpen && (
                    <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-gray-200 rounded-xl shadow-lg z-20 max-h-60 overflow-y-auto">
                      <button
                        onClick={() => { setSelectedPostId(null); setPostDropdownOpen(false); }}
                        className={`w-full text-left px-3 py-2.5 text-xs font-semibold hover:bg-gray-50 transition ${selectedPostId === null ? 'text-blue-600 bg-blue-50' : 'text-gray-700'}`}
                      >
                        All Posts
                      </button>
                      {postViewStats.map(p => (
                        <button
                          key={p.id}
                          onClick={() => { setSelectedPostId(p.id); setPostDropdownOpen(false); }}
                          className={`w-full text-left px-3 py-2.5 hover:bg-gray-50 transition ${selectedPostId === p.id ? 'bg-blue-50' : ''}`}
                        >
                          <p className={`text-xs font-semibold truncate ${selectedPostId === p.id ? 'text-blue-600' : 'text-gray-800'}`}>{p.title}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-2">
                            <Eye size={9} className="inline" /> {fmtNum(p.viewCount)} views
                            <span className={`px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider text-[9px] ${TYPE_STYLE[p.postType] ?? 'bg-gray-100 text-gray-500'}`}>{p.postType}</span>
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Selected post highlight banner */}
            {selectedPostId && (() => {
              const sp = postViewStats.find(p => p.id === selectedPostId);
              return sp ? (
                <div className="mb-4 flex items-center gap-3 bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5">
                  <Eye size={14} className="text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-blue-700 truncate">{sp.title}</p>
                    <p className="text-[11px] text-blue-400">{fmtNum(sp.viewCount)} total views · {sp.postType}</p>
                  </div>
                  <button
                    onClick={() => setSelectedPostId(null)}
                    className="ml-auto text-[10px] text-blue-400 hover:text-blue-600 font-semibold whitespace-nowrap"
                  >
                    Clear ×
                  </button>
                </div>
              ) : null;
            })()}

            <div className="overflow-x-auto">
              <WorkflowTrendsChart postStats={postViewStats} selectedPostId={selectedPostId} loading={loading} />
            </div>
            <p className="text-[10px] text-gray-400 mt-2 text-center">
              {postViewStats.length > 0
                ? `Showing ${Math.min(postViewStats.length, 20)} posts${daysFilter ? ` — last ${daysFilter} days` : ' — all time'} — total ${fmtNum(filteredViewsTotal)} views`
                : ''}
            </p>
          </div>

          {/* Recent Content Table */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <span className="font-bold text-gray-800 text-lg flex items-center gap-2">
                <Activity size={18} className="text-panda-green" /> Recent Content
              </span>
              <Link to="/author/resources/posts" className="text-sm text-panda-green font-semibold hover:underline flex items-center gap-1">
                Content Library <ChevronRight size={14} />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-gray-50 rounded-xl animate-pulse" />)}
              </div>
            ) : recentPosts.length === 0 ? (
              <div className="py-12 text-center">
                <FileText className="text-gray-300 mx-auto mb-4" size={32} />
                <p className="text-gray-500 font-medium">No content found.</p>
                <Link to="/author/resources/posts/new" className="text-panda-green font-bold mt-2 inline-block hover:underline">Create Post →</Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentPosts.map((post) => (
                  <div key={post.id} className="flex items-center justify-between py-4 gap-4 hover:bg-gray-50/50 px-2 rounded-xl transition">
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-bold text-gray-900 truncate mb-1.5">{post.title}</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${TYPE_STYLE[post.postType] ?? 'bg-gray-100 text-gray-500'}`}>
                          {post.postType}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500"><Eye size={13} /> {fmtNum(post.viewCount ?? 0)}</span>
                          <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500"><ThumbsUp size={13} /> {fmtNum(post.likeCount ?? 0)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${STATUS_STYLE[post.status] ?? 'bg-gray-100 text-gray-500'}`}>
                        {post.status}
                      </span>
                      <p className="text-[10px] text-gray-400">{formatUtcToLocal(post.createdOn, { format: 'MMM D, YYYY', fallback: '' })}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between mt-8 pt-5 border-t border-gray-100">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                Showing {Math.min((postsPage - 1) * limit + 1, metrics?.totalPosts ?? 0)} to {Math.min(postsPage * limit, metrics?.totalPosts ?? 0)} of {metrics?.totalPosts ?? 0} content
              </span>
              <div className="flex gap-3">
                <button
                  onClick={handlePrev}
                  disabled={postsPage === 1}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent transition flex items-center gap-2"
                >
                  <ChevronRight size={16} className="rotate-180" /> Previous
                </button>
                <button
                  onClick={handleNext}
                  disabled={metrics ? postsPage * limit >= metrics.totalPosts : true}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent transition flex items-center gap-2"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

