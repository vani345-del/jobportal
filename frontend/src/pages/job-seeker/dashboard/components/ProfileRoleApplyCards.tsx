import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../../../../store';

type RoleApplyItem = {
  profileType: 1 | 2 | 3;
  title: string;
  description: string;
  accent: string;
};

const roleApplyItems: RoleApplyItem[] = [
  {
    profileType: 1,
    title: 'Apply as Consultant',
    description: 'Guide users through coaching and consultation sessions.',
    accent: '#059669',
  },
  {
    profileType: 2,
    title: 'Apply as Author',
    description: 'Publish articles, rankings, and interview resources.',
    accent: '#0F766E',
  },
  {
    profileType: 3,
    title: 'Apply as Recruiter',
    description: 'Collaborate with candidates and recruiting workflows.',
    accent: '#0E7490',
  },
];

export default function ProfileRoleApplyCards() {
  const navigate = useNavigate();
  const profile = useSelector((state: RootState) => state.user.profile as any);

  const normalizedRole = String(profile?.role || localStorage.getItem('userRole') || '').toLowerCase();
  const isJobSeeker = normalizedRole === 'job seeker';
  const applicationStatus = profile?.applicationStatus as 'PENDING' | 'APPROVED' | 'REJECTED' | null | undefined;

  if (!isJobSeeker || applicationStatus === 'PENDING') {
    return null;
  }

  const handleApply = (profileType: 1 | 2 | 3, title: string) => {
    localStorage.setItem('selectedProfileType', String(profileType));
    localStorage.setItem('selectedProfileRoleName', title.replace('Apply as ', ''));
    navigate('/profile/info');
  };

  return (
    <section className="rounded-2xl border border-emerald-100 bg-white p-5 md:p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg md:text-xl font-bold text-slate-900 font-jakarta">Switch / Apply for Roles</h2>
        <p className="text-sm text-slate-500 mt-1 font-jakarta">
          Choose a role and submit your profile request directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {roleApplyItems.map((item) => (
          <div
            key={item.profileType}
            className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 flex flex-col"
          >
            <h3 className="text-sm font-bold font-jakarta" style={{ color: item.accent }}>
              {item.title}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 font-jakarta flex-1">
              {item.description}
            </p>
            <button
              onClick={() => handleApply(item.profileType, item.title)}
              className="mt-3 rounded-lg text-white text-xs font-semibold py-2 px-3 transition-opacity hover:opacity-90"
              style={{ backgroundColor: item.accent }}
            >
              Continue
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
