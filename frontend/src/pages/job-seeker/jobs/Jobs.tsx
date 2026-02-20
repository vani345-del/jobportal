import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../../../store';
import { fetchRecentJobs } from '../../../store/slices/jobsSlice';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import JobFilters from '../../../components/job-seeker/jobs/JobFilters';
import {
    ResumeBuilderWidget,
    CoverLetterWidget,
    FreshArticlesWidget,
    ConsultationWidget
} from '../../../components/job-seeker/jobs/SidebarWidgets';
import { ChevronRight, ChevronLeft } from 'lucide-react';

export default function Jobs() {
    const dispatch = useDispatch<AppDispatch>();
    const { jobs, status, pagination } = useSelector((state: RootState) => state.jobs);

    useEffect(() => {
        if (status === 'idle') {
            dispatch(fetchRecentJobs({ limit: 20, offset: 0 }));
        }
    }, [dispatch, status]);

    return (
        <div className="min-h-screen bg-[#FDFBF7] font-sans pb-20">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">

                {/* --- Main Content Grid --- */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">

                    {/* --- LEFT COLUMN: JOBS LIST (8/12) --- */}
                    <div className="xl:col-span-8 space-y-8">

                        {/* Filters Section */}
                        <JobFilters />

                        {/* Results Count */}
                        <p className="text-lg md:text-xl font-bold text-gray-900">
                            {jobs.length > 0 ? `1 - ${jobs.length} of ${pagination.total} Product Designer` : 'Loading Jobs...'}
                        </p>

                        {/* Jobs Grid */}
                        <div className="space-y-4">
                            {status === 'loading' ? (
                                // Loading Skeleton
                                [1, 2, 3].map(i => (
                                    <div key={i} className="h-48 bg-white rounded-2xl animate-pulse"></div>
                                ))
                            ) : jobs.length > 0 ? (
                                jobs.map((job) => (
                                    <JobCard key={job.id} job={job} />
                                ))
                            ) : (
                                <div className="text-center py-20 bg-white rounded-3xl border border-gray-100">
                                    <p className="text-gray-500 font-bold text-lg">No jobs found matching your criteria.</p>
                                </div>
                            )}
                        </div>

                        {/* Smart Suggestion Banner (In-feed) */}
                        <div className="bg-[#FFF8E1] rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6 border border-[#FEF3C7] relative overflow-hidden">
                            <div className="relative z-10 max-w-md">
                                <h3 className="text-xl md:text-2xl font-bold text-[#92400E] mb-2 font-serif italic">Psst... <span className="not-italic font-sans text-gray-900">Panda Has a Smart Suggestion Just for You 👀</span></h3>
                                <p className="text-sm md:text-base text-[#92400E]/80 mb-4 font-medium">Premium jobs curated based on your skills and search history. Don't miss out!</p>
                                <button className="bg-[#059669] text-white px-6 py-2.5 rounded-lg text-sm md:text-base font-bold shadow-lg shadow-green-200 hover:bg-[#047857] transition-all">
                                    Upgrade Now 🚀
                                </button>
                            </div>
                            <div className="hidden sm:block absolute right-0 bottom-0 h-full w-auto max-w-[40%] translate-y-4">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770287090/3panda_yi2zla.png" className="h-full w-auto object-contain opacity-50 mix-blend-multiply" alt="Panda" />
                            </div>
                        </div>

                        {/* Pagination */}
                        <div className="flex justify-center pt-8 gap-2">
                            <button className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                                <ChevronLeft size={18} className="md:w-5 md:h-5" />
                            </button>
                            {[1, 2, 3, 4, '...'].map((p, idx) => (
                                <button key={idx} className={`w-10 h-10 md:w-12 md:h-12 rounded-lg flex items-center justify-center font-bold text-sm md:text-base transition-colors ${p === 1 ? 'bg-[#059669] text-white shadow-lg shadow-green-200' : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'}`}>
                                    {p}
                                </button>
                            ))}
                            <button className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50">
                                <ChevronRight size={18} className="md:w-5 md:h-5" />
                            </button>
                        </div>

                    </div>

                    {/* --- RIGHT COLUMN: SIDEBAR (4/12) --- */}
                    <div className="hidden xl:block xl:col-span-4 space-y-6">
                        <ResumeBuilderWidget />
                        <CoverLetterWidget />
                        <FreshArticlesWidget />
                        <ConsultationWidget />
                    </div>

                </div>
            </div>
        </div>
    );
}
