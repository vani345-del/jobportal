type ServiceCard = {
  image: string;
  title: string;
  description: string;
};

const services: ServiceCard[] = [
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239121/Gemini_Generated_Image_bbhkclbbhkclbbhk-removebg-preview_1_e89eiz.png',
    title: 'AI-Powered Matching',
    description: 'Smart algorithms match skills to opportunities instantly, with hassle-free effort.',
  },
  {
    image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239119/job_13203531_1_lsrr6m.png',
    title: 'Skill-First Approach',
    description: 'CareerPanda prioritizes your core competencies and unique skills.',
  },
  {
    image:
      'https://res.cloudinary.com/dinjlr7se/image/upload/v1776239118/Gemini_Generated_Image_9rwsfi9rwsfi9rws-removebg-preview_2_qdecsf.png',
    title: 'Career Panda Coaching',
    description: 'A dedicated team providing personalized career guidance and resume optimization.',
  },
];

export default function ServicesCards() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-1 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <div className="text-center">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#0F1729]">
            <span className="text-[#059669]">What We</span> Career Panda <span className="text-[#059669]">Do</span>
          </h2>
          <p className="mt-3 text-[0.98rem] md:text-[1.02rem] leading-relaxed text-[#1F2937] max-w-[700px] mx-auto">
            We combine smart tools and simple guidance to help you build, match, and grow your career-easily and confidently.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7">
          {services.map((service) => (
            <article
              key={service.title}
              className="rounded-xl border border-[#EAECF0] bg-white px-5 py-8 md:px-6 md:py-9 text-center shadow-sm"
            >
              <img
                src={service.image}
                alt={service.title}
                className="mx-auto h-[142px] md:h-[158px] w-auto object-contain"
                loading="lazy"
              />
              <h3 className="mt-5 text-[1.55rem] leading-[1.15] font-bold tracking-[-0.01em] text-[#0F1729]">
                {service.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#374151]">{service.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
