import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Plus, ChevronLeft, ChevronRight, Star, MapPin } from 'lucide-react';
import { SiTicktick } from 'react-icons/si';
import { RxCrossCircled } from 'react-icons/rx';
import { fetchCompanyBenefits } from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from '../../../store';
import { decodeId, encodeId } from '../../../utils/idEncoder';
import { BENEFITS_LIST } from './BenefitsForm/types';

interface CompanyBenefitsTabProps {
    companyName: string;
}

const ITEMS_PER_PAGE = 5;

// Benefit display colors — matching the Figma colorful pill style
const BENEFIT_PILL_COLORS: Record<string, { bg: string; text: string; iconColor: string }> = {
    benChildCareFacility: { bg: '#FFF1F2', text: '#9F1239', iconColor: '#E11D48' },
    benOfficeCabShuttle: { bg: '#EFF6FF', text: '#1E40AF', iconColor: '#3B82F6' },
    benCafeteria: { bg: '#FFF7ED', text: '#9A3412', iconColor: '#EA580C' },
    benFestivalGifts: { bg: '#FDF2F8', text: '#9D174D', iconColor: '#EC4899' },
    benOfficeGym: { bg: '#FEF2F2', text: '#991B1B', iconColor: '#EF4444' },
    benPerformanceBonus: { bg: '#ECFDF5', text: '#065F46', iconColor: '#10B981' },
    benMobileBillReimb: { bg: '#ECFEFF', text: '#155E75', iconColor: '#06B6D4' },
    benAnnualHealthCheck: { bg: '#F0FDFA', text: '#115E59', iconColor: '#14B8A6' },
    benLifeInsurance: { bg: '#EEF2FF', text: '#3730A3', iconColor: '#6366F1' },
    benHealthInsurance: { bg: '#F0FDF4', text: '#166534', iconColor: '#22C55E' },
    benGymMembership: { bg: '#FEFCE8', text: '#854D0E', iconColor: '#FACC15' },
    benInternationalOnsite: { bg: '#F5F3FF', text: '#5B21B6', iconColor: '#8B5CF6' },
    benSoftskillTraining: { bg: '#F7FEE7', text: '#3F6212', iconColor: '#84CC16' },
    benRewardsRecognition: { bg: '#FFFBEB', text: '#92400E', iconColor: '#F59E0B' },
    benProfDegreeAssist: { bg: '#F0F9FF', text: '#075985', iconColor: '#0EA5E9' },
};

interface BenefitReviewCardProps {
    submission: any;
}

