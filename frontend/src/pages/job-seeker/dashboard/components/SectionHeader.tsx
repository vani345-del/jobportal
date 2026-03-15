import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface SectionHeaderProps {
    title: string;
    onViewAll?: () => void;
    viewAllHref?: string;
}

const viewAllClasses =
    'text-[#059669] text-sm font-bold flex items-center gap-1 hover:underline';

export default function SectionHeader({ title, onViewAll, viewAllHref }: SectionHeaderProps) {
    const chevron = <ChevronRight size={14} />;

    return (
        <div className="flex justify-between items-end mb-3">
            <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                {title.startsWith('Panda') && <span className="text-xl">🐼</span>}
                {title}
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
