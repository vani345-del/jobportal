import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../../components/layout/Footer';
import Navbar from '../../../components/layout/Navbar';
import axios from 'axios';

type JobOpening = {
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

type PerkCard = {
  image: string;
  title: string;
  description: string;
};

const providedPerks: PerkCard[] = [
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776241905/Gemini_Generated_Image_ehdwe1ehdwe1ehdw-removebg-preview_1_aaiaki.png',
    title: 'Flexing work Zone',
    description: 'Welcome to the space where productivity meets personality.',
  },
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776241818/briefcase_13422970_1_c05ezk.png',
    title: 'Verified space',
    description: 'At CareerPanda, trust comes first. Every candidate on the platform goes through a thorough verification process',
  },
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776241818/Gemini_Generated_Image_1puzj21puzj21puz-removebg-preview_1_atwlb2.png',
    title: 'Safe Career Perks',
    description: 'At CareerPanda, we built a space where you can explore, learn, and grow in complete peace of mind',
  },
];

export default function CareersLandingPage() {
  const navigate = useNavigate();
  const [openJobs, setOpenJobs] = useState<JobOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState('All Departments');
  const [location, setLocation] = useState('All Locations');
  const [showAllRoles, setShowAllRoles] = useState(false);

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const response = await axios.get(`${API_URL}/api/careers/public`);
      setOpenJobs(response.data);
    } catch (error) {
      console.error('Error fetching jobs:', error);
      setOpenJobs([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  const departmentOptions = useMemo(() => {
    const departments = new Set(openJobs.map((job) => job.department));
    return ['All Departments', ...Array.from(departments)];
  }, [openJobs]);

  const locationOptions = useMemo(() => {
    const locations = new Set(openJobs.map((job) => job.location));
    return ['All Locations', ...Array.from(locations)];
  }, [openJobs]);

  const filteredJobs = useMemo(() => {
    return openJobs.filter((job) => {
      const departmentMatch = department === 'All Departments' || job.department === department;
      const locationMatch = location === 'All Locations' || job.location === location;
      return departmentMatch && locationMatch;
    });
  }, [openJobs, department, location]);

  const visibleJobs = showAllRoles ? filteredJobs : filteredJobs.slice(0, 4);

  const handleSearchOpenRoles = () => {
    const section = document.getElementById('recent-openings');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyClick = (event: React.MouseEvent, jobId: number) => {
    event.stopPropagation();
    navigate(`/careers/${jobId}/apply`);
  };

  const handleCardClick = (jobId: number) => {
    navigate(`/careers/${jobId}`);
  };

  // Strip HTML tags for plain-text preview on the card.
  const getPlainTextPreview = (html: string | undefined, maxLength = 180): string => {
    if (!html) return '';
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text;
  };

  // Build a clean, capped list of pills for the card. Admin-provided tags win;
  // otherwise fall back to employment_type / location / salary_range.
  const getCardTags = (job: JobOpening): string[] => {
    const source =
      job.tags && job.tags.length > 0
        ? job.tags
        : [job.employment_type, job.location, job.salary_range].filter(
            (value): value is string => Boolean(value && value.trim()),
          );
    return source.slice(0, 3);
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <section className="w-full bg-[#F4FFFB] px-4 sm:px-6 lg:px-8 pt-12 md:pt-16 lg:pt-20 pb-12 md:pb-14 lg:pb-16">
          <div className="mx-auto max-w-[1280px] text-center">
            <h1 className="text-[clamp(2.1rem,5.2vw,4.15rem)] leading-[1.08] tracking-[-0.03em] font-bold text-[#33363D] max-w-[980px] mx-auto">
              Belong. Grow. Thrive. Reinvent with <span className="text-[#4D9A1B]">Career</span>Panda
            </h1>

            <p className="mt-5 max-w-[860px] mx-auto text-[0.98rem] md:text-[1.04rem] leading-relaxed text-[#1F2937]">
              Join a platform built for dreamers, doers, and future leaders where your career journey is guided with
              purpose. At CareerPanda, we empower individuals to discover
            </p>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <select
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                className="h-11 w-full sm:w-[170px] rounded-lg border border-[#9CA3AF] bg-white px-4 text-[0.95rem] text-[#111827] outline-none"
              >
                {departmentOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>

              <select
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className="h-11 w-full sm:w-[170px] rounded-lg border border-[#9CA3AF] bg-white px-4 text-[0.95rem] text-[#111827] outline-none"
              >
                {locationOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSearchOpenRoles}
                className="inline-flex h-11 items-center justify-center border border-[#111827] bg-white px-5 text-[0.9rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
              >
                Search Open Roles
              </button>
            </div>
          </div>
        </section>

        <section id="recent-openings" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-10 md:py-14 lg:py-16">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="text-[clamp(1.9rem,3.7vw,3.15rem)] leading-[1.08] tracking-[-0.02em] font-semibold text-[#111827]">
              Recently Openings Jobs
            </h2>

            {loading ? (
              <div className="mt-7 text-center py-12">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#059669]"></div>
              </div>
            ) : (
              <>
                <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                  {visibleJobs.map((job) => {
                    const cardTags = getCardTags(job);
                    return (
                      <article
                        key={job.id}
                        onClick={() => handleCardClick(job.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            handleCardClick(job.id);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        className="group flex h-full flex-col rounded-xl border border-[#A8A8A8] bg-[#F9F9FA] p-5 md:p-6 shadow-[0_1px_0_rgba(16,24,40,0.06)] cursor-pointer transition-all hover:shadow-[0_4px_14px_rgba(16,24,40,0.08)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10A36A] focus-visible:ring-offset-2"
                      >
                        <h3 className="text-[clamp(1.5rem,2.6vw,2.4rem)] leading-[1.1] tracking-[-0.02em] font-semibold text-[#069A6E] line-clamp-1 break-words">
                          {job.title}
                        </h3>

                        <p className="mt-3 text-[0.95rem] md:text-[1rem] leading-relaxed text-[#374151] line-clamp-3">
                          {getPlainTextPreview(job.description)}
                        </p>

                        {cardTags.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-2.5">
                            {cardTags.map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center rounded-full border border-[#10A36A] px-3 py-1 text-[0.84rem] font-medium text-[#0E9F6E]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(event) => handleApplyClick(event, job.id)}
                          className="mt-auto pt-4 inline-flex items-center gap-2 self-start text-[1.02rem] font-medium text-[#111827] underline underline-offset-4 hover:text-[#0E9F6E] transition-colors"
                        >
                          <span>Apply Now</span>
                          <span aria-hidden>&gt;</span>
                        </button>
                      </article>
                    );
                  })}
                </div>

                {filteredJobs.length === 0 ? (
                  <p className="mt-8 text-[1rem] text-[#475467]">No roles found for the selected filters.</p>
                ) : null}

                {filteredJobs.length > 4 ? (
                  <div className="mt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllRoles((prev) => !prev)}
                      className="inline-flex h-10 items-center justify-center border border-[#111827] bg-white px-6 text-[0.9rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
                    >
                      {showAllRoles ? 'View Less Roles' : 'View All Roles'}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="w-full bg-white px-4 sm:px-6 lg:px-8 py-12 md:py-14 lg:py-16">
          <div className="mx-auto max-w-[1280px] text-center">
            <h2 className="text-[clamp(1.9rem,3.6vw,3.2rem)] leading-[1.08] tracking-[-0.02em] font-semibold text-[#33363D]">
              What We Career Panda <span className="text-[#069A6E]">Provided</span>
            </h2>

            <p className="mt-3 max-w-[640px] mx-auto text-[0.95rem] md:text-[1rem] leading-relaxed text-[#374151]">
              For you, it means a safer, more reliable hiring ecosystem where connections are meaningful, opportunities
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {providedPerks.map((perk) => (
                <article
                  key={perk.title}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FA] px-4 py-5 text-center"
                >
                  {perk.image && perk.image.trim() !== '' ? (
                    <img
                      src={perk.image}
                      alt={perk.title}
                      className="mx-auto h-[128px] w-auto object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <div className="mx-auto h-[128px] w-auto flex items-center justify-center bg-gray-100 rounded">
                      <span className="text-gray-400">No image</span>
                    </div>
                  )}

                  <h3 className="mt-4 text-[1.12rem] font-semibold text-[#111827]">{perk.title}</h3>
                  <p className="mt-2 text-[0.88rem] leading-relaxed text-[#374151]">{perk.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