const BenefitReviewCard: React.FC<BenefitReviewCardProps> = ({ submission }) => {
    // Get offered benefits (value === 1) and not-offered (value === 0)
    const offeredBenefits = BENEFITS_LIST.filter(b => submission[b.key] === 1);
    const notOfferedBenefits = BENEFITS_LIST.filter(b => submission[b.key] === 0);

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const formatExperience = (exp: number) => {
        const str = exp.toString();
        const parts = str.split('.');
        const years = parseInt(parts[0]) || 0;
        const months = parseInt(parts[1]) || 0;
        if (years === 0 && months === 0) return '';
        if (years === 0) return `${months} months`;
        if (months === 0) return `More than ${years} year`;
        return `More than ${years} year`;
    };

    const rating = Number(submission.overallBenefitsRating || submission.overall_benefits_rating) || 0;
    const companyExp = submission.totalCompanyExperience || submission.total_company_experience || 0;
    const isCurrentEmployee = submission.isCurrentEmployee || submission.is_current_employee;
    const location = submission.officeLocation || submission.office_location;
    const experienceText = submission.experienceText || submission.experience_text;
    const jobTitle = submission.jobTitle || submission.job_title;
    const createdOn = submission.createdOn || submission.created_on;

    // Combine all benefits for display: offered first, then not-offered
    const allBenefits = [
        ...offeredBenefits.map(b => ({ ...b, offered: true })),
        ...notOfferedBenefits.map(b => ({ ...b, offered: false })),
    ];

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow">
            {/* Header: Rating + Date */}
            <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-gray-900">{rating.toFixed(1)}</span>
                    <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                                key={star}
                                size={14}
                                className={
                                    star <= rating
                                        ? 'text-[#F59E0B] fill-[#F59E0B]'
                                        : 'text-gray-300'
                                }
                            />
                        ))}
                    </div>
                </div>
                <div className="text-xs text-gray-400">
                    <span className="font-medium">Posted on</span>{' '}
                    <span className="text-gray-500 font-medium">{formatDate(createdOn)}</span>
                </div>
            </div>

            {/* Job Title */}
            <h3 className="text-lg font-bold text-gray-900 mb-3">
                {jobTitle}
                {submission.user ? (
                    <span className="text-gray-400 font-normal text-sm ml-2 italic">
                        • by {submission.user.first_name} {submission.user.last_name}
                    </span>
                ) : (
                    <span className="text-gray-400 font-normal text-sm ml-2 italic">
                        • by Anonymous Employee
                    </span>
                )}
            </h3>

            {/* Tags: Employment status, Experience, Location */}
            <div className="flex flex-wrap gap-2 mb-4">
                {isCurrentEmployee && companyExp > 0 && (
                    <span className="px-3 py-1 bg-[#ECFDF5] text-[#059669] text-xs font-bold rounded-full border border-green-200">
                        Current employee, {formatExperience(companyExp)}
                    </span>
                )}
                {isCurrentEmployee && !companyExp && (
                    <span className="px-3 py-1 bg-[#ECFDF5] text-[#059669] text-xs font-bold rounded-full border border-green-200">
                        Current employee
                    </span>
                )}
                {!isCurrentEmployee && companyExp > 0 && (
                    <span className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-bold rounded-full border border-gray-200">
                        Former employee, {formatExperience(companyExp)}
                    </span>
                )}
                {!isCurrentEmployee && !companyExp && (
                    <span className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-bold rounded-full border border-gray-200">
                        Former employee
                    </span>
                )}
                {location && (
                    <span className="px-3 py-1 bg-[#FFF7ED] text-[#EA580C] text-xs font-bold rounded-full border border-orange-200 flex items-center gap-1">
                        <MapPin size={11} />
                        {location}
                    </span>
                )}
            </div>

            {/* Experience Text */}
            {experienceText && (
                <div className="mb-4">
                    <h4 className="text-sm font-bold text-[#059669] mb-1">Experience</h4>
                    <p className="text-xs text-gray-600 leading-relaxed">{experienceText}</p>
                </div>
            )}

            {/* Benefits Offered */}
            {allBenefits.length > 0 && (
                <div>
                    <h4 className="text-sm font-bold text-gray-800 mb-3">Benefits Offered*</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {allBenefits.map((benefit) => {
                            const colors = BENEFIT_PILL_COLORS[benefit.key] || { bg: '#F0FDF4', text: '#166534', iconColor: '#22C55E' };

                            if (benefit.offered) {
                                // Offered pill with emoji + green tick
                                return (
                                    <div
                                        key={benefit.key}
                                        className="flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold"
                                        style={{ backgroundColor: colors.bg, color: colors.text }}
                                    >
                                        <span className="text-sm shrink-0">{benefit.emoji}</span>
                                        <span className="truncate flex-1">{benefit.label}</span>
                                        <SiTicktick className="text-[#059669] shrink-0" size={14} />
                                    </div>
                                );
                            } else {
                                // Not-offered pill with emoji + red cross
                                return (
                                    <div
                                        key={benefit.key}
                                        className="flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold bg-red-50 text-red-700"
                                    >
                                        <span className="text-sm shrink-0">{benefit.emoji}</span>
                                        <span className="truncate flex-1">{benefit.label}</span>
                                        <RxCrossCircled className="text-red-500 shrink-0" size={16} />
                                    </div>
                                );
                            }
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

const CompanyBenefitsTab: React.FC<CompanyBenefitsTabProps> = ({ companyName: _companyName }) => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const numericCompanyId = decodedCompanyId ? parseInt(decodedCompanyId, 10) : NaN;
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { companyBenefits } = useSelector((state: RootState) => state.companies);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
        if (Number.isFinite(numericCompanyId) && numericCompanyId > 0) {
            dispatch(fetchCompanyBenefits(numericCompanyId));
        }
    }, [dispatch, numericCompanyId]);

    const { submissions = [] } = companyBenefits || { submissions: [], summary: null };

    // Filter submissions by search query (job title)
    const filteredSubmissions = submissions.filter((sub: any) => {
        const jobTitle = (sub.jobTitle || sub.job_title || '').toLowerCase();
        return jobTitle.includes(searchQuery.toLowerCase());
    });

    // Pagination
    const totalPages = Math.ceil(filteredSubmissions.length / ITEMS_PER_PAGE);
    const paginatedSubmissions = filteredSubmissions.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    return (
        <div className="animate-fade-in-up">
            <div className="flex flex-col lg:flex-row gap-8">
                {/* Main Content */}
                <div className="flex-1">
                    {/* Header */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-1">Employer verified benefits</h2>
                            <p className="text-gray-500 text-sm">See on their what are benefits are company given</p>
                        </div>

                        <button
                            onClick={() => {
                                if (!Number.isFinite(numericCompanyId) || numericCompanyId <= 0) {
                                    navigate('/companies');
                                    return;
                                }
                                navigate(`/companies/${encodeId(numericCompanyId)}/add-benefits`);
                            }}
                            className="bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold py-2 px-6 rounded-xl transition-colors shadow-lg shadow-orange-100 flex items-center gap-2"
                        >
                            Write your Own <Plus size={18} />
                        </button>
                    </div>

                    {/* Search Bar */}
                    <div className="relative mb-6">
                        <input
                            type="text"
                            placeholder="Search by Job Title"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full bg-white border border-gray-200 rounded-xl py-3 pl-10 pr-4 focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none transition-all"
                        />
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                    </div>

                    {/* Benefits Reviews List */}
                    <div className="space-y-4 mb-8">
                        {paginatedSubmissions.length > 0 ? (
                            paginatedSubmissions.map((submission: any, index: number) => (
                                <BenefitReviewCard key={submission.id || index} submission={submission} />
                            ))
                        ) : (
                            <div className="bg-white rounded-2xl p-8 text-center border border-gray-100">
                                <p className="text-gray-500">
                                    {searchQuery
                                        ? 'No benefits reviews match your search.'
                                        : 'No benefits data available for this company yet. Be the first to share!'}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2">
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

export default CompanyBenefitsTab;
