import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import axios from 'axios';
import { TemplateCard } from './components/TemplateCard';
import { coverLettersApi } from './api/coverLettersApi';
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
    resetWizard,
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
    const searchParams = new URLSearchParams(location.search);
    const isDefaultPickerMode = searchParams.get('mode') === 'default';

    const [existingCoverLetter, setExistingCoverLetter] = useState<null | {
        id: number;
        title?: string;
        company_name?: string;
        status?: string;
    }>(null);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [isDefaultTemplateLoading, setIsDefaultTemplateLoading] = useState(false);
    const [isSavingDefault, setIsSavingDefault] = useState(false);
    const [localSelectedTemplateId, setLocalSelectedTemplateId] = useState<number | null>(null);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Helper function to replace template placeholders with sample data


    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 2600);
    };

    useEffect(() => {
        const loadTemplatesAndDefault = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchTemplates(token));
                try {
                    setIsDefaultTemplateLoading(true);
                    const defaultTemplateResponse = await coverLettersApi.fetchDefaultTemplate(token);
                    setDefaultTemplateId(defaultTemplateResponse.data.data.default_clt_id ?? null);
                } catch (err) {
                    console.warn('Failed to load default cover letter template id:', err);
                } finally {
                    setIsDefaultTemplateLoading(false);
                }
            }
        };
        loadTemplatesAndDefault();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (templates.length === 0) return;

        if (isDefaultPickerMode) {
            if (!localSelectedTemplateId) {
                const hasDefault = !!defaultTemplateId && templates.some((template) => template.id === defaultTemplateId);
                if (hasDefault) {
                    setLocalSelectedTemplateId(defaultTemplateId);
                } else {
                    setLocalSelectedTemplateId(templates[0].id);
                }
            }
            return;
        }

        if (selectedTemplateId) return;

        const hasDefault = !!defaultTemplateId && templates.some((template) => template.id === defaultTemplateId);
        if (hasDefault) {
            dispatch(selectTemplate(defaultTemplateId as number));
            return;
        }

        dispatch(selectTemplate(templates[0].id));
    }, [templates, selectedTemplateId, defaultTemplateId, dispatch, isDefaultPickerMode, localSelectedTemplateId]);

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
        } else if (!trackedJobId) {
            // Manual flow — fully reset wizard to clear all stale context from previous sessions
            dispatch(resetWizard());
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
        if (isDefaultPickerMode) {
            setLocalSelectedTemplateId(templateId);
            return;
        }

        dispatch(selectTemplate(templateId));
        navigate('/cover-letters/resumes');
    };

    const selectedTemplateForDefaultPicker = useMemo(() => {
        if (!isDefaultPickerMode) return null;
        return templates.find((template) => template.id === localSelectedTemplateId) || null;
    }, [templates, localSelectedTemplateId, isDefaultPickerMode]);

    const fillTemplateWithSampleData = (templateHtml: string, placeholders: Array<{ name: string }>) => {
        const sampleValues: Record<string, string> = {
            full_name: 'Alex Morgan',
            email: 'alex.morgan@email.com',
            phone: '(555) 123-4567',
            address: 'San Francisco, CA',
            company_name: 'Meta',
            hiring_manager: 'Hiring Manager',
            job_title: 'Product Manager',
            opening_paragraph: 'I am excited to apply for this role and bring strong product strategy and execution experience.',
            body_paragraph_1: 'In my previous role, I led cross-functional initiatives that improved activation and retention outcomes.',
            body_paragraph_2: 'I enjoy turning customer insights into measurable impact while collaborating with engineering, design, and GTM teams.',
            closing_paragraph: 'Thank you for your time and consideration. I would welcome the opportunity to contribute to your team.',
        };

        let filledHtml = templateHtml;
        placeholders.forEach((placeholder) => {
            const key = placeholder.name;
            const value = sampleValues[key] || `Sample ${key.replace(/_/g, ' ')}`;
            const regex = new RegExp(`\\\\{\\\\{${key}\\\\}\\\\}`, 'g');
            filledHtml = filledHtml.replace(regex, value);
        });

        return filledHtml;
    };

    const persistDefaultTemplate = async () => {
        if (!localSelectedTemplateId || isSavingDefault) return;

        setIsSavingDefault(true);
        try {
            const token = await getToken();
            if (!token) {
                showToast('error', 'Authentication required. Please sign in again.');
                return;
            }

            const response = await coverLettersApi.setDefaultTemplate(localSelectedTemplateId, token);
            const updatedDefaultTemplateId = response.data.data.default_clt_id ?? localSelectedTemplateId;
            setDefaultTemplateId(updatedDefaultTemplateId);
            setLocalSelectedTemplateId(updatedDefaultTemplateId);
            showToast('success', 'Default cover letter template updated successfully.');
        } catch (err) {
            console.error('Failed to set default cover letter template:', err);
            showToast('error', 'Failed to set default template. Please try again.');
        } finally {
            setIsSavingDefault(false);
        }
    };

    const handleUseDefaultAndContinue = () => {
        if (!defaultTemplateId) return;
        dispatch(selectTemplate(defaultTemplateId));
        navigate('/cover-letters/resumes');
    };

    const defaultTemplateName = useMemo(() => {
        if (!defaultTemplateId) return null;
        return templates.find((template) => template.id === defaultTemplateId)?.name || null;
    }, [templates, defaultTemplateId]);

    const isInitialPageLoading = status === 'loading' || isDefaultTemplateLoading;

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-360 xl:max-w-400 2xl:max-w-480 mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                {toast && (
                    <div className={`mb-6 rounded-lg px-4 py-3 text-sm font-semibold ${toast.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                        {toast.message}
                    </div>
                )}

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
                        {isDefaultPickerMode ? 'Set Your Default Cover Letter Template' : 'Kickstart Your Cover Letter'}
                    </h1>
                    <p className="text-lg text-gray-600">
                        {isDefaultPickerMode
                            ? 'Choose one template to become your default for one-click cover letter generation.'
                            : 'Start with a template and whip up a cover letter that opens doors.'}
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
                {isInitialPageLoading && (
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

                {!isDefaultPickerMode && status === 'succeeded' && defaultTemplateId && (
                    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-emerald-800">Continue with default cover letter template</p>
                            <p className="text-xs text-emerald-700 mt-1">
                                {defaultTemplateName ? `Current default: ${defaultTemplateName}` : 'Use your saved default template instantly.'}
                            </p>
                        </div>
                        <button
                            onClick={handleUseDefaultAndContinue}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                            Use Default Template and Continue
                        </button>
                    </div>
                )}

                {/* Templates Grid / Default Mode Picker */}
                {status === 'succeeded' && (
                    <>
                        {isDefaultPickerMode ? (
                            <div className="default-picker-grid mb-8">
                                <div className="rounded-xl border border-gray-200 bg-white p-4">
                                    <h2 className="text-lg font-bold text-gray-900 mb-3">Templates</h2>
                                    <div className="space-y-2 max-h-140 overflow-y-auto pr-1">
                                        {templates.map((template) => {
                                            const isSelected = template.id === localSelectedTemplateId;
                                            const isDefault = template.id === defaultTemplateId;
                                            return (
                                                <button
                                                    key={template.id}
                                                    onClick={() => setLocalSelectedTemplateId(template.id)}
                                                    className={`w-full text-left rounded-lg border px-3 py-2 transition-colors ${isSelected ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/40'}`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="text-sm font-semibold text-gray-900 truncate">{template.name}</p>
                                                        {isDefault && <span className="text-[10px] px-2 py-1 rounded bg-emerald-100 text-emerald-700 font-semibold">Default</span>}
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{template.description}</p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="rounded-xl border border-gray-200 bg-white p-4">
                                    <h2 className="text-lg font-bold text-gray-900 mb-3">Preview</h2>
                                    {selectedTemplateForDefaultPicker ? (
                                        <>
                                            <div className="border border-gray-200 rounded-lg overflow-hidden bg-white h-140">
                                                <iframe
                                                    title={selectedTemplateForDefaultPicker.name}
                                                    srcDoc={fillTemplateWithSampleData(
                                                        selectedTemplateForDefaultPicker.html_code,
                                                        selectedTemplateForDefaultPicker.placeholders
                                                    )}
                                                    sandbox="allow-same-origin"
                                                    className="w-full h-full border-0"
                                                />
                                            </div>
                                            <div className="mt-4 flex items-center justify-between gap-3">
                                                <button
                                                    onClick={() => navigate('/cover-letters')}
                                                    className="rounded-xl border-2 border-gray-300 bg-white px-6 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                                >
                                                    Back
                                                </button>
                                                <button
                                                    onClick={persistDefaultTemplate}
                                                    disabled={!localSelectedTemplateId || isSavingDefault || localSelectedTemplateId === defaultTemplateId}
                                                    className={`rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-colors ${(!localSelectedTemplateId || localSelectedTemplateId === defaultTemplateId)
                                                        ? 'cursor-not-allowed bg-gray-300'
                                                        : 'bg-[#10B981] hover:bg-panda-green'
                                                        }`}
                                                >
                                                    {localSelectedTemplateId === defaultTemplateId
                                                        ? 'Default Template'
                                                        : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-gray-500">
                                            Select a template to preview.
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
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
                        )}

                        {/* Navigation Buttons */}
                        {!isDefaultPickerMode && (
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
                                        ? 'bg-[#10B981] hover:bg-panda-green'
                                        : 'cursor-not-allowed bg-gray-300'
                                        }`}
                                >
                                    Next
                                </button>
                            </div>
                        )}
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

                .default-picker-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 20px;
                }

                @media (min-width: 1024px) {
                    .default-picker-grid {
                        grid-template-columns: minmax(280px, 360px) 1fr;
                    }
                }
            `}</style>
        </div >
    );
};
