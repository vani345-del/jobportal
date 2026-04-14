import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';

interface RoleOption {
  value: 1 | 2 | 3;
  label: string;
  description: string;
}

const roleOptions: RoleOption[] = [
  {
    value: 1,
    label: 'Consultant',
    description: 'Offer consultation and guidance to users.',
  },
  {
    value: 2,
    label: 'Author',
    description: 'Create and publish resources and content.',
  },
  {
    value: 3,
    label: 'Recruiter',
    description: 'Manage and connect with candidate pipelines.',
  },
];

export default function ProfileRoleRegister() {
  const navigate = useNavigate();
  const { isSignedIn } = useAuth();
  const [profileType, setProfileType] = useState<1 | 2 | 3>(1);

  const handleContinue = () => {
    const role = roleOptions.find((item) => item.value === profileType);

    localStorage.setItem('selectedProfileType', String(profileType));
    localStorage.setItem('selectedProfileRoleName', role?.label || 'Consultant');

    if (isSignedIn) {
      navigate('/profile/info');
      return;
    }

    // Route to the unified profile registration flow.
    navigate('/profile/register');
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-10"
      style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
    >
      <div className="w-full max-w-xl bg-white border border-gray-100 rounded-3xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] p-8 md:p-10">
        <div className="mb-6 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-[#1F2937] font-jakarta">
            Apply For a Profile Role
          </h1>
          <p className="text-sm text-gray-500 mt-2 font-jakarta">
            Choose the role you want to apply for. You can switch and apply later as well.
          </p>
        </div>

        <label className="block text-sm font-semibold text-gray-700 mb-2 font-jakarta">
          Select Role
        </label>
        <div className="relative mb-5">
          <select
            value={String(profileType)}
            onChange={(event) => setProfileType(Number(event.target.value) as 1 | 2 | 3)}
            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-[14px] font-medium text-gray-700 placeholder-gray-400 focus:border-[#008459] focus:outline-none focus:ring-2 focus:ring-[#008459]/10 transition-all font-jakarta bg-white appearance-none"
          >
            {roleOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </span>
        </div>

        <div className="mb-7 rounded-xl border border-[#008459]/20 bg-[#F0FBF6] p-4">
          <p className="text-xs uppercase tracking-wide font-bold text-[#008459] mb-1 font-jakarta">
            Selected Role
          </p>
          <p className="text-sm text-gray-700 font-jakarta">
            {roleOptions.find((item) => item.value === profileType)?.description}
          </p>
        </div>

        <button
          onClick={handleContinue}
          className="w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90 font-jakarta"
          style={{ backgroundColor: '#008459' }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
