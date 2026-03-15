import { useState } from 'react';
import { useArticles } from '../hooks/useArticles';
import SectionHeader from './SectionHeader';
import SectionSkeleton from './SectionSkeleton';
import SectionError from './SectionError';
import SectionEmpty from './SectionEmpty';
import BlogCard from './BlogCard';
import Carousel from './Carousel';

// Same core tabs as ArticleListPage
const TABS: { label: string; slug: string | null }[] = [
    { label: 'All', slug: null },
    { label: 'Career', slug: 'career' },
    { label: 'Work Strategy', slug: 'work-strategy' },
    { label: 'Study', slug: 'study' },
    { label: 'Job Life', slug: 'job-life' },
    { label: 'Guidance', slug: 'guidance' },
    { label: 'Scope of Future', slug: 'scope-of-future' },
];

export default function BlogsSection() {
    const [activeTab, setActiveTab] = useState('All');
    const slug = TABS.find((t) => t.label === activeTab)?.slug ?? undefined;
    const { data, loading, error, retry } = useArticles(slug || undefined);

    return (
        <section className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
            <SectionHeader title="Trending Blogs to Boost Your Life" viewAllHref="/resources/articles" />
            <p className="text-sm text-gray-500 -mt-2 mb-4">Browse exciting opportunities from leading brands! 🐼</p>

            {/* Category tabs — same style as ArticleListPage */}
            <div className="flex gap-2 mb-5 overflow-x-auto pb-1 scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
                {TABS.map((t) => (
                    <button
                        key={t.label}
                        onClick={() => setActiveTab(t.label)}
                        className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${activeTab === t.label
                                ? 'bg-[#059669] text-white shadow-sm'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {loading && <SectionSkeleton variant="blog" />}
            {error && <SectionError onRetry={retry} />}
            {!loading && !error && data?.length === 0 && (
                <SectionEmpty message="No articles found for this category." />
            )}
            {!loading && !error && data && data.length > 0 && (
                <Carousel>
                    {data.map((article) => (
                        <div key={article.slug} className="min-w-[280px] max-w-[320px] flex-shrink-0 snap-start">
                            <BlogCard {...article} />
                        </div>
                    ))}
                </Carousel>
            )}
        </section>
    );
}
