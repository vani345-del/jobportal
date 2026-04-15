import careerPandaLogo from '../../../../assets/CareerPanda-final-logo.png';

const founderPaw =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239350/77951261_Hand_Drawn_Paint_Paw_Print_1_1_lnlahq.png';
const cardPaw =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239100/77951261_Hand_Drawn_Paint_Paw_Print_1_ikdgo3.png';

const secondaryStories = [
  {
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239113/Ellipse_51_zjrlio.png',
    name: 'Marlin',
    role: 'Chief Product Officer (CPO)',
    quote:
      'Career Panda is built with one clear focus making career growth effortless and meaningful. Our goal is to turn career confusion into simple, actionable steps.',
  },
  {
    avatar: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239103/Ellipse_51_1_foxxhn.png',
    name: 'Alexander',
    role: 'CEO',
    quote:
      'Career Panda is built with one clear focus making career growth effortless and meaningful. Our goal is to turn career confusion into simple, actionable steps.',
  },
];

export default function JourneySection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#059669]">
          How It All Started
        </h2>

        <article className="relative mt-10 rounded-xl border border-[#E4E7EC] bg-white px-5 pb-5 pt-14 sm:px-6 sm:pb-6 sm:pt-16 md:px-7 md:pb-7 md:pt-16 shadow-sm overflow-visible">
          <img
            src="https://res.cloudinary.com/dinjlr7se/image/upload/v1776239115/Ellipse_50_bwla25.png"
            alt="Marchus Lin"
            className="h-[94px] w-[94px] rounded-full object-cover absolute -top-11 left-1/2 -translate-x-1/2 md:left-7 md:translate-x-0 border-4 border-white shadow-sm z-20"
            loading="lazy"
          />

          <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] gap-5 md:gap-7 items-start">
            <div className="text-center md:text-left pt-1 md:pt-2">
              <p className="mt-2 text-[1.52rem] leading-tight font-bold text-[#0F1729]">
                Marchus Lin, <span className="text-base font-medium text-[#475467]">Founder</span>
              </p>
              <img
                src={careerPandaLogo}
                alt="CareerPanda"
                className="mt-2 w-[140px] h-auto object-contain mx-auto md:mx-0"
                loading="lazy"
              />
            </div>

            <div className="relative pr-2 md:pr-10">
              <p className="text-sm md:text-[1rem] leading-relaxed text-[#1F2937]">
                <span className="text-[#059669] text-[2.3rem] leading-none align-[-8px] mr-1">&ldquo;</span>
                I started Career Panda with one goal: to make career building simple and stress-free. From resumes to job matching, we designed everything to feel like a friendly guide by your side. I truly believe small steps with the right support can create big career success.
                <span className="text-[#059669] text-[2.3rem] leading-none align-[-8px] ml-1">&rdquo;</span>
              </p>
            </div>
          </div>

          <img
            src={founderPaw}
            alt="Paw print"
            className="pointer-events-none absolute bottom-2 right-2 w-[74px] md:w-[88px] opacity-70"
            loading="lazy"
          />
        </article>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {secondaryStories.map((story) => (
            <article
              key={story.name}
              className="relative rounded-xl border border-[#E4E7EC] bg-white px-4 py-5 sm:px-5 sm:py-6 shadow-sm overflow-hidden"
            >
              <div className="flex items-start gap-3">
                <img
                  src={story.avatar}
                  alt={story.name}
                  className="h-[72px] w-[72px] rounded-full object-cover flex-shrink-0"
                  loading="lazy"
                />

                <div>
                  <p className="text-sm leading-relaxed text-[#1F2937]">
                    <span className="text-[#059669] text-[1.6rem] leading-none align-[-5px] mr-1">&ldquo;</span>
                    {story.quote}
                    <span className="text-[#059669] text-[1.6rem] leading-none align-[-5px] ml-1">&rdquo;</span>
                  </p>

                  <p className="mt-3 text-[1.2rem] leading-tight font-bold text-[#0F1729]">
                    {story.name}, <span className="text-sm font-medium text-[#475467]">{story.role}</span>
                  </p>
                </div>
              </div>

              <img
                src={cardPaw}
                alt="Paw print"
                className="pointer-events-none absolute bottom-2 right-2 w-[66px] opacity-55"
                loading="lazy"
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
