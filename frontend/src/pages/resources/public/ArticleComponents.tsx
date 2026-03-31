import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, Star, UserPlus, FileText, ArrowRight, Twitter, Facebook, Instagram, Github } from 'lucide-react';
import type { Post } from '../services/resourceService';

const PAYWALL_GRASS_IMAGE = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770112924/smallgraces_nfrfoz.png';
const PAYWALL_PANDA_IMAGE = 'https://res.cloudinary.com/dinjlr7se/image/upload/v1774848194/3749fcb7-353d-4353-b6b1-776beba5e9e3_1_cxmbip.png';

// --- Types ---
interface Author {
    id: string;
    first_name: string;
    last_name: string;
    avatar?: string;
    current_position?: string;
    followersCount?: number;
    following?: boolean;
}

// --- Components ---

/**
 * Navigation Breadcrumbs
 */
export function ArticleBreadcrumbs({ articleTitle }: { articleTitle?: string }) {
    return (
        <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
            <Link to="/" className="hover:text-[#059669] transition flex items-center">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current">
                    <path d="M12 3L4 9v12h5v-7h6v7h5V9z" />
                </svg>
            </Link>
            <span>&gt;</span>
            <Link to="/resources" className="hover:text-[#059669] transition">Resources</Link>
            <span>&gt;</span>
            <Link to="/resources/articles" className="hover:text-[#059669] transition">Article</Link>
            {articleTitle && (
                <>
                    <span>&gt;</span>
                    <span className="text-[#059669] font-medium truncate max-w-[200px]">{articleTitle}</span>
                </>
            )}
        </nav>
    );
}

/**
 * "Fresh Articles for Your Career" Sidebar
 */
export function FreshArticlesSidebar({ posts }: { posts: Post[] }) {
    return (
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <BookOpen size={16} className="text-blue-500" />
                </div>
                <h3 className="font-bold text-gray-800 text-[15px]">Fresh Articles for Your Career</h3>
            </div>
            <div className="space-y-4">
                {posts.slice(0, 4).map((p) => (
                    <Link key={p.id} to={`/resources/articles/${p.slug}`} className="flex gap-4 group items-start">
                        {p.thumbnailUrl ? (
                            <img src={p.thumbnailUrl} alt="" className="w-20 h-16 rounded-lg object-cover shrink-0" />
                        ) : (
                            <div className="w-20 h-16 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
                                <FileText size={18} className="text-gray-300" />
                            </div>
                        )}
                        <p className="text-[14px] font-semibold text-gray-700 group-hover:text-panda-green line-clamp-2 leading-snug transition">
                            {p.title}
                        </p>
                    </Link>
                ))}
            </div>
        </div>
    );
}

/**
 * "Top Creator should follow for Job Contents" Sidebar
 */
