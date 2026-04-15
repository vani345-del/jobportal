const assistanceImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776236468/Gemini_Generated_Image_tuoxmytuoxmytuox_1_dsnjb0.png';

export default function AssistanceSection() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-9 md:pb-12">
      <div className="mx-auto max-w-[1180px] rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:p-6 md:p-8">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 md:gap-8 items-center">
          <div className="w-full max-w-[280px] mx-auto md:mx-0">
            <img
              src={assistanceImage}
              alt="Panda support assistant"
              className="w-full h-auto object-contain"
              loading="lazy"
            />
          </div>

          <div className="text-center md:text-left">
            <h2 className="text-[clamp(1.9rem,3.7vw,3.35rem)] leading-[1.03] font-bold tracking-[-0.02em] text-[#101828]">
              Need more assistance?
            </h2>
            <p className="mt-2 text-[0.98rem] leading-relaxed text-[#667085] max-w-[620px] mx-auto md:mx-0">
              We provide fully accessible 24/7 telephone service with a trained customer service representative.
            </p>

            <a
              href="#contact-form"
              className="mt-4 inline-flex h-[44px] min-w-[160px] items-center justify-center border border-[#111827] bg-white px-7 text-[0.95rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
            >
              Chat With Us
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
