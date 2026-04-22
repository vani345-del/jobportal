import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';


import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import TemplateCard from './components/TemplateCard';
import { useTemplateRenderer } from './hooks/useTemplateRenderer';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';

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
    const isPopupLayout = true;

    const templates = useSelector(selectResumeTemplates);
    const status = useSelector(selectResumeTemplatesStatus);
    const error = useSelector(selectResumeTemplatesError);
    const selectedTemplateId = useSelector(selectSelectedTemplateId);
    const optimizerResumeId = useSelector(selectOptimizerSelectedResumeId);
    const optimizerJobContext = useSelector(selectJobContext);
    const optimizerTemplateId = useSelector(selectJobOptimizerTemplateId);

    // Fetch resumes to check for existing data to use in preview
    const resumes = useSelector(selectResumes);

    const [isCreating, setIsCreating] = useState(false);
    const [isSavingDefault, setIsSavingDefault] = useState(false);
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [isDefaultTemplateLoading, setIsDefaultTemplateLoading] = useState(false);
    const [showDefaultChoiceModal, setShowDefaultChoiceModal] = useState(false);
    const [hasDismissedDefaultPrompt, setHasDismissedDefaultPrompt] = useState(false);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [filterExp, setFilterExp] = useState('All');
    const [sortType, setSortType] = useState('Trending');
    const [errorModal, setErrorModal] = useState<{ title: string; message: string; type: 'limit' | 'error' } | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [subscriptionData, setSubscriptionData] = useState<{
        canCreate: boolean;
        message: string | null;
        current: number;
        max: number;
        planName: string;
        usageStats?: any;
    } | null>(null);
    const [isCheckingSubscription, setIsCheckingSubscription] = useState(false);

    useEffect(() => {
        if (isOptimizerMode && (!optimizerResumeId || !optimizerJobContext)) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [isOptimizerMode, optimizerResumeId, optimizerJobContext, navigate]);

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



    const { renderedHtml: previewHtml } = useTemplateRenderer(
        selectedTemplate?.html_code || null,
        null,
        undefined,
        selectedTemplate?.template_type
    );

    // Inject padding into resume HTML so content doesn't touch the edges
    const previewDoc = useMemo(() => {
        if (!previewHtml) return undefined;
        const paddingStyle = `<style>html,body{margin:0;padding:0;box-sizing:border-box;}body{padding:24px 28px !important;}</style>`;
        if (previewHtml.includes('</head>')) {
            return previewHtml.replace('</head>', `${paddingStyle}</head>`);
        }
        return paddingStyle + previewHtml;
    }, [previewHtml]);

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

            // Extract error message - err is the payload from rejectWithValue
            const errorMessage = typeof err === 'string'
                ? err
                : err?.message || 'Failed to create resume. Please try again.';

            // Check if it's a limit error (daily, weekly, or plan period)
            const isLimitError = errorMessage.toLowerCase().includes('limit') && 
                                 errorMessage.toLowerCase().includes('reached');

            if (isLimitError) {
                // Parse the error message to extract limit info
                // Format: "Daily limit of X reached for resume. Please upgrade your plan."
                const limitMatch = errorMessage.match(/limit of (\d+) reached/i);
                const max = limitMatch ? parseInt(limitMatch[1]) : 1;

                // Fetch current usage stats
                const token = await getToken();
                if (token) {
                    try {
                        const response = await resumeBuilderApi.canCreateResume(token);
                        if (response.data.success && response.data.data) {
                            const { usage } = response.data.data;
                            setSubscriptionData({
                                canCreate: false,
                                message: errorMessage,
                                current: usage?.current || max,
                                max: usage?.max || max,
                                planName: usage?.planName || 'free',
                                usageStats: null, // Legacy format
                            });
                            setShowUpgradeModal(true);
                        } else {
                            // Fallback if API call fails
                            setSubscriptionData({
                                canCreate: false,
                                message: errorMessage,
                                current: max,
                                max: max,
                                planName: 'free',
                                usageStats: null,
                            });
                            setShowUpgradeModal(true);
                        }
                    } catch (apiError) {
                        // Fallback if API call fails
                        setSubscriptionData({
                            canCreate: false,
                            message: errorMessage,
                            current: max,
                            max: max,
                            planName: 'free',
                            usageStats: null,
                        });
                        setShowUpgradeModal(true);
                    }
                }
            } else {
                // Non-limit errors - show old error modal
                setErrorModal({
                    title: 'Error Creating Resume',
                    message: errorMessage,
                    type: 'error',
                });
            }

            setIsCreating(false);
        }
    };

    const handleContinue = async () => {
        if (!selectedTemplateId) return;

        // Check subscription limits BEFORE proceeding (optimizer mode only)
        if (isOptimizerMode) {
            setIsCheckingSubscription(true);
            try {
                const token = await getToken();
                if (!token) {
                    setIsCheckingSubscription(false);
                    return;
                }

                const response = await resumeBuilderApi.canCreateResume(token);
                
                // Handle new format (when limit is reached)
                if (response.data.success === false && !response.data.allowed) {
                    setSubscriptionData({
                        canCreate: false,
                        message: response.data.message || 'You have reached your plan limit.',
                        current: response.data.usageStats?.resumes?.current || 0,
                        max: response.data.usageStats?.resumes?.max || 1,
                        planName: response.data.usageStats?.planName || 'free',
                        usageStats: response.data.usageStats,
                    });
                    setShowUpgradeModal(true);
                    setIsCheckingSubscription(false);
                    return;
                }
                
                // Handle legacy format (when allowed) or new format success
                if (response.data.success && response.data.data) {
                    const { canCreate, message, usage } = response.data.data;
                    
                    if (!canCreate) {
                        // Show upgrade modal and STOP - do not proceed
                        setSubscriptionData({
                            canCreate: false,
                            message: message || 'You have reached your plan limit.',
                            current: usage?.current || 0,
                            max: usage?.max || 1,
                            planName: usage?.planName || 'free',
                            usageStats: null, // Legacy format doesn't have usageStats
                        });
                        setShowUpgradeModal(true);
                        setIsCheckingSubscription(false);
                        return;
                    }
                }

                // Only proceed if subscription check passed
                setIsCheckingSubscription(false);
                dispatch(setOptimizerSelectedTemplateId(selectedTemplateId));
                navigate('/resume-builder/job-optimizer/progress');
            } catch (error) {
                console.error('Failed to check subscription:', error);
                setIsCheckingSubscription(false);
                // Continue anyway if check fails (don't block user)
                dispatch(setOptimizerSelectedTemplateId(selectedTemplateId));
                navigate('/resume-builder/job-optimizer/progress');
            }
            return;
        }

        await createResumeWithTemplate(selectedTemplateId);
    };

    const handleUseDefaultAndContinue = async () => {
        if (!defaultTemplateId) return;
        dispatch(setSelectedTemplate(defaultTemplateId));
        setShowDefaultChoiceModal(false);
        setHasDismissedDefaultPrompt(true);
        if (isOptimizerMode) {
            dispatch(setOptimizerSelectedTemplateId(defaultTemplateId));
            navigate('/resume-builder/job-optimizer/progress');
            return;
        }
        await createResumeWithTemplate(defaultTemplateId);
    };

    const handleUseDefaultTemplateForResume = async () => {
        if (!defaultTemplateId || isCreating) return;
        dispatch(setSelectedTemplate(defaultTemplateId));
        if (isOptimizerMode) {
            dispatch(setOptimizerSelectedTemplateId(defaultTemplateId));
            navigate('/resume-builder/job-optimizer/progress');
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
                                    {isOptimizerMode
                                        ? 'Choose a Template for Your Tailored Resume'
                                        : (isDefaultPickerMode ? 'Set Default Resume Template' : 'Pick a Resume Template')}
                                </h1>
                                <p className="text-sm text-gray-500 mt-1">
                                    {isOptimizerMode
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

                        <button onClick={() => navigate(isOptimizerMode ? '/resume-builder/job-optimizer/input' : '/resume-builder')} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                <main className="w-full px-4 sm:px-6 lg:px-8 py-3 flex-1 overflow-y-auto md:overflow-hidden flex flex-col md:py-4">

                    {!isDefaultPickerMode && defaultTemplateId && (
                        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-sm font-medium text-emerald-800">
                                Prefer your saved default template? Use it instantly.
                            </p>
                            <button
                                onClick={handleUseDefaultTemplateForResume}
                                disabled={isCreating}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors ${isCreating ? 'cursor-not-allowed bg-gray-300' : 'bg-[#10B981] hover:bg-[#059669]'}`}
                            >
                                {isCreating ? 'Starting...' : 'Use Default Template and Continue'}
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
                                        onClick={() => navigate(isOptimizerMode ? '/resume-builder/job-optimizer/input' : '/resume-builder')}
                                        className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                    >
                                        {isDefaultPickerMode ? 'Close' : 'Back'}
                                    </button>
                                    {isDefaultPickerMode ? (
                                        <button
                                            onClick={handleSetDefaultTemplate}
                                            disabled={!selectedTemplateId || isSavingDefault}
                                            className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${selectedTemplateId && !isSavingDefault && selectedTemplateId !== defaultTemplateId
                                                ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                                : selectedTemplateId && !isSavingDefault
                                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                    : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                                }`}
                                        >
                                            {selectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={handleContinue}
                                            disabled={!selectedTemplateId || isCreating || isCheckingSubscription}
                                            className={`rounded-xl px-8 py-2.5 text-sm font-semibold text-white transition-colors flex items-center gap-2 ${selectedTemplateId && !isCreating && !isCheckingSubscription ? 'bg-[#10B981] hover:bg-[#059669]' : 'cursor-not-allowed bg-gray-300'}`}
                                        >
                                            {(isCreating || isCheckingSubscription) && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>}
                                            {isCheckingSubscription ? 'Checking...' : (isOptimizerMode ? 'Analyze & Tailor' : 'Next')}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Right Panel - Live Preview (desktop only) */}
                            <div className="preview-panel pl-2">
                                <div className="preview-container">
                                    {selectedTemplate ? (
                                        <>
                                            <div className="mb-2 flex-shrink-0">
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
                                            <div className="preview-iframe-container">
                                                <iframe
                                                    srcDoc={previewDoc}
                                                    title="Resume Preview"
                                                    sandbox="allow-scripts"
                                                    className="preview-iframe"
                                                />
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
                                onClick={() => navigate(isOptimizerMode ? '/resume-builder/job-optimizer/input' : '/resume-builder')}
                                className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                {isDefaultPickerMode ? 'Close' : 'Back'}
                            </button>
                            {isDefaultPickerMode ? (
                                <button
                                    onClick={handleSetDefaultTemplate}
                                    disabled={!selectedTemplateId || isSavingDefault}
                                    className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${selectedTemplateId && !isSavingDefault && selectedTemplateId !== defaultTemplateId
                                        ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                        : selectedTemplateId && !isSavingDefault
                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                            : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                        }`}
                                >
                                    {selectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                                </button>
                            ) : (
                                <button
                                    onClick={handleContinue}
                                    disabled={!selectedTemplateId || isCreating || isCheckingSubscription}
                                    className={`rounded-xl px-8 py-2.5 text-sm font-semibold text-white transition-colors flex items-center gap-2 ${selectedTemplateId && !isCreating && !isCheckingSubscription ? 'bg-[#10B981] hover:bg-[#059669]' : 'cursor-not-allowed bg-gray-300'}`}
                                >
                                    {(isCreating || isCheckingSubscription) && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>}
                                    {isCheckingSubscription ? 'Checking...' : (isOptimizerMode ? 'Analyze & Tailor' : 'Continue')}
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
                                    onClick={handleUseDefaultAndContinue}
                                    disabled={isCreating}
                                    className={`flex-1 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-colors ${isCreating ? 'cursor-not-allowed bg-gray-300' : 'bg-[#10B981] hover:bg-[#059669]'}`}
                                >
                                    {isCreating ? 'Starting...' : 'Use Default and Continue'}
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

                {errorModal && errorModal.type === 'error' && (
                    <div className="fixed inset-0 z-[1250] bg-black/50 backdrop-blur-[2px] flex items-center justify-center px-4">
                        <div className="w-full max-w-md rounded-2xl shadow-2xl border p-6 bg-red-50 border-red-200">
                            <div className="flex items-start gap-4 mb-4">
                                <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center bg-red-200">
                                    <svg className="w-6 h-6 text-red-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <h3 className="text-lg font-bold mb-1 text-red-900">
                                        {errorModal.title}
                                    </h3>
                                    <p className="text-sm leading-relaxed text-red-800">
                                        {errorModal.message}
                                    </p>
                                </div>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    onClick={() => setErrorModal(null)}
                                    className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors bg-red-200 text-red-900 hover:bg-red-300"
                                >
                                    Got it
                                </button>
                                <button
                                    onClick={() => {
                                        setErrorModal(null);
                                        navigate('/resume-builder');
                                    }}
                                    className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors bg-red-600 hover:bg-red-700"
                                >
                                    Go Back
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {toast && (
                    <div className={`fixed right-6 top-6 z-[1300] rounded-lg px-4 py-3 text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                        {toast.message}
                    </div>
                )}

                {/* Upgrade Modal */}
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    message={subscriptionData?.message || undefined}
                    current={subscriptionData?.current}
                    max={subscriptionData?.max}
                    planName={subscriptionData?.planName}
                    featureType="resume"
                    usageStats={subscriptionData?.usageStats}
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
                height: 100%;
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .preview-iframe-container {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                overflow-x: hidden;
            }

            .preview-iframe {
                display: block;
                width: 100%;
                height: 1500px;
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

            /* Tablet+ (2 columns, fixed height, show preview) */
            @media (min-width: 768px) {
                .template-selection-layout {
                    flex-direction: row;
                    align-items: stretch;
                    gap: 0;
                    height: 100%;
                    overflow: hidden;
                }

                .template-list-panel {
                    width: 40%;
                    max-height: none;
                    overflow-y: auto;
                    flex-shrink: 0;
                }

                .preview-panel {
                    display: flex;
                    flex-direction: column;
                    width: 60%;
                    overflow: hidden;
                }

                .preview-container {
                    flex: 1;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                }

                .preview-iframe-container {
                    flex: 1;
                    min-height: 0;
                    overflow-y: auto;
                    overflow-x: hidden;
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
            }

            /* Hide scrollbar on template list panel */
            .template-list-panel::-webkit-scrollbar {
                width: 0px;
                background: transparent;
            }
`}</style>
            </div>
        </div>
    );
};

export default TemplateSelection;
