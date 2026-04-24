import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import axios from 'axios';
import { Loader2, UploadCloud, X } from 'lucide-react';
import Navbar from '../../components/layout/Navbar';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import Footer from '../../components/layout/Footer';
import { useToast } from '../../context/ToastContext';
import {
  createReferralRequest,
  type CreateReferralRequestPayload,
} from '../../services/referralRequestApi';
import { uploadFileToCloudinary } from '../../utils/cloudinaryUpload';
import LocationInput from '../../components/job-seeker/common/LocationInput';

type ReferralRequestFormState = {
  name: string;
  email: string;
  mobile_no: string;
  city: string;
  state: string;
  country: string;
  appling_position: string;
  target_companies: string;
  job_link: string;
  linkedin_url: string;
  git_hub_url: string;
  extra_details: string;
  currently_working: boolean;
  current_company: string;
  current_role_name: string;
  current_salary: string;
  y_refer: string;
  terms_aggree: boolean;
  previously_applied: boolean;
  notice_period: string;
  expected_salary: string;
  resume: string;
};

type ReferralRequestFormErrors = Partial<Record<keyof ReferralRequestFormState, string>> & {
  resume_file?: string;
};

type SkillEntry = {
  skill: string;
  rating: number;
};

const initialFormState: ReferralRequestFormState = {
  name: '',
  email: '',
  mobile_no: '',
  city: '',
  state: '',
  country: '',
  appling_position: '',
  target_companies: '',
  job_link: '',
  linkedin_url: '',
  git_hub_url: '',
  extra_details: '',
  currently_working: false,
  current_company: '',
  current_role_name: '',
  current_salary: '',
  y_refer: '',
  terms_aggree: false,
  previously_applied: false,
  notice_period: '',
  expected_salary: '',
  resume: '',
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PENDING_REQUEST_KEY = 'pendingReferralRequest';

type PendingReferralRequest = {
  formState: ReferralRequestFormState;
  skills: SkillEntry[];
  timestamp: number;
};

function parseOptionalNumber(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildPayload(
  formState: ReferralRequestFormState,
  skills: SkillEntry[],
): CreateReferralRequestPayload {
  return {
    name: formState.name.trim(),
    email: formState.email.trim(),
    mobile_no: formState.mobile_no.trim(),
    city: formState.city.trim() || undefined,
    state: formState.state.trim() || undefined,
    country: formState.country.trim() || undefined,
    appling_position: formState.appling_position.trim(),
    target_companies: formState.target_companies.trim() || undefined,
    job_link: formState.job_link.trim() || undefined,
    linkedin_url: formState.linkedin_url.trim() || undefined,
    git_hub_url: formState.git_hub_url.trim() || undefined,
    resume: formState.resume,
    skills: skills.map((entry) => `${entry.skill}:${entry.rating}`),
    extra_details: formState.extra_details.trim() || undefined,
    currently_working: formState.currently_working,
    current_company: formState.current_company.trim() || undefined,
    current_role_name: formState.current_role_name.trim() || undefined,
    current_salary: parseOptionalNumber(formState.current_salary),
    y_refer: formState.y_refer.trim() || undefined,
    terms_aggree: formState.terms_aggree,
    previously_applied: formState.previously_applied,
    notice_period: parseOptionalNumber(formState.notice_period),
    expected_salary: parseOptionalNumber(formState.expected_salary),
  };
}

function validateForm(
  formState: ReferralRequestFormState,
  resumeFile: File | null,
): ReferralRequestFormErrors {
  const errors: ReferralRequestFormErrors = {};

  if (!formState.name.trim()) {
    errors.name = 'Name is required.';
  }

  if (!formState.email.trim()) {
    errors.email = 'Email is required.';
  } else if (!emailPattern.test(formState.email.trim())) {
    errors.email = 'Please enter a valid email.';
  }

  if (!formState.mobile_no.trim()) {
    errors.mobile_no = 'Mobile number is required.';
  }

  if (!formState.appling_position.trim()) {
    errors.appling_position = 'Applying position is required.';
  }

  if (!resumeFile && !formState.resume) {
    errors.resume_file = 'Please upload your resume.';
  }

  if (!formState.terms_aggree) {
    errors.terms_aggree = 'You must agree to the terms before submitting.';
  }

  return errors;
}

export default function ReferralRequestPage() {
  const navigate = useNavigate();
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const { showToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [formState, setFormState] = useState<ReferralRequestFormState>(initialFormState);
  const [formErrors, setFormErrors] = useState<ReferralRequestFormErrors>({});
  const [skills, setSkills] = useState<SkillEntry[]>([]);
  const [skillDraft, setSkillDraft] = useState('');
  const [ratingDraft, setRatingDraft] = useState(3);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingResume, setIsUploadingResume] = useState(false);

  useEffect(() => {
    if (!user) {
      return;
    }

    setFormState((prev) => ({
      ...prev,
      name: prev.name || user.fullName || '',
      email: prev.email || user.primaryEmailAddress?.emailAddress || '',
    }));
  }, [user]);

  // Auto-submit pending referral request after authentication
  useEffect(() => {
    if (!isSignedIn) return;

    let pending: PendingReferralRequest | null = null;
    try {
      const raw = localStorage.getItem(PENDING_REQUEST_KEY);
      if (!raw) return;
      pending = JSON.parse(raw) as PendingReferralRequest;
    } catch {
      localStorage.removeItem(PENDING_REQUEST_KEY);
      return;
    }

    // Clear immediately to prevent duplicate submissions
    localStorage.removeItem(PENDING_REQUEST_KEY);

    const timer = setTimeout(async () => {
      setIsSubmitting(true);
      try {
        const token = await getToken();
        if (!token) {
          showToast('Your session has expired. Please fill the form again.', 'error');
          return;
        }

        const payload = buildPayload(pending!.formState, pending!.skills);
        await createReferralRequest(token, payload);
        showToast('Referral request submitted successfully.', 'success');
        navigate('/dashboard', { replace: true });
      } catch (error) {
        const message = axios.isAxiosError(error)
          ? (error.response?.data as { message?: string })?.message || 'Failed to submit referral request.'
          : 'Failed to submit referral request.';
        showToast(message, 'error');
      } finally {
        setIsSubmitting(false);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [isSignedIn, getToken, navigate, showToast]);

  const topCopy = useMemo(() => {
    if (isSignedIn) {
      return 'Share your profile once. We help route your request to the right referral opportunities.';
    }

    return 'You can fill this form without logging in, but submission requires login or registration.';
  }, [isSignedIn]);

  const updateField = <K extends keyof ReferralRequestFormState>(
    field: K,
    value: ReferralRequestFormState[K],
  ) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleAddSkill = () => {
    const normalized = skillDraft.trim();
    if (!normalized) {
      return;
    }

    const duplicate = skills.some(
      (entry) => entry.skill.toLowerCase() === normalized.toLowerCase(),
    );
    if (duplicate) {
      showToast('Skill already added.', 'info');
      return;
    }

    setSkills((prev) => [...prev, { skill: normalized, rating: ratingDraft }]);
    setSkillDraft('');
    setRatingDraft(3);
  };

  const handleRemoveSkill = (index: number) => {
    setSkills((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors = validateForm(formState, resumeFile);
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    if (!isSignedIn) {
      // Upload resume first if a file is selected, so the URL is preserved
      let resumeUrl = formState.resume;
      if (resumeFile) {
        try {
          setIsUploadingResume(true);
          resumeUrl = await uploadFileToCloudinary(resumeFile, {
            folder: 'referrals-requests/resume',
            publicIdHint: `${formState.name || 'candidate'}-resume`,
          });
        } catch {
          showToast('Failed to upload resume. Please try again.', 'error');
          setIsUploadingResume(false);
          return;
        } finally {
          setIsUploadingResume(false);
        }
      }

      try {
        const pending: PendingReferralRequest = {
          formState: { ...formState, resume: resumeUrl },
          skills,
          timestamp: Date.now(),
        };
        localStorage.setItem(PENDING_REQUEST_KEY, JSON.stringify(pending));
      } catch {
        // localStorage unavailable — proceed to login anyway, data may be lost
      }

      showToast('Please login or register to submit your referral request.', 'info');
      navigate(`/login?redirect=${encodeURIComponent('/referral-request')}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const token = await getToken();
      if (!token) {
        showToast('Your session has expired. Please login again.', 'error');
        navigate(`/login?redirect=${encodeURIComponent('/referral-request')}`);
        return;
      }

      let resumeUrl = formState.resume;
      if (resumeFile) {
        setIsUploadingResume(true);
        resumeUrl = await uploadFileToCloudinary(resumeFile, {
          folder: 'referrals-requests/resume',
          publicIdHint: `${formState.name || 'candidate'}-resume`,
        });
        setIsUploadingResume(false);
      }

      const payload = buildPayload(
        {
          ...formState,
          resume: resumeUrl,
        },
        skills,
      );

      await createReferralRequest(token, payload);
      showToast('Referral request submitted successfully.', 'success');

      setFormState((prev) => ({
        ...initialFormState,
        name: user?.fullName || '',
        email: user?.primaryEmailAddress?.emailAddress || '',
      }));
      setSkills([]);
      setResumeFile(null);
      setFormErrors({});
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string })?.message || 'Failed to submit referral request.'
        : 'Failed to submit referral request.';
      showToast(message, 'error');
    } finally {
      setIsSubmitting(false);
      setIsUploadingResume(false);
    }
  };

  const inputClassName =
    'w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2.5 text-sm text-[#101828] outline-none transition-colors placeholder:text-[#98A2B3] focus:border-[#00A16A] focus:ring-2 focus:ring-[#00A16A]/20';

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729]">
      {isSignedIn ? <DashboardNavbar /> : <Navbar />}

      <main className="px-4 sm:px-6 lg:px-8 py-8 md:py-10">
        <section className="mx-auto max-w-[1180px] rounded-2xl border border-[#E4E7EC] bg-gradient-to-br from-[#0F1729] via-[#1D2939] to-[#0B4A35] p-6 sm:p-8 text-white shadow-[0_20px_45px_rgba(15,23,41,0.25)]">
          <p className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase">
            Referral Request
          </p>
          <h1 className="mt-4 text-[clamp(1.8rem,3.8vw,3.3rem)] font-bold leading-[1.04] tracking-[-0.02em]">
            Request a targeted referral support review
          </h1>
          <p className="mt-3 max-w-[760px] text-sm sm:text-base text-white/85 leading-relaxed">
            {topCopy}
          </p>

          {!isSignedIn ? (
            <p className="mt-4 text-sm text-white/70">
              Fill in your details below. You'll be asked to login when you submit.
            </p>
          ) : null}
        </section>

        <section className="mx-auto mt-6 max-w-[1180px] rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-7 md:p-9">
          <form noValidate onSubmit={handleSubmit} className="space-y-8">
            <div>
              <h2 className="text-xl font-bold text-[#101828]">Personal details</h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[#344054]">Full name *</label>
                  <input
                    value={formState.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    className={`${inputClassName} mt-1 ${formErrors.name ? 'border-[#F04438]' : ''}`}
                    placeholder="Your full name"
                  />
                  {formErrors.name ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.name}</p> : null}
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Email *</label>
                  <input
                    type="email"
                    value={formState.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    className={`${inputClassName} mt-1 ${formErrors.email ? 'border-[#F04438]' : ''}`}
                    placeholder="you@example.com"
                  />
                  {formErrors.email ? <p className="mt-1 text-xs text-[#D92D20]">{formErrors.email}</p> : null}
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Mobile number *</label>
                  <input
                    value={formState.mobile_no}
                    onChange={(event) => updateField('mobile_no', event.target.value)}
                    className={`${inputClassName} mt-1 ${formErrors.mobile_no ? 'border-[#F04438]' : ''}`}
                    placeholder="+1 555 000 0000"
                  />
                  {formErrors.mobile_no ? (
                    <p className="mt-1 text-xs text-[#D92D20]">{formErrors.mobile_no}</p>
                  ) : null}
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">City</label>
                  <div className="mt-1">
                    <LocationInput
                      type="city"
                      value={formState.city}
                      onChange={(val, placeObj) => {
                        setFormState((prev) => ({
                          ...prev,
                          city: placeObj?.city || val,
                          state: placeObj?.state || prev.state,
                          country: placeObj?.country || prev.country,
                        }));
                      }}
                      placeholder="Search city"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">State</label>
                  <div className="mt-1">
                    <LocationInput
                      type="state"
                      value={formState.state}
                      onChange={(val, placeObj) => {
                        setFormState((prev) => ({
                          ...prev,
                          state: placeObj?.state || val,
                          country: placeObj?.country || prev.country,
                        }));
                      }}
                      placeholder="Search state"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Country</label>
                  <div className="mt-1">
                    <LocationInput
                      type="country"
                      value={formState.country}
                      onChange={(val, placeObj) => {
                        setFormState((prev) => ({
                          ...prev,
                          country: placeObj?.country || val,
                        }));
                      }}
                      placeholder="Search country"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#101828]">Role targeting</h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[#344054]">Applying position *</label>
                  <input
                    value={formState.appling_position}
                    onChange={(event) => updateField('appling_position', event.target.value)}
                    className={`${inputClassName} mt-1 ${formErrors.appling_position ? 'border-[#F04438]' : ''}`}
                    placeholder="Senior Backend Engineer"
                  />
                  {formErrors.appling_position ? (
                    <p className="mt-1 text-xs text-[#D92D20]">{formErrors.appling_position}</p>
                  ) : null}
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Target companies</label>
                  <input
                    value={formState.target_companies}
                    onChange={(event) => updateField('target_companies', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Google, Microsoft, Stripe"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Job link</label>
                  <input
                    value={formState.job_link}
                    onChange={(event) => updateField('job_link', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="https://company.com/job/123"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">How did you hear about us?</label>
                  <input
                    value={formState.y_refer}
                    onChange={(event) => updateField('y_refer', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Friend, LinkedIn, Event"
                  />
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#101828]">Profile and links</h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[#344054]">LinkedIn URL</label>
                  <input
                    value={formState.linkedin_url}
                    onChange={(event) => updateField('linkedin_url', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="https://linkedin.com/in/username"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Portfolio / GitHub URL</label>
                  <input
                    value={formState.git_hub_url}
                    onChange={(event) => updateField('git_hub_url', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="https://portfolio.site or https://github.com/username"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-[#344054]">Resume upload *</label>
                  <div className="mt-1 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(event) => {
                        const selectedFile = event.target.files?.[0] || null;
                        setResumeFile(selectedFile);
                        setFormErrors((prev) => ({ ...prev, resume_file: undefined }));
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] px-4 py-2 text-sm font-semibold text-[#344054] hover:bg-[#F2F4F7]"
                    >
                      <UploadCloud className="w-4 h-4" />
                      {resumeFile ? 'Change resume file' : 'Upload resume file'}
                    </button>
                    {resumeFile ? (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-[#ECFDF3] px-3 py-2 text-sm text-[#067647]">
                        <span className="max-w-[240px] truncate">{resumeFile.name}</span>
                        <button
                          type="button"
                          className="text-[#067647] hover:text-[#0C4A2E]"
                          onClick={() => setResumeFile(null)}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#667085]">PDF or DOC up to 10 MB.</span>
                    )}
                  </div>
                  {formErrors.resume_file ? (
                    <p className="mt-1 text-xs text-[#D92D20]">{formErrors.resume_file}</p>
                  ) : null}
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-[#344054]">Skills (Skill:Rating)</label>
                  <div className="mt-1 grid grid-cols-1 sm:grid-cols-[1fr_120px_auto] gap-2">
                    <input
                      value={skillDraft}
                      onChange={(event) => setSkillDraft(event.target.value)}
                      className={inputClassName}
                      placeholder="Node.js"
                    />
                    <select
                      value={ratingDraft}
                      onChange={(event) => setRatingDraft(Number(event.target.value))}
                      className={inputClassName}
                    >
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <option key={rating} value={rating}>
                          Rating {rating}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="h-[42px] rounded-lg bg-[#00A16A] px-4 text-sm font-semibold text-white hover:bg-[#008A59]"
                    >
                      Add skill
                    </button>
                  </div>
                  {skills.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {skills.map((entry, index) => (
                        <span
                          key={`${entry.skill}-${index}`}
                          className="inline-flex items-center gap-2 rounded-full bg-[#ECFDF3] px-3 py-1 text-xs font-semibold text-[#067647]"
                        >
                          {entry.skill}:{entry.rating}
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(index)}
                            className="text-[#067647] hover:text-[#0C4A2E]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#101828]">Work and compensation</h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-[#344054] md:col-span-2">
                  <input
                    type="checkbox"
                    checked={formState.currently_working}
                    onChange={(event) => updateField('currently_working', event.target.checked)}
                    className="h-4 w-4 rounded border-[#D0D5DD] text-[#00A16A] focus:ring-[#00A16A]"
                  />
                  I am currently working
                </label>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Current company</label>
                  <input
                    value={formState.current_company}
                    onChange={(event) => updateField('current_company', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Current company"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Current role</label>
                  <input
                    value={formState.current_role_name}
                    onChange={(event) => updateField('current_role_name', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Current role"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Current salary</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.current_salary}
                    onChange={(event) => updateField('current_salary', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Current salary"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Expected salary</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.expected_salary}
                    onChange={(event) => updateField('expected_salary', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="Expected salary"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#344054]">Notice period (days)</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.notice_period}
                    onChange={(event) => updateField('notice_period', event.target.value)}
                    className={`${inputClassName} mt-1`}
                    placeholder="30"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-sm text-[#344054]">
                  <input
                    type="checkbox"
                    checked={formState.previously_applied}
                    onChange={(event) => updateField('previously_applied', event.target.checked)}
                    className="h-4 w-4 rounded border-[#D0D5DD] text-[#00A16A] focus:ring-[#00A16A]"
                  />
                  I have previously applied to this target role/company
                </label>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#101828]">Additional notes</h2>
              <div className="mt-4">
                <textarea
                  value={formState.extra_details}
                  onChange={(event) => updateField('extra_details', event.target.value)}
                  className={`${inputClassName} min-h-[120px]`}
                  placeholder="Share anything helpful for referral context, constraints, or preferences."
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#D0D5DD] bg-[#F9FAFB] p-4">
              <label className="inline-flex items-start gap-2 text-sm text-[#344054]">
                <input
                  type="checkbox"
                  checked={formState.terms_aggree}
                  onChange={(event) => updateField('terms_aggree', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] text-[#00A16A] focus:ring-[#00A16A]"
                />
                I confirm the details provided are accurate and I agree to CareerPanda processing this information for referral support.
              </label>
              {formErrors.terms_aggree ? (
                <p className="mt-2 text-xs text-[#D92D20]">{formErrors.terms_aggree}</p>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-end">

              <button
                type="submit"
                disabled={isSubmitting || isUploadingResume}
                className="inline-flex h-11 min-w-[190px] items-center justify-center gap-2 rounded-lg bg-[#0F1729] px-6 text-sm font-semibold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
              >
                {(isSubmitting || isUploadingResume) ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isUploadingResume ? 'Uploading resume...' : 'Submitting request...'}
                  </>
                ) : (
                  'Submit referral request'
                )}
              </button>
            </div>
          </form>
        </section>
      </main>

      <Footer />
    </div>
  );
}
