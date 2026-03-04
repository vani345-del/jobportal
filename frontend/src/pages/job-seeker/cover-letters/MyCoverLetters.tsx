import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import {
    fetchUserCoverLetters,
    deleteCoverLetter,
    selectCoverLetters,
    selectCoverLettersStatus,
    selectCoverLettersError,
    type CoverLetter,
} from '../../../store/slices/cover-letters/coverLettersSlice';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { EmptyState } from './components/EmptyState';
import { useTemplateRenderer } from './hooks/useTemplateRenderer';
import type { AppDispatch } from '../../../store';

interface PreviewModalProps {
    coverLetter: CoverLetter | null;
    htmlTemplate: string;
    onClose: () => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({
    coverLetter,
    htmlTemplate,
    onClose,
}) => {
    const renderedHTML = useTemplateRenderer(
        htmlTemplate,
        coverLetter?.generated_content || {}
    );

    if (!coverLetter) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
            <div className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b px-6 py-4">
                    <h2 className="text-xl font-semibold text-gray-900">
                        {coverLetter.job_title} at {coverLetter.company_name}
                    </h2>
                    <button
                        onClick={onClose}
                        className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    >
                        <svg
                            className="h-6 w-6"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                </div>

                {/* Preview Content */}
                <div className="overflow-y-auto p-8" style={{ maxHeight: 'calc(90vh - 80px)' }}>
                    <div
                        className="rendered-html"
                        dangerouslySetInnerHTML={{ __html: renderedHTML }}
                    />
                </div>
            </div>
        </div>
    );
};

export const MyCoverLetters: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    const coverLetters = useSelector(selectCoverLetters);
    const status = useSelector(selectCoverLettersStatus);
    const error = useSelector(selectCoverLettersError);

    const [previewCoverLetter, setPreviewCoverLetter] = useState<CoverLetter | null>(null);
    const [previewTemplate, setPreviewTemplate] = useState<string>('');
    const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Fetch cover letters on mount
    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = await getToken();
                if (!token) {
                    navigate('/sign-in');
                    return;
                }

                await dispatch(fetchUserCoverLetters(token)).unwrap();
            } catch (error) {
                console.error('Failed to fetch cover letters:', error);
            }
        };

        fetchData();
    }, [dispatch, getToken, navigate]);

    const handlePreview = async (coverLetter: CoverLetter) => {
        try {
            const token = await getToken();
            if (!token) {
                navigate('/sign-in');
                return;
            }

            // Fetch full cover letter with template
            const response = await fetch(
                `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/cover-letters/${coverLetter.id}`,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            if (!response.ok) throw new Error('Failed to fetch cover letter');

            const data = await response.json();
            setPreviewCoverLetter(data.data);
            setPreviewTemplate(data.data.template?.html_code || '');
        } catch (error) {
            console.error('Failed to preview cover letter:', error);
        }
    };

    const handleEdit = (id: number) => {
        navigate(`/cover-letters/editor/${id}`);
    };

    const handleDelete = async (id: number) => {
        try {
            const token = await getToken();
            if (!token) {
                navigate('/sign-in');
                return;
            }

            await dispatch(deleteCoverLetter({ id, token })).unwrap();
            setDeleteConfirm(null);
            setSuccessMessage('Cover letter deleted successfully');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (error) {
            console.error('Failed to delete cover letter:', error);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffInSeconds < 60) return 'Just now';

        const diffInMinutes = Math.floor(diffInSeconds / 60);
        if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;

        const diffInHours = Math.floor(diffInMinutes / 60);
        if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;

        const diffInDays = Math.floor(diffInHours / 24);
        if (diffInDays < 30) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;

        const diffInMonths = Math.floor(diffInDays / 30);
        return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
    };

    if (status === 'loading') {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mb-4 inline-block h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600"></div>
                    <p className="text-gray-600">Loading cover letters...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-sans">
            <DashboardNavbar />
            <div className="my-cover-letters py-8">
                <div className="mx-auto max-w-6xl px-4">
                    {/* Header */}
                    <div className="mb-8">
                        <h1 className="mb-2 text-3xl font-bold text-gray-900">
                            My Cover Letters
                        </h1>
                        <p className="text-gray-600">
                            Manage and edit your AI-generated cover letters
                        </p>
                    </div>

                    {/* Success Notification */}
                    {successMessage && (
                        <div className="mb-6 rounded-lg bg-green-50 p-4 border border-green-200">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <svg
                                        className="h-5 w-5 text-green-400"
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                    >
                                        <path
                                            fillRule="evenodd"
                                            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                            clipRule="evenodd"
                                        />
                                    </svg>
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-green-800">{successMessage}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Error State */}
                    {status === 'failed' && (
                        <div className="rounded-lg bg-red-50 p-4 border border-red-200">
                            <p className="text-sm text-red-800">
                                {error || 'Failed to load cover letters'}
                            </p>
                        </div>
                    )}

                    {/* Empty State */}
                    {status === 'succeeded' && coverLetters.length === 0 && <EmptyState />}

                    {/* Cover Letters List */}
                    {status === 'succeeded' && coverLetters.length > 0 && (
                        <div className="space-y-4">
                            {coverLetters.map((coverLetter) => (
                                <div
                                    key={coverLetter.id}
                                    className="rounded-xl border border-gray-200 bg-white p-6 shadow-md transition-all hover:shadow-lg hover:border-green-300"
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <h3 className="mb-1 text-lg font-semibold text-gray-900">
                                                {coverLetter.job_title}
                                            </h3>
                                            <p className="mb-2 text-sm font-medium text-green-600">
                                                {coverLetter.company_name}
                                            </p>
                                            <div className="flex items-center space-x-4 text-xs text-gray-500">
                                                <span>
                                                    Created: {formatDate(coverLetter.created_at)}
                                                </span>
                                                {coverLetter.updated_at !== coverLetter.created_at && (
                                                    <span>
                                                        Updated: {formatDate(coverLetter.updated_at)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center space-x-2">
                                            <button
                                                onClick={() => handlePreview(coverLetter)}
                                                className="rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-green-500 transition-all"
                                                title="Preview"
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
                                                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                                    />
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                                    />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => handleEdit(coverLetter.id)}
                                                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 shadow-md hover:shadow-lg transition-all"
                                            >
                                                Edit
                                            </button>
                                            {deleteConfirm === coverLetter.id ? (
                                                <div className="flex items-center space-x-2">
                                                    <button
                                                        onClick={() => handleDelete(coverLetter.id)}
                                                        className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 shadow-md transition-all"
                                                    >
                                                        Confirm
                                                    </button>
                                                    <button
                                                        onClick={() => setDeleteConfirm(null)}
                                                        className="rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => setDeleteConfirm(coverLetter.id)}
                                                    className="rounded-lg border-2 border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-all"
                                                    title="Delete"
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
                                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                        />
                                                    </svg>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Create New Button */}
                    {status === 'succeeded' && coverLetters.length > 0 && (
                        <div className="mt-8 text-center">
                            <button
                                onClick={() => navigate('/cover-letters')}
                                className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 shadow-md hover:shadow-lg transition-all"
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
                                Create New Cover Letter
                            </button>
                        </div>
                    )}

                    {/* Preview Modal */}
                    {previewCoverLetter && (
                        <PreviewModal
                            coverLetter={previewCoverLetter}
                            htmlTemplate={previewTemplate}
                            onClose={() => {
                                setPreviewCoverLetter(null);
                                setPreviewTemplate('');
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};
