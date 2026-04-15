import { Link } from 'react-router-dom';
import { CheckCircle2, ScanSearch, Sparkles, Target } from 'lucide-react';

const magnifyingImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776234717/Clip_path_group_qrdh2z.png';
const pandaImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1775139352/Adobe_Express_-_file_22_1_cl77uy.png';

const guideSteps = [
  {
    title: '1. Upload Your Resume',
    description: 'Send us your resume (PDF or DOCX), and let our system do the magic safely.',
    icon: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/upload-file_1_dnli4s.png',
  },
  {
    title: '2. AI-Powered Review',
    description:
      'Our AI scans your resume for keywords, formatting, and content to give you an ATS score.',
    icon: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356790/Gemini_Generated_Image_e0207me0207me020_1_jikjys.png',
  },
  {
    title: '3. Check Your Results',
    description: 'See your resume score and quick tips to improve it instantly.',
    icon: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770356791/Adobe_Express_-_file_19_1_duznzg.png',
  },
];

export default function JobMatchTalentSection() {
  return (
    <section className="w-full bg-[#F3F1E4] py-12 md:py-16 lg:py-20 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1280px]">
        <div className="text-center mb-8 md:mb-10">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-[-0.01em] text-[#0F1729]">
            The Future of Talent Acquisition
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#64748B] max-w-3xl mx-auto">
            We&apos;ve replaced the manual grind with an intelligent engine that understands nuances,
            culture, and career trajectory.
          </p>
        </div>

        <div className="rounded-[26px] border border-[#E4E7EC] bg-white p-4 sm:p-6 lg:p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
            <article className="lg:col-span-8 rounded-3xl border border-[#E5E7EB] bg-[#FAFAFA] p-5 sm:p-6 lg:p-7 relative overflow-hidden">
              <h3 className="text-2xl font-bold text-[#0F1729]">The Editorial Match</h3>
              <p className="mt-2 text-sm text-[#64748B] max-w-md">
                Our AI analyzes over 400 cultural and technical data points to ensure your next move is
                a masterpiece.
              </p>

              <ul className="mt-5 space-y-2 text-sm text-[#334155]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-[#059669]" />
                  <span>Personality Alignment</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-[#059669]" />
                  <span>Tech Stack Synergy</span>
                </li>
              </ul>

              <div className="mt-6 lg:mt-0 lg:absolute lg:right-6 lg:top-7 rounded-2xl border border-[#E5E7EB] bg-white p-3 w-full max-w-[240px] shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-[#0F1729]">AI Software Engineer</p>
                    <p className="text-[10px] text-[#64748B]">Apple Inc</p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[#2463EB] leading-none">95%</p>
                    <p className="text-[10px] text-[#64748B]">Score Matched</p>
                  </div>
                </div>
                <div className="mt-3 h-px bg-[#E5E7EB]" />
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] text-[#334155]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                    New Job Alert
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#334155]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                    3 openings in your profile
                  </div>
                </div>
              </div>
            </article>

            <article className="lg:col-span-4 rounded-3xl bg-[#0F1729] p-5 sm:p-6 lg:p-7 text-white">
              <div className="flex items-center gap-2">
                <ScanSearch size={18} className="text-[#34D399]" />
                <h3 className="text-2xl font-bold">Neural Filtering</h3>
              </div>
              <p className="mt-3 text-sm text-[#CBD5E1]">
                A completely silent experience. No recruiters cold-calling. Only high-value,
                quality-vetted connections approved by our neural filter.
              </p>

              <div className="mt-8 flex items-end gap-2 h-20">
                <div className="w-7 h-5 bg-[#34D399] rounded-sm" />
                <div className="w-7 h-8 bg-[#22C55E] rounded-sm" />
                <div className="w-7 h-14 bg-[#4ADE80] rounded-sm" />
                <div className="w-7 h-10 bg-[#16A34A] rounded-sm" />
              </div>
            </article>

            <article className="lg:col-span-5 rounded-3xl border border-[#E5E7EB] bg-[#FAFAFA] p-5 sm:p-6 lg:p-7 relative overflow-hidden min-h-[210px]">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-[#64748B]" />
                <h3 className="text-2xl font-bold text-[#0F1729]">AI Stability Mode</h3>
              </div>
              <p className="mt-3 text-sm text-[#64748B] max-w-sm">
                Your profile remains invisible to your current employer and selected competitors
                automatically.
              </p>
              <img
                src={magnifyingImage}
                alt="AI stability analysis"
                loading="lazy"
                className="mt-5 mx-auto w-44 sm:w-48 opacity-80"
              />
            </article>

            <article className="lg:col-span-7 rounded-3xl bg-[#059669] p-5 sm:p-6 lg:p-7 text-white relative overflow-hidden min-h-[210px]">
              <div className="flex items-center gap-2">
                <Target size={18} className="text-[#D1FAE5]" />
                <h3 className="text-3xl font-bold">Panda Priority</h3>
              </div>
              <p className="mt-3 text-sm text-[#D1FAE5] max-w-sm">
                Get featured at the top of recruiter dashboards when the match is over 90%.
              </p>
              <button className="mt-6 inline-flex items-center justify-center rounded-full bg-[#0F1729] px-5 py-2 text-xs font-semibold text-white hover:bg-black transition-colors">
                Learn More
              </button>
              <img
                src={pandaImage}
                alt="Panda priority"
                loading="lazy"
                className="absolute right-6 bottom-4 w-28 sm:w-32"
              />
            </article>
          </div>
        </div>

        <div className="mt-12 md:mt-14 rounded-[26px] border border-[#E4E7EC] bg-white p-5 sm:p-7 lg:p-10 shadow-sm">
          <h3 className="text-center text-2xl md:text-3xl font-bold text-[#0F1729]">
            Panda&apos;s Guide: How It Works
          </h3>

          <div className="relative mt-8 md:mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
            <div className="hidden md:block absolute top-10 left-[15%] right-[15%] border-t border-dashed border-[#6EE7B7]" />

            {guideSteps.map((step) => (
              <article key={step.title} className="text-center relative z-10">
                <div className="mx-auto w-16 h-16 rounded-full bg-[#059669] border-4 border-[#D1FAE5] flex items-center justify-center shadow-sm">
                  <img src={step.icon} alt={step.title} loading="lazy" className="w-8 h-8 object-contain" />
                </div>
                <h4 className="mt-4 font-bold text-[#0F1729]">{step.title}</h4>
                <p className="mt-2 text-sm text-[#64748B] max-w-xs mx-auto">{step.description}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 md:mt-10 text-center">
            <Link
              to="/job-match/analyze"
              className="inline-flex items-center justify-center rounded-lg bg-[#059669] px-6 py-3 text-white font-semibold shadow-md hover:bg-[#047857] transition-colors"
            >
              See Your Match!
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

