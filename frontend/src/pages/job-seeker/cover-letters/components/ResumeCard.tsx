import React from 'react';
import type { Resume } from '../../../../store/slices/cover-letters/resumesSlice';

interface ResumeCardProps {
    resume: Resume;
    isSelected: boolean;
    onSelect: (resumeId: number) => void;
    onDelete?: (resumeId: number) => void;
}

export const ResumeCard: React.FC<ResumeCardProps> = ({
    resume,
    isSelected,
    onSelect,
    onDelete,
}) => {
    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    return (
        <div
            className={`resume-card relative cursor-pointer rounded-lg border-2 p-4 transition-all hover:shadow-md ${isSelected
                ? 'border-blue-600 bg-blue-50 shadow-sm'
                : 'border-gray-200 bg-white hover:border-blue-300'
                }`}
            onClick={() => onSelect(resume.id)}
        >
            {/* Delete Button */}
            {onDelete && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm('Are you sure you want to delete this resume?')) {
                            onDelete(resume.id);
                        }
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-full hover:bg-red-100 text-gray-400 hover:text-red-600 transition-colors z-10"
                    title="Delete resume"
                >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            )}

            <div className="flex items-start justify-between">
                <div className="flex-1 pr-6">
                    {/* Resume Icon and Type */}
                    <div className="mb-2 flex items-center gap-2">
                        <svg
                            className="h-5 w-5 text-gray-500"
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
                        <span className="text-xs font-medium text-gray-500">
                            {resume.is_manual ? 'Uploaded' : 'Builder'}
                        </span>
                    </div>

                    {/* Resume Headline/Name */}
                    <h3 className="mb-1 text-base font-semibold text-gray-900">
                        {resume.headline || resume.file_name || 'Untitled Resume'}
                    </h3>

                    {/* Creation Date */}
                    <p className="text-sm text-gray-600">
                        Created {formatDate(resume.created_on)}
                    </p>

                    {/* Parsing Failed Warning */}
                    {resume.parsing_failed && (
                        <div className="mt-2 flex items-center gap-1 text-xs text-amber-600">
                            <svg
                                className="h-4 w-4"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <span>Parsing failed - may affect generation quality</span>
                        </div>
                    )}
                </div>

                {/* Selected Indicator */}
                {isSelected && (
                    <svg
                        className="h-6 w-6 flex-shrink-0 text-blue-600"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                    >
                        <path
                            fillRule="evenodd"
                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                            clipRule="evenodd"
                        />
                    </svg>
                )}
            </div>
        </div>
    );
};
