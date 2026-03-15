import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';

interface SectionEmptyProps {
    message: string;
    actionLabel?: string;
    actionHref?: string;
}

export default function SectionEmpty({
    message,
    actionLabel,
    actionHref,
}: SectionEmptyProps) {
    return (
        <div
            className="flex flex-col items-center justify-center py-12 px-4 text-center"
            data-testid="section-empty"
        >
            <Inbox className="w-10 h-10 text-gray-400 mb-3" />
            <p className="text-gray-600 text-sm md:text-base mb-4">{message}</p>
            {actionLabel && actionHref && (
                <Link
                    to={actionHref}
                    className="px-5 py-2 bg-[#059669] text-white text-sm font-medium rounded-lg hover:bg-[#047857] transition-colors"
                >
                    {actionLabel}
                </Link>
            )}
        </div>
    );
}
