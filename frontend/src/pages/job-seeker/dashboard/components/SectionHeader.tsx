import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface SectionHeaderProps {
    title: string;
    onViewAll?: () => void;
    viewAllHref?: string;
}

const viewAllClasses =
    'text-[#059669] text-xs sm:text-sm font-bold flex items-center gap-1 hover:underline whitespace-nowrap shrink-0';

export default function SectionHeader({ title, onViewAll, viewAllHref }: SectionHeaderProps) {
    const chevron = <ChevronRight size={14} />;

    return (
        <div className="flex justify-between items-center gap-2 mb-3">
            <h2 className="text-base sm:text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2 min-w-0 truncate">
                {title.startsWith('Panda') && <span className="text-xl shrink-0">🐼</span>}
                <span className="truncate">{title}</span>
            </h2>

            {viewAllHref && (
                <Link to={viewAllHref} className={viewAllClasses}>
                    View All {chevron}
                </Link>
            )}

            {!viewAllHref && onViewAll && (
                <button onClick={onViewAll} className={viewAllClasses}>
                    View All {chevron}
                </button>
            )}
        </div>
    );
}
