import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import EntityCard from '../common/EntityCard';

interface JobCarouselProps {
    jobs: any[]; // Using any to match current slice state, ideally should be Job interface
}

const JobCarousel: React.FC<JobCarouselProps> = ({ jobs }) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const [itemsToShow, setItemsToShow] = useState(3);

    // Responsive items count
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth < 768) {
                setItemsToShow(1);
            } else if (window.innerWidth < 1024) {
                setItemsToShow(2);
            } else {
                setItemsToShow(2); // Keep it 2 for jobs in the sidebar layout context, or 3?
                // The user said "shows one row with left and right arrow same like featuressection card".
                // In CompanyDetails, the main content area (col-span-9) is wide enough for 2-3 cards.
                // Let's stick to 2 for better visibility or 3 if space allows.
                // Given the sidebar takes 3 cols, main is 9 cols. 
                // Let's try 2 items to make them prominent and readable details.
                // Actually FeaturedCarousel uses 3. Let's start with 2 as cards are detailed.
                setItemsToShow(3);
            }
        };

        handleResize(); // Initial
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const nextSlide = () => {
        setActiveIndex((prev) => {
            const maxIndex = Math.max(0, jobs.length - itemsToShow);
            return prev < maxIndex ? prev + 1 : prev;
        });
    };

    const prevSlide = () => {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
    };

    const maxIndex = Math.max(0, jobs.length - itemsToShow);

    return (
        <div className="relative w-full">
            <div className="flex items-center">
                {/* Left Arrow */}
                {jobs.length > itemsToShow && (
                    <button
                        onClick={prevSlide}
                        className={`absolute -left-3 md:-left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#FEF08A] rounded-full shadow-lg border border-yellow-100 flex items-center justify-center hover:bg-[#FDE047] text-yellow-900 transition-all ${activeIndex === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                        disabled={activeIndex === 0}
                    >
                        <ChevronLeft size={20} />
                    </button>
                )}

                {/* Track Window */}
                <div className="overflow-hidden w-full px-1 py-4 -my-4">
                    <motion.div
                        className="flex gap-6"
                        animate={{
                            x: `calc(-${activeIndex} * ((100% - ${(itemsToShow - 1) * 24}px) / ${itemsToShow} + 24px))`
                        }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    >
                        {jobs.map((job) => (
                            <div
                                key={job.id}
                                className="shrink-0"
                                style={{
                                    width: `calc((100% - ${(itemsToShow - 1) * 24}px) / ${itemsToShow})`
                                }}
                            >
                                <EntityCard type="job" data={job} layout="column" />
                            </div>
                        ))}
                    </motion.div>
                </div>

                {/* Right Arrow */}
                {jobs.length > itemsToShow && (
                    <button
                        onClick={nextSlide}
                        className={`absolute -right-3 md:-right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-[#FEF08A] rounded-full shadow-lg border border-yellow-100 flex items-center justify-center hover:bg-[#FDE047] text-yellow-900 transition-all ${activeIndex >= maxIndex ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                        disabled={activeIndex >= maxIndex}
                    >
                        <ChevronRight size={20} />
                    </button>
                )}
            </div>
        </div>
    );
};

export default JobCarousel;
