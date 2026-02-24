import { useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { AlertCircle, Home, ChevronRight } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import JobCard from '../../../components/job-seeker/jobs/JobCard';
import JobMatchKeywords from '../../../components/job-seeker/jobs/JobMatchKeywords';
import JobDetailsContent from '../../../components/job-seeker/jobs/JobDetailsContent';
import SimilarJobsSection from '../../../components/job-seeker/jobs/SimilarJobsSection';
import FreshCareerPicksWidget from '../../../components/job-seeker/jobs/FreshCareerPicksWidget';
import JobDetailsLoadingSkeleton from '../../../components/job-seeker/jobs/JobDetailsLoadingSkeleton';
import type { RootState, AppDispatch } from '../../../store';
import {
    fetchJobById,
    fetchSimilarJobs,
    fetchRecommendedJobs,
    selectSelectedJob,
    selectSimilarJobs,
    selectRecommendedJobs,
    selectJobDetailsLoading,
    selectSimilarJobsLoading
} from '../../../store/slices/jobsSlice';

export default function JobDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();

    const selectedJob = useSelector(selectSelectedJob);
    const similarJobs = useSelector(selectSimilarJobs);
    const recommendedJobs = useSelector(selectRecommendedJobs);
    const isLoading = useSelector(selectJobDetailsLoading);
    const similarJobsLoading = useSelector(selectSimilarJobsLoading);
    const jobsState = useSelector((state: RootState) => state.jobs);

    // Validate job ID and fetch data
    useEffect(() => {
        if (!id || isNaN(parseInt(id)) || parseInt(id) <= 0) {
            navigate('/jobs', { replace: true });
            return;
        }

        const jobId = parseInt(id);
        dispatch(fetchJobById(jobId));
        dispatch(fetchRecommendedJobs(5));
    }, [id, dispatch, navigate]);

    // Fetch similar jobs when selectedJob loads
    useEffect(() => {
        if (selectedJob && selectedJob.id) {
            dispatch(fetchSimilarJobs({ jobId: selectedJob.id, limit: 5 }));
        }
    }, [selectedJob, dispatch]);

    // Handle recommended job click
    const handleRecommendedJobClick = (jobId: number) => {
        navigate(`/jobs/${jobId}`);
    };

    // Error state
    if (jobsState.selectedJobStatus === 'failed') {
        return (
            <div className="min-h-screen bg-[#F3F1E4] font-sans">
                <DashboardNavbar />
                <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-8">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-md mx-auto mt-20 p-8 bg-red-50 rounded-2xl border border-red-100"
                    >
                        <div className="text-center">
                            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                            <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to Load Job</h2>
                            <p className="text-gray-600 mb-6">{jobsState.error || 'Job not found'}</p>
                            <div className="flex gap-3 justify-center">
                                <button
                                    onClick={() => dispatch(fetchJobById(parseInt(id!)))}
                                    className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors"
                                >
                                    Try Again
                                </button>
                                <Link
                                    to="/jobs"
                                    className="px-6 py-2 bg-white text-gray-700 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    Back to Jobs
                                </Link>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        );
    }

    // Loading state
    if (isLoading || !selectedJob) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] font-sans">
                <DashboardNavbar />
                <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-9">
                            <JobDetailsLoadingSkeleton />
                        </div>
                        <div className="hidden lg:block lg:col-span-3">
                            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6 h-96 animate-pulse"></div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Main content
    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />

            <div className="max-w-[1400px] xl:max-w-[1800px] mx-auto px-4 lg:px-8 py-8">
                {/* Breadcrumb Navigation */}
                <motion.nav
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 text-sm text-gray-500 mb-6"
                >
                    <Link
                        to="/jobs"
                        className="flex items-center gap-1 hover:text-[#059669] transition-colors"
                    >
                        <Home size={16} />
                    </Link>
                    <ChevronRight size={16} className="text-gray-400" />
                    <Link
                        to="/jobs"
                        className="hover:text-[#059669] transition-colors"
                    >
                        Jobs
                    </Link>
                    <ChevronRight size={16} className="text-gray-400" />
                    <span className="text-gray-700 font-medium truncate max-w-md">
                        {selectedJob.job_title}
                    </span>
                </motion.nav>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Main Content - 9/12 */}
                    <div className="lg:col-span-9 space-y-6">
                        {/* Full JobCard */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                        >
                            <JobCard job={selectedJob} />
                        </motion.div>

                        {/* Job Match Keywords - Conditional */}
                        {selectedJob.skills && selectedJob.skills.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.1 }}
                            >
                                <JobMatchKeywords skills={selectedJob.skills} maxDisplay={15} />
                            </motion.div>
                        )}

                        {/* Job Details Content */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.2 }}
                        >
                            <JobDetailsContent job={selectedJob} />
                        </motion.div>

                        {/* Similar Jobs - Conditional */}
                        {similarJobs && similarJobs.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.4 }}
                            >
                                <SimilarJobsSection
                                    jobs={similarJobs}
                                    loading={similarJobsLoading}
                                    currentJobId={selectedJob.id}
                                />
                            </motion.div>
                        )}
                    </div>

                    {/* Sidebar - 3/12 */}
                    <div className="lg:col-span-3">
                        {/* Fresh Career Picks - Conditional */}
                        {recommendedJobs && recommendedJobs.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.3, delay: 0.2 }}
                            >
                                <FreshCareerPicksWidget
                                    jobs={recommendedJobs}
                                    onJobClick={handleRecommendedJobClick}
                                />
                            </motion.div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