export function TopCreatorsSidebar({
    creators,
    onFollow,
    currentUserId,
    followLoadingId,
}: {
    creators: Author[];
    onFollow?: (id: string) => void;
    currentUserId?: string | number;
    followLoadingId?: string | null;
}) {
    return (
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mt-6">
            <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                    <Star size={16} className="text-red-500" />
                </div>
                <h3 className="font-bold text-gray-800 text-[15px]">Top Creator should follow for Job Contents</h3>
            </div>
            <div className="space-y-4">
                {creators.map((c) => (
                    (() => {
                        const isSelf = currentUserId && String(currentUserId) === c.id;
                        const isLoading = followLoadingId === c.id;
                        return (
                    <div key={c.id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img src={c.avatar || `https://ui-avatars.com/api/?name=${c.first_name}+${c.last_name}&background=random`} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-800 truncate">{c.first_name} {c.last_name}</p>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                                    <span className="flex items-center gap-0.5"><UserPlus size={10} /> {c.followersCount ?? 0} Followers</span>
                                </div>
                            </div>
                        </div>
                        {isSelf ? (
                            <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-full">You</span>
                        ) : (
                            <button
                                onClick={() => onFollow?.(c.id)}
                                disabled={isLoading}
                                className="px-4 py-1.5 bg-gray-900 text-white text-[11px] font-bold rounded-lg hover:bg-gray-800 transition flex-shrink-0 disabled:opacity-60"
                            >
                                {c.following ? 'Following' : isLoading ? 'Following…' : 'Follow'}
                            </button>
                        )}
                    </div>
                        );
                    })()
                ))}
            </div>
        </div>
    );
}

/**
 * Author Bio Card for bottom of article
 */
export function AuthorBioCard({ author, onFollow }: { author: Author, onFollow?: () => void }) {
    const navigate = useNavigate();
    const profileUrl = `/resources/authors/${author.id}`;

    return (
        <div
            onClick={() => navigate(profileUrl)}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col sm:flex-row items-center sm:items-start gap-6 mt-12 mb-8 relative cursor-pointer hover:shadow-md transition-all group"
        >
            <div className="flex-shrink-0">
                <img
                    src={author.avatar || `https://ui-avatars.com/api/?name=${author.first_name}+${author.last_name}&background=random`}
                    alt=""
                    className="w-24 h-24 rounded-full object-cover border-4 border-gray-50 group-hover:border-[#059669] transition-colors"
                />
            </div>
            <div className="flex-1 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-3">
                    <div>
                        <h4 className="text-xl font-bold text-gray-900 group-hover:text-[#059669] transition-colors">{author.first_name} {author.last_name}</h4>
                        <p className="text-sm text-[#059669] font-medium">{author.current_position || 'Career Strategist @ CareerPanda'}</p>
                    </div>
                    <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2 mr-2">
                            <a href="#" className="p-2 bg-gray-50 rounded-full text-gray-400 hover:text-blue-400 hover:bg-blue-50 transition-all">
                                <Twitter size={16} />
                            </a>
                            <a href="#" className="p-2 bg-gray-50 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all">
                                <Facebook size={16} />
                            </a>
                            <a href="#" className="p-2 bg-gray-50 rounded-full text-gray-400 hover:text-pink-600 hover:bg-pink-50 transition-all">
                                <Instagram size={16} />
                            </a>
                            <a href="#" className="p-2 bg-gray-50 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-all">
                                <Github size={16} />
                            </a>
                        </div>
                        <button
                            onClick={onFollow}
                            className="px-6 py-2 bg-gray-900 text-white text-sm font-bold rounded-xl hover:bg-gray-800 transition"
                        >
                            {author.following ? 'Following' : 'Follow'}
                        </button>
                    </div>
                </div>
                <p className="text-sm text-gray-500 leading-relaxed max-w-2xl">
                    Empowering professionals with actionable career advice, industry insights, and strategic growth techniques. Follow for daily updates on the job market and personal branding.
                </p>
            </div>
        </div>
    );
}

/**
 * "Up Next Waiting For You" Card
 */
export function UpNextCard({ post }: { post: Post }) {
    return (
        <div className="mt-8 bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 flex flex-col lg:flex-row items-center gap-12 border-l-[12px] border-l-[#059669]">
            <div className="flex-1 text-center lg:text-left">
                <p className="text-[#059669] font-bold text-sm mb-4 uppercase tracking-[0.15em]">Up Next Waiting For You</p>
                <h2 className="text-3xl lg:text-4xl font-extrabold text-gray-900 leading-tight mb-8">
                    {post.title}
                </h2>
                <Link to={`/resources/articles/${post.slug}`} className="inline-flex items-center gap-3 bg-[#059669] text-white px-10 py-4 rounded-full font-bold hover:bg-emerald-700 transition shadow-xl shadow-emerald-100">
                    Read Article <ArrowRight size={20} />
                </Link>
            </div>
            <div className="w-full lg:w-[400px] h-[250px] rounded-[2rem] overflow-hidden shadow-2xl flex-shrink-0">
                <img src={post.thumbnailUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=2070&auto=format&fit=crop'} alt="" className="w-full h-full object-cover" />
            </div>
        </div>
    );
}

/**
 * Quick Recap Card (Bullet points from content)
 */
export function QuickRecapCard({ items }: { items: string[] }) {
    if (!items || items.length === 0) return null;
    return (
        <div className="mb-10 rounded-[2rem] border border-[#cfe6db] bg-white/82 p-7 shadow-[0_16px_42px_rgba(34,39,28,0.06)] sm:p-8">
            <h3 className="mb-5 flex items-center gap-2 text-lg font-black tracking-[-0.02em] text-gray-900 sm:text-xl">
                A Quick Recap 📸
            </h3>
            <ul className="space-y-3.5">
                {items.map((item, i) => (
                    <li key={i} className="flex gap-3 text-[15px] font-medium italic leading-7 text-[#4a4f47]">
                        <span className="mt-2.5 h-2 w-2 flex-shrink-0 rounded-full bg-[#059669]" />
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function ArticleAccessCard({
    variant,
    onUpgrade,
    userName,
    authorName,
}: {
    variant: 'basic' | 'pro';
    onUpgrade?: () => void;
    userName?: string;
    authorName?: string;
}) {
    const isBasic = variant === 'basic';
    const displayName = userName?.trim() || 'Friend';
    const displayAuthor = authorName?.trim() || 'The author';
    const bulletPoints = isBasic
        ? [
            'Access all member-only career stories on Career Panda',
            'Read everything on Career Panda, including exclusive stories',
            'Support the career experts and authors you follow most',
            'Help build an ad-free, independent career platform',
        ]
        : [
            'Unlock the full article and every Pro-only deep dive',
            'Access advanced career strategy guides and premium insights',
            'Keep supporting independent career journalism on Career Panda',
        ];

    return (
        <section className="relative overflow-hidden bg-[linear-gradient(180deg,#fffdf7_0%,#fbf6e7_25%,#f1e6ca_100%)] pt-10 text-center sm:pt-14">
            <div className="pointer-events-none absolute inset-x-8 top-0 h-28 rounded-b-[999px] bg-white/55 blur-3xl" />

            {/* Content — normal flow, always above panda */}
            <div className="relative z-10 mx-auto max-w-2xl px-6">
                <h2 className="text-[2rem] font-black leading-[1.1] tracking-[-0.03em] text-[#252525] sm:text-[2.55rem] lg:text-[2.95rem]">
                    {isBasic ? (
                        <>{displayName} 👋,{' '}<span className="text-[#10a36a]">become a member</span> to read this story and everything on Career Panda.</>
                    ) : (
                        <>Unlock this story with <span className="text-[#10a36a]">Career Panda Pro</span>.</>
                    )}
                </h2>

                <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#5b5b54] sm:text-base">
                    {isBasic
                        ? `${displayAuthor} has placed this story behind our paywall. Become a Career Panda member to unlock full access to career stories, insights, and job tools`
                        : 'This story is reserved for Pro members. Upgrade to Career Panda Pro to unlock every deep-dive guide, premium insight, and advanced job-search tool.'
                    }
                </p>

                <div className="mx-auto mt-8 max-w-[36rem] space-y-3 text-left">
                    {bulletPoints.map((point) => (
                        <div key={point} className="flex items-start gap-3 px-1">
                            <span className="mt-[11px] inline-flex h-3.5 w-3.5 flex-shrink-0 rotate-45 items-center justify-center rounded-[4px] bg-gradient-to-br from-[#30c99d] via-[#18a97e] to-[#088f6a] shadow-[0_6px_14px_rgba(24,169,126,0.28)]" />
                            <p className="text-[15px] font-medium leading-7 text-[#2f342f]">{point}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Button + panda + grass — stacked in flow so button is always above panda */}
            <div className="mt-8 flex flex-col items-center">
                <button
                    type="button"
                    onClick={onUpgrade}
                    className="relative z-10 mb-8 inline-flex items-center gap-2 rounded-2xl border border-[#dce6dc] bg-white px-8 py-3.5 text-sm font-black text-[#0f8f68] shadow-[0_12px_28px_rgba(15,143,104,0.14)] transition hover:-translate-y-0.5 hover:bg-[#fcfffe]"
                >
                    {isBasic ? 'Upgrade Now 💚' : 'Go Pro Now 🚀'}
                </button>

                {/* Panda sits on top of grass — both in flow */}
                <div className="relative w-full">
                    <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
                        <div className="h-20 w-[240px] rounded-full bg-white/55 blur-3xl sm:w-[300px]" />
                    </div>
                    <div className="flex justify-center">
                        <img
                            src={PAYWALL_PANDA_IMAGE}
                            alt="Career Panda membership panda"
                            className="relative z-[5] w-[150px] sm:w-[185px]"
                        />
                    </div>
                    <img
                        src={PAYWALL_GRASS_IMAGE}
                        alt=""
                        aria-hidden="true"
                        className="block h-14 w-full object-cover sm:h-20"
                    />
                </div>
            </div>
        </section>
    );
}
