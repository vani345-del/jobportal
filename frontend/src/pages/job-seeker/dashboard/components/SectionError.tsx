import { AlertCircle } from 'lucide-react';

interface SectionErrorProps {
    message?: string;
    onRetry: () => void;
}

export default function SectionError({
    message = 'Unable to load data. Please try again.',
    onRetry,
}: SectionErrorProps) {
    return (
        <div
            className="flex flex-col items-center justify-center py-12 px-4 text-center"
            data-testid="section-error"
        >
            <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
            <p className="text-gray-600 text-sm md:text-base mb-4">{message}</p>
            <button
                onClick={onRetry}
                className="px-5 py-2 bg-[#059669] text-white text-sm font-medium rounded-lg hover:bg-[#047857] transition-colors"
            >
                Retry
            </button>
        </div>
    );
}
