import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { MyJobsPage } from './my-jobs/MyJobsPage';

export default function MyJobs() {
    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <MyJobsPage />
        </div>
    );
}
