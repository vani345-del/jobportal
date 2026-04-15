export default function ContactHero() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-10 md:pt-14 lg:pt-16 pb-8 md:pb-10">
      <div className="mx-auto max-w-[1180px] text-center">
        <div className="inline-flex items-center rounded-full bg-[#E5E7EB] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#344054]">
          Contact US
        </div>

        <h1 className="mt-5 text-[clamp(2.15rem,6vw,4.2rem)] leading-[1.02] font-bold tracking-[-0.02em] text-[#0F1729] max-w-[920px] mx-auto">
          Get in Touch with Panda for
          <br className="hidden md:block" />
          Your Career Support <span aria-hidden="true">&#128060;</span>
        </h1>

        <p className="mt-4 text-[clamp(0.9rem,1.8vw,1.08rem)] leading-relaxed text-[#475467] max-w-[860px] mx-auto">
          Got questions about your account, our products, or services? Or need a little technical support? You&apos;re in the right place! Panda and our support team are always ready to help you with anything you need.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <a
            href="#contact-form"
            className="inline-flex h-[46px] min-w-[170px] items-center justify-center border border-[#111827] bg-white px-8 text-[0.95rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
          >
            Chat With Us
          </a>

          <a
            href="#faq"
            className="inline-flex h-[46px] min-w-[170px] items-center justify-center rounded-full bg-[#F8FAFC] px-8 text-[0.95rem] font-medium text-[#4B5563] ring-1 ring-[#E5E7EB] transition-colors hover:bg-white"
          >
            Learn More
          </a>
        </div>
      </div>
    </section>
  );
}
