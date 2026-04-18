import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchPublicArticles,
  fetchPublicTerms,
} from '../../resources/services/resourceService';
import type { Post } from '../../resources/services/resourceService';
import {
  Search,
  Eye,
  Heart,
  Clock,
  FileText,
  BookOpen,
  Star,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import Navbar from '../../../components/layout/Navbar';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import FaqSection from '../../../components/homepage/FaqSection';
import { formatUtcToLocal } from '../../../lib/dateTime';

interface BlogLandingPageProps {
  mode?: 'landing' | 'public';
}

const CORE_TABS: { label: string; slug: string | null; sortBy?: 'trending' }[] = [
  { label: 'All', slug: null },
  { label: 'Trending Topics', slug: 'trending-topics', sortBy: 'trending' },
  { label: 'Jobs', slug: 'jobs-hiring' },
  { label: 'Career Guidance', slug: 'career-advice' },
  { label: 'Strategy', slug: 'strategy-growth' },
];

const blogFaqs = [
  {
    question: 'What kind of articles can I find on CareerPanda Blog?',
    answer:
      'You will find career strategy, job search playbooks, recruiter insights, resume optimization tips, interview preparation guides, and role-specific growth frameworks.',
  },
  {
    question: 'How often is new blog content published?',
    answer:
      'We publish fresh content continuously and prioritize practical guidance based on current hiring trends, real recruiter signals, and in-demand skills.',
  },
  {
    question: 'Are these blogs suitable for students and experienced professionals?',
    answer:
      'Yes. Each article is written to be actionable across career stages, whether you are entering your first role or preparing for leadership opportunities.',
  },
  {
    question: 'Can I use these blog insights to improve my resume and interview outcomes?',
    answer:
      'Absolutely. Most posts include execution-oriented tips that can be applied immediately to your resume, portfolio, networking messages, and interview preparation.',
  },
  {
    question: 'Do blog articles include domain-specific career guidance?',
    answer:
      'Yes. We cover strategy and playbooks across tech, product, design, data, and operations, with practical examples tailored to each domain.',
  },
  {
    question: 'Can I contribute an article or collaborate with CareerPanda?',
    answer:
      'Yes. We welcome expert-led content collaborations. You can reach out through our team channels with your topic proposal and author profile.',
  },
];

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

function fmtDate(d: string) {
  return formatUtcToLocal(d, { format: 'MMM D, YYYY', fallback: '' });
}

function resolveCategoryTerms(post: Post) {
  const terms = post.postTerms ?? [];
  return Array.from(
    new Map(
      terms
        .filter((pt) => {
          const code =
            (pt.term as { taxonomy?: { code?: string } } | undefined)?.taxonomy?.code ??
            (pt.term as { taxonomyCode?: string } | undefined)?.taxonomyCode;
          return !code || code === 'category';
        })
        .map((pt) => [pt.term?.slug ?? pt.term?.id, pt.term]),
    ).values(),
  ).filter(Boolean) as Array<{ name?: string; slug?: string }>;
}

function resolveTagTerms(post: Post) {
  const terms = post.postTerms ?? [];
  return Array.from(
    new Map(
      terms
        .filter((pt) => {
          const code =
            (pt.term as { taxonomy?: { code?: string } } | undefined)?.taxonomy?.code ??
            (pt.term as { taxonomyCode?: string } | undefined)?.taxonomyCode;
          return code === 'tag';
        })
        .map((pt) => [pt.term?.slug ?? pt.term?.id, pt.term]),
    ).values(),
  ).filter(Boolean) as Array<{ name?: string; slug?: string }>;
}

function ArticleGridCard({ post }: { post: Post }) {
  const categoryTerms = resolveCategoryTerms(post);
  const tagTerms = resolveTagTerms(post);

  const initials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : 'CP';

  return (
    <Link
      to={`/resources/articles/${post.slug}`}
      className="group overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-[0_1px_0_rgba(16,24,40,0.04)] transition-shadow hover:shadow-md"
    >
      <div className="relative h-40 overflow-hidden bg-[#E6E8EC]">
        {post.thumbnailUrl ? (
          <img
            src={post.thumbnailUrl}
            alt={post.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-[#98A2B3]">
            <FileText size={44} />
          </div>
        )}
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryTerms.length > 0 ? (
              categoryTerms.slice(0, 1).map((term) => (
                <span
                  key={term.slug ?? term.name}
                  className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#059669]"
                >
                  {term.name || 'Category'}
                </span>
              ))
            ) : (
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                Article
              </span>
            )}
          </div>

          {post.readTimeMinutes ? (
            <span className="inline-flex items-center gap-1 text-[10px] text-[#98A2B3] whitespace-nowrap">
              <Clock size={10} />
              {post.readTimeMinutes} mins Read
            </span>
          ) : null}
        </div>

        <h3 className="text-[1rem] sm:text-[1.04rem] font-bold leading-tight text-[#111827] line-clamp-2">
          {post.title}
        </h3>

        {post.excerpt ? (
          <p className="mt-2 text-[11px] sm:text-xs leading-relaxed text-[#98A2B3] line-clamp-2">
            {post.excerpt}
          </p>
        ) : null}

        {tagTerms.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tagTerms.slice(0, 2).map((term) => (
              <span
                key={term.slug ?? term.name}
                className="rounded-full border border-black/10 px-2 py-0.5 text-[10px] font-semibold text-[#111827]"
              >
                {term.name || 'Tag'}
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#F2F4F7] pt-2.5">
          <div className="min-w-0 flex items-center gap-2">
            {post.author?.avatar ? (
              <img
                src={post.author.avatar}
                alt="Author"
                className="h-6 w-6 rounded-full object-cover shrink-0"
                loading="lazy"
              />
            ) : (
              <div className="h-6 w-6 rounded-full bg-[#0F1729] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold text-[#111827]">
                {post.author
                  ? `${post.author.first_name} ${post.author.last_name}`
                  : 'CareerPanda'}
              </p>
              <p className="text-[10px] text-[#98A2B3]">
                {fmtDate(post.publishedAt ?? post.updatedOn)}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2 text-[10px] text-[#98A2B3]">
            <span className="inline-flex items-center gap-0.5">
              <Eye size={10} />
              {fmtNum(post.viewCount)}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Heart size={10} />
              {fmtNum(post.likeCount)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function FeaturedCard({ post, large = false }: { post: Post; large?: boolean }) {
  const authorInitials = post.author
    ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
    : 'CP';

  return (
    <Link
      to={`/resources/articles/${post.slug}`}
      className="group relative block h-full overflow-hidden rounded-2xl"
    >
      {post.thumbnailUrl ? (
        <img
          src={post.thumbnailUrl}
          alt={post.title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-[#475467] to-[#98A2B3]" />
      )}

      <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/35 to-black/5" />

      <div className="absolute inset-x-3 bottom-3 rounded-xl border border-white/20 bg-white/12 p-3.5 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#111827]">
            {resolveCategoryTerms(post)[0]?.name ?? 'Skills'}
          </span>
          {large ? (
            <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[10px] font-semibold text-[#059669]">
              Latest
            </span>
          ) : null}
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h3
              className={`line-clamp-2 font-bold text-white ${
                large ? 'text-[1.7rem] leading-[1.05]' : 'text-sm leading-snug'
              }`}
            >
              {post.title}
            </h3>

            <div className="mt-2.5 flex items-center gap-2 text-white/90">
              <div className="h-6 w-6 rounded-full border border-white/30 bg-white/20 text-[10px] font-bold flex items-center justify-center">
                {authorInitials}
              </div>
              <p className="truncate text-[10px] sm:text-[11px]">
                {post.author
                  ? `${post.author.first_name} ${post.author.last_name}`
                  : 'CareerPanda'}
              </p>
              <span className="text-white/70 text-[10px]">•</span>
              <p className="text-[10px] sm:text-[11px] text-white/75">
                {fmtDate(post.publishedAt ?? post.updatedOn)}
              </p>
            </div>
          </div>

          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] transition-colors group-hover:bg-[#22C55E] group-hover:text-white">
            <ArrowUpRight size={16} />
          </span>
        </div>
      </div>
    </Link>
  );
}

function FreshArticlesSidebar({ posts }: { posts: Post[] }) {
  return (
    <aside className="rounded-2xl border border-[#EAECF0] bg-white p-4 sm:p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-white">
          <BookOpen size={13} />
        </span>
        <h3 className="text-[1.45rem] leading-[1.05] font-bold tracking-[-0.02em] text-[#111827]">
          Fresh Articles for Your Career
        </h3>
      </div>

      <div className="space-y-3">
        {posts.map((post) => (
          <Link
            key={post.id}
            to={`/resources/articles/${post.slug}`}
            className="group flex items-start gap-3"
          >
            {post.thumbnailUrl ? (
              <img
                src={post.thumbnailUrl}
                alt={post.title}
                className="h-14 w-16 rounded-md object-cover shrink-0"
                loading="lazy"
              />
            ) : (
              <div className="h-14 w-16 rounded-md bg-[#EEF2F6] flex items-center justify-center text-[#98A2B3] shrink-0">
                <FileText size={14} />
              </div>
            )}
            <p className="line-clamp-3 text-[11px] leading-snug text-[#344054] transition-colors group-hover:text-[#059669]">
              {post.title}
            </p>
          </Link>
        ))}

        {posts.length === 0 ? (
          <p className="py-2 text-center text-xs text-[#98A2B3]">No articles yet.</p>
        ) : null}
      </div>
    </aside>
  );
}

function TopEditorsChoices({ posts }: { posts: Post[] }) {
  const avatarColors = ['bg-[#0F1729]', 'bg-[#16A34A]', 'bg-[#3B82F6]', 'bg-[#7C3AED]', 'bg-[#D97706]'];

  return (
    <aside className="rounded-2xl border border-[#EAECF0] bg-white p-4 sm:p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F59E0B] text-white">
          <Star size={13} />
        </span>
        <h3 className="text-[1.35rem] leading-[1.08] font-bold tracking-[-0.02em] text-[#111827]">
          Top Editor&apos;s Choices
        </h3>
      </div>

      <div className="space-y-4">
        {posts.map((post, idx) => {
          const initials = post.author
            ? `${post.author.first_name?.[0] ?? ''}${post.author.last_name?.[0] ?? ''}`.toUpperCase()
            : 'CP';

          return (
            <div key={post.id} className="border-b border-[#F2F4F7] pb-3.5 last:border-0 last:pb-0">
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                    avatarColors[idx % avatarColors.length]
                  }`}
                >
                  {initials}
                </span>
                <p className="truncate text-[11px] font-semibold text-[#111827]">
                  {post.author
                    ? `${post.author.first_name} ${post.author.last_name}`
                    : 'CareerPanda'}
                </p>
                <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] text-[#98A2B3]">
                  <Eye size={10} />
                  {fmtNum(post.viewCount)}
                </span>
              </div>

              <Link
                to={`/resources/articles/${post.slug}`}
                className="line-clamp-2 text-xs leading-snug text-[#344054] transition-colors hover:text-[#059669]"
              >
                {post.title}
              </Link>
              <p className="mt-1 text-[10px] text-[#98A2B3]">
                {fmtDate(post.publishedAt ?? post.updatedOn)}
              </p>
            </div>
          );
        })}

        {posts.length === 0 ? (
          <p className="py-2 text-center text-xs text-[#98A2B3]">No articles yet.</p>
        ) : null}
      </div>
    </aside>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];

  if (totalPages <= 6) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push(-1);
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push(-2);
    pages.push(totalPages);
  }

  return (
    <div className="mt-8 flex items-center justify-center gap-1.5 sm:gap-2">
      {pages.map((n, idx) =>
        n < 0 ? (
          <span key={`ellipsis-${idx}`} className="px-2 text-sm text-[#98A2B3]">
            ...
          </span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-9 min-w-9 rounded-md px-3 text-sm font-medium transition-colors ${
              n === page
                ? 'bg-[#16A34A] text-white'
                : 'border border-[#E4E7EC] bg-white text-[#344054] hover:bg-[#F9FAFB]'
            }`}
          >
            {n}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#344054] transition-colors hover:bg-[#F9FAFB] disabled:opacity-40"
      >
        <ChevronRight size={14} />
      </button>
    </div>
  );
}

export default function BlogLandingPage({ mode = 'landing' }: BlogLandingPageProps) {
  const isPublicMode = mode === 'public';
  const [articles, setArticles] = useState<Post[]>([]);
  const [featured, setFeatured] = useState<Post[]>([]);
  const [fresh, setFresh] = useState<Post[]>([]);
  const [topChoices, setTopChoices] = useState<Post[]>([]);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Keeping the term fetch to warm API cache and keep parity with existing resource behavior.
    fetchPublicTerms().catch(() => undefined);
  }, []);

  const LIMIT = 9;

  const activeTabDef = useMemo(
    () => CORE_TABS.find((tab) => tab.label === activeTab) ?? CORE_TABS[0],
    [activeTab],
  );

  const loadArticles = useCallback(async () => {
    setLoading(true);

    try {
      const [mainRes, sideRes] = await Promise.all([
        fetchPublicArticles({
          page,
          limit: LIMIT,
          search: search || undefined,
          tag: activeTabDef.slug ?? undefined,
          sortBy: activeTabDef.sortBy,
        }),
        fetchPublicArticles({ page: 1, limit: 12 }),
      ]);

      const mainData = mainRes.data ?? [];
      const sideData = sideRes.data ?? [];

      setArticles(mainData);
      setTotal(mainRes.total ?? 0);

      setFeatured(sideData.slice(0, 3));
      setFresh(sideData.slice(0, 5));
      setTopChoices([...sideData].sort((a, b) => b.viewCount - a.viewCount).slice(0, 5));
    } catch {
      setArticles([]);
      setTotal(0);
      setFeatured([]);
      setFresh([]);
      setTopChoices([]);
    }

    setLoading(false);
  }, [page, search, activeTabDef]);

  useEffect(() => {
    setPage(1);
  }, [search, activeTab]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      {isPublicMode ? <DashboardNavbar /> : <Navbar />}

      <main>
        {!isPublicMode && (
          <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 md:pt-14 pb-10 md:pb-12">
            <div className="mx-auto max-w-[1320px] text-center">
              <div className="inline-flex items-center rounded-full bg-[#E5E7EB] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#344054]">
                Blog
              </div>

              <h1 className="mt-5 text-[clamp(2.1rem,5vw,4rem)] leading-[1.05] font-bold tracking-[-0.02em] max-w-[860px] mx-auto text-[#0F1729]">
                Bridging the Gap Between Learning and Opportunity
              </h1>

              <p className="mt-4 text-[clamp(0.88rem,1.5vw,1rem)] leading-relaxed text-[#475467] max-w-[850px] mx-auto">
                CareerPanda bridges this gap by aligning skills with industry demands. It doesn&apos;t just teach, it prepares you for what&apos;s next.
              </p>
            </div>
          </section>
        )}

        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-14">
          <div className="mx-auto max-w-[1320px]">
            <h2 className="text-[clamp(1.9rem,3.7vw,3.2rem)] leading-[1.06] font-bold tracking-[-0.02em] max-w-[680px] text-[#1D2939]">
              Latest Articles &amp; Blogs to Grow <span className="text-[#059669]">Your Career !</span>
            </h2>
            <p className="mt-3 text-sm md:text-base text-[#667085] max-w-[760px] leading-relaxed">
              Explore expert-written articles, career guides, and job market insights to help you upskill, apply smarter, and land the right role.
            </p>

            <div className="mt-7">
              {loading ? (
                <>
                  <div className="hidden lg:grid grid-cols-[1.12fr_1fr] gap-4 h-[390px]">
                    <div className="rounded-2xl bg-white/50 animate-pulse" />
                    <div className="grid grid-rows-2 gap-4">
                      <div className="rounded-2xl bg-white/50 animate-pulse" />
                      <div className="rounded-2xl bg-white/50 animate-pulse" />
                    </div>
                  </div>
                  <div className="lg:hidden rounded-2xl bg-white/50 animate-pulse h-[280px]" />
                </>
              ) : featured.length > 0 ? (
                <>
                  <div className="hidden lg:grid grid-cols-[1.12fr_1fr] gap-4 h-[390px]">
                    <FeaturedCard post={featured[0]} large />
                    <div className="grid grid-rows-2 gap-4">
                      {featured[1] ? <FeaturedCard post={featured[1]} /> : <div className="rounded-2xl bg-white/50" />}
                      {featured[2] ? <FeaturedCard post={featured[2]} /> : <div className="rounded-2xl bg-white/50" />}
                    </div>
                  </div>

                  <div className="lg:hidden space-y-3">
                    <div className="h-[290px]">
                      <FeaturedCard post={featured[0]} large />
                    </div>
                    {featured[1] ? (
                      <div className="h-[160px]">
                        <FeaturedCard post={featured[1]} />
                      </div>
                    ) : null}
                    {featured[2] ? (
                      <div className="h-[160px]">
                        <FeaturedCard post={featured[2]} />
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-12 md:pb-16 lg:pb-20">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 mb-5">
              <div className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto pb-2 xl:pb-0">
                {CORE_TABS.map((tab, idx) => (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => setActiveTab(tab.label)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                      activeTab === tab.label
                        ? 'bg-white text-[#111827] border border-[#E4E7EC]'
                        : 'text-[#111827] hover:bg-white/60'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {idx === 0 ? <ChevronDown size={13} className="text-[#98A2B3]" /> : null}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-[280px] lg:w-[300px] xl:w-[320px]">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="search blog"
                  className="h-10 w-full rounded-full border border-[#EAECF0] bg-white pl-9 pr-4 text-sm text-[#111827] outline-none transition-all focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/20"
                />
              </div>
            </div>

            <div className="h-px w-full bg-[#D0D5DD] mb-6" />

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-7 xl:gap-8 items-start">
              <div>
                {loading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-[345px] rounded-xl bg-white/60 animate-pulse"
                      />
                    ))}
                  </div>
                ) : articles.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
                      {articles.map((post) => (
                        <ArticleGridCard key={post.id} post={post} />
                      ))}
                    </div>
                    <Pagination page={page} totalPages={totalPages} onChange={setPage} />
                  </>
                ) : (
                  <div className="rounded-2xl border border-[#EAECF0] bg-white p-12 text-center">
                    <FileText size={42} className="mx-auto text-[#CBD5E1]" />
                    <p className="mt-3 text-lg font-semibold text-[#344054]">No articles found</p>
                    <p className="mt-1 text-sm text-[#98A2B3]">
                      Try adjusting search or filters.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-5">
                <FreshArticlesSidebar posts={fresh} />
                <TopEditorsChoices posts={topChoices} />
              </div>
            </div>
          </div>
        </section>

        {!isPublicMode && (
          <FaqSection
            description="Check out how our tailored services can help you succeed in your career."
            faqs={blogFaqs}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}

