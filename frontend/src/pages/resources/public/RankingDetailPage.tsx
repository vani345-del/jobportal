import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCurrentPlan } from '../../../store/slices/billingSlice';
import { fetchRankingBySlug, followAuthor, type ArticleAccessState } from '../services/resourceService';
import {
  ArrowUpRight,
  MapPin, Users, Briefcase, FileText,
  ChevronDown,
  Globe, Info, Sparkles, UserPlus
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import Footer from '../../../components/layout/Footer';
import { encodeId } from '../../../utils/idEncoder';
import { ArticleAccessCard } from './ArticleComponents';
import type { RootState } from '../../../store';

interface RankingItem {
  position: number;
  companyId?: number;
  companyName?: string;
  companyLogoUrl?: string;
  note?: string;
  badge?: string;
  category?: string;
  locationsCount?: string;
  employeeCount?: string;
  benefitsCount?: string;
  openPositionsCount?: number;
  summary?: string;
  h1bFilings?: string;
  companyData?: {
    logo_url?: string | null;
    about_company?: string | null;
    company_size?: number | null;
    website?: string | null;
    career_page?: string | null;
    image_urls?: string[] | null;
    company_type?: string | null;
    company_name?: string | null;
  } | null;
}

interface RankingDetail {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  thumbnailUrl?: string;
  authorName?: string;
  authorId?: string;
  following?: boolean;
  followersCount?: number;
  year?: number;
  viewCount?: number;
  likeCount?: number;
  publishedAt?: string;
  items?: RankingItem[];
  contentHtml?: string | null;
}

function CompanyRankingCard({ item }: { item: RankingItem }) {
  const navigate = useNavigate();
  const companyUrl = item.companyId ? `/companies/${encodeId(item.companyId)}` : '#';

  const cd = item.companyData;
  const logoUrl = cd?.logo_url || item.companyLogoUrl;
  const coverImage = cd?.image_urls?.[0] || logoUrl;
  const category = cd?.company_type || item.category || undefined;
  const emps = cd?.company_size ? `${cd.company_size.toLocaleString()}+ Employees` : item.employeeCount;
  const summary = cd?.about_company || item.summary || item.note;
  const openPositions = item.openPositionsCount;
  const hasCoverImage = Boolean(coverImage);

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-all mb-8 relative overflow-hidden flex flex-col lg:flex-row gap-8">
      {/* Left Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-5 mb-4">
          <div className="w-14 h-14 rounded-xl border border-gray-100 p-2.5 flex items-center justify-center bg-white shadow-sm shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt={item.companyName} className="w-full h-full object-contain" />
            ) : (
              <div className="w-full h-full bg-[#111827] text-white flex items-center justify-center font-black rounded text-xs uppercase">{item.companyName?.slice(0, 1)}</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3
              onClick={() => item.companyId && navigate(companyUrl)}
              className="text-xl font-bold text-gray-900 leading-tight mb-1 hover:text-panda-green cursor-pointer"
            >
              {item.companyName}
            </h3>
            {category && <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">{category}</p>}
          </div>
        </div>

        {/* Stats Row */}
        <div className="flex flex-wrap gap-4 mb-5">
          {item.locationsCount && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded">
              <MapPin size={12} className="text-gray-400" /> {item.locationsCount}
            </div>
          )}
          {emps && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded">
              <Users size={12} className="text-gray-400" /> {emps}
            </div>
          )}
          {item.benefitsCount && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 bg-gray-50 px-2 py-1 rounded">
              <Briefcase size={12} className="text-gray-400" /> {item.benefitsCount}
            </div>
          )}
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-panda-green bg-green-50 px-2 py-1 rounded-full uppercase tracking-tighter ring-1 ring-green-100">
            <span className="w-1.5 h-1.5 bg-panda-green rounded-full animate-pulse" /> Actively Hiring
          </div>
        </div>

        {/* Description */}
        {summary && (
          <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-3 mb-6 font-medium">
            {summary}
          </p>
        )}

        {/* Open Positions Detailed */}
        {openPositions ? (
          <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
            <Briefcase size={16} className="text-gray-400" />
            <span className="text-xs font-black text-gray-900 whitespace-nowrap">{openPositions} Open Positions</span>
          </div>
        ) : (cd?.website || cd?.career_page) ? (
          <div className="flex items-center gap-3 pt-4 border-t border-gray-100">
            <Globe size={14} className="text-gray-400" />
            <a
              href={cd?.career_page || cd?.website || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-panda-green hover:underline"
            >
              View open positions
            </a>
          </div>
        ) : null}
      </div>

      {/* Right Visuals */}
      <div className="lg:w-[320px] flex flex-col gap-4">
        <div className="h-44 bg-gray-100 rounded-2xl overflow-hidden relative group">
          {hasCoverImage ? (
            <img
              src={coverImage!}
              alt={item.companyName ? `${item.companyName} workplace` : 'Workplace'}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1773922446/gvwmfrommzxs2mabbgjo.png'; }}
            />
          ) : (
            <div className="w-full h-full bg-linear-to-br from-gray-100 to-gray-200 flex items-center justify-center">
              <span className="text-5xl font-black text-gray-300">{item.companyName?.slice(0, 1)}</span>
            </div>
          )}
          {cd?.website && (
            <div className="absolute inset-x-0 bottom-3 px-3">
              <div className="bg-white/95 backdrop-blur-sm rounded-lg py-1.5 px-3 flex items-center gap-2 text-[11px] font-black text-gray-800 shadow-xl border border-white/20">
                <Globe size={12} className="text-panda-green" />
                <a href={cd.website} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">{cd.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>
              </div>
            </div>
          )}
        </div>
        <button
          onClick={() => item.companyId && navigate(companyUrl)}
          className="w-full py-3.5 text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 hover:opacity-90 transition-all group/btn shadow-md shadow-gray-200"
          style={{ background: 'linear-gradient(180deg, #141821 0%, #56575B 100%)' }}
        >
          Take the Next Step <ArrowUpRight size={18} className="group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
        </button>
      </div>
    </div>
  );
}

