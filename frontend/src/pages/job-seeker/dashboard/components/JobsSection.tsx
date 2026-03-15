import { useRecentJobs } from '../hooks/useRecentJobs';
import SectionHeader from './SectionHeader';
import SectionSkeleton from './SectionSkeleton';
import SectionError from './SectionError';
import SectionEmpty from './SectionEmpty';
import Carousel from './Carousel';
import JobCard from './JobCard';

export default function JobsSection() {
    const { data, loading, error, retry } = useRecentJobs();

    return (
        <section className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
            <SectionHeader title="Jobs handled in the last 24 hours" viewAllHref="/jobs" />
            <p className="text-sm text-gray-500 -mt-2 mb-5">See past 24 hours active job based upon your taste</p>

            {loading && <SectionSkeleton variant="job" />}

            {error && <SectionError onRetry={retry} />}

            {!loading && !error && data?.length === 0 && (
                <SectionEmpty message="No recent jobs found." />
            )}

            {!loading && !error && data && data.length > 0 && (
                <Carousel>
                    {data.map((job) => (
                        <JobCard key={job.id} {...job} />
                    ))}
                </Carousel>
            )}
        </section>
    );
}
