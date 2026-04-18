import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { API_BASE_URL } from '../../config/api';
import { setProfile } from '../../store/slices/profile/userSlice';
import type { RootState } from '../../store';
import { uploadProfileRequestResume } from '../resources/services/cloudinaryService';

type ProfileType = 1 | 2 | 3;

const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const ALLOWED_RESUME_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

const profileTypeOptions: Array<{ value: ProfileType; label: string }> = [
  { value: 1, label: 'Consultant' },
  { value: 2, label: 'Author' },
  { value: 3, label: 'Recruiter' },
];

function parsePreviousWorks(value: string): string[] {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function isAllowedResumeFile(file: File): boolean {
  const extension = (file.name.split('.').pop() || '').toLowerCase();
  return ALLOWED_RESUME_EXTENSIONS.has(extension) || ALLOWED_RESUME_MIME_TYPES.has(file.type);
}

export default function ConsultantInfo() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { getToken } = useAuth();
  const profileId = useSelector((state: RootState) => (state.user.profile as any)?.id as number | undefined);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate('/dashboard');
  };

  const defaultProfileType = (() => {
    const raw = Number(localStorage.getItem('selectedProfileType') || '1');
    if (raw === 1 || raw === 2 || raw === 3) return raw as ProfileType;
    return 1;
  })();

  const [profileType, setProfileType] = useState<ProfileType>(defaultProfileType);
  const [workingCompany, setWorkingCompany] = useState('');
  const [currentRoleName, setCurrentRoleName] = useState('');
  const [resume, setResume] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeUploading, setResumeUploading] = useState(false);
  const [previousWorksInput, setPreviousWorksInput] = useState('');
  const [experience, setExperience] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const selectedRoleLabel = useMemo(
    () => profileTypeOptions.find((item) => item.value === profileType)?.label || 'Consultant',
    [profileType],
  );

  const handleResumeUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!isAllowedResumeFile(file)) {
      setError('Please upload only PDF, DOC, or DOCX files.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_RESUME_SIZE_BYTES) {
      setError('Resume file size must be 10MB or smaller.');
      event.target.value = '';
      return;
    }

    try {
      setError('');
      setResumeUploading(true);
      const uploadedResumeUrl = await uploadProfileRequestResume(file);
      setResume(uploadedResumeUrl);
      setResumeFileName(file.name);
    } catch (uploadErr: any) {
      setError(uploadErr?.message || 'Failed to upload resume. Please try again.');
    } finally {
      setResumeUploading(false);
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!resume) {
      setError('Please upload your resume (PDF, DOC, or DOCX) before submitting.');
      return;
    }

    if (resumeUploading) {
      setError('Please wait for resume upload to finish before submitting.');
      return;
    }

    setLoading(true);

    try {
      const token = await getToken();
      const browserTimeZone = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        } catch {
          return '';
        }
      })();

      const previousWorks = parsePreviousWorks(previousWorksInput);

      await axios.post(
        `${API_BASE_URL}/api/auth/profile-requests/apply`,
        {
          profileType,
          resume,
          workingCompany,
          currentRoleName,
          previousWorks,
          experience,
          linkedinUrl,
          portfolioUrl,
          timeZone: browserTimeZone,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            ...(browserTimeZone ? { 'X-Timezone': browserTimeZone } : {}),
          },
        },
      );

      localStorage.setItem('selectedProfileType', String(profileType));
      localStorage.setItem('selectedProfileRoleName', selectedRoleLabel);
      localStorage.setItem('onboardingCompleted', 'true');

      dispatch(
        setProfile({
          id: profileId ?? 0,
          applicationStatus: 'PENDING',
          applicationProfileType: profileType,
          onboardingCompleted: true,
        }),
      );

      navigate('/pending-verification');
    } catch (err: any) {
      setError(
        err?.response?.data?.message
          || err?.message
          || 'Failed to submit request. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 border border-gray-200 rounded-xl text-[14px] font-medium placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white';

  return (
    <div
      className="flex min-h-screen items-center justify-center p-4 md:p-8 font-sans relative"
      style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
    >
      <div className="absolute top-6 left-6 md:top-10 md:left-12">
        <button
          onClick={handleBack}
          className="flex items-center gap-2 text-gray-700 hover:text-black font-medium text-[14px] transition-colors font-jakarta"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 19L8 12L15 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>
      </div>

      <div className="w-full max-w-2xl mt-16 md:mt-0">
        <div className="bg-white rounded-3xl shadow-[0_8px_40px_rgba(0,0,0,0.10)] overflow-hidden">
          <div className="bg-[#008459] px-8 py-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A9 9 0 1118.88 6.196 9 9 0 015.12 17.804z" />
                </svg>
              </div>
              <div>
                <h2 className="text-white font-bold text-[18px] font-jakarta">Profile Request Information</h2>
                <p className="text-white/70 text-[12px] font-jakarta">
                  Submit your {selectedRoleLabel} request details for review
                </p>
              </div>
            </div>
          </div>

          <div className="px-8 py-7">
            {error && (
              <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-medium text-red-600 flex items-center gap-2 font-jakarta">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Profile Type
                </label>
                <select
                  value={String(profileType)}
                  onChange={(event) => {
                    const nextValue = Number(event.target.value);
                    if (nextValue === 1 || nextValue === 2 || nextValue === 3) {
                      setProfileType(nextValue as ProfileType);
                    }
                  }}
                  className={`${inputClass} appearance-none`}
                >
                  {profileTypeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Working Company
                </label>
                <input
                  value={workingCompany}
                  onChange={(event) => setWorkingCompany(event.target.value)}
                  placeholder="Enter your current company"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Current Role Name
                </label>
                <input
                  value={currentRoleName}
                  onChange={(event) => setCurrentRoleName(event.target.value)}
                  placeholder="Enter your current role"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Resume (PDF / DOC / DOCX)
                </label>
                <div className="w-full px-4 py-4 border border-gray-200 rounded-xl bg-[#F8FAFC]">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#008459] text-white text-sm font-semibold font-jakarta cursor-pointer hover:opacity-90">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleResumeUpload}
                        disabled={loading || resumeUploading}
                        className="hidden"
                      />
                      {resumeUploading ? 'Uploading...' : resume ? 'Replace Resume' : 'Upload Resume'}
                    </label>

                    {resumeFileName && (
                      <span className="text-[13px] text-gray-700 font-medium font-jakarta">
                        {resumeFileName}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-[12px] text-gray-500 font-jakarta">
                    Allowed file types: PDF, DOC, DOCX. Maximum file size: 10MB.
                  </p>

                  {resume && (
                    <a
                      href={resume}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-[12px] text-[#008459] font-semibold hover:underline font-jakarta"
                    >
                      Preview uploaded resume
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Previous Works
                </label>
                <textarea
                  value={previousWorksInput}
                  onChange={(event) => setPreviousWorksInput(event.target.value)}
                  placeholder="Add previous work items, separated by comma or new line"
                  rows={3}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Experience
                </label>
                <textarea
                  value={experience}
                  onChange={(event) => setExperience(event.target.value)}
                  placeholder="Share relevant experience details"
                  rows={4}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  LinkedIn URL
                </label>
                <input
                  value={linkedinUrl}
                  onChange={(event) => setLinkedinUrl(event.target.value)}
                  placeholder="https://linkedin.com/in/your-profile"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-1.5 font-jakarta">
                  Portfolio URL
                </label>
                <input
                  value={portfolioUrl}
                  onChange={(event) => setPortfolioUrl(event.target.value)}
                  placeholder="https://your-portfolio.com"
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={loading || resumeUploading}
                className="w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90 font-jakarta disabled:opacity-60"
                style={{ backgroundColor: '#008459' }}
              >
                {resumeUploading ? 'Uploading Resume...' : loading ? 'Submitting...' : 'Submit Request'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
