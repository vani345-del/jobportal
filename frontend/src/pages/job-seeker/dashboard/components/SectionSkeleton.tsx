interface SectionSkeletonProps {
    count?: number;
    variant: 'job' | 'company' | 'blog' | 'doc';
}

function JobSkeleton() {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3 min-w-[260px]">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-200 animate-pulse" />
                <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4 animate-pulse" />
                    <div className="h-3 bg-gray-100 rounded w-1/2 animate-pulse" />
                </div>
            </div>
            <div className="h-3 bg-gray-100 rounded w-2/3 animate-pulse" />
            <div className="flex gap-2">
                <div className="h-6 bg-gray-100 rounded-full w-16 animate-pulse" />
                <div className="h-6 bg-gray-100 rounded-full w-20 animate-pulse" />
            </div>
        </div>
    );
}

function CompanySkeleton() {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3 min-w-[260px]">
            <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-gray-200 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded w-1/2 animate-pulse" />
            </div>
            <div className="flex gap-2">
                <div className="h-5 bg-gray-100 rounded-full w-14 animate-pulse" />
                <div className="h-5 bg-gray-100 rounded-full w-18 animate-pulse" />
            </div>
            <div className="h-9 bg-gray-100 rounded-lg w-full animate-pulse" />
        </div>
    );
}

function BlogSkeleton() {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden min-w-[260px]">
            <div className="h-36 bg-gray-200 animate-pulse" />
            <div className="p-4 space-y-2">
                <div className="h-5 bg-gray-100 rounded-full w-16 animate-pulse" />
                <div className="h-4 bg-gray-200 rounded w-3/4 animate-pulse" />
                <div className="h-3 bg-gray-100 rounded w-1/2 animate-pulse" />
            </div>
        </div>
    );
}

function DocSkeleton() {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden min-w-[260px]">
            <div className="h-40 bg-gray-200 animate-pulse" />
            <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-2/3 animate-pulse" />
                <div className="h-3 bg-gray-100 rounded w-1/3 animate-pulse" />
            </div>
        </div>
    );
}

const skeletonMap = {
    job: JobSkeleton,
    company: CompanySkeleton,
    blog: BlogSkeleton,
    doc: DocSkeleton,
};

export default function SectionSkeleton({ count = 3, variant }: SectionSkeletonProps) {
    const Card = skeletonMap[variant];

    return (
        <div className="flex gap-4 overflow-hidden" data-testid="section-skeleton">
            {Array.from({ length: count }).map((_, i) => (
                <Card key={i} />
            ))}
        </div>
    );
}
