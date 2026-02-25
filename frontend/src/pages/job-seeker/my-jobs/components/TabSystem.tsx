import React from 'react';
import { Bookmark, FileText, MessageSquare, Gift, XCircle, LayoutGrid } from 'lucide-react';
import type { TabType } from '../../../../store/slices/myJobsSlice';

interface TabSystemProps {
    activeTab: TabType;
    onTabChange: (tab: TabType) => void;
}

const tabs: { id: TabType; label: string; Icon: React.FC<{ size?: number; className?: string }> }[] = [
    { id: 'all', label: 'All Jobs', Icon: LayoutGrid },
    { id: 'saved', label: 'Saved', Icon: Bookmark },
    { id: 'applied', label: 'Applied', Icon: FileText },
    { id: 'interviewed', label: 'Interviewed', Icon: MessageSquare },
    { id: 'offered', label: 'Offered', Icon: Gift },
    { id: 'rejected', label: 'Rejected', Icon: XCircle },
];

export const TabSystem: React.FC<TabSystemProps> = ({ activeTab, onTabChange }) => {
    return (
        <div
            className="mb-6 overflow-x-auto scrollbar-hide rounded-2xl"
            style={{ backgroundColor: '#FFFFFF' }}
        >
            <div className="flex items-center gap-2 p-2 min-w-max">
                {tabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => onTabChange(tab.id)}
                            className={`
                                flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full
                                transition-all duration-200 whitespace-nowrap border
                                ${isActive
                                    ? 'bg-white text-green-600 border-green-500 shadow-sm'
                                    : 'bg-transparent text-gray-500 border-transparent hover:text-gray-700 hover:bg-gray-50'
                                }
                            `}
                            style={{
                                fontFamily: '"Plus Jakarta Sans", sans-serif',
                                fontWeight: 500,
                                fontSize: 'clamp(14px, 1.8vw, 20px)',
                                lineHeight: '24px',
                                letterSpacing: '0px',
                            }}
                        >
                            <tab.Icon
                                size={18}
                                className={isActive ? 'text-green-600' : 'text-gray-400'}
                            />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
