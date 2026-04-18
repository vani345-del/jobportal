import { useState } from 'react';
import type { FormEvent } from 'react';
import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import FaqSection from '../../../components/homepage/FaqSection';
import LocationInput from '../../../components/job-seeker/common/LocationInput';

type ContactLocation = {
  country: string;
  description: string;
  phone: string;
  phoneHref: string;
};

type ContactFormState = {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  city: string;
  state: string;
  country: string;
  message: string;
  agreeToPolicy: boolean;
};

type ContactFormErrors = Partial<Record<keyof ContactFormState, string>>;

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

const contactFaqs = [
  {
    question: 'How quickly will I get a response after submitting this form?',
    answer:
      'Our support team usually replies within one business day. Urgent account or payment issues are prioritized for faster follow-up.',
  },
  {
    question: 'What should I include in my message for faster support?',
    answer:
      'Please include your registered email, the feature you are using, and a short summary of the issue. If possible, add screenshots or error text.',
  },
  {
    question: 'Can I contact CareerPanda outside regular business hours?',
    answer:
      'Yes. You can submit this form any time, and our team will respond as soon as possible based on your request type and priority.',
  },
  {
    question: 'What is ATS and how does CareerPanda help beginners with it?',
    answer:
      'ATS means Applicant Tracking System, the software employers use to scan resumes. CareerPanda helps beginners by checking ATS compatibility and showing clear steps to improve resume keywords, formatting, and readability.',
  },
  {
    question: 'Can I request consultation guidance through this contact page?',
    answer:
      'Absolutely. Mention your career goal and preferred timeline, and our team will guide you to the right consultation service and next steps.',
  },
  {
    question: 'How do I report billing, subscription, or referral issues?',
    answer:
      'Choose the issue clearly in your message and include your account email. We coordinate with the billing team to resolve payment and referral concerns quickly.',
  },
];

const assistanceImage =
  'https://res.cloudinary.com/dinjlr7se/image/upload/v1776236468/Gemini_Generated_Image_tuoxmytuoxmytuox_1_dsnjb0.png';

