import { useRef, useState, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CarouselProps {
    children: React.ReactNode;
    className?: string;
}

const SCROLL_AMOUNT = 300;

export default function Carousel({ children, className }: CarouselProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const updateScrollState = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 0);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    }, []);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        updateScrollState();

        const observer = new ResizeObserver(() => updateScrollState());
        observer.observe(el);
        return () => observer.disconnect();
    }, [updateScrollState]);

    const scrollBy = useCallback(
        (direction: 'left' | 'right') => {
            const el = scrollRef.current;
            if (!el) return;
            const amount = direction === 'left' ? -SCROLL_AMOUNT : SCROLL_AMOUNT;
            el.scrollBy({ left: amount, behavior: 'smooth' });
        },
        [],
    );

    return (
        <div className={`relative ${className ?? ''}`} data-testid="carousel">
            {canScrollLeft && (
                <button
                    onClick={() => scrollBy('left')}
                    aria-label="Scroll left"
                    className="absolute top-1/2 -translate-y-1/2 z-10 w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#FEF3C7] flex items-center justify-center text-gray-600 shadow-sm hover:bg-[#FDE68A] transition-colors -left-4 md:-left-5"
                >
                    <ChevronLeft size={18} className="md:w-6 md:h-6" />
                </button>
            )}

            <div
                ref={scrollRef}
                onScroll={updateScrollState}
                className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory scrollbar-hide"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
                {children}
            </div>

            {canScrollRight && (
                <button
                    onClick={() => scrollBy('right')}
                    aria-label="Scroll right"
                    className="absolute top-1/2 -translate-y-1/2 z-10 w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#FEF3C7] flex items-center justify-center text-gray-600 shadow-sm hover:bg-[#FDE68A] transition-colors -right-4 md:-right-5"
                >
                    <ChevronRight size={18} className="md:w-6 md:h-6" />
                </button>
            )}
        </div>
    );
}
