import { useNavigate } from 'react-router-dom';
import type { DashboardArticle } from '../types';

function formatDate(dateStr?: string): string | null {
    if (!dateStr) return null;
    try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return null;
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    } catch {
        return null;
    }
}

export default function BlogCard(props: DashboardArticle) {
    const { slug, title, coverImage, category, authorName, publishedDate } = props;

    const navigate = useNavigate();
    const formattedDate = formatDate(publishedDate);

    const handleClick = () => navigate(`/resources/articles/${slug}`);
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
        }
    };

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            className="group cursor-pointer"
        >
            {/* Cover image */}
            <div className="relative h-48 rounded-xl overflow-hidden mb-3">
                {coverImage ? (
                    <img
                        src={coverImage}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <div className="w-full h-full bg-gray-200" aria-hidden="true" />
                )}
                {category && (
                    <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-bold text-gray-800">
                        {category}
                    </span>
                )}
            </div>

            {/* Title */}
            <h4 className="font-bold text-gray-900 text-sm mb-1 group-hover:text-[#059669] transition-colors line-clamp-2">
                {title}
            </h4>

            {/* Author + Date */}
            <div className="flex items-center gap-2 text-[10px] text-gray-400">
                {authorName && (
                    <>
                        <div className="w-4 h-4 rounded-full bg-gray-200 shrink-0" aria-hidden="true" />
                        <span>{authorName}</span>
                    </>
                )}
                {formattedDate && (
                    <>
                        {authorName && <span aria-hidden="true">·</span>}
                        <time dateTime={publishedDate}>{formattedDate}</time>
                    </>
                )}
            </div>
        </div>
    );
}
