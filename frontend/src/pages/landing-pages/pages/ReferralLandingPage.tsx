import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import smallGrass from '../../../assets/homepage/smallgraces.png';

const heroImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776233506/Frame_4564_2_ru0ycw.png';
const earningsPandaImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776233434/Gemini_Generated_Image_vxkb6cvxkb6cvxkb-removebg-preview_1_vlntyf.png';
const joinAffiliateImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776233433/Frame_4586_axpamc.png';
const faqPandaImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1770113182/faqpanda1_aypehh.png';

const referralFaqs = [
  {
    question: 'How do I join the CareerPanda referral program?',
    answer:
      'You can join instantly by creating an account and opening your referral dashboard. Your personal referral link is generated automatically and ready to share.',
  },
  {
    question: 'How much can I earn from each successful referral?',
    answer:
      'Your earnings depend on the active campaign and plan purchased by the referred user. Each completed referral payout is tracked transparently in your referral history.',
  },
  {
    question: 'When do referral earnings become withdrawable?',
    answer:
      'Referral earnings are marked available after successful subscription confirmation and policy validation. Once approved, they can be withdrawn from your wallet section.',
  },
  {
    question: 'Can I track referral status and conversions in real time?',
    answer:
      'Yes. You can monitor referral clicks, sign-ups, active referrals, and conversion progress directly from your dashboard in real time.',
  },
  {
    question: 'What is the fastest way to increase referral conversions?',
    answer:
      'Share your referral link with a clear value proposition, target relevant audiences, and pair your post with proof-driven outcomes such as success stories and product benefits.',
  },
  {
    question: 'Is there a limit on how many referrals I can make?',
    answer:
      'No strict cap is applied to valid referrals. The more verified conversions you generate, the higher your cumulative rewards and tier progress.',
  },
];

const benefitRows = [
  {
    title: 'Passive Income',
    description: 'Recurring commissions for the life of the account. Build steady revenue.',
    badgeColor: 'bg-[#DBEAFE] text-[#2563EB]',
  },
  {
    title: 'Flexible Earnings',
    description: 'No minimums or caps. Get paid for every single business referral.',
    badgeColor: 'bg-[#FEE2E2] text-[#DC2626]',
  },
  {
    title: 'Hassle-free Experience',
    description: 'Automated tracking and reporting. Focus on sharing, we do the rest.',
    badgeColor: 'bg-[#DBEAFE] text-[#2563EB]',
  },
];

const guideSteps = [
  {
    title: '1. Become an affiliate',
    description:
      'Earn recurring commissions as long as your referred business stays with us. Build a steady revenue stream.',
  },
  {
    title: '2. Flexible Earnings',
    description:
      'No minimums or caps. Whether you refer one business or one hundred, you get paid for every single one.',
  },
  {
    title: '3. Hassle-free Experience',
    description:
      'Our dashboard handles tracking, reporting, and automated payouts. You focus on sharing, we do the rest.',
  },
];

