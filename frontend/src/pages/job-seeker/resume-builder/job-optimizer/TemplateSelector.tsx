import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch } from '../../../../store';
import {
    setSelectedTemplateId,
    selectSelectedResumeId,
    selectJobContext,
    selectJobOptimizerTemplateId,
} from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
    selectResumeTemplatesError,
    setSelectedTemplate,
} from '../../../../store/slices/resume-builder/templatesSlice';
import TemplateCard from '../components/TemplateCard';
import { useTemplateRenderer } from '../hooks/useTemplateRenderer';

/**
 * TemplateSelector component for the Job Optimizer flow.
 *
 * Two-panel layout identical to the main TemplateSelection page:
 *   Left  – scrollable list of TemplateCards
 *   Right – live iframe preview of the selected template
 *
 * Wired to the jobOptimizer Redux slice so the chosen template id
 * is persisted and used during the AI optimization step.
 */
const TemplateSelector: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    // Redux state
    const templates = useSelector(selectResumeTemplates);
    const templatesStatus = useSelector(selectResumeTemplatesStatus);
    const templatesError = useSelector(selectResumeTemplatesError);
    const selectedResumeId = useSelector(selectSelectedResumeId);
    const jobContext = useSelector(selectJobContext);
    const jobOptimizerTemplateId = useSelector(selectJobOptimizerTemplateId);

    // Local selection state (synced from Redux on mount)
    const [localSelectedId, setLocalSelectedId] = useState<number | null>(
        jobOptimizerTemplateId
    );

    // Navigation guard
    useEffect(() => {
        if (!jobContext || !selectedResumeId) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [jobContext, selectedResumeId, navigate]);

    // Fetch templates on mount
    useEffect(() => {
        const load = async () => {
            const token = await getToken();
            if (token) dispatch(fetchResumeTemplates(token));
        };
        load();
    }, [dispatch, getToken]);

    // Auto-select first template when loaded
    useEffect(() => {
        if (templates.length > 0 && !localSelectedId) {
            setLocalSelectedId(templates[0].id);
            dispatch(setSelectedTemplate(templates[0].id));
        }
    }, [templates, localSelectedId, dispatch]);

    // Derive selected template object for preview
    const selectedTemplate = useMemo(
        () => templates.find((t) => t.id === localSelectedId),
        [templates, localSelectedId]
    );

    // Live preview HTML
    const { renderedHtml: previewHtml } = useTemplateRenderer(
        selectedTemplate?.html_code || null,
        null,
        undefined,
        selectedTemplate?.template_type
    );

    const handleTemplateSelect = (templateId: number) => {
        setLocalSelectedId(templateId);
        dispatch(setSelectedTemplate(templateId));
    };

    const handleAnalyzeTailor = () => {
        if (!localSelectedId) return;
        dispatch(setSelectedTemplateId(localSelectedId));
        navigate('/resume-builder/job-optimizer/progress');
    };

    const handleBack = () => {
        navigate('/resume-builder/job-optimizer/input');
    };

    const handleRetry = async () => {
        const token = await getToken();
        if (token) dispatch(fetchResumeTemplates(token));
    };

    return (
        <div className="bg-white min-h-screen">
            {/* ── Top Header ── */}
            <div className="border-b border-gray-200 bg-white">
                <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-start justify-between">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 shrink-0 flex items-center justify-center">
                            <img
                                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png"
                                alt="Resume Icon"
                                className="w-full h-full object-contain"
                            />
                        </div>
                        <div>
                            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">
                                Choose a Template for Your Tailored Resume
                            </h1>
                            <p className="text-sm text-gray-500 mt-1">
                                Our AI will generate your optimized resume using the template you pick below.
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={handleBack}
                        className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </div>

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {/* Loading */}
                {templatesStatus === 'loading' && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                    </div>
                )}

                {/* Error */}
                {templatesStatus === 'failed' && templatesError && (
                    <div className="rounded-lg bg-red-50 p-6 text-center">
                        <p className="text-red-800 mb-4">{templatesError}</p>
                        <button
                            onClick={handleRetry}
                            className="rounded-xl bg-red-600 px-6 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* Main two-panel layout */}
                {templatesStatus === 'succeeded' && templates.length > 0 && (
                    <div className="opt-template-layout">
                        {/* Left Panel – Template List */}
                        <div className="opt-template-list-panel pr-4">
                            <h2 className="text-xl font-bold text-gray-900 mb-4">Select Template</h2>
                            <div className="opt-template-list flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                {templates.map((template) => (
                                    <TemplateCard
                                        key={template.id}
                                        template={template}
                                        isSelected={template.id === localSelectedId}
                                        onClick={handleTemplateSelect}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Visual separator (desktop) */}
                        <div className="hidden md:flex flex-col items-center justify-center w-8 py-10 relative">
                            <div className="w-2.5 bg-gray-400 rounded-full h-40 opacity-80"></div>
                            <div className="absolute top-0 w-0 h-0 border-l-[6px] border-r-[6px] border-b-[8px] border-l-transparent border-r-transparent border-b-black"></div>
                            <div className="absolute bottom-0 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-black"></div>
                        </div>

                        {/* Right Panel – Live Preview */}
                        <div className="opt-preview-panel pl-2">
                            <div className="opt-preview-container">
                                {selectedTemplate ? (
                                    <>
                                        <div className="mb-4">
                                            <h3 className="text-2xl font-semibold text-gray-900 m-0">
                                                {selectedTemplate.template_name}:
                                            </h3>
                                            <p className="text-[15px] text-gray-500 mt-1">
                                                {selectedTemplate.description}
                                            </p>
                                        </div>
                                        <div className="opt-preview-iframe-container shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200">
                                            <iframe
                                                srcDoc={previewHtml}
                                                title="Resume Preview"
                                                sandbox="allow-same-origin allow-scripts"
                                                className="opt-preview-iframe"
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="opt-preview-placeholder">
                                        <div className="text-center text-gray-500">
                                            <svg
                                                className="mx-auto h-16 w-16 text-gray-300 mb-4"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={1.5}
                                                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                                />
                                            </svg>
                                            <p className="text-lg font-medium">Select a template</p>
                                            <p className="text-sm">Click on a template to see a preview</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Empty */}
                {templatesStatus === 'succeeded' && templates.length === 0 && (
                    <div className="rounded-lg bg-gray-100 p-12 text-center">
                        <p className="text-gray-600">No templates available</p>
                    </div>
                )}

                {/* Navigation Buttons */}
                {templatesStatus === 'succeeded' && templates.length > 0 && (
                    <div className="flex justify-center gap-4 mt-8">
                        <button
                            onClick={handleBack}
                            className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            Back
                        </button>
                        <button
                            onClick={handleAnalyzeTailor}
                            disabled={!localSelectedId}
                            className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors flex items-center gap-2 ${
                                localSelectedId
                                    ? 'bg-[#10B981] hover:bg-[#059669]'
                                    : 'cursor-not-allowed bg-gray-300'
                            }`}
                        >
                            Analyze & Tailor
                        </button>
                    </div>
                )}
            </main>

            {/* Responsive two-panel styles (scoped with opt- prefix) */}
            <style>{`
                .opt-template-layout {
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }
                .opt-template-list-panel {
                    width: 100%;
                    max-height: none;
                    overflow: visible;
                }
                .opt-preview-panel {
                    width: 100%;
                    display: none;
                }
                .opt-preview-container {
                    height: 100%;
                    display: flex;
                    flex-direction: column;
                }
                .opt-preview-iframe-container {
                    flex: 1;
                    position: relative;
                    min-height: 600px;
                    background: #fff;
                }
                .opt-preview-iframe {
                    position: absolute;
                    top: 0; left: 0;
                    width: 100%; height: 100%;
                    border: none;
                    background: white;
                }
                .opt-preview-placeholder {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    min-height: 400px;
                    background: #f9fafb;
                    border: 1px solid #e5e7eb;
                    border-radius: 8px;
                }

                /* Tablet */
                @media (min-width: 768px) {
                    .opt-template-layout {
                        flex-direction: row;
                        align-items: flex-start;
                        gap: 0;
                    }
                    .opt-template-list-panel {
                        width: 40%;
                        max-height: calc(100vh - 200px);
                        overflow-y: auto;
                    }
                    .opt-preview-panel {
                        display: block;
                        width: 60%;
                        position: sticky;
                        top: 100px;
                    }
                    .opt-preview-iframe-container {
                        min-height: 500px;
                    }
                }

                /* Desktop */
                @media (min-width: 1024px) {
                    .opt-template-list-panel {
                        width: 400px;
                        flex-shrink: 0;
                    }
                    .opt-preview-panel {
                        flex: 1;
                        padding-left: 16px;
                    }
                    .opt-preview-iframe-container {
                        min-height: 850px;
                    }
                }

                .opt-template-list-panel::-webkit-scrollbar {
                    width: 0px;
                    background: transparent;
                }
            `}</style>
        </div>
    );
};

export default TemplateSelector;
