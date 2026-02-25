import JobCard from './JobCard';

interface SimilarJobsSectionProps {
    jobs: any[];
    loading: boolean;
    currentJobId: number;
    onShowToast?: (message: string, type: 'success' | 'error') => void;
}

export default function SimilarJobsSection({
    jobs,
    loading,
    currentJobId,
    onShowToast
}: SimilarJobsSectionProps) {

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

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Similar Jobs</h2>
            <div className="space-y-6">
                {filteredJobs.map((job) => (
                    <div key={job.id}>
                        <JobCard job={job} onShowToast={onShowToast} />
                    </div>
                ))}
            </div>
        </div>
    );
}