export default function RankingDetailPage() {
  const dispatch = useDispatch();
  const { slug } = useParams<{ slug: string }>();
  const { getToken, isSignedIn } = useAuth();
  const { user } = useUser();
  const userFirstName = user?.firstName ?? '';
  const currentPlanName = useSelector((state: RootState) => state.billing.currentPlan?.name?.toLowerCase() ?? null);
  const [ranking, setRanking] = useState<RankingDetail | null>(null);
  const [access, setAccess] = useState<ArticleAccessState | null>(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);

  const isFullAccess = access?.mode === 'full';
  const isPreviewAccess = access?.mode === 'preview';
  const isLockedAccess = access?.mode === 'locked';

  useEffect(() => {
    if (!isSignedIn) return;

    let cancelled = false;

    const syncPlan = async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      await dispatch(fetchCurrentPlan(token) as any);
    };

    void syncPlan();

    const handleWindowFocus = () => {
      void syncPlan();
    };

    window.addEventListener('focus', handleWindowFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [dispatch, getToken, isSignedIn]);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      setLoading(true);
      try {
        const token = isSignedIn ? await getToken() : null;
        const res = await fetchRankingBySlug(slug, token ?? undefined);
        const p = res.post;
        setAccess(res.access ?? null);
        setRanking({
          id: String(p.id),
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt ?? undefined,
          thumbnailUrl: p.thumbnailUrl ?? undefined,
          authorName: p.author ? `${p.author.first_name} ${p.author.last_name}`.trim() : undefined,
          authorId: String(p.authorId),
          year: p.year ?? undefined,
          viewCount: p.viewCount,
          likeCount: Number(p.likeCount ?? 0),
          publishedAt: p.publishedAt ?? undefined,
          items: (res.items ?? []).map((item) => ({
            position: item.position,
            companyId: item.companyId ?? undefined,
            companyName: item.companyData?.company_name ?? item.label ?? undefined,
            companyLogoUrl: item.companyData?.logo_url ?? item.snapshot?.logoUrl ?? undefined,
            note: item.subtitle ?? undefined,
            badge: item.snapshot?.badge ?? undefined,
            companyData: item.companyData ?? null,
          })),
          contentHtml: p.contentHtml ?? null,
        });
        setFollowing(res.following ?? false);
        setFollowersCount(res.followersCount ?? 0);
      } catch (err) {
        console.error(err);
        setRanking(null);
        setAccess(null);
      }
      setLoading(false);
    })();
  }, [slug, isSignedIn, getToken, currentPlanName]);

  // ── SEO: update page title + meta description when ranking loads ──────
  useEffect(() => {
    if (!ranking) return;
    const prev = document.title;
    document.title = ranking.title ? `${ranking.title} | CareerPanda` : 'CareerPanda';
    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    const prevContent = metaDesc.content;
    metaDesc.content = ranking.excerpt?.slice(0, 160) ?? '';
    return () => {
      document.title = prev;
      if (metaDesc) metaDesc.content = prevContent;
    };
  }, [ranking]);

  useEffect(() => {
    if (!access || access.mode === 'full') return;

    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdMeta = !robotsMeta;

    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }

    const previousRobots = robotsMeta.content;
    robotsMeta.content = 'noindex, noarchive, nosnippet';

    return () => {
      if (createdMeta) {
        robotsMeta?.remove();
        return;
      }
      robotsMeta!.content = previousRobots;
    };
  }, [access]);

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-panda-green border-t-transparent rounded-full" />
    </div>
  );

  if (!ranking) return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
      <p className="text-gray-400 font-black uppercase text-xs mb-4">Ranking Not Found</p>
      <Link to="/resources/rankings" className="text-panda-green font-bold underline">Back to All Rankings</Link>
    </div>
  );

  const handleFollow = async () => {
    if (!ranking.authorId || !isSignedIn) return;
    const token = await getToken();
    if (!token) return;
    const wasFollowing = following;
    setFollowing(!wasFollowing);
    setFollowersCount((c) => c + (wasFollowing ? -1 : 1));
    try {
      await followAuthor(Number(ranking.authorId), token);
    } catch {
      setFollowing(wasFollowing);
      setFollowersCount((c) => c + (wasFollowing ? 1 : -1));
    }
  };

  const displayedItems = isPreviewAccess
    ? (ranking.items ?? []).slice(0, 2)
    : (ranking.items ?? []);
  const firstChunk = isPreviewAccess ? displayedItems : displayedItems.slice(0, 4);
  const secondChunk = isPreviewAccess ? [] : displayedItems.slice(4);
  const lockedPreviewItems = (ranking.items ?? []).slice(0, 2);

  if (isLockedAccess) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />

        <main className="max-w-340 mx-auto px-4 sm:px-8 pt-28 pb-4">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-8">
            <Link to="/resources" className="hover:text-gray-600 transition-colors">Resources</Link>
            <ChevronDown size={10} className="-rotate-90" />
            <span className="text-panda-green">{ranking.title}</span>
          </div>

          <div className="mb-12 max-w-5xl">
            <h1 className="text-3xl lg:text-5xl font-black text-gray-900 leading-[1.1] mb-4">
              Explore the {ranking.title} hiring <br />
              now and <span className="text-panda-green decoration-amber-300 underline underline-offset-8">H1B Sponsorship Data</span> opportunities
            </h1>
            {ranking.authorName && (
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-gray-600">{ranking.authorName}</span>
                <span className="text-xs text-gray-400">{followersCount.toLocaleString()} followers</span>
                {isSignedIn && ranking.authorId && (
                  <button
                    onClick={handleFollow}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${following ? 'bg-gray-100 text-gray-600 border-gray-200' : 'bg-panda-green text-white border-panda-green hover:bg-emerald-700'}`}
                  >
                    <UserPlus size={11} /> {following ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="bg-panda-green rounded-2xl p-8 lg:p-10 mb-16 relative overflow-hidden text-white shadow-2xl shadow-green-900/10">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

            <h2 className="text-3xl lg:text-4xl font-black mb-3">{ranking.title}</h2>
            <p className="text-emerald-50/80 mb-10 text-sm font-medium">Discover companies <span className="text-white font-black">actively sponsoring H1B visas</span> with detailed filing statistics</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl">
              <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Country</span>
                  <span className="text-gray-800 text-sm font-black">India</span>
                </div>
                <ChevronDown size={16} className="text-panda-green" />
              </div>

              <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Filings</span>
                  <span className="text-gray-800 text-sm font-black">Most Filings</span>
                </div>
                <ChevronDown size={16} className="text-gray-400" />
              </div>

              <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Category</span>
                  <span className="text-gray-800 text-sm font-black">Filter by Area</span>
                </div>
                <ChevronDown size={16} className="text-gray-400" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 mb-10">
            <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">{ranking.title}</h2>
            {lockedPreviewItems.length > 0 && (
              <span className="text-gray-400 font-bold text-xl">({lockedPreviewItems.length})</span>
            )}
          </div>

          <div className="max-w-7xl">
            {lockedPreviewItems.map((item) => (
              <CompanyRankingCard key={`locked-${item.position}`} item={item} />
            ))}
          </div>

          <div className="-mx-4 sm:-mx-8 mt-8">
            <ArticleAccessCard variant="pro" userName={userFirstName} authorName={ranking.authorName} onUpgrade={() => window.location.assign(isSignedIn ? '/pricing' : '/login')} />
          </div>

        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <main className="max-w-340 mx-auto px-4 sm:px-8 pt-28 pb-4">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 mb-8">
          <Link to="/resources" className="hover:text-gray-600 transition-colors">Resources</Link>
          <ChevronDown size={10} className="-rotate-90" />
          <span className="text-panda-green">{ranking.title}</span>
        </div>

        {/* Main Title Section */}
        <div className="mb-12 max-w-5xl">
          <h1 className="text-3xl lg:text-5xl font-black text-gray-900 leading-[1.1] mb-4">
            Explore the {ranking.title} hiring <br />
            now and <span className="text-panda-green decoration-amber-300 underline underline-offset-8">H1B Sponsorship Data</span> opportunities
          </h1>
          {ranking.authorName && (
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-gray-600">{ranking.authorName}</span>
              <span className="text-xs text-gray-400">{followersCount.toLocaleString()} followers</span>
              {isSignedIn && ranking.authorId && (
                <button
                  onClick={handleFollow}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${following ? 'bg-gray-100 text-gray-600 border-gray-200' : 'bg-panda-green text-white border-panda-green hover:bg-emerald-700'}`}
                >
                  <UserPlus size={11} /> {following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Filter Card (The Emerald Green Box) */}
        <div className="bg-panda-green rounded-2xl p-8 lg:p-10 mb-16 relative overflow-hidden text-white shadow-2xl shadow-green-900/10">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

          <h2 className="text-3xl lg:text-4xl font-black mb-3">{ranking.title}</h2>
          <p className="text-emerald-50/80 mb-10 text-sm font-medium">Discover companies <span className="text-white font-black">actively sponsoring H1B visas</span> with detailed filing statistics</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl">
            <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
              <div className="flex flex-col">
                <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Country</span>
                <span className="text-gray-800 text-sm font-black">India</span>
              </div>
              <ChevronDown size={16} className="text-panda-green" />
            </div>

            <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
              <div className="flex flex-col">
                <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Filings</span>
                <span className="text-gray-800 text-sm font-black">Most Filings</span>
              </div>
              <ChevronDown size={16} className="text-gray-400" />
            </div>

            <div className="bg-white rounded-xl py-3 px-5 flex items-center justify-between shadow-lg group cursor-pointer hover:bg-emerald-50 transition-colors">
              <div className="flex flex-col">
                <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest mb-0.5">Category</span>
                <span className="text-gray-800 text-sm font-black">Filter by Area</span>
              </div>
              <ChevronDown size={16} className="text-gray-400" />
            </div>
          </div>
        </div>

        {/* List Header */}
        <div className="flex items-center gap-3 mb-10">
          <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">{ranking.title}</h2>
          {displayedItems.length > 0 && (
            <span className="text-gray-400 font-bold text-xl">({displayedItems.length})</span>
          )}
        </div>

        {/* Rankings List */}
        <div className="max-w-7xl">
          {firstChunk.map((item) => (
            <CompanyRankingCard key={item.position} item={item} />
          ))}

          {/* In-list ATS Banner */}
          {isFullAccess && secondChunk.length > 0 && (
            <div
              className="rounded-3xl p-8 my-12 border border-[#BDE0BD]/30 flex flex-col md:flex-row items-center gap-10 shadow-sm relative overflow-hidden"
              style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D0EDE4 100%)' }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-panda-green/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />

              <div className="shrink-0 relative w-44 h-32 flex items-center justify-center overflow-hidden">
                <img
                  src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772795425/Frame_1335_segzpk.png"
                  alt="ATS Score Check"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 text-center md:text-left">
                <h3 className="text-2xl font-black text-gray-900 mb-2 leading-tight">Quickly Test your resume fit before applying <br /> to leading companies.</h3>
                <p className="text-gray-500 text-sm font-medium">Make your professional profile stand out for recruiters and landing the roles in leading tech companies.</p>
              </div>

              <button className="px-8 py-3.5 bg-[#111827] text-white rounded-xl text-xs font-black flex items-center gap-2 hover:bg-panda-green transition-all shadow-xl shadow-gray-200">
                <FileText size={16} /> Check ATS Score
              </button>
            </div>
          )}

          {secondChunk.map((item) => (
            <CompanyRankingCard key={item.position} item={item} />
          ))}
        </div>

        {isPreviewAccess && (
          <div className="-mx-4 sm:-mx-8 mt-2">
            <ArticleAccessCard
              variant="basic"
              userName={userFirstName}
              authorName={ranking.authorName}
              onUpgrade={() => window.location.assign(isSignedIn ? '/pricing' : '/login')}
            />
          </div>
        )}

        {/* Additional Content (videos, files, rich text) */}
        {ranking.contentHtml && (isFullAccess || isPreviewAccess) && (
          <div
            className="mt-16 prose prose-sm max-w-none text-gray-700 [&_video]:rounded-2xl [&_video]:shadow-sm [&_video]:my-4 [&_video]:w-full [&_video]:max-w-full [&_video]:block [&_img]:rounded-2xl [&_img]:shadow-sm [&_img]:my-4 [&_img]:max-w-full"
            dangerouslySetInnerHTML={{ __html: ranking.contentHtml }}
          />
        )}

        {/* Footer Banner */}
        {isFullAccess && (
        <div
          className="mt-10 border border-gray-100 rounded-[40px] p-8 md:p-12 shadow-2xl shadow-gray-200/50 flex flex-col md:flex-row items-center gap-10 relative overflow-hidden group"
          style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #CDF4FF 100%)' }}
        >
          <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-white/20 rounded-full blur-3xl opacity-50 group-hover:scale-110 transition-transform duration-1000" />

          <div className="w-44 h-44 flex items-center justify-center shrink-0 group-hover:rotate-6 transition-transform z-10">
            <img
              src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773068776/portfolio_3913482_1_mhbpuj.png"
              alt="Career Opportunities"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="flex-1 text-center md:text-left z-10">
            <h3 className="text-3xl font-black text-gray-900 mb-2 tracking-tight">Are you actively seeking new <br /> opportunities at this time?</h3>
            <p className="text-gray-400 font-bold mb-8">Take our career survey to get better recommendations for jobs.</p>

            <div className="flex flex-wrap gap-4 justify-center md:justify-start">
              <div className="flex items-center gap-2 bg-white/80 backdrop-blur-sm border border-cyan-100 px-4 py-2 rounded-lg text-xs font-bold text-gray-500 shadow-sm">
                <Sparkles size={14} className="text-cyan-500" /> Job with AI
              </div>
              <div className="flex items-center gap-2 bg-white/80 backdrop-blur-sm border border-cyan-100 px-4 py-2 rounded-lg text-xs font-bold text-gray-500 shadow-sm">
                <Info size={14} className="text-cyan-500" /> Skills based alert
              </div>
            </div>
          </div>

          <button
            className="px-10 py-5 text-white rounded-3xl font-black text-sm flex items-center gap-3 hover:opacity-90 transition-all shadow-2xl shadow-gray-300 z-10"
            style={{ background: 'linear-gradient(180deg, #141821 0%, #56575B 100%)' }}
          >
            Explore Jobs Now! <ArrowUpRight size={20} />
          </button>
        </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
