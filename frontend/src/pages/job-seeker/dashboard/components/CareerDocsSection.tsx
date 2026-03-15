import { useCareerDocs } from '../hooks/useCareerDocs';
import SectionHeader from './SectionHeader';
import SectionSkeleton from './SectionSkeleton';
import SectionError from './SectionError';
import CareerDocCard, { CareerDocPlaceholderCard } from './CareerDocCard';

export default function CareerDocsSection() {
    const { data, loading, error, retry } = useCareerDocs();

    // Pick the default (or first) resume and cover letter
    const resume = data?.find((d) => d.type === 'resume' && d.isDefault)
        ?? data?.find((d) => d.type === 'resume')
        ?? null;
    const coverLetter = data?.find((d) => d.type === 'cover-letter' && d.isDefault)
        ?? data?.find((d) => d.type === 'cover-letter')
        ?? null;

    const hasResume = resume !== null;
    const hasCoverLetter = coverLetter !== null;

    return (
        <section>
            <SectionHeader title="My Career Docs" viewAllHref="/resume-builder/directory" />
            <p className="text-sm text-gray-500 -mt-2 mb-5">
                Build, generate, and fine-tune your resumes and cover letters so you're ready for every opportunity.
            </p>

            {loading && <SectionSkeleton variant="doc" />}

            {error && <SectionError onRetry={retry} />}

            {!loading && !error && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
                    {/* Resume card or placeholder */}
                    {hasResume
                        ? <CareerDocCard key={`resume-${resume!.id}`} {...resume!} />
                        : <CareerDocPlaceholderCard type="resume" />
                    }

                    {/* Cover letter card or placeholder */}
                    {hasCoverLetter
                        ? <CareerDocCard key={`cl-${coverLetter!.id}`} {...coverLetter!} />
                        : <CareerDocPlaceholderCard type="cover-letter" />
                    }
                </div>
            )}
        </section>
    );
}
