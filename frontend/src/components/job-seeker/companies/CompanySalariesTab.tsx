import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Search, Plus, ChevronLeft, ChevronRight, MapPin, Calendar } from 'lucide-react';
import { fetchCompanySalaries } from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from '../../../store';
import { decodeId, encodeId } from '../../../utils/idEncoder';

interface CompanySalariesTabProps {
    companyName: string;
}

const ITEMS_PER_PAGE = 5;

// --- Internal Components ---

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

const CompanySalariesTab: React.FC<CompanySalariesTabProps> = ({ companyName }) => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const numericCompanyId = decodedCompanyId ? parseInt(decodedCompanyId, 10) : NaN;
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { companySalaries } = useSelector((state: RootState) => state.companies);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
        if (Number.isFinite(numericCompanyId) && numericCompanyId > 0) {
            dispatch(fetchCompanySalaries(numericCompanyId));
        }
    }, [dispatch, numericCompanyId]);

    const { topPayingRoles, allRoles, userSubmitted } = companySalaries || { topPayingRoles: [], allRoles: [], userSubmitted: [] };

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

    const formatExperience = (exp: number) => {
        const str = exp.toString();
        const parts = str.split('.');
        const years = parseInt(parts[0]) || 0;
        const months = parseInt(parts[1]) || 0;
        if (years === 0 && months === 0) return '';
        if (months === 0) return `${years} year of Experience`;
        if (years === 0) return `${months} months of Experience`;
        return `${years}.${months} year of Experience`;
    };

    // Filter allRoles by search query
    const filteredRoles = allRoles.filter((role: any) =>
        role.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Filter userSubmitted by search query
    const filteredUserSubmitted = userSubmitted.filter((entry: any) =>
        entry.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Combine both into a unified list for display after Top-Paying section
    // allRoles are shown first, then userSubmitted as individual cards
    const combinedItems = [
        ...filteredRoles.map((r: any) => ({ type: 'role' as const, data: r })),
        ...filteredUserSubmitted.map((u: any) => ({ type: 'user' as const, data: u })),
    ];

    // Pagination on combined items
    const totalPages = Math.ceil(combinedItems.length / ITEMS_PER_PAGE);
    const paginatedItems = combinedItems.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    // Reset to first page on search change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery]);

    return (
        <div className="animate-fade-in-up">
            <div className="flex flex-col lg:flex-row gap-8">
                {/* Main Content */}
                <div className="flex-1">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-1">Salary Comparison</h2>
                            <p className="text-gray-500 text-sm">Compare salaries between highest paying companies</p>
                        </div>
                        <button
                            onClick={() => {
                                if (!Number.isFinite(numericCompanyId) || numericCompanyId <= 0) {
                                    navigate('/companies');
                                    return;
                                }
                                navigate(`/companies/${encodeId(numericCompanyId)}/add-salary`);
                            }}
                            className="bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold py-2.5 px-6 rounded-xl transition-colors shadow-lg shadow-orange-100 flex items-center gap-2 text-sm"
                        >
                            Write your Own <Plus size={16} />
                        </button>
                    </div>

                    {/* Search Bar */}
                    <div className="relative mb-8">
                        <input
                            type="text"
                            placeholder="Search Job Title"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-xl py-3 pl-10 pr-4 focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none transition-all text-sm"
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                    </div>

                    {/* Salary Cards */}
                    <div className="space-y-4 mb-8">
                        {paginatedItems.length > 0 ? (
                            paginatedItems.map((item) => {
                                if (item.type === 'role') {
                                    return <SalaryRoleCard key={item.data.id} role={item.data} />;
                                }
                                // User-submitted individual card
                                const entry = item.data;
                                const companyExp = entry.totalCompanyExperience || entry.experience || 0;
                                return (
                                    <div key={entry.id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                                        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                                            <div className="flex-1">
                                                <h3 className="text-xl font-bold text-gray-900 mb-3">
                                                    {entry.title}
                                                    {entry.user ? (
                                                        <span className="text-gray-400 font-normal text-sm ml-2 italic">
                                                            • by {entry.user.first_name} {entry.user.last_name}
                                                        </span>
                                                    ) : entry.source === 'user' ? (
                                                        <span className="text-gray-400 font-normal text-sm ml-2 italic">
                                                            • by Anonymous Employee
                                                        </span>
                                                    ) : null}
                                                </h3>
                                                <div className="flex flex-wrap items-center gap-2 mb-3">
                                                    {companyExp > 0 && (
                                                        <span className="px-3 py-1.5 bg-[#ECFDF5] text-[#059669] text-xs font-bold rounded-full border border-green-200">
                                                            {entry.isCurrentEmployee ? 'Current employee, ' : ''}{formatExperience(companyExp)}
                                                        </span>
                                                    )}
                                                    {!companyExp && entry.isCurrentEmployee && (
                                                        <span className="px-3 py-1.5 bg-[#ECFDF5] text-[#059669] text-xs font-bold rounded-full border border-green-200">
                                                            Current employee
                                                        </span>
                                                    )}
                                                    <span className="px-3 py-1.5 bg-[#FFF7ED] text-[#EA580C] text-xs font-bold rounded-full border border-orange-200 flex items-center gap-1">
                                                        <MapPin size={12} />
                                                        {entry.location}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-gray-400 text-xs">
                                                    <Calendar size={12} />
                                                    <span>{formatDate(entry.submittedAt)}</span>
                                                </div>
                                            </div>

                                            {/* Salary display */}
                                            <div className="flex flex-col items-end min-w-[200px]">
                                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">TYPICAL SALARY RANGE</p>
                                                {entry.displayPreference === 1 ? (
                                                    <div className="flex items-baseline gap-1 mb-1">
                                                        <span className="text-2xl font-bold text-gray-900">
                                                            {formatCurrency(entry.salary.total)}
                                                        </span>
                                                        <span className="text-sm text-gray-500 font-medium">/{entry.salary.fixedPeriod?.toLowerCase() || 'yr'}</span>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="flex items-baseline gap-1 mb-1">
                                                            <span className="text-2xl font-bold text-gray-900">
                                                                {formatCurrency(entry.salary.fixed)}/yr
                                                            </span>
                                                            {entry.salary.variable > 0 && (
                                                                <>
                                                                    <span className="text-lg text-gray-400 font-medium">~</span>
                                                                    <span className="text-2xl font-bold text-gray-900">
                                                                        {formatCurrency(entry.salary.fixed + entry.salary.variable)}/yr
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-400 mb-3">
                                                            Avg. {formatCurrency(entry.salary.total)}/yr
                                                        </p>
                                                    </>
                                                )}

                                                <a
                                                    href={`/companies/${id}/jobs?search=${encodeURIComponent(entry.title)}`}
                                                    className="text-[#059669] text-sm font-bold hover:underline flex items-center gap-1"
                                                >
                                                    View Openings <ChevronRight size={14} />
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="bg-white rounded-2xl p-8 text-center border border-gray-100">
                                <p className="text-gray-500">
                                    {searchQuery ? 'No salaries match your search.' : 'No salary data available for this company yet.'}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Top Paying Roles Section */}
                    {topPayingRoles.length > 0 && !searchQuery && (
                        <div className="mb-8">
                            <h3 className="text-xl font-bold text-gray-900 mb-6">Top-Paying Roles at {companyName}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {topPayingRoles.map((role: any) => (
                                    <TopPayingRoleCard key={`top-${role.id}`} role={role} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 mt-6">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                let pageNum: number;
                                if (totalPages <= 5) {
                                    pageNum = i + 1;
                                } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                } else {
                                    pageNum = currentPage - 2 + i;
                                }
                                return (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`w-10 h-10 rounded-lg text-sm font-bold transition-all ${currentPage === pageNum
                                            ? 'bg-[#059669] text-white shadow-sm'
                                            : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                                            }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                            {totalPages > 5 && currentPage < totalPages - 2 && (
                                <>
                                    <span className="text-gray-400">...</span>
                                    <button
                                        onClick={() => setCurrentPage(totalPages)}
                                        className="w-10 h-10 rounded-lg text-sm font-bold border border-gray-200 text-gray-600 hover:bg-gray-50"
                                    >
                                        {totalPages}
                                    </button>
                                </>
                            )}
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CompanySalariesTab;
