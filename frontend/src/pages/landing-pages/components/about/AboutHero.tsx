export default function AboutHero() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-10 md:pt-14 lg:pt-16 pb-9 md:pb-11 lg:pb-12">
      <div className="mx-auto max-w-[1180px] text-center">
        <div className="inline-flex items-center rounded-full bg-[#E5E7EB] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#475467]">
          About us
        </div>

        <h1 className="mt-5 text-[clamp(2.15rem,6vw,4.2rem)] leading-[1.02] font-bold tracking-[-0.02em] text-[#0F1729] max-w-[920px] mx-auto">
          Built to Guide You Panda&apos;s
          <br className="hidden md:block" />
          Mission to Career Growth
        </h1>

        <p className="mt-4 text-[clamp(0.9rem,1.8vw,1.08rem)] leading-relaxed text-[#475467] max-w-[860px] mx-auto">
          Got questions about your account, our products, or services? Or need a little technical support? You&apos;re in the right place! Panda and our support team are always ready to help you with anything you need.
        </p>
      </div>
    </section>
  );
}
