type ContactLocation = {
  country: string;
  description: string;
  phone: string;
  phoneHref: string;
};

const contactLocations: ContactLocation[] = [
  {
    country: 'United States',
    description: 'Our friendly customer service team can assist you',
    phone: '450-453-345',
    phoneHref: 'tel:+1450453345',
  },
  {
    country: 'India',
    description: 'Our friendly customer service team can assist you',
    phone: '450-453-345',
    phoneHref: 'tel:+1450453345',
  },
];

export default function ContactCards() {
  return (
    <section className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px]">
        <h2 className="text-center text-[clamp(2rem,4vw,3.3rem)] leading-[1.05] font-bold tracking-[-0.02em] text-[#101828]">
          We&apos;re here to help
        </h2>

        <div className="mt-7 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-7">
          {contactLocations.map((location) => (
            <article
              key={location.country}
              className="rounded-xl border border-[#D0D5DD] bg-white px-5 py-6 sm:px-7 sm:py-8"
            >
              <h3 className="text-center text-[clamp(1.95rem,3vw,2.9rem)] leading-[1.05] font-bold tracking-[-0.02em] text-[#101828]">
                {location.country}
              </h3>
              <p className="mt-3 text-center text-[0.98rem] text-[#475467]">
                {location.description}
              </p>

              <div className="mt-7 space-y-4 text-[1.03rem] sm:text-[1.12rem]">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#111827]">Call us</span>
                  <a
                    href={location.phoneHref}
                    className="font-semibold text-[#059669] underline underline-offset-4"
                  >
                    {location.phone}
                  </a>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#111827]">Monday-Friday</span>
                  <span className="font-medium text-[#111827]">8AM - 8PM CST</span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#111827]">Saturday</span>
                  <span className="font-medium text-[#111827]">8AM - 8PM CST</span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#111827]">Sunday</span>
                  <span className="font-medium text-[#111827]">8AM - 8PM CST</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
