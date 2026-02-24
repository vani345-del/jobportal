import { motion } from 'framer-motion';

export default function JobDetailsLoadingSkeleton() {
    const pulseVariants = {
        initial: { opacity: 0.6 },
        animate: { opacity: 1 }
    };

    const pulseTransition = {
        repeat: Infinity,
        repeatType: 'reverse' as const,
        duration: 1
    };

    return (
        <div className="space-y-6">
            {/* Header Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="flex gap-4 items-start">
                    {/* Logo skeleton */}
                    <div className="w-20 h-20 bg-gray-200 rounded-lg shrink-0"></div>
                    <div className="flex-1 space-y-3">
                        {/* Title skeleton */}
                        <div className="h-6 bg-gray-200 rounded-lg w-3/4"></div>
                        {/* Company skeleton */}
                        <div className="h-4 bg-gray-200 rounded-lg w-1/2"></div>
                        {/* Badges skeleton */}
                        <div className="flex gap-3">
                            <div className="h-6 bg-gray-200 rounded-full w-32"></div>
                            <div className="h-6 bg-gray-200 rounded-full w-20"></div>
                        </div>
                    </div>
                </div>
                {/* Buttons skeleton */}
                <div className="flex gap-3 mt-4">
                    <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                    <div className="h-10 bg-gray-200 rounded-xl w-32"></div>
                    <div className="h-10 bg-gray-200 rounded-xl w-32"></div>
                </div>
            </motion.div>

            {/* Keywords Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-48 mb-4"></div>
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                        <div key={i} className="h-8 bg-gray-200 rounded-full w-24"></div>
                    ))}
                </div>
            </motion.div>

            {/* Content Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-40 mb-4"></div>
                <div className="space-y-3">
                    <div className="h-4 bg-gray-200 rounded-lg w-full"></div>
                    <div className="h-4 bg-gray-200 rounded-lg w-full"></div>
                    <div className="h-4 bg-gray-200 rounded-lg w-3/4"></div>
                </div>
            </motion.div>

            {/* Responsibilities Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-48 mb-4"></div>
                <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-gray-200 rounded-full mt-2"></div>
                            <div className="h-4 bg-gray-200 rounded-lg flex-1"></div>
                        </div>
                    ))}
                </div>
            </motion.div>

            {/* Skills Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-40 mb-4"></div>
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="h-8 bg-gray-200 rounded-full w-28"></div>
                    ))}
                </div>
            </motion.div>

            {/* Additional Details Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-48 mb-4"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gray-200 rounded-lg shrink-0"></div>
                            <div className="flex-1 space-y-2">
                                <div className="h-3 bg-gray-200 rounded w-20"></div>
                                <div className="h-4 bg-gray-200 rounded w-32"></div>
                            </div>
                        </div>
                    ))}
                </div>
            </motion.div>

            {/* Similar Jobs Skeleton */}
            <motion.div
                variants={pulseVariants}
                initial="initial"
                animate="animate"
                transition={pulseTransition}
                className="bg-white rounded-[1.5rem] border border-gray-100 p-6"
            >
                <div className="h-5 bg-gray-200 rounded-lg w-32 mb-6"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-64 bg-gray-200 rounded-[1.5rem]"></div>
                    ))}
                </div>
            </motion.div>
        </div>
    );
}
