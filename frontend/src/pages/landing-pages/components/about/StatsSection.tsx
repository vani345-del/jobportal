type StatCard = {
  value: string;
  label: string;
  iconUrl?: string;
  iconEmoji?: string;
};

const stats: StatCard[] = [
  {
    value: '1.2M+',
    label: 'HAPPY USERS (and counting)',
    iconUrl: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239098/animal_16732541_1_yrblet.png',
  },
  {
    value: '5M+',
    label: 'created job matches',
    iconUrl: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239096/happiness_9732957_1_rkpba0.png',
  },
  {
    value: '95%',
    label: 'user satisfaction',
    iconUrl:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239485/Gemini_Generated_Image_6wvg3e6wvg3e6wvg-removebg-preview_1_vmpo7r.png',
  },
  {
    value: '500K+',
    label: 'Career success stories',
    iconEmoji: '\u{1F3C6}',
  },
];

export default function StatsSection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-1 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <div className="text-center">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.02em] text-[#0F1729]">
            Panda Power in Boosting Your Career
            <br className="hidden sm:block" />
            Confidence <span className="text-[#059669]">Every Day</span> <span aria-hidden="true">&#128060;</span>
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {stats.map((stat) => (
            <article key={stat.value} className="rounded-xl bg-[#EAF3F4] px-6 py-7 md:px-7 md:py-8 text-center min-h-[230px] flex flex-col justify-center">
              <p className="text-[clamp(2.6rem,3.4vw,3.15rem)] leading-none font-bold tracking-[-0.02em] text-[#1F2937]">{stat.value}</p>
              <p className="mt-2 text-[0.82rem] uppercase leading-snug tracking-wide text-[#111827] min-h-[42px]">
                {stat.label}
              </p>

              <div className="mt-4 h-[48px] flex items-center justify-center">
                {stat.iconUrl ? (
                  <img src={stat.iconUrl} alt={stat.label} className="h-[42px] w-auto object-contain" loading="lazy" />
                ) : (
                  <span className="text-[2rem]" aria-hidden="true">{stat.iconEmoji}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
