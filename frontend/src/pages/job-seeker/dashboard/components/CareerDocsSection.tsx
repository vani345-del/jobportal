import { useCareerDocs } from '../hooks/useCareerDocs';
import SectionHeader from './SectionHeader';
import SectionSkeleton from './SectionSkeleton';
import SectionError from './SectionError';
import CareerDocCard, { CareerDocPlaceholderCard } from './CareerDocCard';

export default function CareerDocsSection() {
    const { data, loading, error, retry } = useCareerDocs();

    const resumes = (data ?? [])
        .filter((d) => d.type === 'resume')
        .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)))
        .slice(0, 3);
    const coverLetters = (data ?? [])
        .filter((d) => d.type === 'cover-letter')
        .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)))
        .slice(0, 3);

    const hasResume = resumes.length > 0;
    const hasCoverLetter = coverLetters.length > 0;

    return (
        <section>
            <SectionHeader title="My Career Docs" viewAllHref="/my-vault" />
            <p className="text-sm text-gray-500 -mt-2 mb-5">
                Build, generate, and fine-tune your resumes and cover letters so you're ready for every opportunity.
            </p>

            {loading && <SectionSkeleton variant="doc" />}

            {error && <SectionError onRetry={retry} />}

            {!loading && !error && (
                <div className="space-y-6">
                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Resumes</h4>
                        <div
                            className="grid gap-4"
                            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                        >
                            {hasResume
                                ? resumes.map((doc) => <CareerDocCard key={`resume-${doc.id}`} {...doc} />)
                                : <CareerDocPlaceholderCard type="resume" />}
                        </div>
                    </div>

                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Cover Letters</h4>
                        <div
                            className="grid gap-4"
                            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                        >
                            {hasCoverLetter
                                ? coverLetters.map((doc) => <CareerDocCard key={`cl-${doc.id}`} {...doc} />)
                                : <CareerDocPlaceholderCard type="cover-letter" />}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