export default function ReferralLandingPage() {
  const { isSignedIn } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const referralTarget = isSignedIn ? '/referrals' : '/register?redirect=%2Freferrals';

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pt-8 md:pt-12 lg:pt-14 pb-0">
          <div className="mx-auto max-w-[1280px] text-center">
            <div className="inline-flex items-center rounded-full bg-[#E5E7EB] px-4 py-2 text-[11px] sm:text-xs font-medium text-[#344054]">
              referral program
            </div>

            <h1 className="mt-5 text-[clamp(2.2rem,5.4vw,4.25rem)] leading-[1.03] font-bold tracking-[-0.02em] max-w-[980px] mx-auto">
              Spread the word and earn cash by <span className="text-[#059669]">referring others!</span>
            </h1>

            <p className="mt-4 text-[clamp(0.9rem,1.7vw,1.05rem)] leading-relaxed text-[#667085] max-w-[820px] mx-auto">
              Join our career network and help professionals discover growth opportunities while you build referral rewards.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <a
                href="#earnings"
                className="inline-flex h-[46px] items-center justify-center border border-[#111827] bg-white px-8 text-[0.95rem] font-semibold text-[#111827] shadow-[4px_4px_0_#111827] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0_#111827]"
              >
                Explore Now
              </a>
              <a
                href="#join-program"
                className="inline-flex h-[46px] items-center justify-center rounded-full bg-[#F8FAFC] px-8 text-[0.95rem] font-medium text-[#4B5563] ring-1 ring-[#E5E7EB] transition-colors hover:bg-white"
              >
                Learn More
              </a>
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-[1280px]">
            <div className="relative overflow-hidden rounded-2xl border border-[#D0D5DD] bg-white">
              <img
                src={heroImage}
                alt="Referral hero"
                className="w-full h-[270px] sm:h-[360px] md:h-[430px] lg:h-[520px] object-cover"
                loading="eager"
              />

              <div className="absolute left-3 sm:left-5 md:left-6 top-6 sm:top-10 md:top-12 rounded-2xl border border-[#D0D5DD] bg-white/95 px-4 sm:px-5 py-3 shadow-sm">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] font-semibold text-[#16A34A]">Total Payouts</p>
                <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#111827]">$128,450</p>
              </div>

              <div className="absolute right-3 sm:right-5 md:right-6 top-6 sm:top-10 md:top-12 rounded-2xl border border-[#D0D5DD] bg-white/95 px-4 sm:px-5 py-3 shadow-sm">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] font-semibold text-[#344054]">Active Referrals</p>
                <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#111827]">2,482</p>
              </div>
            </div>
          </div>
        </section>

        <section id="earnings" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 py-12 md:py-16 lg:py-20">
          <div className="mx-auto max-w-[1280px] rounded-2xl border border-[#E5E7EB] bg-[#F3F1E4] p-5 sm:p-7 lg:p-9">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.25fr] gap-8 lg:gap-10 items-center">
              <div className="mx-auto w-full max-w-[360px] lg:max-w-[420px]">
                <img
                  src={earningsPandaImage}
                  alt="Earnings panda"
                  className="w-full h-auto object-contain"
                  loading="lazy"
                />
              </div>

              <div>
                <h2 className="text-[clamp(2rem,3.8vw,3.3rem)] leading-[1.05] font-bold tracking-[-0.02em] text-[#111827]">
                  Earn Cash by Sharing Easypoints
                </h2>
                <p className="mt-3 text-sm md:text-base text-[#475467] leading-relaxed max-w-[560px]">
                  We believe in rewarding those who help us grow. Our affiliate system is built for simplicity and high performance.
                </p>

                <div className="mt-7 space-y-4">
                  {benefitRows.map((item) => (
                    <div key={item.title} className="flex items-start gap-3">
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${item.badgeColor}`}>
                        •
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-[#101828]">{item.title}</h3>
                        <p className="mt-1 text-sm text-[#667085] leading-relaxed">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-12 lg:mt-14">
              <h3 className="text-center text-[clamp(1.85rem,3.2vw,2.75rem)] leading-tight font-bold tracking-[-0.02em] text-[#111827]">
                Referral Guide: How It Works
              </h3>

              <div className="relative mt-8 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
                <div className="hidden md:block absolute left-[14%] right-[14%] top-8 border-t border-dashed border-[#34D399]" />

                {guideSteps.map((step) => (
                  <article key={step.title} className="relative z-10 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#D1FAE5] bg-[#059669] text-white text-xl font-bold shadow-sm">
                      *
                    </div>
                    <h4 className="mt-4 text-[1.05rem] font-semibold text-[#111827]">{step.title}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#667085] max-w-xs mx-auto">{step.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="join-program" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-12 md:pb-16 lg:pb-20">
          <div className="mx-auto max-w-[1280px]">
            <Link
              to={referralTarget}
              className="group relative block overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white"
            >
              <img
                src={joinAffiliateImage}
                alt="Join affiliate program"
                className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.01]"
                loading="lazy"
              />
            </Link>
          </div>
        </section>

        <section className="w-full bg-white relative overflow-hidden pt-8 md:pt-12 lg:pt-16 pb-0">
          <div className="container-responsive mx-auto max-w-[1300px] px-4 md:px-6 lg:px-8 relative z-20 flex flex-col lg:flex-row gap-8 lg:gap-12">
            <div className="lg:w-[40%] text-center lg:text-left flex flex-col">
              <div className="inline-flex rounded-full bg-[#0F1729] px-4 py-2 text-xs font-bold text-white">
                FAQ&apos;s
              </div>
              <h2 className="mt-4 text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-[#0F1729]">
                Explore Our Key Services Offered
              </h2>
              <p className="mt-3 text-sm md:text-base leading-relaxed text-[#64748B] max-w-md mx-auto lg:mx-0">
                Check out how our tailored services can help you succeed in your career.
              </p>

              <div className="hidden lg:block mt-auto max-w-[280px] pb-20">
                <img
                  src={faqPandaImage}
                  alt="Thinking panda"
                  className="w-full h-auto object-contain"
                  loading="lazy"
                />
              </div>
            </div>

            <div className="lg:w-[60%] flex flex-col gap-3 pb-8 md:pb-12 lg:pb-20 w-full">
              {referralFaqs.map((faq, index) => (
                <div
                  key={faq.question}
                  className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm sm:text-base lg:text-lg font-bold text-[#0F1729]">
                      {faq.question}
                    </span>
                    <span
                      className={`inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] transition-transform ${
                        openFaq === index ? 'rotate-180' : ''
                      }`}
                    >
                      <svg
                        className="h-4 w-4 text-[#667085]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </span>
                  </button>

                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      openFaq === index ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-5 text-sm sm:text-base leading-relaxed text-[#667085]">
                        {faq.answer}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none">
            <img src={smallGrass} alt="Grass field" className="w-full h-auto" />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
