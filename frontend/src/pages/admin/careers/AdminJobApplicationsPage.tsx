import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ApplicationCard } from '../../../components/admin/careers/ApplicationCard';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import axios from '../../../config/axios';

interface JobApplication {
  id: number;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  applicantLinkedin?: string;
  resumeUrl?: string;
  coverLetterUrl?: string;
  coverLetterText?: string;
  status: 'pending' | 'shortlisted' | 'rejected';
  createdAt: string;
}

interface ApplicationStats {
  jobId: number;
  jobTitle: string;
  totalApplications: number;
  statusCounts: {
    pending: number;
    shortlisted: number;
    rejected: number;
  };
  applications: JobApplication[];
}

export const AdminJobApplicationsPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [stats, setStats] = useState<ApplicationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const applicationsPerPage = 20;

  useEffect(() => {
    fetchApplications();
  }, [jobId]);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`/careers/${jobId}/applications`);
      setStats(response.data);
    } catch (err) {
      setError('Failed to load applications. Please try again.');
      console.error('Error fetching applications:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (applicationId: number, newStatus: string) => {
    try {
      await axios.patch(`/careers/applications/${applicationId}/status`, {
        status: newStatus,
      });

      // Refresh applications
      await fetchApplications();
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update application status. Please try again.');
    }
  };

  const filteredApplications = stats?.applications.filter((app) => {
    if (filterStatus === 'all') return true;
    return app.status === filterStatus;
  }) || [];

  const totalPages = Math.ceil(filteredApplications.length / applicationsPerPage);
  const startIndex = (currentPage - 1) * applicationsPerPage;
  const paginatedApplications = filteredApplications.slice(startIndex, startIndex + applicationsPerPage);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="flex items-center justify-center" style={{ minHeight: 'calc(100vh - 64px)' }}>
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#059669] mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading applications...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="flex items-center justify-center" style={{ minHeight: 'calc(100vh - 64px)' }}>
          <div className="bg-white rounded-lg shadow-md p-8 max-w-md">
            <div className="text-center">
              <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Error Loading Applications</h2>
              <p className="text-gray-600 mb-6">{error}</p>
              <button
                onClick={() => navigate('/admin/careers')}
                className="px-6 py-2 bg-[#059669] text-white rounded-md hover:bg-[#048055]"
              >
                Back to Careers
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin/careers')}
            className="mb-4 flex items-center text-[#059669] hover:text-[#048055] font-medium"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Careers
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Applications for: {stats.jobTitle}</h1>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-[#059669]">
            <div className="text-sm font-medium text-gray-600 mb-1">Total Applications</div>
            <div className="text-3xl font-bold text-gray-900">{stats.totalApplications}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-amber-500">
            <div className="text-sm font-medium text-gray-600 mb-1">Pending</div>
            <div className="text-3xl font-bold text-amber-600">{stats.statusCounts.pending}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-[#059669]">
            <div className="text-sm font-medium text-gray-600 mb-1">Shortlisted</div>
            <div className="text-3xl font-bold text-[#059669]">{stats.statusCounts.shortlisted}</div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500">
            <div className="text-sm font-medium text-gray-600 mb-1">Rejected</div>
            <div className="text-3xl font-bold text-red-600">{stats.statusCounts.rejected}</div>
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                setFilterStatus('all');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                filterStatus === 'all'
                  ? 'bg-[#059669] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All ({stats.totalApplications})
            </button>
            <button
              onClick={() => {
                setFilterStatus('pending');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                filterStatus === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Pending ({stats.statusCounts.pending})
            </button>
            <button
              onClick={() => {
                setFilterStatus('shortlisted');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                filterStatus === 'shortlisted'
                  ? 'bg-[#059669] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Shortlisted ({stats.statusCounts.shortlisted})
            </button>
            <button
              onClick={() => {
                setFilterStatus('rejected');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-md font-medium transition-colors ${
                filterStatus === 'rejected'
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Rejected ({stats.statusCounts.rejected})
            </button>
          </div>
        </div>

        {/* Applications List */}
        {filteredApplications.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md p-12 text-center">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Applications Found</h3>
            <p className="text-gray-600">
              {filterStatus === 'all'
                ? 'No applications have been submitted for this job yet.'
                : `No ${filterStatus} applications found.`}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-6">
              {paginatedApplications.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex justify-center gap-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="px-4 py-2 text-gray-700">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
