import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, Star, UserPlus, FileText, ArrowRight, Twitter, Facebook, Instagram, Github } from 'lucide-react';
import type { Post } from '../services/resourceService';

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
                    <Link key={p.id} to={`/resources/articles/${p.slug}`} className="flex gap-3 group items-center">
                        {p.thumbnailUrl ? (
                            <img src={p.thumbnailUrl} alt="" className="w-16 h-12 rounded-lg object-cover flex-shrink-0" />
                        ) : (
                            <div className="w-16 h-12 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0">
                                <FileText size={16} className="text-gray-300" />
                            </div>
                        )}
                        <p className="text-[13px] font-semibold text-gray-700 group-hover:text-[#059669] line-clamp-2 leading-snug transition">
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
export function TopCreatorsSidebar({ creators, onFollow }: { creators: Author[], onFollow?: (id: string) => void }) {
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
                    <div key={c.id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img src={c.avatar || `https://ui-avatars.com/api/?name=${c.first_name}+${c.last_name}&background=random`} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-800 truncate">{c.first_name} {c.last_name}</p>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                                    <span className="flex items-center gap-0.5"><UserPlus size={10} /> {c.followersCount || '2.5k'} Followers</span>
                                </div>
                            </div>
                        </div>
                        <button
                            onClick={() => onFollow?.(c.id)}
                            className="px-4 py-1.5 bg-gray-900 text-white text-[11px] font-bold rounded-lg hover:bg-gray-800 transition flex-shrink-0"
                        >
                            Follow
                        </button>
                    </div>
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
        <div className="bg-[#F8FBFA] rounded-3xl p-8 border border-emerald-100/60 mb-10">
            <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                A Quikely Recap 📸
            </h3>
            <ul className="space-y-4">
                {items.map((item, i) => (
                    <li key={i} className="flex gap-3 text-[15px] text-gray-700 leading-relaxed font-medium italic">
                        <span className="w-2 h-2 rounded-full bg-[#059669] mt-2.5 flex-shrink-0" />
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
}
