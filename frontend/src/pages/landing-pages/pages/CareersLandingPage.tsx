import { useMemo, useState } from 'react';
import Footer from '../../../components/layout/Footer';
import Navbar from '../../../components/layout/Navbar';

type JobOpening = {
  id: string;
  title: string;
  description: string;
  department: string;
  location: string;
  tags: string[];
};

type PerkCard = {
  image: string;
  title: string;
  description: string;
};

const openJobs: JobOpening[] = [
  {
    id: 'graphic-designer',
    title: 'Graphic Designer',
    description:
      "Are you a creative powerhouse with a passion for design? Join our team as a full-time Graphic Designer and unleash your talent from anywhere in the world. In this role, you'll be responsible for creating visually...",
    department: 'Design',
    location: 'Remote',
    tags: ['Full-time', 'Remote', 'Competitive salary'],
  },
  {
    id: 'social-media-manager',
    title: 'Social Media Manager',
    description:
      "Are you passionate about social media and its potential to drive engagement and growth? We're seeking a talented Social Media Manager to join our team on a remote basis, with a focus on our London operations...",
    department: 'Marketing',
    location: 'Remote',
    tags: ['Full-time', 'Remote', 'Competitive salary'],
  },
  {
    id: 'marketing-coordinator',
    title: 'Marketing Coordinator',
    description:
      "Seeking an organized and proactive individual to join our team as a part-time Marketing Coordinator in the vibrant city of New York. In this role, you'll play a pivotal role in coordinating and executing marketing campaigns...",
    department: 'Marketing',
    location: 'New York City',
    tags: ['Part-time', 'New York City', 'Flexible Hours'],
  },
  {
    id: 'software-developer',
    title: 'Software Developer',
    description:
      'Are you passionate about coding and innovation? Join our team in the tech capital of San Francisco as a full-time Software Developer and be part of a dynamic environment where your ideas come to life. In this role...',
    department: 'Engineering',
    location: 'San Francisco',
    tags: ['Full-time', 'San Francisco', 'Competitive salary'],
  },
  {
    id: 'content-writer',
    title: 'Content Writer',
    description:
      "Are you a wordsmith with a passion for storytelling? Join our team as a Freelance Content Writer in the picturesque city of Sydney and unleash your creativity on a...",
    department: 'Content',
    location: 'Sydney',
    tags: ['Freelance', 'Sydney', 'Flexible Hours'],
  },
  {
    id: 'ui-ux-designer',
    title: 'UI UX Designer',
    description:
      'Are you obsessed with creating seamless user experiences and stunning interfaces? Join our team in the vibrant city of Berlin as an UX/UI Designer on a...',
    department: 'Design',
    location: 'Berlin',
    tags: ['Full-time', 'Berlin', 'Competitive salary'],
  },
];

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

const departmentOptions = ['All Departments', 'Design', 'Marketing', 'Engineering', 'Content'];

const locationOptions = ['All Locations', 'Remote', 'New York City', 'San Francisco', 'Sydney', 'Berlin'];

export default function CareersLandingPage() {
  const [department, setDepartment] = useState('All Departments');
  const [location, setLocation] = useState('All Locations');
  const [showAllRoles, setShowAllRoles] = useState(false);

  const filteredJobs = useMemo(() => {
    return openJobs.filter((job) => {
      const departmentMatch = department === 'All Departments' || job.department === department;
      const locationMatch = location === 'All Locations' || job.location === location;

      return departmentMatch && locationMatch;
    });
  }, [department, location]);

  const visibleJobs = showAllRoles ? filteredJobs : filteredJobs.slice(0, 4);

  const handleSearchOpenRoles = () => {
    const section = document.getElementById('recent-openings');

    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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

            <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-6">
              {visibleJobs.map((job) => (
                <article
                  key={job.id}
                  className="rounded-xl border border-[#A8A8A8] bg-[#F9F9FA] p-5 md:p-6 shadow-[0_1px_0_rgba(16,24,40,0.06)]"
                >
                  <h3 className="text-[clamp(1.65rem,2.9vw,3rem)] leading-[1.06] tracking-[-0.02em] font-semibold text-[#069A6E]">
                    {job.title}
                  </h3>

                  <p className="mt-3 text-[0.95rem] md:text-[1rem] leading-relaxed text-[#374151]">{job.description}</p>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {job.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-full border border-[#10A36A] px-3 py-1 text-[0.84rem] font-medium text-[#0E9F6E]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="mt-4 inline-flex items-center gap-2 text-[1.02rem] font-medium text-[#111827] hover:text-[#0E9F6E] transition-colors"
                  >
                    <span>Apply Now</span>
                    <span aria-hidden>&gt;</span>
                  </button>
                </article>
              ))}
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
                  <img
                    src={perk.image}
                    alt={perk.title}
                    className="mx-auto h-[128px] w-auto object-contain"
                    loading="lazy"
                  />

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