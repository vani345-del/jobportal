import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPublicInterviews } from '../services/resourceService';
import type { Post } from '../services/resourceService';
import {
  Code2, Building2, Eye, Heart, Clock,
  TrendingUp, Hash, ChevronRight, Home,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

function fmtNum(n: number) {
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k';
  return String(n ?? 0);
}

// ─── Static company data ──────────────────────────────────────────────────

const FAANG = [
  { name: 'Google', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792622/google-icon_logo_liy7cw.png' },
  { name: 'Microsoft', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792621/Microsoft_logo_o5awdt.png' },
  { name: 'Amazon', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792622/amazon_logo_yhixjv.png' },
];

const STARTUPS = [
  { name: 'Uber', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792826/uber_logo_kuz25s.png' },
  { name: 'Zomato', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792825/Zomato_logo_mttxvr.png' },
  { name: 'Swiggy', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792826/swiggy-1_logo_qr7mi1.png' },
  { name: 'Justdial', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792827/Justdial_Logo_logo_vik3po.png' },
  { name: 'Delhivery', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792825/Vector_2_zru83m.png' },
  { name: 'LinkedIn', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792825/Vector_3_z5ksco.png' },
  { name: 'Sevenone', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792832/Frame_1608_ki9yrm.png' },
];

const MNCS = [
  { name: 'Accenture', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772794258/Accenture_logo_logo_yej6dq.png' },
  { name: 'Capgemini', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772794258/Capgemini_logo_logo_bxmppr.png' },
  { name: 'TCS', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772794257/Group_5_beut1m.png' },
  { name: 'Wipro', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772794257/Vector_4_lhcuet.png' },
  { name: 'Deloitte', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772794257/Group_6_eplmyo.png' },
  { name: 'HCL', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792832/Frame_1608_ki9yrm.png' },
  { name: 'Sevenone', logo: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1772792825/Vector_2_zru83m.png' },
];

const COMPANY_GROUPS = [
  { id: 'faang-companies', label: 'FAANG Companies', companies: FAANG },
  { id: 'top-startups', label: 'Top Startups', companies: STARTUPS },
  { id: 'top-mncs', label: 'Top MNCs', companies: MNCS },
];

const CARD_ACCENTS = [
  { from: '#FFF7ED', to: '#FEF3C7', icon: '#D97706' },
  { from: '#EFF6FF', to: '#EDE9FE', icon: '#6366F1' },
  { from: '#FFF1F2', to: '#FCE7F3', icon: '#E11D48' },
  { from: '#ECFDF5', to: '#D1FAE5', icon: '#059669' },
  { from: '#F5F3FF', to: '#EDE9FE', icon: '#7C3AED' },
  { from: '#F0F9FF', to: '#E0F2FE', icon: '#0284C7' },
];

// ─── Sidebar ──────────────────────────────────────────────────────────────

function Sidebar({ companyGroups, showMcq }: { companyGroups: { id: string; label: string }[]; showMcq: boolean }) {
  const navItems = [
    {
      id: 'popular-guides',
      label: 'Popular Guides',
      icon: TrendingUp,
    },
    {
      id: 'top-companies',
      label: 'Companies',
      icon: Building2,
      children: companyGroups,
    },
    ...(showMcq ? [{ id: 'mcq', label: 'MCQ', icon: Hash }] : []),
  ];

  return (
    <aside className="w-56 shrink-0 hidden lg:block">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 sticky top-6">
        <h2 className="text-base font-black text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-1.5 h-5 rounded-full bg-panda-green inline-block" />
          Interview Preparation
        </h2>
        <nav className="space-y-0.5">
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            if (item.children) {
              return (
                <div key={item.id} className={idx === 0 ? '' : 'pt-1'}>
                  <a
                    href={`#${item.id}`}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 rounded-xl transition"
                  >
                    <Icon size={15} /> {item.label}
                  </a>
                  <div className="ml-5 mt-0.5 space-y-0.5">
                    {item.children.map((child) => (
                      <a
                        key={child.id}
                        href={`#${child.id}`}
                        className="flex items-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium text-gray-500 hover:text-panda-green hover:bg-emerald-50 transition"
                      >
                        <ChevronRight size={11} /> {child.label}
                      </a>
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                  item.id === 'popular-guides'
                    ? 'text-panda-green bg-emerald-50'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Icon size={15} /> {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

// ─── Guide Card (dynamic) ─────────────────────────────────────────────────

function GuideCard({
  post,
  index,
  linkTo,
  ctaLabel,
}: {
  post: Post;
  index: number;
  linkTo?: string;
  ctaLabel?: string;
}) {
  const accent = CARD_ACCENTS[index % CARD_ACCENTS.length];
  const topic = post.postTerms?.[0]?.term?.name ?? 'Interview Questions';
  const bullets = [
    post.excerpt ?? `Basic to advanced interview questions for ${post.title}`,
    'Self practice with MCQs',
    'Practice coding problems from top companies',
  ];
  const target = linkTo ?? `/resources/interviews/${post.slug}`;
  const ctaText = ctaLabel ?? 'View details';

  return (
    <Link to={target} className="block group h-full">
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300 h-full flex flex-col">
        {/* Coloured header */}
        <div
          className="p-4 flex items-start gap-3"
          style={{ background: `linear-gradient(135deg, ${accent.from}, ${accent.to})` }}
        >
          <div className="w-11 h-11 rounded-xl bg-white shadow-sm flex items-center justify-center shrink-0">
            {post.thumbnailUrl ? (
              <img src={post.thumbnailUrl} alt={post.title} className="w-9 h-9 object-contain rounded-lg" />
            ) : (
              <Code2 size={20} style={{ color: accent.icon }} />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-400">{topic}</p>
            <h3 className="font-black text-gray-800 text-base leading-snug line-clamp-2 group-hover:text-panda-green transition">
              {post.title}
            </h3>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col flex-1">
          <ul className="space-y-2 flex-1 mb-4">
            {bullets.map((b, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-500 leading-snug">
                <span className="w-1.5 h-1.5 rounded-full bg-panda-green mt-1.5 shrink-0" />
                <span className="line-clamp-2">{b}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-50">
            <div className="flex items-center gap-3 text-xs text-gray-400 font-medium">
              <span className="flex items-center gap-0.5"><Heart size={11} /> {fmtNum(post.likeCount ?? 0)}</span>
              <span className="flex items-center gap-0.5"><Eye size={11} /> {fmtNum(post.viewCount ?? 0)}</span>
              <span className="flex items-center gap-0.5"><Clock size={11} /> {post.readTimeMinutes ?? 5}m</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-white bg-panda-green px-3 py-2 rounded-xl group-hover:bg-emerald-700 transition">
              {ctaText}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ─── Company Card (logo left · name right) ───────────────────────────────

function CompanyCard({ name, logo }: { name: string; logo: string }) {
  return (
    <div className="flex items-center gap-3 bg-white border border-gray-100 rounded-2xl px-4 py-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer group">
      <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center p-2 shrink-0">
        <img src={logo} alt={name} className="w-full h-full object-contain" />
      </div>
      <span className="text-sm font-bold text-gray-700 group-hover:text-panda-green transition leading-tight">{name}</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────

export default function InterviewListPage() {
  const [guides, setGuides] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await fetchPublicInterviews({ page: 1, limit: 6 });
        setGuides(res.data ?? []);
      } catch {/* no-op */ }
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-screen bg-[#F3F1E4] font-sans">

      {/* ── Dashboard Navbar ── */}
      <DashboardNavbar />

      {/* ── Breadcrumb ── */}
      <div className="bg-white border-b border-gray-100 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center gap-2 text-sm text-gray-400">
          <Link to="/" className="hover:text-panda-green transition font-medium flex items-center gap-1">
            <Home size={13} /> Home
          </Link>
          <span className="text-gray-300">/</span>
          <Link to="/resources" className="hover:text-panda-green transition font-medium">Resources</Link>
          <span className="text-gray-300">/</span>
          <span className="text-gray-700 font-semibold">Interview</span>
        </div>
      </div>

      {/* ── Hero Banner ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-0">
        <div className="relative overflow-hidden rounded-2xl" style={{ background: 'linear-gradient(135deg, #064E3B 0%, #065F46 50%, #047857 100%)' }}>
          <div
            className="absolute inset-0 opacity-20 bg-cover bg-center"
            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1573497620053-ea5300f94f21?w=1400&q=80')" }}
          />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(6,78,59,0.3), rgba(6,78,59,0.85))' }} />
          <div className="relative px-6 py-14 text-center">
            <h1 className="text-3xl lg:text-4xl font-black text-white tracking-tight drop-shadow-md">
              Technical Interview Questions
            </h1>
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex gap-7 items-start">

        {/* Left Sidebar */}
        <Sidebar companyGroups={COMPANY_GROUPS} showMcq={guides.length > 0} />

        {/* Main Content */}
        <main className="flex-1 min-w-0 space-y-8">

          {/* ── Popular Guides ── */}
          <section id="popular-guides">
            <div className="flex items-start gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#FCD34D' }}>
                <TrendingUp size={18} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900 leading-tight">Popular Guides</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Preparation is an important aspect of doing well during the job interview process.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl h-64 animate-pulse border border-gray-100" />
                ))}
              </div>
            ) : guides.length === 0 ? (
              <div className="bg-white rounded-2xl py-16 text-center border border-gray-100 shadow-sm">
                <Code2 size={32} className="text-gray-200 mx-auto mb-3" />
                <p className="font-black text-gray-500 text-sm">No guides published yet</p>
                <p className="text-gray-400 text-xs mt-1">Check back soon!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {guides.map((g, i) => <GuideCard key={g.id} post={g} index={i} />)}
              </div>
            )}
          </section>

          {/* ── Top Companies ── */}
          <section id="top-companies" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shrink-0">
                <Building2 size={18} className="text-white" />
              </div>
              <h2 className="text-xl font-black text-gray-900">Top Companies</h2>
            </div>
            <p className="text-sm text-gray-400 mb-7 ml-14 leading-relaxed">
              Every individual is unique, so it's no wonder that no two companies are alike as well especially when it comes to the hiring process.
            </p>

            {/* FAANG */}
            {COMPANY_GROUPS.map((group, idx) => (
              <div key={group.id} id={group.id} className={idx < COMPANY_GROUPS.length - 1 ? 'mb-8' : ''}>
                <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4">{group.label}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {group.companies.map((c) => <CompanyCard key={c.name} name={c.name} logo={c.logo} />)}
                </div>
                {idx < COMPANY_GROUPS.length - 1 && <div className="border-t border-gray-100 my-6" />}
              </div>
            ))}
          </section>

          {/* ── MCQ Practice ── */}
          <section id="mcq" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-rose-500 flex items-center justify-center shrink-0">
                <Hash size={18} className="text-white" />
              </div>
              <h2 className="text-xl font-black text-gray-900">MCQ Practice</h2>
            </div>
            <p className="text-sm text-gray-400 mb-7 ml-14 leading-relaxed">
              Jump into quick quizzes for each guide and test your interview readiness.
            </p>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl h-60 animate-pulse border border-gray-100" />
                ))}
              </div>
            ) : guides.length === 0 ? (
              <div className="bg-white rounded-2xl py-14 text-center border border-gray-100 shadow-sm">
                <Hash size={28} className="text-gray-200 mx-auto mb-3" />
                <p className="font-black text-gray-500 text-sm">No MCQ guides yet</p>
                <p className="text-gray-400 text-xs mt-1">Check back soon!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {guides.map((g, i) => (
                  <GuideCard
                    key={g.id}
                    post={g}
                    index={i}
                    linkTo={`/resources/interviews/${g.slug}?view=mcq`}
                    ctaLabel="Start MCQ"
                  />
                ))}
              </div>
            )}
          </section>

        </main>
      </div>
    </div>
  );
}
