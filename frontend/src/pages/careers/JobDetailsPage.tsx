import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import DOMPurify from 'dompurify';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';

type JobDetails = {
  id: number;
  title: string;
  description: string;
  department: string;
  location: string;
  employment_type: string;
  requirements?: string;
  responsibilities?: string;
  salary_range?: string;
  tags?: string[];
  is_active: boolean;
  created_at: string;
};

const richTextClass =
  'text-[0.95rem] md:text-[1rem] leading-relaxed text-[#374151] [&_ul]:list-disc [&_ul]:ml-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:ml-5 [&_ol]:mb-3 [&_li]:mb-1 [&_p]:mb-3 [&_a]:text-blue-600 [&_a]:underline';

export default function JobDetailsPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<JobDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchJob = async () => {
      try {
        setLoading(true);
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
        const response = await axios.get(`${API_URL}/api/careers/public/${jobId}`);
        setJob(response.data);
      } catch (err) {
        console.error('Error fetching job details:', err);
        setError('We could not load this role. It may have been removed or is no longer active.');
      } finally {
        setLoading(false);
      }
    };

    if (jobId) {
      fetchJob();
    }
  }, [jobId]);

  const handleApply = () => {
    if (job) {
      navigate(`/careers/${job.id}/apply`);
    }
  };

  const handleBack = () => {
    navigate('/careers');
  };

  // Build the displayable tags: prefer admin-provided tags; otherwise fall back
  // to employment_type / location / salary_range so the details page is never empty.
  const allTags: string[] = (() => {
    if (!job) return [];
    if (job.tags && job.tags.length > 0) return job.tags;
    return [job.employment_type, job.location, job.salary_range].filter(
      (value): value is string => Boolean(value && value.trim()),
    );
  })();

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-10 md:pt-14 pb-12 md:pb-16">
          <div className="mx-auto max-w-[960px]">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 text-[0.92rem] font-medium text-[#374151] hover:text-[#0E9F6E] transition-colors"
            >
              <span aria-hidden>&lt;</span>
              <span>Back to all roles</span>
            </button>

            {loading ? (
              <div className="mt-10 text-center py-16">
                <div className="inline-block animate-spin rounded-full h-9 w-9 border-b-2 border-[#059669]"></div>
                <p className="mt-4 text-[0.95rem] text-[#475467]">Loading job details…</p>
              </div>
            ) : error || !job ? (
              <div className="mt-10 rounded-xl border border-[#A8A8A8] bg-white p-8 text-center">
                <p className="text-[1rem] text-[#374151]">{error ?? 'Job not found.'}</p>
                <button
                  type="button"
                  onClick={handleBack}
                  className="mt-5 inline-flex h-10 items-center justify-center border border-[#111827] bg-white px-5 text-[0.9rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
                >
                  View open roles
                </button>
              </div>
            ) : (
              <article className="mt-6 rounded-xl border border-[#A8A8A8] bg-[#F9F9FA] p-6 md:p-8 shadow-[0_1px_0_rgba(16,24,40,0.06)]">
                {/* Header: title + apply button at top */}
                <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <h1 className="text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.08] tracking-[-0.02em] font-semibold text-[#069A6E] break-words">
                      {job.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.92rem] text-[#475467]">
                      {job.department && <span>{job.department}</span>}
                      {job.location && <span>· {job.location}</span>}
                      {job.employment_type && <span>· {job.employment_type}</span>}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleApply}
                    className="inline-flex h-11 shrink-0 items-center justify-center border border-[#111827] bg-white px-6 text-[0.92rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
                  >
                    Apply Now
                  </button>
                </div>

                {allTags.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {allTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-full border border-[#10A36A] px-3 py-1 text-[0.84rem] font-medium text-[#0E9F6E]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Description */}
                {job.description && (
                  <section className="mt-7">
                    <h2 className="text-[1.18rem] md:text-[1.25rem] font-semibold text-[#111827] mb-2">
                      About the role
                    </h2>
                    <div
                      className={richTextClass}
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.description) }}
                    />
                  </section>
                )}

                {/* Responsibilities */}
                {job.responsibilities && (
                  <section className="mt-7">
                    <h2 className="text-[1.18rem] md:text-[1.25rem] font-semibold text-[#111827] mb-2">
                      Responsibilities
                    </h2>
                    <div
                      className={richTextClass}
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.responsibilities) }}
                    />
                  </section>
                )}

                {/* Requirements */}
                {job.requirements && (
                  <section className="mt-7">
                    <h2 className="text-[1.18rem] md:text-[1.25rem] font-semibold text-[#111827] mb-2">
                      Requirements
                    </h2>
                    <div
                      className={richTextClass}
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(job.requirements) }}
                    />
                  </section>
                )}

                {/* Footer apply (sticky-feel for long descriptions) */}
                <div className="mt-8 border-t border-[#E5E7EB] pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-[0.92rem] text-[#475467]">
                    Ready to join? Submit your application in just a few minutes.
                  </p>
                  <button
                    type="button"
                    onClick={handleApply}
                    className="inline-flex h-11 items-center justify-center border border-[#111827] bg-white px-6 text-[0.92rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
                  >
                    Apply Now
                  </button>
                </div>
              </article>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
