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
} from '../../../store/slices/cover-letters/wizardSlice';
import type { AppDispatch } from '../../../store';

// Reuse the same sample data the TemplateCard uses so previews are consistent
const sampleDataByType: Record<string, Record<string, string>> = {
    'formal': {
        'full_name': 'John Anderson',
        'email': 'john.anderson@email.com',
        'phone': '(555) 123-4567',
        'address': 'Boston, MA',
        'company_name': '[Company Name]',
        'hiring_manager': 'Hiring Manager',
        'job_title': 'Senior Software Engineer',
        'opening_paragraph': 'I am writing to express my interest in the Senior Software Engineer role at your organization. With over 8 years of experience in full-stack development, cloud architecture, and agile methodologies, I bring strong expertise in building scalable applications and leading technical teams.',
        'body_paragraph_1': 'Currently, as a Lead Software Engineer at TechCorp, I architect and develop enterprise applications serving 500+ users, mentor junior developers, and have successfully delivered multiple high-impact projects that improved system performance by 40% and reduced operational costs.',
        'body_paragraph_2': 'Previously, I worked as a Software Engineer where I implemented microservices architecture, optimized database queries, and collaborated with cross-functional teams to deliver features that increased user engagement and satisfaction.',
        'closing_paragraph': 'I hold a Bachelor of Science in Computer Science and multiple certifications including AWS Solutions Architect. I would welcome the opportunity to bring my technical expertise to your team. Thank you for your time and consideration.',
    },
    'modern': {
        'full_name': 'Sarah Mitchell',
        'email': 'sarah.mitchell@email.com',
        'phone': '(555) 987-6543',
        'address': 'San Francisco, CA',
        'company_name': '[Company Name]',
        'hiring_manager': '[Hiring Manager\'s Name]',
        'job_title': 'Product Manager',
        'opening_paragraph': 'With over 6 years of experience in product strategy, user research, and cross-functional leadership—backed by an MBA from Stanford University—I am excited to apply for the Product Manager role at [Company Name].',
        'body_paragraph_1': 'At InnovateTech (Product Manager, 2021–present), I lead product initiatives for 200K+ users, increased feature adoption by 45% through data-driven decisions, and successfully launched 3 major product releases that generated $5M in annual revenue.',
        'body_paragraph_2': 'Previously, as Associate Product Manager at StartupCo, I conducted user research, defined product roadmaps, and collaborated with engineering and design teams to deliver solutions that improved customer satisfaction scores by 30%.',
        'closing_paragraph': 'My certifications including Certified Scrum Product Owner and Google Analytics further equip me to drive product success at [Company Name]. Thank you for your consideration—I look forward to speaking with you soon.',
    },
    'creative': {
        'full_name': 'Michael Chen',
        'email': 'michael.chen@email.com',
        'phone': '(555) 456-7890',
        'address': 'Seattle, WA',
        'company_name': '[Company Name]',
        'hiring_manager': 'Hiring Manager',
        'job_title': 'UX Designer',
        'opening_paragraph': 'I am writing to express my strong interest in the UX Designer position at your organization. With over 5 years of hands-on experience in user-centered design, prototyping, and design systems, I create intuitive experiences that delight users.',
        'body_paragraph_1': 'In my current role as Senior UX Designer at DesignHub, I lead design projects for web and mobile applications, conduct user research and usability testing, and have redesigned key features that increased user engagement by 50% and reduced support tickets by 35%.',
        'body_paragraph_2': 'I have successfully collaborated with product managers and engineers to deliver pixel-perfect designs, established design systems that improved team efficiency, and mentored junior designers in best practices and modern design tools.',
        'closing_paragraph': 'I hold a Bachelor of Fine Arts in Interaction Design and certifications in UX Research. I would welcome the opportunity to discuss how my design expertise aligns with your team\'s goals. Thank you for your time.',
    }
};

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

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 2600);
    };

    // Fill template HTML with sample data based on template_type
    const fillTemplateWithSampleData = (templateHtml: string, templateType: string) => {
        const sampleData = sampleDataByType[templateType] || sampleDataByType['formal'];
        let filledHtml = templateHtml;

        Object.entries(sampleData).forEach(([key, value]) => {
            const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
            filledHtml = filledHtml.replace(regex, value);
        });

        // Add date
        const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        filledHtml = filledHtml.replace(/\{\{date\}\}/g, dateStr);

        // Clean up any remaining unreplaced placeholders
        filledHtml = filledHtml.replace(/\{\{[^}]+\}\}/g, '');

        return filledHtml;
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
                const hasDefault = !!defaultTemplateId && templates.some((t) => t.id === defaultTemplateId);
                setLocalSelectedTemplateId(hasDefault ? defaultTemplateId : templates[0].id);
            }
            return;
        }

        if (selectedTemplateId) return;

        const hasDefault = !!defaultTemplateId && templates.some((t) => t.id === defaultTemplateId);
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
            dispatch(setAutoPopulatedJobDetails({ job_title, company_name, job_description }));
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
                    headers: { Authorization: `Bearer ${token}` },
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
        return () => { isMounted = false; };
    }, [location.search, getToken]);

    const handleTemplateSelect = (templateId: number) => {
        if (isDefaultPickerMode) {
            setLocalSelectedTemplateId(templateId);
            return;
        }
        dispatch(selectTemplate(templateId));
        navigate('/cover-letters/resumes');
    };

    const selectedTemplate = useMemo(() => {
        if (isDefaultPickerMode) {
            return templates.find((t) => t.id === localSelectedTemplateId) || null;
        }
        return templates.find((t) => t.id === selectedTemplateId) || null;
    }, [templates, localSelectedTemplateId, selectedTemplateId, isDefaultPickerMode]);

    const previewHtml = useMemo(() => {
        if (!selectedTemplate) return '';
        return fillTemplateWithSampleData(selectedTemplate.html_code, selectedTemplate.template_type);
    }, [selectedTemplate]);

    const persistDefaultTemplate = async () => {
        if (!localSelectedTemplateId || isSavingDefault) return;
        setIsSavingDefault(true);
        try {
            const token = await getToken();
            if (!token) { showToast('error', 'Authentication required. Please sign in again.'); return; }
            const response = await coverLettersApi.setDefaultTemplate(localSelectedTemplateId, token);
            const updatedId = response.data.data.default_clt_id ?? localSelectedTemplateId;
            setDefaultTemplateId(updatedId);
            setLocalSelectedTemplateId(updatedId);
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
        return templates.find((t) => t.id === defaultTemplateId)?.name || null;
    }, [templates, defaultTemplateId]);

    const handleSetDefaultTemplate = async () => {
        if (!localSelectedTemplateId) return;
        if (localSelectedTemplateId === defaultTemplateId) {
            showToast('success', 'This template is already your default.');
            return;
        }
        await persistDefaultTemplate();
    };

    const isInitialPageLoading = status === 'loading' || isDefaultTemplateLoading;

    // ── POPUP LAYOUT (default picker mode) ──
    if (isDefaultPickerMode) {
        return (
            <div className="min-h-screen bg-black/45 flex items-center justify-center p-4">
                <div className="w-full max-w-[1600px] max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-gray-200">

                    {/* Top Header */}
                    <div className="border-b border-gray-200 bg-white rounded-t-2xl">
                        <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-start justify-between">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center">
                                    <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png" alt="Cover Letter Icon" className="w-full h-full object-contain" />
                                </div>
                                <div>
                                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">Set Default Cover Letter Template</h1>
                                    <p className="text-sm text-gray-500 mt-1">Choose a template and we will save it as your default immediately.</p>
                                </div>
                            </div>
                            <button onClick={() => navigate('/cover-letters')} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                        {/* Loading */}
                        {isInitialPageLoading && (
                            <div className="flex items-center justify-center py-12">
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                            </div>
                        )}

                        {/* Error */}
                        {status === 'failed' && error && (
                            <div className="rounded-lg bg-red-50 p-6 text-center">
                                <p className="text-red-800 mb-4">{error}</p>
                            </div>
                        )}

                        {/* Main two-panel layout */}
                        {!isInitialPageLoading && status === 'succeeded' && templates.length > 0 && (
                            <div className="cl-template-selection-layout">
                                {/* Left Panel - Template List */}
                                <div className="cl-template-list-panel pr-4">
                                    <h2 className="text-xl font-bold text-gray-900 mb-4">Select Template</h2>
                                    <div className="flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                        {templates.map((template) => {
                                            const isSelected = template.id === localSelectedTemplateId;
                                            const isDefault = template.id === defaultTemplateId;
                                            return (
                                                <button
                                                    key={template.id}
                                                    onClick={() => setLocalSelectedTemplateId(template.id)}
                                                    className={`w-full text-left px-4 py-3 border-b border-gray-100 last:border-b-0 transition-colors ${isSelected ? 'bg-emerald-50 border-l-4 border-l-emerald-500' : 'hover:bg-gray-50'}`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="text-sm font-semibold text-gray-900 truncate">{template.name}</p>
                                                        {isDefault && <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold whitespace-nowrap">Default</span>}
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{template.description}</p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Scrollbar separator (desktop) */}
                                <div className="hidden md:flex flex-col items-center justify-center w-8 py-10 relative">
                                    <div className="w-2.5 bg-gray-400 rounded-full h-40 opacity-80"></div>
                                    <div className="absolute top-0 w-0 h-0 border-l-[6px] border-r-[6px] border-b-[8px] border-l-transparent border-r-transparent border-b-black"></div>
                                    <div className="absolute bottom-0 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-black"></div>
                                </div>

                                {/* Right Panel - Live Preview */}
                                <div className="cl-preview-panel pl-2">
                                    <div className="cl-preview-container">
                                        {selectedTemplate ? (
                                            <>
                                                <div className="mb-4">
                                                    <h3 className="text-2xl font-semibold text-gray-900 m-0">{selectedTemplate.name}:</h3>
                                                    {selectedTemplate.id === defaultTemplateId && (
                                                        <p className="text-sm font-semibold text-emerald-700 mt-1 mb-0">This is your current default template.</p>
                                                    )}
                                                    <p className="text-[15px] text-gray-500 mt-1">{selectedTemplate.description}</p>
                                                </div>
                                                <div className="cl-preview-iframe-container shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200">
                                                    <iframe
                                                        srcDoc={previewHtml}
                                                        title="Cover Letter Preview"
                                                        sandbox="allow-same-origin allow-scripts"
                                                        className="cl-preview-iframe"
                                                    />
                                                </div>
                                            </>
                                        ) : (
                                            <div className="cl-preview-placeholder">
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

                        {/* Empty */}
                        {!isInitialPageLoading && status === 'succeeded' && templates.length === 0 && (
                            <div className="rounded-lg bg-gray-100 p-12 text-center">
                                <p className="text-gray-600">No templates available</p>
                            </div>
                        )}

                        {/* Bottom Buttons */}
                        {!isInitialPageLoading && status === 'succeeded' && templates.length > 0 && (
                            <div className="flex justify-center gap-4 mt-8">
                                <button
                                    onClick={() => navigate('/cover-letters')}
                                    className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={handleSetDefaultTemplate}
                                    disabled={!localSelectedTemplateId || isSavingDefault}
                                    className={`rounded-xl border-2 px-8 py-3 text-sm font-semibold transition-colors ${localSelectedTemplateId && !isSavingDefault && localSelectedTemplateId !== defaultTemplateId
                                        ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                        : localSelectedTemplateId && !isSavingDefault
                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                            : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                        }`}
                                >
                                    {localSelectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                                </button>
                            </div>
                        )}
                    </main>

                    {toast && (
                        <div className={`fixed right-6 top-6 z-[1300] rounded-lg px-4 py-3 text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                            {toast.message}
                        </div>
                    )}

                    {/* Responsive Styles */}
                    <style>{`
                        .cl-template-selection-layout {
                            display: flex;
                            flex-direction: column;
                            gap: 24px;
                        }
                        .cl-template-list-panel {
                            width: 100%;
                            max-height: none;
                            overflow: visible;
                        }
                        .cl-preview-panel {
                            width: 100%;
                            display: none;
                        }
                        .cl-preview-container {
                            height: 100%;
                            display: flex;
                            flex-direction: column;
                        }
                        .cl-preview-iframe-container {
                            flex: 1;
                            position: relative;
                            min-height: 600px;
                            background: #fff;
                        }
                        .cl-preview-iframe {
                            position: absolute;
                            top: 0;
                            left: 0;
                            width: 100%;
                            height: 100%;
                            border: none;
                            background: white;
                        }
                        .cl-preview-placeholder {
                            flex: 1;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            min-height: 400px;
                            background: #f9fafb;
                            border: 1px solid #e5e7eb;
                            border-radius: 8px;
                        }
                        @media (min-width: 768px) {
                            .cl-template-selection-layout {
                                flex-direction: row;
                                align-items: flex-start;
                                gap: 0;
                            }
                            .cl-template-list-panel {
                                width: 40%;
                                max-height: calc(100vh - 200px);
                                overflow-y: auto;
                            }
                            .cl-preview-panel {
                                display: block;
                                width: 60%;
                                position: sticky;
                                top: 100px;
                            }
                            .cl-preview-iframe-container {
                                min-height: 500px;
                            }
                        }
                        @media (min-width: 1024px) {
                            .cl-template-list-panel {
                                width: 400px;
                                flex-shrink: 0;
                            }
                            .cl-preview-panel {
                                flex: 1;
                                padding-left: 16px;
                            }
                            .cl-preview-iframe-container {
                                min-height: 850px;
                            }
                        }
                        .cl-template-list-panel::-webkit-scrollbar {
                            width: 0px;
                            background: transparent;
                        }
                    `}</style>
                </div>
            </div>
        );
    }

    // ── FULL PAGE LAYOUT (normal wizard mode) ──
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
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#10B981] shadow-lg overflow-hidden">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104513/Adobe_Express_-_file_14_1_oxu4b3.png" alt="Choose Template" className="h-10 w-10 object-contain" />
                            </div>
                            <span className="mt-2 text-sm font-semibold text-[#10B981]">Choose Template</span>
                        </div>
                        <div className="h-0.5 w-24 bg-gray-300"></div>
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_17_1_bljfev.png" alt="Resume Selection" className="h-10 w-10 object-contain opacity-50" />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Resume Selection</span>
                        </div>
                        <div className="h-0.5 w-24 bg-gray-300"></div>
                        <div className="flex flex-col items-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 overflow-hidden">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772104479/Adobe_Express_-_file_18_1_d50nxl.png" alt="Job Description" className="h-10 w-10 object-contain opacity-50" />
                            </div>
                            <span className="mt-2 text-sm font-medium text-gray-400">Job Description</span>
                        </div>
                    </div>
                </div>

                {/* Header */}
                <div className="mb-8 text-center">
                    <h1 className="mb-2 text-5xl font-bold text-gray-900">Kickstart Your Cover Letter</h1>
                    <p className="text-lg text-gray-600">Start with a template and whip up a cover letter that opens doors.</p>
                </div>

                {existingCoverLetter && (
                    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-emerald-800">You already created a cover letter for this job.</p>
                            <p className="text-xs text-emerald-700 mt-1">
                                {existingCoverLetter.title || 'Existing Cover Letter'} {existingCoverLetter.status ? `(${existingCoverLetter.status})` : ''}
                            </p>
                        </div>
                        <button onClick={() => navigate(`/cover-letters/editor/${existingCoverLetter.id}`)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                            Open Existing Cover Letter
                        </button>
                    </div>
                )}

                {/* Loading */}
                {isInitialPageLoading && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                    </div>
                )}

                {/* Error */}
                {status === 'failed' && error && (
                    <div className="rounded-lg bg-red-50 p-4 text-center">
                        <p className="text-red-800">{error}</p>
                    </div>
                )}

                {status === 'succeeded' && defaultTemplateId && (
                    <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <p className="text-sm font-semibold text-emerald-800">Continue with default cover letter template</p>
                            <p className="text-xs text-emerald-700 mt-1">
                                {defaultTemplateName ? `Current default: ${defaultTemplateName}` : 'Use your saved default template instantly.'}
                            </p>
                        </div>
                        <button onClick={handleUseDefaultAndContinue} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors">
                            Use Default Template and Continue
                        </button>
                    </div>
                )}

                {/* Templates Grid */}
                {status === 'succeeded' && (
                    <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px', marginBottom: '32px' }} className="templates-sel-grid">
                            {templates.map((template) => (
                                <TemplateCard
                                    key={template.id}
                                    template={template}
                                    isSelected={template.id === selectedTemplateId}
                                    onUse={handleTemplateSelect}
                                />
                            ))}
                        </div>

                        <div className="flex justify-center gap-4">
                            <button onClick={() => navigate('/cover-letters')} className="rounded-xl border-2 border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50">
                                Back to cover letter
                            </button>
                            <button
                                onClick={() => selectedTemplateId && navigate('/cover-letters/resumes')}
                                disabled={!selectedTemplateId}
                                className={`rounded-xl px-8 py-3 text-sm font-semibold text-white transition-colors ${selectedTemplateId ? 'bg-[#10B981] hover:bg-panda-green' : 'cursor-not-allowed bg-gray-300'}`}
                            >
                                Next
                            </button>
                        </div>
                    </>
                )}

                {status === 'succeeded' && templates.length === 0 && (
                    <div className="rounded-lg bg-gray-100 p-12 text-center">
                        <p className="text-gray-600">No templates available</p>
                    </div>
                )}
            </main>

            <style>{`
                .templates-sel-grid { grid-template-columns: 1fr !important; }
                @media (min-width: 641px) and (max-width: 1023px) {
                    .templates-sel-grid { grid-template-columns: repeat(2, 1fr) !important; }
                }
                @media (min-width: 1024px) {
                    .templates-sel-grid { grid-template-columns: repeat(3, 1fr) !important; }
                }
            `}</style>
        </div>
    );
};
