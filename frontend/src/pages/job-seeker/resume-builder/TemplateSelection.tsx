import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import TemplateCard from './components/TemplateCard';
import { useTemplateRenderer } from './hooks/useTemplateRenderer';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
    selectResumeTemplatesError,
    selectSelectedTemplateId,
    setSelectedTemplate,
} from '../../../store/slices/resume-builder/templatesSlice';
import { createResume, fetchUserResumes, selectResumes } from '../../../store/slices/resume-builder/resumesSlice';
import type { AppDispatch } from '../../../store';

export const TemplateSelection: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { getToken } = useAuth();

    const templates = useSelector(selectResumeTemplates);
    const status = useSelector(selectResumeTemplatesStatus);
    const error = useSelector(selectResumeTemplatesError);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);

    // Fetch resumes to check for existing data to use in preview
    const resumes = useSelector(selectResumes);

    const [isCreating, setIsCreating] = useState(false);
    const [filterExp, setFilterExp] = useState('All');
    const [sortType, setSortType] = useState('Trending');

    // Fetch templates and resumes on mount
    useEffect(() => {
        window.scrollTo(0, 0);
        const loadData = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchResumeTemplates(token));
                dispatch(fetchUserResumes(token));
            }
        };
        loadData();
    }, [dispatch, getToken]);

    // Auto-select first template when templates are loaded
    useEffect(() => {
        if (templates.length > 0 && !selectedTemplateId) {
            dispatch(setSelectedTemplate(templates[0].id));
        }
    }, [templates, selectedTemplateId, dispatch]);

    // Fetch full data for the best resume to use in preview (Currently disabled to show the newly added Persona templates)
    useEffect(() => {
        const loadFullResume = async () => {
            // By user request, we want to see the 3 distinct persona profiles 
            // injected per template, so we bypass fetching the user's real resume for now.
            /*
            if (!resumes || resumes.length === 0) return;

            const bestResume = resumes.find(r => r.is_default) || resumes[0];
            if (!bestResume) return;

            const token = await getToken();
            if (token) {
                try {
                    const response = await resumeBuilderApi.fetchResume(bestResume.id, token);
                    if (response.data.success) {
                        setFullResumeData(response.data.data);
                    }
                } catch (e) {
                    console.error('Failed to fetch full resume for preview', e);
                }
            }
            */
        };
        loadFullResume();
    }, [resumes, getToken]);

    // Get the selected template for preview
    const selectedTemplate = useMemo(() => {
        return templates.find((t) => t.id === selectedTemplateId);
    }, [templates, selectedTemplateId]);

    // Apply filters and sorting
    const processedTemplates = useMemo(() => {
        let result = [...templates];
        
        // Mock filtering logic for now since templates don't have experience level
        if (filterExp !== 'All') {
            // just to show it "works", we could filter by template_type or id if needed
            // but for now we will just show all or a subset to simulate working
            if (filterExp === 'Fresher') result = result.filter(t => t.id % 2 === 0);
            if (filterExp === '1-3 Years') result = result.filter(t => t.id % 3 === 0);
            if (filterExp === '3+ Years') result = result.filter(t => t.id % 2 !== 0);
        }

        result.sort((a, b) => {
            if (sortType === 'Alphabetical') return (a.template_name || '').localeCompare(b.template_name || '');
            if (sortType === 'Newest') return b.id - a.id;
            return a.id - b.id; // Trending (default)
        });

        return result;
    }, [templates, filterExp, sortType]);



    const { renderedHtml: previewHtml } = useTemplateRenderer(
        selectedTemplate?.html_code || null,
        null,
        undefined,
        selectedTemplate?.template_type
    );

    const handleTemplateSelect = (templateId: number) => {
        dispatch(setSelectedTemplate(templateId));
    };

    const handleContinue = async () => {
        if (!selectedTemplateId || isCreating) return;

        setIsCreating(true);
        try {
            const token = await getToken();
            if (token) {
                const result = await dispatch(
                    createResume({ dto: { template_id: selectedTemplateId }, token })
                ).unwrap();
                navigate(`/resume-builder/editor/${result.id}`);
            }
        } catch (err) {
            console.error('Failed to create resume:', err);
            setIsCreating(false);
        }
    };

    const handleRetry = async () => {
        const token = await getToken();
        if (token) {
            dispatch(fetchResumeTemplates(token));
        }
    };

    return (
        <div className="bg-white min-h-screen">
            <DashboardNavbar />


            {/* Top Header */}
            <div className="border-b border-gray-200 bg-white">
                <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-start justify-between">
                    <div className="flex items-start gap-4">
                        {/* Image icon */}
                        <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center relative">
                            <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png" alt="Resume Icon" className="w-full h-full object-contain" />
                        </div>
                        <div>
                            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">
                                Pick a Default Resume Template
                            </h1>
                            <p className="text-sm text-gray-500 mt-1">
                                Your tailored resumes will be automatically generated using this template.
                            </p>
                        </div>
                    </div>

                    <button onClick={() => navigate('/resume-builder')} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </div>

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">

                {/* Filters */}
                {status === 'succeeded' && templates.length > 0 && (
                    <div className="flex justify-end gap-3 mb-6">
                        <div className="relative">
                            <select 
                                value={filterExp}
                                onChange={(e) => setFilterExp(e.target.value)}
                                className="appearance-none bg-white border border-gray-300 text-gray-700 py-2 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:border-transparent text-sm font-medium cursor-pointer"
                            >
                                <option>All</option>
                                <option>Fresher</option>
                                <option>1-3 Years</option>
                                <option>3+ Years</option>
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                        <div className="relative">
                            <select 
                                value={sortType}
                                onChange={(e) => setSortType(e.target.value)}
                                className="appearance-none bg-white border border-gray-300 text-gray-700 py-2 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:border-transparent text-sm font-medium cursor-pointer"
                            >
                                <option>Trending</option>
                                <option>Newest</option>
                                <option>Alphabetical</option>
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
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
                    <div className="rounded-lg bg-red-50 p-6 text-center">
                        <p className="text-red-800 mb-4">{error}</p>
                        <button
                            onClick={handleRetry}
                            className="rounded-xl bg-red-600 px-6 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* Main Content - Two Panel Layout */}
                {status === 'succeeded' && templates.length > 0 && (
                    <div className="template-selection-layout">
                        {/* Left Panel - Template List */}
                        <div className="template-list-panel pr-4">
                            <h2 className="text-xl font-bold text-gray-900 mb-4">Select Template</h2>
                            <div className="template-list flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                {processedTemplates.map((template) => (
                                    <TemplateCard
                                        key={template.id}
                                        template={template}
                                        isSelected={template.id === selectedTemplateId}
                                        onClick={handleTemplateSelect}
                                        previewHtml={template.id === selectedTemplateId ? previewHtml : undefined}
                                    />
                                ))}
                                {processedTemplates.length === 0 && (
                                    <div className="p-8 text-center text-gray-500">
                                        No templates match the selected filters.
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Custom Scrollbar visual separator (desktop only) */}
                        <div className="hidden md:flex flex-col items-center justify-center w-8 py-10 relative">
                            <div className="w-2.5 bg-gray-400 rounded-full h-40 opacity-80"></div>
                            <div className="absolute top-0 w-0 h-0 border-l-[6px] border-r-[6px] border-b-[8px] border-l-transparent border-r-transparent border-b-black"></div>
                            <div className="absolute bottom-0 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-black"></div>
                        </div>

                        {/* Right Panel - Live Preview */}
                        <div className="preview-panel pl-2">
                            <div className="preview-container">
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
                                        <div className="preview-iframe-container shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200">
                                            <iframe
                                                srcDoc={previewHtml}
                                                title="Resume Preview"
                                                sandbox="allow-same-origin allow-scripts"
                                                className="preview-iframe"
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="preview-placeholder">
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
                {/* Empty State */}
                {status === 'succeeded' && templates.length === 0 && (
                    <div className="rounded-lg bg-gray-100 p-12 text-center">
                        <p className="text-gray-600">No templates available</p>
                    </div>
                )}

                {/* Navigation Buttons */}
                {status === 'succeeded' && templates.length > 0 && (
                    <div className="flex justify-center gap-4 mt-8">
                        <button
                            onClick={() => navigate('/resume-builder')}
                            className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            Back
                        </button>
                        <button
                            onClick={handleContinue}
                            disabled={!selectedTemplateId || isCreating}
                            className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors flex items-center gap-2 ${selectedTemplateId && !isCreating
                                ? 'bg-[#10B981] hover:bg-[#059669]'
                                : 'cursor-not-allowed bg-gray-300'
                                }`}
                        >
                            {isCreating && (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                            )}
                            Continue
                        </button>
                    </div>
                )}
            </main>

            {/* Responsive Styles */}
            <style>{`
            /* Layout container */
            .template-selection-layout {
                display: flex;
                flex-direction: column;
                gap: 24px;
            }

            /* Template list panel */
            .template-list-panel {
                width: 100%;
                max-height: none;
                overflow: visible;
            }

            /* Preview panel */
            .preview-panel {
                width: 100%;
                display: none;
            }

            .preview-container {
                height: 100%;
                display: flex;
                flex-direction: column;
            }

            .preview-iframe-container {
                flex: 1;
                position: relative;
                min-height: 600px;
                background: #fff;
            }

            .preview-iframe {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                border: none;
                background: white;
            }

            .preview-placeholder {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 400px;
                background: #f9fafb;
                border: 1px solid #e5e7eb;
                border-radius: 8px;
            }

            /* Tablet (2 columns, show preview) */
            @media (min-width: 768px) {
                .template-selection-layout {
                    flex-direction: row;
                    align-items: flex-start;
                    gap: 0;
                }

                .template-list-panel {
                    width: 40%;
                    max-height: calc(100vh - 200px);
                    overflow-y: auto;
                }

                .preview-panel {
                    display: block;
                    width: 60%;
                    position: sticky;
                    top: 100px;
                }

                .preview-iframe-container {
                    min-height: 500px;
                }
            }

            /* Desktop */
            @media (min-width: 1024px) {
                .template-list-panel {
                    width: 400px;
                    flex-shrink: 0;
                }

                .preview-panel {
                    flex: 1;
                    padding-left: 16px;
                }

                .preview-iframe-container {
                    min-height: 850px;
                }
            }

            /* Scrollbar styling for template list */
            .template-list-panel::-webkit-scrollbar {
                width: 0px; /* Hidden since we added a custom visual scrollbar indicator */
                background: transparent;
            }
`}</style>
        </div>
    );
};

export default TemplateSelection;
