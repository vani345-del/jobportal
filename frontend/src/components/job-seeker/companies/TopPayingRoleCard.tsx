import React from 'react';

interface TopPayingRoleProps {
    role: {
        id: string;
        title: string;
        salary: {
            min: number;
            max: number;
            avg: number;
            currency: string;
            period: string;
        };
        experience: {
            min: number;
            max: number;
        };
        location: string;
        jobCount: number;
    };
}

const TopPayingRoleCard: React.FC<TopPayingRoleProps> = ({ role }) => {
    const formatCurrency = (amount: number) => {
        if (amount >= 1000000) return `$ ${(amount / 1000000).toFixed(1)}M`;
        if (amount >= 1000) return `$ ${Math.round(amount / 1000)}K`;
        return `$ ${amount}`;
    };

    const expLabel = role.experience.min === role.experience.max
        ? `${role.experience.min} year of Experience`
        : `${role.experience.min} year of Experience`;

    return (
        <div className="bg-[#ECFDF5] rounded-2xl p-5 border border-green-100 hover:shadow-lg transition-shadow">
            <h3 className="text-base font-bold text-[#064E3B] mb-3 line-clamp-2 min-h-[48px]">
                {role.title}
            </h3>

            <div className="mb-4">
                <span className="px-2.5 py-1 bg-white/70 text-[#059669] text-[11px] font-bold rounded-full border border-green-200 italic">
                    {expLabel}
                </span>
            </div>

            <p className="text-[10px] font-bold text-[#065F46]/60 uppercase tracking-widest mb-1">
                TYPICAL SALARY RANGE
            </p>
            <div className="flex items-baseline gap-1 mb-1">
                <span className="text-lg font-bold text-[#064E3B]">
                    {formatCurrency(role.salary.min)}/yr
                </span>
                <span className="text-sm text-[#065F46]/50">~</span>
                <span className="text-lg font-bold text-[#064E3B]">
                    {formatCurrency(role.salary.max)}/yr
                </span>
            </div>
            <p className="text-[11px] text-[#065F46]/50">
                {formatCurrency(role.salary.min)} - {formatCurrency(role.salary.max)}/yr
            </p>
        </div>
    );
};

export default TopPayingRoleCard;
