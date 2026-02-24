import { useNavigate } from 'react-router-dom';
import JobCard from './JobCard';

interface SimilarJobsSectionProps {
    jobs: any[];
    loading: boolean;
    currentJobId: number;
}

export default function SimilarJobsSection({
    jobs,
    loading,
    currentJobId
}: SimilarJobsSectionProps) {
    const navigate = useNavigate();

    // Filter out current job
    const filteredJobs = jobs.filter(job => job.id !== currentJobId);

    // Loading skeleton
    if (loading) {
        return (
            <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-6">Similar Jobs</h2>
                <div className="space-y-6">
                    {[1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="h-64 bg-gray-100 rounded-[1.5rem] animate-pulse"
                        ></div>
                    ))}
                </div>
            </div>
        );
    }

    // Handle job card click
    const handleJobClick = (jobId: number) => {
        navigate(`/jobs/${jobId}`);
    };

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Similar Jobs</h2>
            <div className="space-y-6">
                {filteredJobs.map((job) => (
                    <div key={job.id}>
                        <JobCard job={job} />
                    </div>
                ))}
            </div>
        </div>
    );
}
