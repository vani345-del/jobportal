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
    Home
} from 'lucide-react';
import { fetchCompanyDetails, fetchCompanyJobs, followCompany, unfollowCompany, checkIsFollowing } from '../../../store/slices/companiesSlice';
import type { AppDispatch, RootState } from '../../../store';


import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCarousel from '../../../components/job-seeker/companies/JobCarousel';
import CompanyJobsTab from '../../../components/job-seeker/companies/CompanyJobsTab';
import CompanyReviewsTab from '../../../components/job-seeker/companies/CompanyReviewsTab';
import CompanySalariesTab from '../../../components/job-seeker/companies/CompanySalariesTab';
import CompanyBenefitsTab from '../../../components/job-seeker/companies/CompanyBenefitsTab';

const SalaryCalculator = () => {
    return (
        <div className="bg-[#059669] rounded-3xl p-8 text-white shadow-xl shadow-green-100/50 relative overflow-hidden group hover:shadow-green-200 transition-all duration-300">
            {/* Background Pattern/Gradient */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

            <div className="relative z-10">
                <div className="mb-6">
                    <h3 className="text-2xl font-bold mb-3 leading-snug">
                        In Hand<br />Salary Calculator
                    </h3>
                    <p className="text-green-50 text-sm leading-relaxed opacity-90 font-medium">
                        Know your exact take-home salary based on your CTC, deductions & tax regime choices.
                    </p>
                </div>

                <div className="relative h-48 mb-8 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-500">
                    <img
                        src="https://res.cloudinary.com/dinjlr7se/image/upload/v1771337918/6d9927a8-5668-4566-8b05-04b0d749d583_1_iqq3ci.png"
                        alt="Salary Calculator Illustration"
                        className="w-full h-full object-contain drop-shadow-lg"
                    />
                </div>

                <button className="w-full bg-white text-[#059669] font-bold py-4 px-6 rounded-xl hover:bg-green-50 transition-all flex items-center justify-between group/btn shadow-md">
                    <span>Check Now</span>
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-[#059669] group-hover/btn:bg-green-200 transition-colors">
                        <ChevronRight size={18} className="translate-x-0.5" />
                    </div>
                </button>
            </div>
        </div>
    );
};

const CompanyDetails = () => {
    const { publicId: id } = useParams<{ publicId: string }>();
    const navigate = useNavigate();
    // Trigger HMR update
    const dispatch = useDispatch<AppDispatch>();

    const { selectedCompany, companyJobs, status, isFollowingCompany } = useSelector((state: RootState) => state.companies);
    const { profile } = useSelector((state: RootState) => state.user);

    const [activeTab, setActiveTab] = useState('Overview');
    const [followLoading, setFollowLoading] = useState(false);

    const company = selectedCompany;

    const companyImages = company?.image_urls || [];

    useEffect(() => {
        if (id) {
            dispatch(fetchCompanyDetails({ companyId: id }));
        }
    }, [id, dispatch, profile?.id]);

    // Fetch jobs once we have the company's internal numeric ID
    useEffect(() => {
        if (selectedCompany?.id) {
            dispatch(fetchCompanyJobs({ companyId: selectedCompany.id }));
        }
    }, [selectedCompany?.id, dispatch]);

    // Check follow status once we have company and user
    useEffect(() => {
        if (selectedCompany?.id && profile?.id) {
            dispatch(checkIsFollowing({ companyId: selectedCompany.id, userId: profile.id }));
        }
    }, [selectedCompany?.id, profile?.id, dispatch]);

    const handleFollowToggle = async () => {
        if (!selectedCompany?.id || !profile?.id || followLoading) return;
        setFollowLoading(true);
        try {
            if (isFollowingCompany) {
                await dispatch(unfollowCompany({ companyId: selectedCompany.id, userId: profile.id })).unwrap();
            } else {
                await dispatch(followCompany({ companyId: selectedCompany.id, userId: profile.id })).unwrap();
            }
        } catch {
            // error handled by redux
        } finally {
            setFollowLoading(false);
        }
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen bg-panda-beige flex items-center justify-center font-sans">
                <div className="w-10 h-10 border-4 border-[#059669] border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (status === 'failed' || !company) {
        return (
            <div className="min-h-screen bg-panda-beige flex flex-col items-center justify-center font-sans gap-4">
                <p className="text-gray-500 text-lg">Company not found or failed to load.</p>
                <button
                    onClick={() => navigate('/companies')}
                    className="px-6 py-2 bg-[#059669] text-white rounded-xl font-bold hover:bg-[#047857] transition-colors"
                >
                    Back to Companies
                </button>
            </div>
        );
    }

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
                                <div className="w-16 h-16 bg-white rounded-2xl border border-gray-100 p-2 shadow-sm mb-2">
                                    <img
                                        src={company.logo_url}
                                        alt={company.company_name}
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                                <h1 className="text-lg font-bold text-gray-900 mb-1">{company.company_name}</h1>

                                <div className="flex items-center gap-2 mb-3">
                                    <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px] font-bold rounded-full border border-green-100">
                                        Active Hiring
                                    </span>
                                    <span className="px-2 py-0.5 bg-gray-50 text-gray-600 text-[10px] font-bold rounded-full border border-gray-100">
                                        4.8 ★
                                    </span>
                                </div>

                                <div className="w-full h-px bg-gray-100 mb-3"></div>

                                <div className="w-full space-y-3 text-left">
                                    <div className="flex items-start gap-2.5 group">
                                        <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                            <MapPin className="w-3.5 h-3.5 text-orange-500" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">HEADQUARTERS</p>
                                            <p className="text-xs font-bold text-gray-900 line-clamp-2">New York, United States</p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-2.5 group">
                                        <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                            <Users className="w-3.5 h-3.5 text-orange-500" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">EMPLOYEES</p>
                                            <p className="text-xs font-bold text-gray-900">{company.company_size?.toLocaleString() || '10,000+'} People</p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-2.5 group">
                                        <div className="p-2 bg-orange-50 rounded-lg shrink-0 group-hover:bg-orange-100 transition-colors">
                                            <Calendar className="w-3.5 h-3.5 text-orange-500" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-0.5">FOUNDED</p>
                                            <p className="text-xs font-bold text-gray-900">1992</p>
                                        </div>
                                    </div>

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
                                        onClick={handleFollowToggle}
                                        disabled={followLoading}
                                        className={`w-full font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 text-xs ${isFollowingCompany
                                            ? 'bg-[#059669] text-white hover:bg-[#047857]'
                                            : 'bg-white border-2 border-gray-100 text-gray-600 hover:border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {followLoading ? 'Loading...' : isFollowingCompany ? 'Following' : 'Follow Company'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Salary Calculator Widget */}
                        {activeTab === 'Salaries' && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3 }}
                            >
                                <SalaryCalculator />
                            </motion.div>
                        )}
                    </div>

                    {/* Main Content */}
                    <div className="lg:col-span-9">
                        {/* Banner Image */}
                        {companyImages.length > 0 && (
                            <div className="w-full h-64 md:h-80 rounded-3xl overflow-hidden mb-8 shadow-sm">
                                <img
                                    src={companyImages[0]}
                                    alt="Company Office"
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
                                                {company.job_count || companyJobs?.length || 0}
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
                                    {/* Headline */}
                                    <div>
                                        <h2
                                            className="font-sans font-bold text-2xl md:text-3xl lg:text-4xl leading-tight md:leading-snug text-gray-900 mb-4"
                                            style={{ letterSpacing: '-0.02em' }}
                                        >
                                            {company.company_name} is best known for its <span className="text-gray-500">customer-centric approach</span>, fast delivery network.
                                        </h2>
                                        <div
                                            className="font-sans font-medium text-sm md:text-base leading-relaxed text-[#605D5D] space-y-4"
                                            style={{ letterSpacing: '0px' }}
                                            dangerouslySetInnerHTML={{ __html: company.about_company }}
                                        />
                                    </div>

                                    {/* Gallery */}
                                    {companyImages.length > 1 && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="md:row-span-2 h-full min-h-[300px] rounded-2xl overflow-hidden shadow-sm">
                                                <img
                                                    src={companyImages[1]}
                                                    alt="Office Life"
                                                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                                                />
                                            </div>
                                            {companyImages[2] && (
                                                <div className="h-48 rounded-2xl overflow-hidden shadow-sm">
                                                    <img
                                                        src={companyImages[2]}
                                                        alt="Team Meeting"
                                                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                                                    />
                                                </div>
                                            )}
                                            {companyImages[3] && (
                                                <div className="h-48 rounded-2xl overflow-hidden shadow-sm">
                                                    <img
                                                        src={companyImages[3]}
                                                        alt="Workspace"
                                                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                                                    />
                                                </div>
                                            )}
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
