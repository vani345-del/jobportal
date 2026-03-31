import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import {
  fetchPublicAuthorProfile,
  followAuthor,
  type PublicAuthorProfile,
  type Post,
} from '../services/resourceService';
import {
  Globe, Github, Linkedin, Plus, Clock,
  FileText, ArrowLeft, ArrowRight, ChevronRight, Building2, Eye,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import { useToast } from '../../../context/ToastContext';

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return '1 week ago';
  if (weeks < 4) return `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return '1 month ago';
  return `${months} months ago`;
}

// ── Horizontal article row ────────────────────────────────────────────────────

function ArticleRow({ post }: { post: Post }) {
  const category = post.postTerms[0]?.term?.name?.toUpperCase() ?? 'ARTICLE';
  return (
    <div className="flex gap-4 py-5 border-b border-gray-100 last:border-0 group">
      {/* Thumbnail */}
      <Link to={`/resources/articles/${post.slug}`} className="shrink-0">
        <div className="w-36 h-24 rounded-xl overflow-hidden bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] relative">
          {post.thumbnailUrl ? (
            <img
              src={post.thumbnailUrl}
              alt={post.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <FileText size={28} className="text-panda-green opacity-30" />
            </div>
          )}
        </div>
      </Link>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[11px] font-bold text-panda-green tracking-wide">{category}</span>
          {post.readTimeMinutes && (
            <>
              <span className="text-gray-300">•</span>
              <span className="text-[11px] text-gray-400 flex items-center gap-0.5">
                <Clock size={9} /> {post.readTimeMinutes} min read
              </span>
            </>
          )}
        </div>
        <Link
          to={`/resources/articles/${post.slug}`}
          className="font-bold text-gray-900 text-sm leading-snug line-clamp-2 hover:text-panda-green transition block mb-1.5"
        >
          {post.title}
        </Link>
        {post.excerpt && (
          <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed mb-2">{post.excerpt}</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-gray-400">
            Published {timeAgo(post.publishedAt ?? post.updatedOn)}
          </span>
          <Link
            to={`/resources/articles/${post.slug}`}
            className="text-[11px] text-panda-green font-medium flex items-center gap-0.5 hover:gap-1.5 transition-all"
          >
            Read More <ArrowRight size={11} />
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── Static sidebar data ───────────────────────────────────────────────────────

const TOP_COMPANIES = [
  { letter: 'G', name: 'Google',  color: 'bg-blue-500',   questions: 42 },
  { letter: 'A', name: 'Amazon',  color: 'bg-orange-500', questions: 38 },
  { letter: 'M', name: 'Meta',    color: 'bg-blue-600',   questions: 35 },
];

const PAGE_SIZE = 5;

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AuthorPublicPage() {
  const { authorId } = useParams<{ authorId: string }>();
  const { isSignedIn, getToken } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile]      = useState<PublicAuthorProfile | null>(null);
  const [loading, setLoading]      = useState(true);
  const [error, setError]          = useState<string | null>(null);
  const [activeTab, setActiveTab]  = useState<string | null>(null);
  const [visibleCount, setVisible] = useState(PAGE_SIZE);
  const [followLoading, setFollowLoading] = useState(false);

  useEffect(() => {
    if (!authorId) return;
    (async () => {
      try {
        setLoading(true);
        const token = isSignedIn ? (await getToken()) ?? undefined : undefined;
        const data  = await fetchPublicAuthorProfile(Number(authorId), token);
        setProfile(data);
      } catch {
        setError('Author not found.');
      } finally {
        setLoading(false);
      }
    })();
  }, [authorId, isSignedIn, getToken]);

  const handleFollow = async () => {
    if (!profile || !isSignedIn) return;
    try {
      setFollowLoading(true);
      const token = await getToken();
      if (!token) return;
      await followAuthor(profile.id, token);
      setProfile((p) =>
        p ? { ...p, following: !p.following, followersCount: p.followersCount + (p.following ? -1 : 1) } : p,
      );
      showToast('Follow status updated', 'success');
    } catch { /* ignore */ }
    finally { setFollowLoading(false); }
  };

  // Category tabs derived from posts
  const categoryTabs = profile
    ? Array.from(
        new Map(
          profile.posts
            .flatMap((p) => p.postTerms.map((pt) => pt.term))
            .filter(Boolean)
            .map((t) => [t!.slug ?? t!.id, t!]),
        ).values(),
      ).slice(0, 5)
    : [];

  const filteredPosts: Post[] = profile
    ? activeTab === null
      ? profile.posts
      : profile.posts.filter((p) =>
          p.postTerms.some((pt) => (pt.term?.slug ?? String(pt.term?.id)) === activeTab),
        )
    : [];

  // Trending Prep: top-viewed post per unique category (max 4)
  const trendingPrep = profile
    ? Array.from(
        new Map(
          [...profile.posts]
            .sort((a, b) => b.viewCount - a.viewCount)
            .flatMap((p) =>
              p.postTerms.map((pt) => ({
                key:   pt.term?.slug ?? String(pt.term?.id),
                label: pt.term?.name?.toUpperCase() ?? 'ARTICLE',
                title: p.title,
                slug:  p.slug,
              })),
            )
            .filter((x) => x.key)
            .map((x) => [x.key, x]),
        ).values(),
      ).slice(0, 4)
    : [];

  const fullName = profile ? `${profile.firstName} ${profile.lastName}`.trim() : '';
  const initials = profile
    ? `${profile.firstName?.[0] ?? ''}${profile.lastName?.[0] ?? ''}`.toUpperCase()
    : '?';

  const topSidebarItems = profile
    ? Array.from(
        new Map(
          profile.posts
            .flatMap((p) => p.postTerms.map((pt) => pt.term))
            .filter(Boolean)
            .map((t) => [t!.slug ?? t!.id, t!]),
        ).values(),
      )
        .slice(0, 3)
        .map((t, i) => ({
          letter: (t.name || 'A').slice(0, 1).toUpperCase(),
          name: t.name || 'Category',
          color: ['bg-blue-500', 'bg-orange-500', 'bg-blue-600'][i % 3],
          questions: profile.posts.filter((p) => p.postTerms.some((pt) => pt.term?.slug === t.slug)).length,
        }))
    : TOP_COMPANIES;

  const sidebarItems = topSidebarItems.length > 0 ? topSidebarItems : TOP_COMPANIES;

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-5">
          <Link to="/" className="hover:text-panda-green transition">Home</Link>
          <span>&gt;</span>
          <Link to="/resources" className="hover:text-panda-green transition">Resources</Link>
          <span>&gt;</span>
          <span className="text-panda-green font-medium">Author Profile</span>
        </nav>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-panda-green border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="text-center py-24">
            <p className="text-gray-500 mb-4">{error}</p>
            <Link to="/resources" className="inline-flex items-center gap-2 text-panda-green text-sm font-medium hover:underline">
              <ArrowLeft size={14} /> Back to Resources
            </Link>
          </div>
        )}

        {profile && !loading && (
          <>
            {/* ── Profile card (full-width) ────────────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
              <div className="flex gap-5">
                {/* Avatar */}
                <div className="shrink-0">
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={fullName}
                      className="w-20 h-20 rounded-full object-cover ring-2 ring-panda-green/20"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-[#ECFDF5] flex items-center justify-center text-panda-green font-bold text-2xl ring-2 ring-panda-green/20">
                      {initials}
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h1 className="text-xl font-bold text-gray-900 leading-tight">{fullName}</h1>
                      {profile.title && (
                        <p className="text-sm text-panda-green font-medium mt-0.5">{profile.title}</p>
                      )}
                    </div>
                    {/* Follow — dark button matching Figma */}
                    <button
                      onClick={handleFollow}
                      disabled={!isSignedIn || followLoading}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition shrink-0 ${
                        profile.following
                          ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          : 'bg-gray-900 text-white hover:bg-gray-800'
                      }`}
                    >
                      {!profile.following && <Plus size={14} />}
                      {followLoading ? 'Updating…' : isSignedIn ? (profile.following ? 'Following' : 'Follow') : 'Follow'}
                    </button>
                  </div>

                  {/* Inline stats */}
                  <div className="flex items-center gap-5 mt-3 text-sm flex-wrap">
                    <span>
                      <strong className="text-gray-900">{fmtNum(profile.articlesCount)}</strong>{' '}
                      <span className="text-gray-500">Articles posted</span>
                    </span>
                    <span>
                      <strong className="text-gray-900">{fmtNum(profile.followersCount)}</strong>{' '}
                      <span className="text-gray-500">Followers</span>
                    </span>
                    <span>
                      <strong className="text-gray-900">{fmtNum(profile.followingCount)}</strong>{' '}
                      <span className="text-gray-500">Following</span>
                    </span>
                  </div>

                  {/* Social links */}
                  {(profile.websiteUrl || profile.githubUrl || profile.linkedinUrl) && (
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      {profile.websiteUrl && (
                        <a href={profile.websiteUrl} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-panda-green transition px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50">
                          <Globe size={12} /> Website
                        </a>
                      )}
                      {profile.githubUrl && (
                        <a href={profile.githubUrl} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-panda-green transition px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50">
                          <Github size={12} /> Github
                        </a>
                      )}
                      {profile.linkedinUrl && (
                        <a href={profile.linkedinUrl} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-panda-green transition px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50">
                          <Linkedin size={12} /> LinkedIn
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── 2/3 posts + 1/3 sidebar ──────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

              {/* Posts */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  {/* Tabs */}
                  <div className="flex items-center overflow-x-auto border-b border-gray-100 px-4">
                    {[
                      { label: 'Recent Posts', slug: null },
                      ...categoryTabs.map((t) => ({ label: t.name, slug: t.slug ?? String(t.id) })),
                    ].map((tab) => (
                      <button
                        key={tab.slug ?? '__all__'}
                        onClick={() => { setActiveTab(tab.slug); setVisible(PAGE_SIZE); }}
                        className={`py-3.5 px-4 text-sm font-medium whitespace-nowrap border-b-2 transition -mb-px ${
                          activeTab === tab.slug
                            ? 'border-panda-green text-panda-green'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Article rows */}
                  <div className="px-5">
                    {filteredPosts.length === 0 ? (
                      <div className="text-center py-12">
                        <FileText size={32} className="text-gray-200 mx-auto mb-3" />
                        <p className="text-gray-400 text-sm">No posts in this category.</p>
                      </div>
                    ) : (
                      <>
                        {filteredPosts.slice(0, visibleCount).map((post) => (
                          <ArticleRow key={post.id} post={post} />
                        ))}
                        {visibleCount < filteredPosts.length && (
                          <div className="py-5 text-center">
                            <button
                              onClick={() => setVisible((c) => c + PAGE_SIZE)}
                              className="px-6 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:border-panda-green hover:text-panda-green transition"
                            >
                              Load More Articles
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Sidebar */}
              <div className="space-y-5">
                {/* Top Companies */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Building2 size={15} className="text-panda-green" />
                    <h3 className="font-bold text-gray-800 text-sm">Top Companies</h3>
                  </div>
                  <div className="space-y-3">
                    {sidebarItems.map((c) => (
                      <Link key={c.name} to="/companies" className="flex items-center gap-3 group">
                        <div className={`w-8 h-8 rounded-lg ${c.color} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                          {c.letter}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-700 group-hover:text-panda-green transition">{c.name}</p>
                          <p className="text-[10px] text-gray-400">{c.questions} Design Questions</p>
                        </div>
                        <ChevronRight size={13} className="text-gray-300 group-hover:text-panda-green transition shrink-0" />
                      </Link>
                    ))}
                  </div>
                  <Link to="/companies" className="block mt-4 text-center text-xs text-panda-green font-medium hover:underline">
                    View All Companies
                  </Link>
                </div>

                {/* Trending Prep */}
                {trendingPrep.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center gap-1.5 mb-4">
                      <Eye size={15} className="text-panda-green" />
                      <h3 className="font-bold text-gray-800 text-sm">Trending Prep</h3>
                    </div>
                    <div className="space-y-3.5">
                      {trendingPrep.map((item) => (
                        <Link key={item.key} to={`/resources/articles/${item.slug}`} className="block group">
                          <span className="text-[10px] font-bold text-panda-green tracking-widest">{item.label}</span>
                          <p className="text-xs text-gray-700 group-hover:text-panda-green transition leading-snug mt-0.5 line-clamp-2">
                            {item.title}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Get Weekly Insights */}
                <div className="bg-panda-green rounded-2xl p-5 text-white">
                  <h3 className="font-bold text-sm mb-1">Get Weekly Insights</h3>
                  <p className="text-[11px] text-white/80 mb-4 leading-relaxed">
                    Join 15,000+ engineers receiving career tips &amp; the latest articles weekly.
                  </p>
                  <input
                    type="email"
                    placeholder="Your email address"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white/20 placeholder-white/60 text-white border border-white/30 focus:outline-none focus:border-white mb-2"
                  />
                  <button className="w-full py-2 bg-white text-panda-green rounded-xl text-xs font-semibold hover:bg-white/90 transition">
                    Subscribe Now
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
