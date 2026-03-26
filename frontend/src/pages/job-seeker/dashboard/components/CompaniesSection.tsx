import { useFeaturedCompanies } from '../hooks/useFeaturedCompanies';
import SectionHeader from './SectionHeader';
import SectionSkeleton from './SectionSkeleton';
import SectionError from './SectionError';
import SectionEmpty from './SectionEmpty';
import Carousel from './Carousel';
import EntityCard from '../../../../components/job-seeker/common/EntityCard';

export default function CompaniesSection() {
    const { data, loading, error, retry } = useFeaturedCompanies();

    return (
        <section className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
            <SectionHeader title="Panda's Premier Picks" viewAllHref="/companies" />
            <p className="text-sm text-gray-500 -mt-2 mb-5">Browse exciting opportunities from leading brands! 🐼</p>

            {loading && <SectionSkeleton variant="company" />}

            {error && <SectionError onRetry={retry} />}

            {!loading && !error && data?.length === 0 && (
                <SectionEmpty message="No featured companies available." />
            )}

            {!loading && !error && data && data.length > 0 && (
                <Carousel>
                    {data.map((company: any, index: number) => {
                        const safeKey = typeof company.id === 'string' || typeof company.id === 'number' 
                            ? company.id 
                            : index;
                            
                        return (
                            <div key={`section-featured-${safeKey}-${index}`} className="w-[300px] sm:w-[340px] flex-shrink-0 snap-start">
                                <EntityCard type="company" data={company} />
                            </div>
                        );
                    })}
                </Carousel>
            )}
        </section>
    );
}
