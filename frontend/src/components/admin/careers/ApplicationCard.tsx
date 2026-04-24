import React, { useState } from 'react';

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

interface ApplicationCardProps {
  application: JobApplication;
  onStatusChange: (applicationId: number, newStatus: string) => Promise<void>;
}

export const ApplicationCard: React.FC<ApplicationCardProps> = ({
  application,
  onStatusChange,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [showCoverLetter, setShowCoverLetter] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState<string | null>(null);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'shortlisted':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'rejected':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString();
  };

  const handleStatusChange = async (newStatus: string) => {
    setShowConfirmDialog(null);
    setIsUpdating(true);
    try {
      await onStatusChange(application.id, newStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <>
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow">
        {/* Header with Name and Status */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center">
            <div className="w-12 h-12 bg-[#059669]/10 rounded-full flex items-center justify-center mr-3">
              <span className="text-[#059669] font-semibold text-lg">
                {application.applicantName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{application.applicantName}</h3>
              <p className="text-sm text-gray-500">Applied {formatDate(application.createdAt)}</p>
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(application.status)}`}>
            {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
          </span>
        </div>

        {/* Contact Information */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center text-gray-700">
            <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <a href={`mailto:${application.applicantEmail}`} className="text-[#059669] hover:underline">
              {application.applicantEmail}
            </a>
          </div>

          {application.applicantPhone && (
            <div className="flex items-center text-gray-700">
              <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              <span>{application.applicantPhone}</span>
            </div>
          )}

          {application.applicantLinkedin && (
            <div className="flex items-center text-gray-700">
              <svg className="w-5 h-5 mr-2 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
              <a href={application.applicantLinkedin} target="_blank" rel="noopener noreferrer" className="text-[#059669] hover:underline">
                LinkedIn Profile
              </a>
            </div>
          )}
        </div>

        {/* Documents */}
        <div className="space-y-2 mb-4">
          {application.resumeUrl && (
            <a
              href={application.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center text-[#059669] hover:text-[#048055]"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              View Resume
            </a>
          )}

          {(application.coverLetterUrl || application.coverLetterText) && (
            <div>
              <button
                onClick={() => setShowCoverLetter(!showCoverLetter)}
                className="flex items-center text-[#059669] hover:text-[#048055]"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {showCoverLetter ? 'Hide' : 'View'} Cover Letter
              </button>
              {showCoverLetter && (
                <div className="mt-2 p-4 bg-gray-50 rounded-md border border-gray-200">
                  {application.coverLetterUrl ? (
                    <a
                      href={application.coverLetterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#059669] hover:underline"
                    >
                      Download Cover Letter
                    </a>
                  ) : (
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{application.coverLetterText}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t border-gray-200">
          {application.status !== 'shortlisted' && (
            <button
              onClick={() => setShowConfirmDialog('shortlisted')}
              disabled={isUpdating}
              className="flex-1 px-4 py-2 bg-[#059669] text-white rounded-md hover:bg-[#048055] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isUpdating ? 'Updating...' : 'Shortlist'}
            </button>
          )}
          {application.status !== 'rejected' && (
            <button
              onClick={() => setShowConfirmDialog('rejected')}
              disabled={isUpdating}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isUpdating ? 'Updating...' : 'Reject'}
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirm Status Change</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to {showConfirmDialog} {application.applicantName}'s application?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmDialog(null)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleStatusChange(showConfirmDialog)}
                className={`flex-1 px-4 py-2 rounded-md text-white ${
                  showConfirmDialog === 'shortlisted' ? 'bg-[#059669] hover:bg-[#048055]' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
