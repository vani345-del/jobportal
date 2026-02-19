import React from 'react';
import { MapPin, Calendar, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SalaryRoleCardProps {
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
        openingsLink: string;
    };
    submittedAt?: string;
}

const SalaryRoleCard: React.FC<SalaryRoleCardProps> = ({ role, submittedAt }) => {
    const formatCurrency = (amount: number) => {
        if (amount >= 1000000) return `$ ${(amount / 1000000).toFixed(1)}M`;
        if (amount >= 1000) return `$ ${Math.round(amount / 1000)}K`;
        return `$ ${amount}`;
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const expLabel = role.experience.min === role.experience.max
        ? `${role.experience.min} year of Experience`
        : `${role.experience.min} - ${role.experience.max} year of Experience`;

    return (
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                {/* Left: Role info */}
                <div className="flex-1">
                    <h3 className="text-xl font-bold text-gray-900 mb-3">{role.title}</h3>

                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span className="px-3 py-1.5 bg-[#ECFDF5] text-[#059669] text-xs font-bold rounded-full border border-green-200">
                            {expLabel}
                        </span>
                        <span className="px-3 py-1.5 bg-[#FFF7ED] text-[#EA580C] text-xs font-bold rounded-full border border-orange-200 flex items-center gap-1">
                            <MapPin size={12} />
                            {role.location}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-gray-400 text-xs">
                        <Calendar size={12} />
                        <span>{submittedAt ? formatDate(submittedAt) : `Based on ${role.jobCount} postings`}</span>
                    </div>
                </div>

                {/* Right: Salary range */}
                <div className="flex flex-col items-end min-w-[200px]">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">TYPICAL SALARY RANGE</p>
                    <div className="flex items-baseline gap-1 mb-1">
                        {role.salary.min === role.salary.max ? (
                            <span className="text-2xl font-bold text-gray-900">
                                {formatCurrency(role.salary.min)}/yr
                            </span>
                        ) : (
                            <>
                                <span className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(role.salary.min)}/yr
                                </span>
                                <span className="text-lg text-gray-400 font-medium">~</span>
                                <span className="text-2xl font-bold text-gray-900">
                                    {formatCurrency(role.salary.max)}/yr
                                </span>
                            </>
                        )}
                    </div>
                    <p className="text-xs text-gray-400 mb-3">Avg. {formatCurrency(role.salary.avg)}/yr</p>

                    <Link
                        to={role.openingsLink}
                        className="text-[#059669] text-sm font-bold hover:underline flex items-center gap-1"
                    >
                        View Openings <ChevronRight size={14} />
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default SalaryRoleCard;
