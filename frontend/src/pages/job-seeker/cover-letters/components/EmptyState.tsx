import React from 'react';
import { useNavigate } from 'react-router-dom';

export const EmptyState: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="empty-state flex min-h-[400px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-12 text-center">
            {/* Icon */}
            <svg
                className="mb-4 h-16 w-16 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
            >
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
            </svg>

            {/* Message */}
            <h3 className="mb-2 text-lg font-semibold text-gray-900">
                No cover letters yet
            </h3>
            <p className="mb-6 max-w-md text-sm text-gray-600">
                You haven't created any cover letters yet. Start by selecting a template!
            </p>

            {/* CTA Button */}
            <button
                onClick={() => navigate('/cover-letters')}
                className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-6 py-3 text-sm font-medium text-white hover:bg-blue-700"
            >
                <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v16m8-8H4"
                    />
                </svg>
                Create Cover Letter
            </button>
        </div>
    );
};
