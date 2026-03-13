import { Link, useLocation } from 'react-router-dom';

export default function BillingNavigation() {
    const location = useLocation();

    const tabs = [
        { label: 'Billing', path: '/billing' },
        { label: 'Pricing', path: '/pricing' },
        { label: 'Referrals', path: '/referrals' },
    ];

    return (
        <div className="border-b border-gray-200 mb-6">
            <nav className="flex space-x-8" aria-label="Billing navigation">
                {tabs.map((tab) => {
                    const isActive = location.pathname === tab.path;
                    return (
                        <Link
                            key={tab.path}
                            to={tab.path}
                            className={`
                                py-4 px-1 border-b-2 font-medium text-sm transition-colors
                                ${isActive
                                    ? 'border-[#059669] text-[#059669]'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }
                            `}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
