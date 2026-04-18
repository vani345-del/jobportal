import React from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import ConsultantAvailability from '../settings/tabs/ConsultantAvailability';

const ConsultantAvailabilityPage: React.FC = () => {
  const navigate = useNavigate();
  const bgOffWhite = '#F3F1E4';

  return (
    <div className="min-h-screen font-sans text-gray-900" style={{ backgroundColor: bgOffWhite }}>
      <DashboardNavbar />

      <main className="max-w-335 mx-auto pt-10 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="mb-6 text-center sm:text-left">
          <h1 className="text-[32px] font-bold text-gray-900 mb-1">Availability</h1>
          <p className="text-gray-500 text-[15px]">Set your available consultation slots</p>
        </div>

        <ConsultantAvailability onBack={() => navigate('/consultant/profile/dashboard')} />
      </main>
    </div>
  );
};

export default ConsultantAvailabilityPage;
