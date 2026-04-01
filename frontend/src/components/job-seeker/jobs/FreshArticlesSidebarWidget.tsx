import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { fetchPublicArticles } from '../../../pages/resources/services/resourceService';
import type { Post } from '../../../pages/resources/services/resourceService';

export function FreshArticlesSidebarWidget() {
    const [articles, setArticles] = useState<Post[]>([]);

    useEffect(() => {
        let mounted = true;

        const loadLatestArticles = async () => {
            try {
                const response = await fetchPublicArticles({
                    page: 1,
                    limit: 5,
                    sortBy: 'latest',
                    postType: 'article',
                    status: 'published',
                });

                if (!mounted) return;
                setArticles((response.data ?? []).slice(0, 5));
            } catch {
                if (!mounted) return;
                setArticles([]);
            }
        };

        loadLatestArticles();

        return () => {
            mounted = false;
        };
    }, []);

    return (
        <div
            className="rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-500"
            style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D2E5FF 100%)' }}
        >
            {/* Header Area */}
            <h3 className="font-['Plus_Jakarta_Sans'] font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-8">
                Fresh Articles for Your Career
            </h3>

            {/* Cards List */}
            <div className="space-y-4">
                {articles.map((article) => (
                    <Link
                        key={article.id}
                        to={`/resources/articles/${article.slug}`}
                        className="bg-white rounded-[1.2rem] p-4 flex gap-4 border border-white/50 shadow-sm hover:shadow-md transition-all cursor-pointer group/card"
                    >
                        {/* Left Side: Image */}
                        <div className="w-[100px] h-full shrink-0 overflow-hidden rounded-lg">
                            {article.thumbnailUrl ? (
                                <img
                                    src={article.thumbnailUrl}
                                    alt={article.title}
                                    className="w-full h-full object-cover group-hover/card:scale-110 transition-transform duration-700"
                                />
                            ) : (
                                <div className="w-full h-full bg-[#ECFDF5] flex items-center justify-center">
                                    <FileText size={20} className="text-[#059669]" />
                                </div>
                            )}
                        </div>

                        {/* Right Side: Text Information */}
                        <div className="flex-1 pt-0.5">
                            <h4 className="text-[14px] font-bold text-gray-800 leading-[1.3] line-clamp-3">
                                {article.title}
                            </h4>
                        </div>
                    </Link>
                ))}

                {articles.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-2">No articles yet.</p>
                )}
            </div>
        </div>
    );
}
