import { useCareerDocs } from '../hooks/useCareerDocs';
import { Link } from 'react-router-dom';
import SectionHeader from './SectionHeader';
import SectionError from './SectionError';
import CareerDocCard from './CareerDocCard';
import { isEligibleCareerResume } from '../utils/resumeVisibility';

export default function CareerDocsSection() {
    const { data, loading, error, retry } = useCareerDocs({ includeDefaultResumes: true });

    const byRecent = (a: { updatedAt?: string }, b: { updatedAt?: string }) => {
        const at = new Date(a.updatedAt || 0).getTime();
        const bt = new Date(b.updatedAt || 0).getTime();
        return bt - at;
    };

    const resumes = (data ?? [])
        .filter(isEligibleCareerResume)
        .sort(byRecent)
        .slice(0, 4);
    const coverLetters = (data ?? [])
        .filter((d) => d.type === 'cover-letter')
        .sort(byRecent)
        .slice(0, 4);

    const hasResume = resumes.length > 0;
    const hasCoverLetter = coverLetters.length > 0;

    return (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 md:p-6">
            <SectionHeader title="My Career Docs" viewAllHref="/my-vault" />
            <p className="text-sm text-gray-500 -mt-2 mb-5">
                Build, generate, and fine-tune your resumes and cover letters so you're ready for every opportunity.
            </p>

            {loading && (
                <div className="space-y-6">
                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Resumes</h4>
                        <div
                            className="grid gap-4"
                            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                        >
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={`resume-skeleton-${i}`} className="bg-white border border-gray-200 rounded-xl p-3 animate-pulse h-85" />
                            ))}
                        </div>
                    </div>

                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Cover Letters</h4>
                        <div
                            className="grid gap-4"
                            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                        >
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={`cl-skeleton-${i}`} className="bg-white border border-gray-200 rounded-xl p-3 animate-pulse h-85" />
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {error && <SectionError onRetry={retry} />}

            {!loading && !error && (
                <div className="space-y-6">
                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Resumes</h4>
                        {hasResume ? (
                            <div
                                className="grid gap-4"
                                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                            >
                                {resumes.map((doc) => <CareerDocCard key={`resume-${doc.id}`} {...doc} />)}
                            </div>
                        ) : (
                            <div>
                                <Link to="/resume-builder" className="inline-flex items-center justify-center bg-panda-green text-white text-sm font-bold px-4 py-2 rounded-lg hover:bg-[#047857] transition-colors">
                                    Generate Resume
                                </Link>
                            </div>
                        )}
                    </div>

                    <div>
                        <h4 className="text-sm font-bold text-gray-800 mb-3">Cover Letters</h4>
                        {hasCoverLetter ? (
                            <div
                                className="grid gap-4"
                                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 280px))' }}
                            >
                                {coverLetters.map((doc) => <CareerDocCard key={`cl-${doc.id}`} {...doc} />)}
                            </div>
                        ) : (
                            <div>
                                <Link to="/cover-letters" className="inline-flex items-center justify-center bg-panda-green text-white text-sm font-bold px-4 py-2 rounded-lg hover:bg-[#047857] transition-colors">
                                    Generate Cover Letter
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}
