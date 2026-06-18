import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import TemplateCard from './components/TemplateCard';
import { useTemplateRenderer } from './hooks/useTemplateRenderer';
import { TEMPLATE_TYPE_CANONICAL_ORDERS } from './utils/sampleData';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import { useSubscriptionUsage } from '../../../hooks/useSubscriptionUsage';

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
import { resumeBuilderApi } from './api/resumeBuilderApi';
import {
    selectJobContext,
    selectJobOptimizerTemplateId,
    selectSelectedResumeId as selectOptimizerSelectedResumeId,
    setSelectedTemplateId as setOptimizerSelectedTemplateId,
} from '../../../store/slices/resume-builder/jobOptimizerSlice';

export const TemplateSelection: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const location = useLocation();
    const { getToken } = useAuth();

    const searchParams = new URLSearchParams(location.search);
    const isOptimizerMode = location.pathname === '/resume-builder/job-optimizer/select-template';
    const isDefaultPickerMode = !isOptimizerMode && searchParams.get('mode') === 'default';
    // ATS-optimize mode: source=ats-optimize in query string
    const isAtsOptimizeMode = searchParams.get('source') === 'ats-optimize';
    const atsOptimizeResumeId = searchParams.get('resumeId');
    const atsOptimizeRunId = searchParams.get('atsRunId');
    const isPopupLayout = true;

    const templates = useSelector(selectResumeTemplates);
    const status = useSelector(selectResumeTemplatesStatus);
    const error = useSelector(selectResumeTemplatesError);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const optimizerResumeId = useSelector(selectOptimizerSelectedResumeId);
    const optimizerJobContext = useSelector(selectJobContext);
    const optimizerTemplateId = useSelector(selectJobOptimizerTemplateId);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);

    // Fetch resumes to check for existing data to use in preview
    const resumes = useSelector(selectResumes);

    // Fetch subscription usage stats for UpgradeModal
    const { usageStats } = useSubscriptionUsage();

    const [isCreating, setIsCreating] = useState(false);
    const [isCheckingAtsLimit, setIsCheckingAtsLimit] = useState(false);
    const [isSavingDefault, setIsSavingDefault] = useState(false);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [isDefaultTemplateLoading, setIsDefaultTemplateLoading] = useState(false);
    const [showDefaultChoiceModal, setShowDefaultChoiceModal] = useState(false);
    const [hasDismissedDefaultPrompt, setHasDismissedDefaultPrompt] = useState(false);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [filterExp, setFilterExp] = useState('All');
    const [sortType, setSortType] = useState('Trending');
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [upgradeModalMessage, setUpgradeModalMessage] = useState('');

    useEffect(() => {
        if (isOptimizerMode && (!optimizerResumeId || !optimizerJobContext)) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [isOptimizerMode, optimizerResumeId, optimizerJobContext, navigate])

    // Guard for ATS optimize mode — need resumeId from query
    useEffect(() => {
        if (isAtsOptimizeMode && !atsOptimizeResumeId) {
            navigate('/ats-check');
        }
    }, [isAtsOptimizeMode, atsOptimizeResumeId, navigate]);

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 2600);
    };

    // Fetch templates and resumes on mount
    useEffect(() => {
        window.scrollTo(0, 0);
        const loadData = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchResumeTemplates(token));
                if (!isOptimizerMode) {
                    dispatch(fetchUserResumes(token));
                }

                try {
                    setIsDefaultTemplateLoading(true);
                    const defaultTemplateResponse = await resumeBuilderApi.fetchDefaultTemplate(token);
                    setDefaultTemplateId(defaultTemplateResponse.data.data.default_resume_template_id ?? null);
                } catch (error) {
                    console.warn('Failed to load default resume template id:', error);
                } finally {
                    setIsDefaultTemplateLoading(false);
                }
            }
        };
        loadData();
    }, [dispatch, getToken, isOptimizerMode]);

    // Auto-select template for both regular and optimizer flows.
    useEffect(() => {
        if (templates.length === 0) {
            return;
        }

        if (isOptimizerMode && optimizerTemplateId && templates.some((template) => template.id === optimizerTemplateId)) {
            if (selectedTemplateId !== optimizerTemplateId) {
                dispatch(setSelectedTemplate(optimizerTemplateId));
            }
            return;
        }

        if (selectedTemplateId) {
            return;
        }

        const hasDefaultTemplate = defaultTemplateId && templates.some((template) => template.id === defaultTemplateId);
        if (hasDefaultTemplate) {
            dispatch(setSelectedTemplate(defaultTemplateId as number));
            return;
        }

        dispatch(setSelectedTemplate(templates[0].id));
    }, [templates, selectedTemplateId, defaultTemplateId, dispatch, isOptimizerMode, optimizerTemplateId]);

    // Show popup prompt on landing when a valid default template exists.
    useEffect(() => {
        if (isDefaultPickerMode || hasDismissedDefaultPrompt || showDefaultChoiceModal || templates.length === 0 || !defaultTemplateId) {
            return;
        }

        const hasDefaultTemplate = templates.some((template) => template.id === defaultTemplateId);
        if (!hasDefaultTemplate) {
            return;
        }

        setShowDefaultChoiceModal(true);
    }, [templates, defaultTemplateId, hasDismissedDefaultPrompt, showDefaultChoiceModal, isDefaultPickerMode]);

    const isInitialPageLoading = status === 'loading' || isDefaultTemplateLoading;

    // Fetch full data for the best resume to use in preview (Currently disabled to show the newly added Persona templates)
    useEffect(() => {
        const loadFullResume = async () => {
            // By user request, we want to see the 3 distinct persona profiles 
            // injected per template, so we bypass fetching the user's real resume for now.
            /*
            if (!resumes || resumes.length === 0) return;

            const bestResume = resumes.find(r => r.is_default);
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



    // Compute the canonical section order for the selected template type.
    // For template types that have a defined canonical order (e.g. 'professional'),
    // this ensures sections are shown in the correct order in the popup preview.
    const previewSectionOrder = useMemo(() => {
        if (!selectedTemplate?.template_type) return [];
        return TEMPLATE_TYPE_CANONICAL_ORDERS[selectedTemplate.template_type] ?? [];
    }, [selectedTemplate?.template_type]);

    const { renderedHtml: previewHtml } = useTemplateRenderer(
        selectedTemplate?.html_code || null,
        null,
        undefined,
        selectedTemplate?.template_type,
        [],                  // hiddenSections — none hidden in preview
        previewSectionOrder, // enforce canonical section order for this template type
    );

    const persistDefaultTemplate = async (templateId: number): Promise<boolean> => {
        if (!templateId || isSavingDefault) return false;

        setIsSavingDefault(true);
        try {
            const token = await getToken();
            if (!token) {
                showToast('error', 'Authentication required. Please sign in again.');
                return false;
            }

            const response = await resumeBuilderApi.setDefaultTemplate(templateId, token);
            setDefaultTemplateId(response.data.data.default_resume_template_id ?? templateId);
            showToast('success', 'Default template updated successfully.');
            return true;
        } catch (error) {
            console.error('Failed to set default template:', error);
            showToast('error', 'Failed to set default template. Please try again.');
            return false;
        } finally {
            setIsSavingDefault(false);
        }
    };

    const handleTemplateSelect = (templateId: number) => {
        dispatch(setSelectedTemplate(templateId));
    };

    const createResumeWithTemplate = async (templateId: number) => {
        if (!templateId || isCreating) return;

        setIsCreating(true);
        try {
            const token = await getToken();
            if (token) {
                const result = await dispatch(
                    createResume({ dto: { template_id: templateId }, token })
                ).unwrap();
                navigate(`/resume-builder/editor/${result.id}`);
            }
        } catch (err: any) {
            console.error('Failed to create resume:', err);

            // Check if this is a limit-related error
            const errorMessage = err?.message || err?.response?.data?.message || err?.toString() || '';
            const isLimitError = errorMessage.toLowerCase().includes('limit') ||
                errorMessage.toLowerCase().includes('upgrade') ||
                errorMessage.toLowerCase().includes('used all');

            if (isLimitError) {
                setUpgradeModalMessage(errorMessage);
                setShowUpgradeModal(true);
            } else {
                showToast('error', errorMessage || 'Failed to create resume. Please try again.');
            }

            setIsCreating(false);
        }
    };

    const handleContinue = async () => {
        if (!selectedTemplateId) return;

        // ATS Optimize flow — check job-tailor limit before proceeding
        if (isAtsOptimizeMode && atsOptimizeResumeId) {
            setIsCheckingAtsLimit(true);
            try {
                const token = await getToken();
                if (!token) {
                    setIsCheckingAtsLimit(false);
                    return;
                }

                const response = await resumeBuilderApi.canCreateResume(token);

                // Handle limit exceeded case (success: false)
                if (response.data.success === false && !response.data.allowed) {
                    const jobTailor = response.data.usageStats?.jobTailor as any;
                    setUpgradeModalMessage(
                        response.data.message || 'You have reached your resume optimization limit. Please upgrade your plan.',
                    );
                    setIsCheckingAtsLimit(false);
                    setShowUpgradeModal(true);
                    return;
                }

                // Handle success case with canCreate check
                if (response.data.success && response.data.data) {
                    const { canCreate, message } = response.data.data;
                    if (!canCreate) {
                        setUpgradeModalMessage(
                            message || 'You have reached your resume optimization limit. Please upgrade your plan.',
                        );
                        setIsCheckingAtsLimit(false);
                        setShowUpgradeModal(true);
                        return;
                    }
                }
            } catch (err: any) {
                // If limit check fails, still allow proceeding (backend will catch it)
                console.warn('[ATS-Optimize] Limit pre-check failed:', err?.message);
            }

            setIsCheckingAtsLimit(false);
            navigate(
                `/ats-optimize/processing/${atsOptimizeResumeId}`,
                {
                    state: {
                        resumeId: Number(atsOptimizeResumeId),
                        templateId: selectedTemplateId,
                        atsRunId: atsOptimizeRunId ? Number(atsOptimizeRunId) : undefined,
                    },
                },
            );
            return;
        }

        if (isOptimizerMode) {
            showToast('error', 'The AI service is temporarily stopped. Please create your resume manually. This feature will be available when we go live!');
            return;
        }

        await createResumeWithTemplate(selectedTemplateId);
    };

    const handleUseDefaultAndContinue = async () => {
        if (!defaultTemplateId) return;
        dispatch(setSelectedTemplate(defaultTemplateId));
        setShowDefaultChoiceModal(false);
        setHasDismissedDefaultPrompt(true);
        if (isAtsOptimizeMode && atsOptimizeResumeId) {
            // Check job-tailor limit before proceeding
            try {
                const token = await getToken();
                if (token) {
                    const response = await resumeBuilderApi.canCreateResume(token);
                    if ((response.data.success === false && !response.data.allowed) ||
                        (response.data.success && response.data.data && !response.data.data.canCreate)) {
                        setUpgradeModalMessage(
                            response.data.message || response.data.data?.message || 'You have reached your resume optimization limit. Please upgrade your plan.',
                        );
                        setShowUpgradeModal(true);
                        return;
                    }
                }
            } catch { /* allow proceeding if pre-check fails */ }

            navigate(
                `/ats-optimize/processing/${atsOptimizeResumeId}`,
                {
                    state: {
                        resumeId: Number(atsOptimizeResumeId),
                        templateId: defaultTemplateId,
                        atsRunId: atsOptimizeRunId ? Number(atsOptimizeRunId) : undefined,
                    },
                },
            );
            return;
        }
        if (isOptimizerMode) {
            showToast('error', 'The AI service is temporarily stopped. Please create your resume manually. This feature will be available when we go live!');
            return;
        }
        await createResumeWithTemplate(defaultTemplateId);
    };

    const handleUseDefaultTemplateForResume = async () => {
        if (!defaultTemplateId || isCreating) return;
        dispatch(setSelectedTemplate(defaultTemplateId));
        if (isAtsOptimizeMode && atsOptimizeResumeId) {
            // Check job-tailor limit before proceeding
            try {
                const token = await getToken();
                if (token) {
                    const response = await resumeBuilderApi.canCreateResume(token);
                    if ((response.data.success === false && !response.data.allowed) ||
                        (response.data.success && response.data.data && !response.data.data.canCreate)) {
                        setUpgradeModalMessage(
                            response.data.message || response.data.data?.message || 'You have reached your resume optimization limit. Please upgrade your plan.',
                        );
                        setShowUpgradeModal(true);
                        return;
                    }
                }
            } catch { /* allow proceeding if pre-check fails */ }

            navigate(
                `/ats-optimize/processing/${atsOptimizeResumeId}`,
                {
                    state: {
                        resumeId: Number(atsOptimizeResumeId),
                        templateId: defaultTemplateId,
                        atsRunId: atsOptimizeRunId ? Number(atsOptimizeRunId) : undefined,
                    },
                },
            );
            return;
        }
        if (isOptimizerMode) {
            showToast('error', 'The AI service is temporarily stopped. Please create your resume manually. This feature will be available when we go live!');
            return;
        }
        await createResumeWithTemplate(defaultTemplateId);
    };

    const handleChooseAnotherTemplate = () => {
        setShowDefaultChoiceModal(false);
        setHasDismissedDefaultPrompt(true);
    };

    const handleSetDefaultTemplate = async () => {
        if (!selectedTemplateId) return;

        if (selectedTemplateId === defaultTemplateId) {
            showToast('success', 'This template is already your default.');
            return;
        }

        const updated = await persistDefaultTemplate(selectedTemplateId);
        if (updated && isDefaultPickerMode) {
            window.setTimeout(() => {
                navigate('/resume-builder');
            }, 1200);
        }
    };

    const handleRetry = async () => {
        const token = await getToken();
        if (token) {
            dispatch(fetchResumeTemplates(token));
        }
    };

    // Back button target — ATS optimize goes back to the report; optimizer goes to input
    const backTarget = isAtsOptimizeMode && atsOptimizeResumeId
        ? `/ats-check/report/${atsOptimizeResumeId}`
        : isOptimizerMode
        ? '/resume-builder/job-optimizer/input'
        : '/resume-builder';

    return (
        <div className={isPopupLayout ? 'min-h-screen bg-black/45 flex items-center justify-center p-1 sm:p-3' : 'bg-white min-h-screen'}>
            <div className={isPopupLayout ? 'w-full max-w-[1600px] max-h-[98vh] sm:max-h-[94vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-200 flex flex-col' : ''}>
                {!isPopupLayout && <DashboardNavbar />}


                {/* Top Header */}
                <div className="border-b border-gray-200 bg-white">
                    <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-start justify-between">
                        <div className="flex items-start gap-4 flex-1 min-w-0">
                            {/* Image icon */}
                            <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center relative">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png" alt="Resume Icon" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">
                                    {isAtsOptimizeMode
                                        ? 'Choose a Template for Your ATS-Optimized Resume'
                                        : isOptimizerMode
                                        ? 'Choose a Template for Your Tailored Resume'
                                        : (isDefaultPickerMode ? 'Set Default Resume Template' : 'Pick a Resume Template')}
                                </h1>
                                <p className="text-sm text-gray-500 mt-1">
                                    {isAtsOptimizeMode
                                        ? 'Pick a template and our AI will build an ATS-optimized resume addressing your flagged issues.'
                                        : isOptimizerMode
                                        ? 'Our AI will generate your optimized resume using the template you pick below.'
                                        : (isDefaultPickerMode
                                            ? 'Choose a template and we will save it as your default immediately.'
                                            : 'Choose a template to create your next resume. You can still set any template as default.')}
                                </p>
                            </div>
                            {/* Filters moved to header */}
                            {status === 'succeeded' && templates.length > 0 && (
                                <div className="hidden sm:flex items-center gap-3 ml-4">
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
                        </div>

                        <button onClick={() => navigate(backTarget)} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                <main className="ts-main w-full px-4 sm:px-6 lg:px-8 py-3 flex-1 overflow-y-auto flex flex-col md:py-4">

                    {!isDefaultPickerMode && defaultTemplateId && (
                        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-sm font-medium text-emerald-800">
                                Prefer your saved default template? Use it instantly.
                            </p>
                            <button
                                onClick={() => {
                                    if (agentManaged?.isManagedByAgent) return;
                                    handleUseDefaultTemplateForResume();
                                }}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${agentManaged?.isManagedByAgent ? 'cursor-not-allowed bg-gray-300 text-gray-500 opacity-50' : (isCreating ? 'cursor-not-allowed bg-gray-300 text-white' : 'bg-[#10B981] hover:bg-[#059669] text-white')}`}
                            >
                                {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isCreating ? 'Starting...' : 'Use Default Template and Continue')}
                            </button>
                        </div>
                    )}

                    {/* Filters on mobile (shown below header on small screens) */}
                    {status === 'succeeded' && templates.length > 0 && (
                        <div className="flex sm:hidden justify-start gap-3 mb-4">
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
                    {isInitialPageLoading && (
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
                    {!isInitialPageLoading && status === 'succeeded' && templates.length > 0 && (
                        <div className="template-selection-layout flex-1 min-h-0">
                            {/* Left Panel - Template List */}
                            <div className="template-list-panel pr-0 md:pr-4">
                                <h2 className="text-xl font-bold text-gray-900 mb-3">Select Template</h2>
                                <div className="template-list flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                    {processedTemplates.map((template) => (
                                        <TemplateCard
                                            key={template.id}
                                            template={template}
                                            isSelected={template.id === selectedTemplateId}
                                            isDefault={template.id === defaultTemplateId}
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
                                {/* Mobile-only nav buttons — pinned below the list */}
                                <div className="flex md:hidden justify-center gap-3 pt-4 pb-2 mt-4 border-t border-gray-100">
                                    <button
                                        onClick={() => navigate(backTarget)}
                                        className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                    >
                                        {isDefaultPickerMode ? 'Close' : 'Back'}
                                    </button>
                                    {isDefaultPickerMode ? (
                                        <button
                                            onClick={() => {
                                                if (agentManaged?.isManagedByAgent) return;
                                                handleSetDefaultTemplate();
                                            }}
                                            className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${agentManaged?.isManagedByAgent
                                                ? 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400 opacity-50'
                                                : selectedTemplateId && !isSavingDefault && selectedTemplateId !== defaultTemplateId
                                                    ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                                    : selectedTemplateId && !isSavingDefault
                                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                        : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                                }`}
                                        >
                                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (selectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default'))}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => {
                                                if (agentManaged?.isManagedByAgent) return;
                                                handleContinue();
                                            }}
                                            className={`rounded-xl px-8 py-2.5 text-sm font-semibold transition-colors flex items-center gap-2 ${agentManaged?.isManagedByAgent ? 'cursor-not-allowed bg-gray-300 text-gray-500 opacity-50' : (selectedTemplateId && !isCreating && !isCheckingAtsLimit ? 'bg-[#10B981] hover:bg-[#059669] text-white' : 'cursor-not-allowed bg-gray-300 text-white')}`}
                                        >
                                            {(isCreating || isCheckingAtsLimit) && !agentManaged?.isManagedByAgent && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>}
                                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isAtsOptimizeMode ? (isCheckingAtsLimit ? 'Checking...' : 'Optimize with ATS') : isOptimizerMode ? 'Analyze & Tailor' : 'Next')}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Right Panel - Live Preview (desktop only) */}
                            <div className="preview-panel">
                                <div className="preview-container">
                                    {selectedTemplate ? (
                                        <>
                                            <div className="preview-header mb-3">
                                                <h3 className="text-lg font-semibold text-gray-900 m-0">
                                                    {selectedTemplate.template_name}:
                                                </h3>
                                                {selectedTemplate.id === defaultTemplateId && (
                                                    <p className="text-xs font-semibold text-emerald-700 mt-0.5 mb-0">
                                                        This is your current default template.
                                                    </p>
                                                )}
                                                <p className="text-sm text-gray-500 mt-0.5">
                                                    {selectedTemplate.description}
                                                </p>
                                            </div>
                                            <div className="preview-iframe-wrapper">
                                                {/* Container height is set dynamically in onLoad to match the
                                                    actual scaled content height, so templates with many sections
                                                    (e.g. professional: Summary→Skills→Experience→Projects→
                                                    Certifications→Publications) are never clipped.
                                                    overflow:hidden clips the 793px layout box to visual bounds. */}
                                                {/* Outer: visual border/shadow + page margin padding */}
                                                <div
                                                    className="shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200 overflow-hidden"
                                                    style={{ background: 'white', padding: '25px 36px 28px' }}
                                                >
                                                    {/* Inner: scale-container — ref target; clientWidth drives the scale */}
                                                    <div
                                                        style={{ position: 'relative', width: '100%', minHeight: '200px' }}
                                                        ref={(container) => {
                                                            if (!container) return;
                                                            const iframe = container.querySelector('iframe') as HTMLIFrameElement | null;
                                                            if (iframe && iframe.contentDocument?.body) {
                                                                const contentH = Math.max(iframe.contentDocument.body.scrollHeight, 1122);
                                                                const scale = container.clientWidth / 793;
                                                                iframe.style.height = `${contentH}px`;
                                                                iframe.style.transform = `scale(${scale})`;
                                                                container.style.height = `${contentH * scale}px`;
                                                            }
                                                        }}
                                                    >
                                                        <iframe
                                                            srcDoc={previewHtml}
                                                            title="Resume Preview"
                                                            sandbox="allow-same-origin allow-scripts"
                                                            scrolling="no"
                                                            style={{
                                                                position: 'absolute',
                                                                top: 0,
                                                                left: 0,
                                                                width: '793px',
                                                                height: '1122px',
                                                                border: 'none',
                                                                background: 'white',
                                                                transformOrigin: 'top left',
                                                            }}
                                                            onLoad={(e) => {
                                                                const iframe = e.target as HTMLIFrameElement;
                                                                // parentElement = inner scale-container div
                                                                const container = iframe.parentElement;
                                                                if (!container || !iframe.contentDocument?.body) return;
                                                                const contentH = Math.max(iframe.contentDocument.body.scrollHeight, 1122);
                                                                const scale = container.clientWidth / 793;
                                                                iframe.style.height = `${contentH}px`;
                                                                iframe.style.transform = `scale(${scale})`;
                                                                container.style.height = `${contentH * scale}px`;
                                                                const handleResize = () => {
                                                                    const cnt = iframe.parentElement;
                                                                    if (!cnt || !iframe.contentDocument?.body) return;
                                                                    const h = Math.max(iframe.contentDocument.body.scrollHeight, 1122);
                                                                    const s = cnt.clientWidth / 793;
                                                                    iframe.style.height = `${h}px`;
                                                                    iframe.style.transform = `scale(${s})`;
                                                                    cnt.style.height = `${h * s}px`;
                                                                };
                                                                window.addEventListener('resize', handleResize);
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="preview-placeholder">
                                            <div className="text-center text-gray-500">
                                                <svg className="mx-auto h-16 w-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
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

                    {/* Desktop-only centered nav buttons — outside the two-panel layout */}
                    {!isInitialPageLoading && status === 'succeeded' && templates.length > 0 && (
                        <div className="hidden md:flex justify-center gap-4 pt-3 pb-1 border-t border-gray-100 mt-3 flex-shrink-0">
                            <button
                                onClick={() => navigate(backTarget)}
                                className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                {isDefaultPickerMode ? 'Close' : 'Back'}
                            </button>
                            {isDefaultPickerMode ? (
                                <button
                                    onClick={() => {
                                        if (agentManaged?.isManagedByAgent) return;
                                        handleSetDefaultTemplate();
                                    }}
                                    className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${agentManaged?.isManagedByAgent
                                        ? 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400 opacity-50'
                                        : selectedTemplateId && !isSavingDefault && selectedTemplateId !== defaultTemplateId
                                            ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                            : selectedTemplateId && !isSavingDefault
                                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                        }`}
                                >
                                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (selectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default'))}
                                </button>
                            ) : (
                                <button
                                    onClick={() => {
                                        if (agentManaged?.isManagedByAgent) return;
                                        handleContinue();
                                    }}
                                    className={`rounded-xl px-8 py-2.5 text-sm font-semibold transition-colors flex items-center gap-2 ${agentManaged?.isManagedByAgent ? 'cursor-not-allowed bg-gray-300 text-gray-500 opacity-50' : (selectedTemplateId && !isCreating && !isCheckingAtsLimit ? 'bg-[#10B981] hover:bg-[#059669] text-white' : 'cursor-not-allowed bg-gray-300 text-white')}`}
                                >
                                    {(isCreating || isCheckingAtsLimit) && !agentManaged?.isManagedByAgent && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>}
                                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isAtsOptimizeMode ? (isCheckingAtsLimit ? 'Checking...' : 'Optimize with ATS') : isOptimizerMode ? 'Analyze & Tailor' : 'Continue')}
                                </button>
                            )}
                        </div>
                    )}

                    {/* Empty State */}
                    {!isInitialPageLoading && status === 'succeeded' && templates.length === 0 && (
                        <div className="rounded-lg bg-gray-100 p-12 text-center">
                            <p className="text-gray-600">No templates available</p>
                        </div>
                    )}

                </main>

                {showDefaultChoiceModal && defaultTemplateId && !isDefaultPickerMode && (
                    <div className="fixed inset-0 z-[1200] bg-black/40 backdrop-blur-[2px] flex items-center justify-center px-4">
                        <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-200 p-6">
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">Use your default template?</h2>
                            <p className="text-sm text-gray-600 mb-6">
                                You already set a default resume template. You can continue instantly with it, or choose another template for this resume.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <button
                                    onClick={() => {
                                        if (agentManaged?.isManagedByAgent) return;
                                        handleUseDefaultAndContinue();
                                    }}
                                    className={`flex-1 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${agentManaged?.isManagedByAgent ? 'cursor-not-allowed bg-gray-300 text-gray-500 opacity-50' : (isCreating ? 'cursor-not-allowed bg-gray-300 text-white' : 'bg-[#10B981] hover:bg-[#059669] text-white')}`}
                                >
                                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : (isCreating ? 'Starting...' : 'Use Default and Continue')}
                                </button>
                                <button
                                    onClick={handleChooseAnotherTemplate}
                                    className="flex-1 rounded-xl border-2 border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                                >
                                    Choose Another Template
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {toast && (
                    <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-md rounded-lg px-4 py-3 text-sm font-semibold shadow-2xl text-center ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                        {toast.message}
                    </div>
                )}

                {/* Upgrade Modal */}
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    message={upgradeModalMessage}
                    featureType="resume"
                />

                {/* Responsive Styles */}
                <style>{`
            /* Layout container - mobile: single column, scrollable */
            .template-selection-layout {
                display: flex;
                flex-direction: column;
                gap: 0;
                overflow: visible;
            }

            /* Template list panel - mobile: full width, no scroll constraint */
            .template-list-panel {
                width: 100%;
                max-height: none;
                overflow: visible;
            }

            /* Preview panel - hidden on mobile */
            .preview-panel {
                width: 100%;
                display: none;
                overflow: hidden;
            }

            .preview-container {
                display: flex;
                flex-direction: column;
            }

            .preview-header {
                flex-shrink: 0;
                margin-bottom: 12px;
            }

            .preview-iframe-wrapper {
                /* No flex:1 — sized by the dynamic container inside so its
                   height counts toward the panel's scrollHeight correctly. */
                display: flex;
                flex-direction: column;
                padding: 8px 16px 24px;
            }

            /* .preview-iframe-container and .preview-iframe are no longer used —
               the preview now uses an inline A4-proportioned div with a scale
               transform matching TemplatePreviewCard on the landing page. */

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

            /* Tablet+ — panels scroll independently.
               Key: overflow:hidden on every ANCESTOR bounds the flex layout so that
               min-height:0 on each panel gives overflow-y:auto a real scroll context. */
            @media (min-width: 768px) {
                /* Stop main from scrolling — its bounded height propagates into the
                   flex children so each panel can scroll on its own. */
                .ts-main {
                    overflow: hidden;
                }

                .template-selection-layout {
                    flex-direction: row;
                    /* align-items:stretch (default) makes both panels fill the full height
                       of this container, which itself fills main via flex-1 min-h-0 (Tailwind). */
                    align-items: stretch;
                    gap: 0;
                    overflow: hidden;
                    /* DO NOT set height:100% — flex-1 min-h-0 on the element already
                       fills main's height; height:100% would create a new percentage-
                       resolution chain that may not resolve when the parent height comes
                       from flex layout rather than an explicit value. */
                }

                .template-list-panel {
                    width: 40%;
                    /* min-height:0 allows the flex item to be SMALLER than its content,
                       which is the prerequisite for overflow-y:auto to activate scroll. */
                    min-height: 0;
                    overflow-y: auto;
                    flex-shrink: 0;
                }

                .preview-panel {
                    display: flex;
                    flex-direction: column;
                    width: 60%;
                    /* Same min-height:0 trick — panel is bounded by stretch alignment,
                       overflow-y:auto then scrolls the content that doesn't fit. */
                    min-height: 0;
                    overflow-y: auto;
                    padding: 24px 28px;
                }

                .preview-container {
                    /* No flex:1 — let content height propagate up so panel scroll
                       accounts for the full resume height. */
                    display: flex;
                    flex-direction: column;
                    overflow: visible;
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
                    padding: 28px 36px;
                }

            }

            /* Large Desktop */
            @media (min-width: 1440px) {
                .preview-panel {
                    padding: 32px 44px;
                }

            }

            /* Extra Large Desktop */
            @media (min-width: 1920px) {
                .preview-panel {
                    padding: 36px 52px;
                }

            }

            /* Hide scrollbar on template list panel */
            .template-list-panel::-webkit-scrollbar {
                width: 0px;
                background: transparent;
            }

            /* Thin visible scrollbar on preview panel so user knows it scrolls */
            .preview-panel::-webkit-scrollbar {
                width: 5px;
            }

            .preview-panel::-webkit-scrollbar-track {
                background: transparent;
            }

            .preview-panel::-webkit-scrollbar-thumb {
                background: rgba(0, 0, 0, 0.18);
                border-radius: 4px;
            }

            .preview-panel::-webkit-scrollbar-thumb:hover {
                background: rgba(0, 0, 0, 0.30);
            }

            .preview-panel {
                scrollbar-width: thin;
                scrollbar-color: rgba(0, 0, 0, 0.18) transparent;
            }
`}</style>
            </div>
        </div>
    );
};

export default TemplateSelection;
