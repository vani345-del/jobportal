import { FormEvent, useState } from 'react';

type ContactFormState = {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  phoneNumber: string;
  message: string;
  agreeToPolicy: boolean;
};

type ContactFormErrors = Partial<Record<keyof ContactFormState, string>>;

const initialFormState: ContactFormState = {
  firstName: '',
  lastName: '',
  email: '',
  countryCode: '+1',
  phoneNumber: '',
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

  if (!values.message.trim()) {
    errors.message = 'Message is required.';
  }

  if (!values.agreeToPolicy) {
    errors.agreeToPolicy = 'Please agree to the privacy policy.';
  }

  return errors;
}

export default function ContactForm() {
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
