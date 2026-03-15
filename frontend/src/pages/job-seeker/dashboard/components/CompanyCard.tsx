import { useNavigate } from 'react-router-dom';
import { ArrowRight, Users, Briefcase } from 'lucide-react';
import type { DashboardCompany } from '../types';

export default function CompanyCard(props: DashboardCompany) {
    const { id, name, aboutCompany, logoUrl, industry, companySize, jobCount, jobCategories } = props;
    const navigate = useNavigate();

    return (
        <div 
            onClick={() => navigate(`/companies/${id}`)}
            className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all h-full flex flex-col w-[300px] sm:w-[340px] flex-shrink-0 snap-start cursor-pointer group"
        >
            {/* Header: Logo & Status */}
            <div className="flex justify-between items-start mb-3">
                <div className="h-12 w-12 border border-gray-100 rounded-xl flex items-center justify-center p-2 bg-white">
                    {logoUrl ? (
                        <img src={logoUrl} alt={name} className="h-full w-full object-contain" />
                    ) : (
                        <Briefcase className="w-6 h-6 text-gray-400" />
                    )}
                </div>
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full uppercase tracking-wider border border-green-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                    Actively Hiring
                </span>
            </div>

            {/* Company Info */}
            <div className="mb-4 flex-1 flex flex-col">
                <h3 className="text-lg font-bold text-gray-900 mb-0.5 leading-tight">{name}</h3>
                
                {industry && (
                    <p className="text-xs text-gray-500 font-medium mb-3">
                        {industry}
                    </p>
                )}

                {companySize && (
                    <div className="flex flex-wrap gap-2 mt-1 mb-3">
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-gray-600 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                            <Users size={10} className="text-blue-500" />
                            {companySize.toLocaleString()} Employees
                        </div>
                    </div>
                )}

                {aboutCompany && (
                    <p
                        className="text-gray-500 text-xs line-clamp-3 mb-2 flex-1"
                        style={{
                            fontFamily: '"Plus Jakarta Sans", sans-serif',
                            fontWeight: 500,
                            lineHeight: '18px',
                        }}
                    >
                        {aboutCompany.replace(/<[^>]*>?/gm, '')}
                    </p>
                )}
            </div>

            {/* Job Stats */}
            <div className="border-t border-gray-50 pt-3 mt-1">
                <div className="flex items-center gap-1.5 mb-2">
                    <Briefcase size={14} className="text-gray-400" />
                    <span className="text-xs font-bold text-gray-700">
                        {jobCount || 0} Open Positions:
                    </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-4 max-h-[46px] overflow-hidden">
                    {jobCategories && jobCategories.length > 0 ? (
                        jobCategories.map((cat, idx) => (
                            <span key={idx} className="text-[10px] font-medium text-[#059669] bg-[#F0FDF4] px-1.5 py-0.5 rounded border border-[#059669]/20">
                                {cat.name} <span className="text-[#059669]/70">({cat.count})</span>
                            </span>
                        ))
                    ) : (
                        <span className="text-[10px] text-gray-400 italic">Various roles available</span>
                    )}
                </div>
            </div>

            {/* Action Button */}
            <div
                className="w-full bg-[#059669] text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold group-hover:bg-[#047857] shadow-sm shadow-green-200 transition-all flex items-center justify-center gap-2 mt-auto"
            >
                View Details <ArrowRight size={14} />
            </div>
        </div>
    );
}