const initialFormState: ContactFormState = {
  firstName: '',
  lastName: '',
  email: '',
  countryCode: '+1',
  phoneNumber: '',
  city: '',
  state: '',
  country: '',
  message: '',
  agreeToPolicy: false,
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm(values: ContactFormState): ContactFormErrors {
  const errors: ContactFormErrors = {};

  if (!values.firstName.trim()) {
    errors.firstName = 'First name is required.';
  }

  if (!values.lastName.trim()) {
    errors.lastName = 'Last name is required.';
  }

  if (!values.email.trim()) {
    errors.email = 'Email is required.';
  } else if (!emailPattern.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.phoneNumber.trim()) {
    errors.phoneNumber = 'Phone number is required.';
  }

  if (!values.city.trim()) {
    errors.city = 'City is required.';
  }

  if (!values.state.trim()) {
    errors.state = 'State is required.';
  }

  if (!values.country.trim()) {
    errors.country = 'Country is required.';
  }

  if (!values.message.trim()) {
    errors.message = 'Message is required.';
  }

  if (!values.agreeToPolicy) {
    errors.agreeToPolicy = 'Please agree to the privacy policy.';
  }

  return errors;
}

function ContactHero() {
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

function ContactCards() {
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

function AssistanceSection() {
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

function ContactFormSection() {
  const [formState, setFormState] = useState<ContactFormState>(initialFormState);
  const [formErrors, setFormErrors] = useState<ContactFormErrors>({});
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const updateField = <K extends keyof ContactFormState>(field: K, value: ContactFormState[K]) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = validateForm(formState);
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      setSubmitSuccess(false);
      return;
    }

    setFormErrors({});
    setSubmitSuccess(true);
    setFormState(initialFormState);
  };

  const inputBaseClassName =
    'h-11 w-full rounded-md border bg-white px-3 text-sm text-[#111827] placeholder:text-[#98A2B3] outline-none transition-colors focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/20';

  return (
    <section id="contact-form" className="w-full bg-[#F3F1E4] px-4 sm:px-6 lg:px-8 pb-10 md:pb-12 lg:pb-14">
      <div className="mx-auto max-w-[1180px] rounded-xl border border-[#E4E7EC] bg-white px-4 py-7 sm:px-7 sm:py-10 md:px-10 md:py-12">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.08em] text-[#6366F1]">Contact us</p>
          <h2 className="mt-2 text-[clamp(2rem,4.1vw,3.3rem)] leading-[1.04] font-bold tracking-[-0.02em] text-[#0F1729] max-w-[760px] mx-auto">
            Don&apos;t be shy! Panda loves hearing from you
          </h2>
          <p className="mt-3 text-[0.95rem] text-[#667085]">
            We&apos;d love to hear from you. Please fill out this form.
          </p>
        </div>

        <form className="mx-auto mt-8 max-w-[620px]" noValidate onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="firstName" className="text-xs font-medium text-[#344054]">
                First name
              </label>
              <input
                id="firstName"
                name="firstName"
                type="text"
                value={formState.firstName}
                onChange={(event) => updateField('firstName', event.target.value)}
                className={`${inputBaseClassName} mt-2 ${formErrors.firstName ? 'border-[#F04438]' : 'border-[#D0D5DD]'}`}
                placeholder="First name"
                aria-invalid={Boolean(formErrors.firstName)}
                required
              />
              {formErrors.firstName ? (
                <p className="mt-1 text-xs text-[#D92D20]">{formErrors.firstName}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="lastName" className="text-xs font-medium text-[#344054]">
                Last name
              </label>
              <input
                id="lastName"
                name="lastName"
                type="text"
                value={formState.lastName}
                onChange={(event) => updateField('lastName', event.target.value)}
                className={`${inputBaseClassName} mt-2 ${formErrors.lastName ? 'border-[#F04438]' : 'border-[#D0D5DD]'}`}
                placeholder="Last name"
                aria-invalid={Boolean(formErrors.lastName)}
                required
              />
              {formErrors.lastName ? (
                <p className="mt-1 text-xs text-[#D92D20]">{formErrors.lastName}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="email" className="text-xs font-medium text-[#344054]">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={formState.email}
              onChange={(event) => updateField('email', event.target.value)}
              className={`${inputBaseClassName} mt-2 ${formErrors.email ? 'border-[#F04438]' : 'border-[#D0D5DD]'}`}
              placeholder="you@company.com"
              aria-invalid={Boolean(formErrors.email)}
              required
            />
            {formErrors.email ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.email}</p> : null}
          </div>

          <div className="mt-4">
            <label htmlFor="phoneNumber" className="text-xs font-medium text-[#344054]">
              Phone number
            </label>
            <div
              className={`mt-2 overflow-hidden rounded-md border bg-white ${
                formErrors.phoneNumber ? 'border-[#F04438]' : 'border-[#D0D5DD]'
              }`}
            >
              <div className="flex h-11 items-center">
                <select
                  id="countryCode"
                  name="countryCode"
                  value={formState.countryCode}
                  onChange={(event) => updateField('countryCode', event.target.value)}
                  className="h-full w-[115px] border-r border-[#D0D5DD] bg-transparent px-3 text-sm text-[#344054] outline-none"
                  aria-label="Country code"
                >
                  <option value="+1">US +1</option>
                  <option value="+91">IN +91</option>
                  <option value="+44">UK +44</option>
                </select>

                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  value={formState.phoneNumber}
                  onChange={(event) => updateField('phoneNumber', event.target.value)}
                  className="h-full flex-1 px-3 text-sm text-[#111827] placeholder:text-[#98A2B3] outline-none"
                  placeholder="(555) 000-0000"
                  aria-invalid={Boolean(formErrors.phoneNumber)}
                  required
                />
              </div>
            </div>
            {formErrors.phoneNumber ? (
              <p className="mt-1 text-xs text-[#D92D20]">{formErrors.phoneNumber}</p>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-[#344054]">City</label>
              <div className="mt-2">
                <LocationInput
                  type="city"
                  value={formState.city}
                  onChange={(val, placeObj) =>
                    setFormState((prev) => ({
                      ...prev,
                      city: placeObj?.city || val,
                      state: placeObj?.state || prev.state,
                      country: placeObj?.country || prev.country,
                    }))
                  }
                  placeholder="Search city"
                />
              </div>
              {formErrors.city ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.city}</p> : null}
            </div>

            <div>
              <label className="text-xs font-medium text-[#344054]">State</label>
              <div className="mt-2">
                <LocationInput
                  type="state"
                  value={formState.state}
                  onChange={(val, placeObj) =>
                    setFormState((prev) => ({
                      ...prev,
                      state: placeObj?.state || val,
                      country: placeObj?.country || prev.country,
                    }))
                  }
                  placeholder="Search state"
                />
              </div>
              {formErrors.state ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.state}</p> : null}
            </div>

            <div>
              <label className="text-xs font-medium text-[#344054]">Country</label>
              <div className="mt-2">
                <LocationInput
                  type="country"
                  value={formState.country}
                  onChange={(val, placeObj) =>
                    setFormState((prev) => ({
                      ...prev,
                      country: placeObj?.country || val,
                    }))
                  }
                  placeholder="Search country"
                />
              </div>
              {formErrors.country ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.country}</p> : null}
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="message" className="text-xs font-medium text-[#344054]">
              Message
            </label>
            <textarea
              id="message"
              name="message"
              value={formState.message}
              onChange={(event) => updateField('message', event.target.value)}
              className={`mt-2 min-h-[115px] w-full rounded-md border bg-white px-3 py-3 text-sm text-[#111827] placeholder:text-[#98A2B3] outline-none transition-colors focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/20 ${
                formErrors.message ? 'border-[#F04438]' : 'border-[#D0D5DD]'
              }`}
              placeholder="How can we help you?"
              aria-invalid={Boolean(formErrors.message)}
              required
            />
            {formErrors.message ? (
              <p className="mt-1 text-xs text-[#D92D20]">{formErrors.message}</p>
            ) : null}
          </div>

          <div className="mt-4">
            <div className="flex items-start gap-2">
              <input
                id="agreeToPolicy"
                name="agreeToPolicy"
                type="checkbox"
                checked={formState.agreeToPolicy}
                onChange={(event) => updateField('agreeToPolicy', event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] text-[#111827] focus:ring-[#16A34A]"
              />
              <label htmlFor="agreeToPolicy" className="text-xs text-[#475467]">
                You agree to our friendly{' '}
                <a href="#" className="underline underline-offset-2 text-[#0F1729]">
                  privacy policy
                </a>
                .
              </label>
            </div>
            {formErrors.agreeToPolicy ? (
              <p className="mt-1 text-xs text-[#D92D20]">{formErrors.agreeToPolicy}</p>
            ) : null}
          </div>

          <button
            type="submit"
            className="mt-6 h-11 w-full rounded-md bg-[#0F1729] text-sm font-semibold text-white transition-colors hover:bg-black"
          >
            Send Message
          </button>

          {submitSuccess ? (
            <p className="mt-3 text-sm text-[#027A48]" role="status">
              Thanks! Your message has been sent successfully.
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}

function ContactFAQSection() {
  const faqTitle = (
    <>
      Explore Our Key
      <br />
      Services Offered
    </>
  );

  return (
    <FaqSection
      badgeText="FAQ's"
      title={faqTitle}
      description="Check out how our support services can help you move forward with confidence."
      faqs={contactFaqs}
    />
  );
}

export default function ContactLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <ContactHero />
        <ContactCards />
        <AssistanceSection />
        <ContactFormSection />
        <ContactFAQSection />
      </main>

      <Footer />
    </div>
  );
}
