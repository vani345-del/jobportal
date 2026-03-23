import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import axios from 'axios';
import { TemplateCard } from './components/TemplateCard';
import {
    fetchTemplates,
    selectTemplates,
    selectTemplatesStatus,
    selectTemplatesError,
} from '../../../store/slices/cover-letters/templatesSlice';
import {
    selectTemplate,
    selectSelectedTemplateId,
    setAutoPopulatedJobDetails,
    setEntryPointSource,
    setContextTrackedJobId,
} from '../../../store/slices/cover-letters/wizardSlice';
import type { AppDispatch } from '../../../store';

export const TemplateSelection: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();

    const templates = useSelector(selectTemplates);
    const status = useSelector(selectTemplatesStatus);
    const error = useSelector(selectTemplatesError);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const [existingCoverLetter, setExistingCoverLetter] = useState<null | {
        id: number;
        title?: string;
        company_name?: string;
        status?: string;
    }>(null);

    // Helper function to replace template placeholders with sample data


    useEffect(() => {
        const loadTemplates = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchTemplates(token));
            }
        };
        loadTemplates();
    }, [dispatch, getToken]);

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const trackedIdParam = params.get('trackedJobId');
        const trackedJobId = trackedIdParam ? Number(trackedIdParam) : null;

        if (trackedJobId && Number.isFinite(trackedJobId) && trackedJobId > 0) {
            dispatch(setContextTrackedJobId(trackedJobId));
            dispatch(setEntryPointSource('context'));
        }

        const job_title = params.get('jobTitle') || '';
        const company_name = params.get('companyName') || '';
        const job_description = params.get('jobDescription') || '';

        if (job_title || company_name || job_description) {
            dispatch(setAutoPopulatedJobDetails({
                job_title,
                company_name,
                job_description,
            }));
            dispatch(setEntryPointSource('context'));
        }
    }, [dispatch, location.search]);

    useEffect(() => {
        let isMounted = true;

        const checkExistingCoverLetter = async () => {
            const params = new URLSearchParams(location.search);
            const trackedIdParam = params.get('trackedJobId');
            const trackedJobId = trackedIdParam ? Number(trackedIdParam) : null;

            if (!trackedJobId || !Number.isFinite(trackedJobId) || trackedJobId <= 0) {
                if (isMounted) setExistingCoverLetter(null);
                return;
            }

            try {
                const token = await getToken();
                if (!token) return;

                const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
                const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

                const response = await axios.get(`${API_URL}/cover-letters/existing/job/${trackedJobId}`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                if (!isMounted) return;

                if (response.data?.success && response.data?.data?.exists && response.data?.data?.cover_letter) {
                    setExistingCoverLetter(response.data.data.cover_letter);
                } else {
                    setExistingCoverLetter(null);
                }
            } catch {
                if (isMounted) setExistingCoverLetter(null);
            }
        };

        checkExistingCoverLetter();

        return () => {
            isMounted = false;
        };
    }, [location.search, getToken]);

    const handleTemplateSelect = (templateId: number) => {
        dispatch(selectTemplate(templateId));
        navigate('/cover-letters/resumes');
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                {/* Wizard Progress Indicator */}
                <div className="mb-8 flex items-center justify-center">
                    <div className="flex items-center gap-4">
                        {/* Step 1 - Choose Template (Active) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981] shadow-lg overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104513/Adobe_Express_-_file_14_1_oxu4b3.png"
                                    alt="Choose Template"
                                    className="h-10 w-10 object-contain"
                                />
                            </div>
                            <span className="mt-2 text-sm font-semibold text-[#10B981]">Choose Template</span>
                        </div>

                        {/* Connector Line */}
                        <div className="h-0.5 w-24 bg-gray-300"></div>

                        {/* Step 2 - Resume Selection (Inactive) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_17_1_bljfev.png"
                                    alt="Resume Selection"
                                    className="h-10 w-10 object-contain opacity-50"
                                />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Resume Selection</span>
                        </div>

                        {/* Connector Line */}
                        <div className="h-0.5 w-24 bg-gray-300"></div>

                        {/* Step 3 - Job Description (Inactive) */}
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img
                                    src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png"
                                    alt="Job Description"
                                    className="h-10 w-10 object-contain opacity-50"
                                />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Job Description</span>
                        </div>
                    </div>
                </div>

                {/* Header */}
                <div className="mb-8 text-center">
                    <h1 className="mb-2 text-5xl font-bold text-gray-900">
                        Kickstart Your Cover Letter
                    </h1>
                    <p className="text-lg text-gray-600">
                        Start with a template and whip up a cover letter that opens doors.
                    </p>
                </div>

                {existingCoverLetter && (
                    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-emerald-800">You already created a cover letter for this job.</p>
                            <p className="text-xs text-emerald-700 mt-1">
                                {existingCoverLetter.title || 'Existing Cover Letter'} {existingCoverLetter.status ? `(${existingCoverLetter.status})` : ''}
                            </p>
                        </div>
                        <button
                            onClick={() => navigate(`/cover-letters/editor/${existingCoverLetter.id}`)}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                            Open Existing Cover Letter
                        </button>
                    </div>
                )}

                {/* Loading State */}
                {status === 'loading' && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                    </div>
                )}

                {/* Error State */}
                {status === 'failed' && error && (
                    <div className="rounded-lg bg-red-50 p-4 text-center">
                        <p className="text-red-800">{error}</p>
                    </div>
                )}

                {/* Templates Grid */}
                {status === 'succeeded' && (
                    <>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: '24px',
                            marginBottom: '32px',
                        }} className="templates-sel-grid">
                            {templates.map((template) => (
                                <TemplateCard
                                    key={template.id}
                                    template={template}
                                    isSelected={template.id === selectedTemplateId}
                                    onUse={handleTemplateSelect}
                                />
                            ))}
                        </div>

                        {/* Navigation Buttons */}
                        <div className="flex justify-center gap-4">
                            <button
                                onClick={() => navigate('/cover-letters')}
                                className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                Back to cover letter
                            </button>
                            <button
                                onClick={() => selectedTemplateId && navigate('/cover-letters/resumes')}
                                disabled={!selectedTemplateId}
                                className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors ${selectedTemplateId
                                    ? 'bg-[#10B981] hover:bg-[#059669]'
                                    : 'cursor-not-allowed bg-gray-300'
                                    }`}
                            >
                                Next
                            </button>
                        </div>
                    </>
                )}

                {/* Empty State */}
                {
                    status === 'succeeded' && templates.length === 0 && (
                        <div className="rounded-lg bg-gray-100 p-12 text-center">
                            <p className="text-gray-600">No templates available</p>
                        </div>
                    )
                }
            </main >

            {/* Responsive styles */}
            <style>{`
                /* Mobile first */
                .templates-sel-grid {
                    grid-template-columns: 1fr !important;
                }

                /* Tablet */
                @media (min-width: 641px) and (max-width: 1023px) {
                    .templates-sel-grid {
                        grid-template-columns: repeat(2, 1fr) !important;
                    }
                }

                /* Desktop */
                @media (min-width: 1024px) {
                    .templates-sel-grid {
                        grid-template-columns: repeat(3, 1fr) !important;
                    }
                }
            `}</style>
        </div >
    );
};
