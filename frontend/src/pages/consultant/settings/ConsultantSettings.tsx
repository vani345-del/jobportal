import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import ConsultantAvailability from './tabs/ConsultantAvailability.tsx';
import ProfileTab from './tabs/ProfileTab.tsx';

const ConsultantSettings: React.FC = () => {
  const [showAvailability, setShowAvailability] = useState(false);
  const bgOffWhite = '#F3F1E4';

  return (
    <div className="min-h-screen font-sans text-gray-900" style={{ backgroundColor: bgOffWhite }}>
      <DashboardNavbar />

      <main className="max-w-335 mx-auto pt-10 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center sm:text-left flex items-center gap-4">
          {showAvailability && (
            <button
              onClick={() => setShowAvailability(false)}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              title="Back to Settings"
            >
              <ArrowLeft size={28} className="text-gray-700" />
            </button>
          )}
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 mb-1">
              {showAvailability ? 'Availability' : 'Settings'}
            </h1>
            <p className="text-gray-500 text-[15px]">
              {showAvailability ? 'Manage your availability timeline' : 'Manage your account preferences'}
            </p>
          </div>
        </div>

        <div className="transition-all duration-300 ease-in-out">
          {showAvailability ? (
            <ConsultantAvailability onBack={() => setShowAvailability(false)} />
          ) : (
            <ProfileTab onShowAvailability={() => setShowAvailability(true)} />
          )}
        </div>
      </main>
    </div>
  );
};

export default ConsultantSettings;
