import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft as ArrowLeftIcon } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import ConsultantAvailability from './tabs/ConsultantAvailability.tsx';
import ProfileTab from './tabs/ProfileTab.tsx';
import NotificationTab from './tabs/NotificationTab';
import SecurityTab from './tabs/SecurityTab';
import PaymentMethodTab from './tabs/PaymentMethodTab';

type SettingsTab = 'profile' | 'notification' | 'security' | 'payment';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'notification', label: 'Notifications' },
  { id: 'security', label: 'Security' },
  { id: 'payment', label: 'Payment Method' },
];

const ConsultantSettings: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as SettingsTab) || 'profile';
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [showAvailability, setShowAvailability] = useState(false);
  const bgOffWhite = '#F3F1E4';

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setShowAvailability(false);
  };

  return (
    <div className="min-h-screen font-sans text-gray-900" style={{ backgroundColor: bgOffWhite }}>
      <DashboardNavbar />

      <main className="max-w-335 mx-auto pt-10 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="mb-6 text-center sm:text-left flex items-center gap-4">
          {showAvailability && (
            <button
              onClick={() => setShowAvailability(false)}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              title="Back to Settings"
            >
              <ArrowLeftIcon size={28} className="text-gray-700" />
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

        {!showAvailability && (
          <div className="flex gap-2 mb-6 flex-wrap">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${activeTab === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="transition-all duration-300 ease-in-out">
          {showAvailability ? (
            <ConsultantAvailability onBack={() => setShowAvailability(false)} />
          ) : activeTab === 'profile' ? (
            <ProfileTab onShowAvailability={() => setShowAvailability(true)} />
          ) : activeTab === 'notification' ? (
            <NotificationTab />
          ) : activeTab === 'security' ? (
            <SecurityTab />
          ) : (
            <PaymentMethodTab />
          )}
        </div>
      </main>
    </div>
  );
};

export default ConsultantSettings;
