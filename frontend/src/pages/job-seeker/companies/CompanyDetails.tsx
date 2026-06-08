import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
    MapPin,
    Users,
    Calendar,
    Globe,
    ExternalLink,
    Briefcase,
    ChevronRight,
    ChevronLeft,
    Home,
    Calculator,
    ArrowRight
} from 'lucide-react';
import {
    fetchCompanyDetails,
    fetchCompanyJobs,
    checkIsFollowing,
    followCompany,
    unfollowCompany,
} from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from '../../../store';


import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCarousel from '../../../components/job-seeker/companies/JobCarousel';
import CompanyJobsTab from '../../../components/job-seeker/companies/CompanyJobsTab';
import CompanyReviewsTab from '../../../components/job-seeker/companies/CompanyReviewsTab';
import CompanySalariesTab from '../../../components/job-seeker/companies/CompanySalariesTab';
import CompanyBenefitsTab from '../../../components/job-seeker/companies/CompanyBenefitsTab';
import { decodeId } from '../../../utils/idEncoder';
import CompanyLogo from '../../../components/common/CompanyLogo';

const CompanyDetails = () => {
    const { id } = useParams<{ id: string }>();
    const decodedCompanyId = decodeId(id);
    const companyId = decodedCompanyId ? parseInt(decodedCompanyId, 10) : NaN;
    const navigate = useNavigate();
    // Trigger HMR update
    const dispatch = useDispatch<AppDispatch>();

    const { selectedCompany, companyJobs, status, isFollowingCompany } = useSelector((state: RootState) => state.companies);
    const { profile } = useSelector((state: RootState) => state.user);

    const [activeTab, setActiveTab] = useState('Overview');

    useEffect(() => {
        if (!Number.isFinite(companyId) || companyId <= 0) {
            navigate('/companies', { replace: true });
            return;
        }

    }, [companyId, navigate]);

    useEffect(() => {
        if (Number.isFinite(companyId) && companyId > 0) {
            dispatch(fetchCompanyDetails({ companyId }));
            dispatch(fetchCompanyJobs({ companyId }));
        }
    }, [companyId, dispatch]);

    useEffect(() => {
        if (!Number.isFinite(companyId) || companyId <= 0 || !profile?.id) return;
        dispatch(checkIsFollowing({ companyId, userId: profile.id }));
    }, [companyId, profile?.id, dispatch]);

    if (status === 'loading' || !selectedCompany) {
        return (
            <div className="min-h-screen bg-panda-beige flex items-center justify-center font-sans">
                <div className="w-10 h-10 border-4 border-[#059669] border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    const company = selectedCompany;
    const companyImages = company.image_urls?.filter(Boolean) || [];
    const bannerImage = companyImages[0] || null;
    const galleryImages = companyImages.slice(1, 4);
    const jobsTabCount = Math.max(Number(company.job_count ?? 0), companyJobs.length);

    const handleToggleFollow = () => {
        if (!Number.isFinite(companyId) || companyId <= 0 || !profile?.id) return;
        if (isFollowingCompany) {
            dispatch(unfollowCompany({ companyId, userId: profile.id }));
            return;
        }

        dispatch(followCompany({ companyId, userId: profile.id }));
    };

    return (
        <div className="min-h-screen bg-panda-beige font-sans">
            <DashboardNavbar />

            <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Breadcrumbs */}
                {/* Back Button + Breadcrumbs */}
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
                    <button
                        className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors mr-1"
                        aria-label="Back"
                        onClick={() => {
                            if (window.history.length > 2) {
                                navigate(-1);
                            } else {
                                navigate('/companies');
                            }
                        }}
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <Home size={18} className="text-gray-400 hover:text-gray-600 cursor-pointer" onClick={() => navigate('/')} />
                    <ChevronRight size={14} className="text-gray-300" />
                    <Link
                        to="/companies"
                        className="cursor-pointer hover:text-[#059669] transition-colors"
                    >
                        Companies
                    </Link>
                    <ChevronRight size={14} className="text-gray-300" />
                    <span className="font-semibold text-[#059669]">{company.company_name}</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Sidebar - Company Stats */}
                    <div className="lg:col-span-3 space-y-6 lg:sticky lg:top-24 h-fit">
                        <div className="bg-white rounded-3xl p-5 shadow-xl shadow-gray-100/50 border border-gray-100">
                            <div className="flex flex-col items-center text-center">
                                <CompanyLogo
                                    logoUrl={company.logo_url}
                                    companyName={company.company_name}
                                    size="xl"
                                    className="border border-gray-100 shadow-sm mb-2"
                                />
                                <h1 className="text-lg font-bold text-gray-900 mb-1">{company.company_name}</h1>

                                <div className="flex items-center gap-2 mb-3">
                                    {(company.job_count ?? 0) > 0 && (
                                        <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px] font-bold rounded-full border border-green-100">
                                            Active Hiring
                                        </span>
                                    )}
                                    {company.industry && company.industry.toLowerCase() !== 'unknown' && (
                                        <span className="px-2 py-0.5 bg-gray-50 text-gray-600 text-[10px] font-bold rounded-full border border-gray-100">
                                            {company.industry}
                                        </span>
                                    )}
                                </div>

                                <div className="w-full h-px bg-gray-100 mb-3"></div>

                                <div className="w-full space-y-3 text-left">
                                    {company.company_type && company.company_type.toLowerCase() !== 'unknown' && (
                                        <div className="flex items-start gap-2.5 group">
                                            <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                                <MapPin className="w-3.5 h-3.5 text-orange-500" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">COMPANY TYPE</p>
                                                <p className="text-xs font-bold text-gray-900 line-clamp-2">{company.company_type}</p>
                                            </div>
                                        </div>
                                    )}

                                    {company.company_size != null && company.company_size > 0 && (
                                        <div className="flex items-start gap-2.5 group">
                                            <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                                <Users className="w-3.5 h-3.5 text-orange-500" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">EMPLOYEES</p>
                                                <p className="text-xs font-bold text-gray-900">{company.company_size.toLocaleString()} People</p>
                                            </div>
                                        </div>
                                    )}

                                    {(company.job_count ?? 0) > 0 && (
                                        <div className="flex items-start gap-2.5 group">
                                            <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                                <Calendar className="w-3.5 h-3.5 text-orange-500" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">OPEN JOBS</p>
                                                <p className="text-xs font-bold text-gray-900">{company.job_count} Positions</p>
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex items-start gap-2.5 group">
                                        <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                            <Globe className="w-3.5 h-3.5 text-orange-500" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">WEBSITE</p>
                                            <a
                                                href={company.website}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs font-bold text-gray-900 hover:text-orange-600 flex items-center gap-1 transition-colors"
                                            >
                                                Visit Website
                                                <ExternalLink size={10} className="text-gray-400" />
                                            </a>
                                        </div>
                                    </div>
                                </div>

                                <div className="w-full mt-4 space-y-2">
                                    <a
                                        href={company.career_page}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white font-bold py-2.5 rounded-xl transition-all shadow-lg shadow-orange-200 hover:shadow-orange-300 flex items-center justify-center gap-2 text-xs"
                                    >
                                        <Briefcase size={14} />
                                        View Career Page
                                    </a>

                                    <button
                                        onClick={handleToggleFollow}
                                        disabled={!profile?.id}
                                        className={`w-full border-2 font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 text-xs disabled:opacity-60 disabled:cursor-not-allowed ${isFollowingCompany
                                            ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
                                            : 'bg-white border-gray-100 text-gray-600 hover:border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {isFollowingCompany ? 'Following' : 'Follow Company'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Salary Calculator Promo Card */}
                        <div
                            className="relative overflow-hidden rounded-3xl cursor-pointer group transition-all duration-300 hover:shadow-xl hover:shadow-emerald-100/50"
                            onClick={() => navigate('/salary-calculator')}
                            style={{ background: 'linear-gradient(165deg, #059669 0%, #047857 50%, #065f46 100%)' }}
                        >
                            <div className="relative z-10 p-5 pb-0">
                                <h3 className="text-xl font-extrabold text-white leading-tight mb-2">
                                    In Hand<br />Salary Calculator
                                </h3>
                                <p className="text-emerald-100 text-xs leading-relaxed mb-4 font-medium">
                                    Get an accurate estimate of in hand salary based on your CTC, deductions, and tax regime choices.
                                </p>
                                <button
                                    className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all duration-200 border border-white/20 group-hover:bg-white/25 mb-5"
                                    onClick={(e) => { e.stopPropagation(); navigate('/salary-calculator'); }}
                                >
                                    <Calculator size={14} />
                                    Calculate Now
                                    <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                                </button>
                            </div>
                            <div className="relative w-full h-44 flex items-end justify-center overflow-hidden">
                                <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(5,150,105,0) 0%, rgba(4,120,87,0.3) 100%)' }} />
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1780649290/6d9927a8-5668-4566-8b05-04b0d749d583_1_mvuwsq.png"
                                    alt="Panda with calculator"
                                    className="relative z-10 w-48 h-auto object-contain drop-shadow-lg"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                />
                            </div>
                            <div className="absolute top-4 right-4 w-20 h-20 rounded-full bg-white/5" />
                            <div className="absolute bottom-20 left-[-10px] w-16 h-16 rounded-full bg-white/5" />
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="lg:col-span-9">
                        {/* Banner Image */}
                        {bannerImage && (
                            <div className="w-full h-64 md:h-80 rounded-3xl overflow-hidden mb-8 shadow-sm">
                                <img
                                    src={bannerImage}
                                    alt={`${company.company_name} banner`}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}

                        {/* Navigation Tabs */}
                        <div className="border-b border-gray-200 mb-8">
                            <div className="flex gap-8 overflow-x-auto pb-1 no-scrollbar">
                                {['Overview', 'Jobs', 'Reviews', 'Salaries', 'Benefits'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab)}
                                        className={`pb-4 text-base md:text-lg font-bold transition-all relative whitespace-nowrap ${activeTab === tab
                                            ? 'text-[#059669]'
                                            : 'text-gray-400 hover:text-gray-600'
                                            }`}
                                    >
                                        {tab}
                                        {tab === 'Jobs' && (
                                            <span className="ml-2 text-xs bg-[#ECFDF5] text-[#059669] px-2 py-0.5 rounded-full">
                                                {jobsTabCount}
                                            </span>
                                        )}
                                        {activeTab === tab && (
                                            <motion.div
                                                layoutId="activeTab"
                                                className="absolute bottom-0 left-0 right-0 h-1 bg-[#059669] rounded-t-full"
                                            />
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-10">
                            {activeTab === 'Overview' && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.3 }}
                                    className="space-y-10"
                                >
                                    {/* About Section */}
                                    <div>
                                        <h2
                                            className="font-sans font-bold text-2xl md:text-3xl lg:text-4xl leading-tight md:leading-snug text-gray-900 mb-4"
                                            style={{ letterSpacing: '-0.02em' }}
                                        >
                                            About {company.company_name}
                                        </h2>
                                        {company.about_company && (
                                            <div
                                                className="font-sans font-medium text-sm md:text-base leading-relaxed text-[#605D5D] space-y-4"
                                                style={{ letterSpacing: '0px' }}
                                                dangerouslySetInnerHTML={{ __html: company.about_company }}
                                            />
                                        )}
                                    </div>

                                    {/* Gallery */}
                                    {galleryImages.length > 0 && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {galleryImages.map((image, index) => (
                                                <div
                                                    key={`${image}-${index}`}
                                                    className={index === 0
                                                        ? 'md:row-span-2 h-full min-h-[300px] rounded-2xl overflow-hidden shadow-sm'
                                                        : 'h-48 rounded-2xl overflow-hidden shadow-sm'}
                                                >
                                                    <img
                                                        src={image}
                                                        alt={`${company.company_name} image ${index + 1}`}
                                                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Recent Jobs Section */}
                                    <div>
                                        <div className="flex items-center justify-between mb-6">
                                            <h3 className="text-2xl font-bold text-gray-900">Recently job Opening at {company.company_name}</h3>
                                            <button
                                                onClick={() => setActiveTab('Jobs')}
                                                className="text-[#059669] font-bold flex items-center gap-1 hover:underline"
                                            >
                                                View All <ChevronRight size={18} />
                                            </button>
                                        </div>

                                        {companyJobs && companyJobs.length > 0 ? (
                                            <JobCarousel jobs={companyJobs} />
                                        ) : (
                                            <div className="bg-gray-50 rounded-xl p-8 text-center border border-gray-100">
                                                <Briefcase className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                                                <p className="text-gray-500 font-medium">No active job openings at the moment.</p>
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === 'Jobs' && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <CompanyJobsTab
                                        jobs={companyJobs}
                                        companyName={company.company_name}
                                        logoUrl={company.logo_url}
                                        totalJobs={jobsTabCount}
                                        companyId={companyId}
                                    />
                                </motion.div>
                            )}

                            {activeTab === 'Reviews' && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <CompanyReviewsTab
                                        companyName={company.company_name}
                                        logoUrl={company.logo_url}
                                    />
                                </motion.div>
                            )}

                            {activeTab === 'Salaries' && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <CompanySalariesTab companyName={company.company_name} />
                                </motion.div>
                            )}

                            {activeTab === 'Benefits' && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <CompanyBenefitsTab companyName={company.company_name} />
                                </motion.div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default CompanyDetails;
