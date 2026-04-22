import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UpgradeModal from '../../../components/modals/UpgradeModal';
import axios from 'axios';
import { TemplateCard } from './components/TemplateCard';
import { coverLettersApi } from './api/coverLettersApi';
import {
    isValidTrackedJobId,
    resolveTemplateEntryPointSource,
    shouldResetTemplateWizard,
} from './flowRouting';
import {
    fetchTemplates,
    selectTemplates,
    selectTemplatesStatus,
    selectTemplatesError,
} from '../../../store/slices/cover-letters/templatesSlice';
import {
    selectTemplate,
    selectSelectedTemplateId,
    selectAutoPopulatedJobDetails,
    setAutoPopulatedJobDetails,
    setEntryPointSource,
    setContextTrackedJobId,
    resetWizard,
} from '../../../store/slices/cover-letters/wizardSlice';
import type { AppDispatch } from '../../../store';

const sampleDataByType: Record<string, Record<string, string>> = {
    formal: {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Systems Administrator / Infrastructure',
        '{{opening_paragraph}}': 'I am writing to express my interest in the Systems Administrator / Infrastructure role at your organization. With over 8 years of experience supporting enterprise IT environments, cloud infrastructure, and Windows-based systems, I bring strong expertise in Active Directory, Windows Server administration, Microsoft 365, Azure, virtualization, and enterprise endpoint management.',
        '{{body_paragraph_1}}': 'Currently, as a Senior System Administrator at Pascua Yaqui Tribe, I support 300+ end users and manage Windows Server environments, Azure Entra ID, Intune, SCCM, and enterprise virtualization platforms. I have led infrastructure projects, improved SLA resolution times by 35%, and successfully deployed and managed hundreds of endpoints using standardized imaging and automation.',
        '{{body_paragraph_2}}': 'Previously, at the University of Cincinnati, I worked as a Cloud Operations Engineer where I strengthened Azure security posture, implemented compliance configurations, and resolved complex Windows Server, Active Directory, Exchange, and networking issues. I also have hands-on experience managing enterprise Office 365 environments and virtualization (VMware/Hyper-V).',
        '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and multiple certifications including Microsoft Azure Administrator Associate. I would welcome the opportunity to bring my infrastructure expertise to your team. Thank you for your time and consideration.',
    },
    modern: {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX 78701',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
        '{{hiring_manager}}': 'Emily Brooks',
        '{{job_title}}': 'Senior Systems Administrator',
        '{{opening_paragraph}}': 'With over 8 years of experience in enterprise IT infrastructure, cloud operations, and endpoint management-backed by a perfect 4.0 GPA in my MS in Information Technology from the University of Cincinnati-I am excited to apply for the Senior Systems Administrator role at [Company Name].',
        '{{body_paragraph_1}}': 'At Pascua Yaqui Tribe (Senior System Administrator, 10/2024-present), I deliver Level 2/3 support to 300+ users, resolve 1,200+ tickets annually via SCCM and ServiceNow (improving SLA times by 35%), and have deployed over 400 devices using MDT/SCCM and Intune.',
        '{{body_paragraph_2}}': 'Previously, as Cloud Operations Engineer at the University of Cincinnati, I enforced Azure Security Center policies (boosting security posture by 25%), mentored juniors, and maintained 90% first-call resolution for complex Windows Server and Active Directory issues.',
        '{{closing_paragraph}}': 'Certifications including Microsoft Azure Administrator Associate and VMware Certified Technical Associate further equip me to drive efficiency at [Company Name]. Thank you for your consideration-I look forward to speaking with you soon.',
    },
    creative: {
        '{{full_name}}': 'John Carter',
        '{{email}}': 'john.carter.dev@gmail.com',
        '{{phone}}': '(555) 742-1906',
        '{{address}}': 'Austin, TX',
        '{{github}}': 'www.github.com/johncarterdev',
        '{{linkedin}}': 'www.linkedin.com/in/johncarterdev',
        '{{website}}': 'www.johncarter.dev',
        '{{company_name}}': 'Northstar Systems',
        '{{hiring_manager}}': 'Hiring Manager',
        '{{job_title}}': 'Cloud Infrastructure Engineer',
        '{{opening_paragraph}}': 'I am writing to express my strong interest in a Senior Systems Administrator or Cloud Infrastructure Engineer position at your organization. With over 6 years of hands-on experience in enterprise infrastructure design, VMware vSphere management, cloud operations, and scripting automation.',
        '{{body_paragraph_1}}': 'In my current role as Senior System Administrator at Pascua Yaqui Tribe, I manage 90 Windows Servers and 35 VMware vSphere/ESXi hosts, maintaining 99.9% uptime for over 1,700 users. My PowerShell automation initiatives have reduced manual effort by 40 hours per week.',
        '{{body_paragraph_2}}': 'I have successfully overseen 180+ virtual machines, optimized data center performance by 28%, and managed 450TB of backup data using Veeam and Commvault with a 99.5% recovery success rate across hybrid cloud environments.',
        '{{closing_paragraph}}': 'I hold a Master of Science in Information Technology (GPA 4.0) and several industry certifications. I would welcome the opportunity to discuss how my background aligns with your team\'s goals. Thank you for your time.',
    },
};

const fillTemplateWithCardPreviewContent = (htmlCode: string, templateType: string, isMobile: boolean): string => {
    const sampleData = sampleDataByType[templateType] || sampleDataByType.formal;
    let filledHtml = htmlCode;

    Object.entries(sampleData).forEach(([placeholder, value]) => {
        filledHtml = filledHtml.replace(new RegExp(placeholder, 'g'), value);
    });

    const fontSize = isMobile ? '14px' : '15px';
    const padding = isMobile ? '18px' : '20px';
    const previewStyles = `
        <style>
            * { box-sizing: border-box !important; max-width: 100% !important; }
            html, body {
                margin: 0 !important; padding: 0 !important;
                width: 100% !important; min-height: 100% !important;
                overflow: auto !important; background: #fff !important;
            }
            body {
                padding: ${padding} !important;
                font-size: ${fontSize} !important;
                line-height: 1.7 !important;
                color: #000 !important;
                word-break: break-word !important;
                display: block !important;
            }
            div, section, article, main, header, footer {
                width: 100% !important; max-width: 100% !important;
            }
            .container, .wrapper, .letter-body, .letter-container,
            .content, .inner, .page, .document, .letter {
                width: 100% !important; max-width: 100% !important;
                padding-left: 0 !important; padding-right: 0 !important;
                margin-left: 0 !important; margin-right: 0 !important;
            }
            .header { margin-bottom: 28px !important; }
            p { margin-bottom: 18px !important; font-size: ${fontSize} !important; }
            .content p { margin-bottom: 18px !important; font-size: ${fontSize} !important; }
            .signature { margin-top: 28px !important; }
            .date { margin: 20px 0 !important; font-size: ${fontSize} !important; }
            .recipient { margin-bottom: 20px !important; font-size: ${fontSize} !important; }
            h1 { margin-bottom: 10px !important; font-size: 24px !important; }
            h2 { margin-bottom: 10px !important; font-size: 20px !important; }
            .contact-info { font-size: 14px !important; }
        </style>
    `;

    if (filledHtml.includes('</head>')) {
        filledHtml = filledHtml.replace('</head>', previewStyles + '</head>');
    } else {
        filledHtml = previewStyles + filledHtml;
    }

    filledHtml = filledHtml.replace(/border:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'border: none');
    filledHtml = filledHtml.replace(/background:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'background: none');
    filledHtml = filledHtml.replace(/color:.*?(blue|red|#0000ff|#ff0000|#10B981|#059669)/gi, 'color: #333');

    return filledHtml;
};

const shortenDescription = (text: string, maxLength = 90): string => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}...`;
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
    const existingAutoPopulatedJobDetails = useSelector(selectAutoPopulatedJobDetails);
    const searchParams = new URLSearchParams(location.search);
    const isDefaultPickerMode = searchParams.get('mode') === 'default';
    const isContextPopupMode = !isDefaultPickerMode && (
        !!searchParams.get('trackedJobId') ||
        !!searchParams.get('jobTitle') ||
        !!searchParams.get('companyName')
    );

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
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [usageStats, setUsageStats] = useState<any>(null);
    const [isCheckingSubscription, setIsCheckingSubscription] = useState(false);

    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 2600);
    };

    useEffect(() => {
        window.scrollTo(0, 0);

        const loadTemplatesAndDefault = async () => {
            const token = await getToken();
            if (!token) return;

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
        };

        loadTemplatesAndDefault();
    }, [dispatch, getToken]);

    useEffect(() => {
        if (templates.length === 0) return;

        if (isDefaultPickerMode) {
            if (!localSelectedTemplateId) {
                const hasDefault = !!defaultTemplateId && templates.some((template) => template.id === defaultTemplateId);
                setLocalSelectedTemplateId(hasDefault ? defaultTemplateId : templates[0].id);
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
        const source = params.get('source');
        const trackedIdParam = params.get('trackedJobId');
        const trackedJobId = trackedIdParam ? Number(trackedIdParam) : null;
        const hasValidTrackedJobId = isValidTrackedJobId(trackedJobId);

        if (hasValidTrackedJobId) {
            dispatch(setContextTrackedJobId(trackedJobId));
        }

        const job_title = params.get('jobTitle') || '';
        const company_name = params.get('companyName') || '';
        const job_description = params.get('jobDescription') || '';

        const hasPrefilledJobDetails = Boolean(job_title || company_name || job_description);
        const resolvedSource = resolveTemplateEntryPointSource({
            sourceParam: source,
            trackedJobId,
            hasPrefilledJobDetails,
        });

        if (resolvedSource) {
            dispatch(setEntryPointSource(resolvedSource));
        }

        if (hasPrefilledJobDetails) {
            const mergedJobDetails = {
                job_title: job_title || existingAutoPopulatedJobDetails?.job_title || '',
                company_name: company_name || existingAutoPopulatedJobDetails?.company_name || '',
                job_description: job_description || existingAutoPopulatedJobDetails?.job_description || '',
            };

            dispatch(setAutoPopulatedJobDetails({
                job_title: mergedJobDetails.job_title,
                company_name: mergedJobDetails.company_name,
                job_description: mergedJobDetails.job_description,
            }));
        } else if (shouldResetTemplateWizard({
            sourceParam: source,
            trackedJobId,
            hasPrefilledJobDetails,
        })) {
            dispatch(resetWizard());
        }
        // We intentionally avoid adding existingAutoPopulatedJobDetails to deps,
        // so this runs only on URL changes and does not loop on state writes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

    const selectedTemplateForDefaultPicker = useMemo(() => {
        if (!isDefaultPickerMode) return null;
        return templates.find((template) => template.id === localSelectedTemplateId) || null;
    }, [templates, localSelectedTemplateId, isDefaultPickerMode]);

    const selectedTemplateForContextPicker = useMemo(() => {
        if (!isContextPopupMode) return null;
        const selectedId = selectedTemplateId || defaultTemplateId || templates[0]?.id;
        if (!selectedId) return null;
        return templates.find((template) => template.id === selectedId) || null;
    }, [templates, selectedTemplateId, defaultTemplateId, isContextPopupMode]);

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

    const handleTemplateSelect = async (templateId: number) => {
        setIsCheckingSubscription(true);
        
        try {
            const token = await getToken();
            if (!token) {
                showToast('error', 'Authentication required. Please sign in again.');
                setIsCheckingSubscription(false);
                return;
            }

            // Check subscription before proceeding
            const response = await coverLettersApi.canCreateCoverLetter(token);
            
            if (!response.data.allowed) {
                // Show upgrade modal with usage stats
                setUsageStats(response.data.usageStats || null);
                setShowUpgradeModal(true);
                setIsCheckingSubscription(false);
                return;
            }

            // Subscription check passed, proceed with template selection
            dispatch(selectTemplate(templateId));
            navigate('/cover-letters/resumes');
        } catch (error: any) {
            console.error('Subscription check error:', error);
            
            // Check if it's a limit error (402 Payment Required)
            if (error.response?.status === 402 || error.response?.data?.usageStats) {
                setUsageStats(error.response?.data?.usageStats || null);
                setShowUpgradeModal(true);
            } else {
                showToast('error', 'Failed to check subscription. Please try again.');
            }
        } finally {
            setIsCheckingSubscription(false);
        }
    };

    const handleUseDefaultAndContinue = async () => {
        if (!defaultTemplateId) return;
        await handleTemplateSelect(defaultTemplateId);
    };

    const defaultTemplateName = useMemo(() => {
        if (!defaultTemplateId) return null;
        return templates.find((template) => template.id === defaultTemplateId)?.name || null;
    }, [templates, defaultTemplateId]);

    const isInitialPageLoading = status === 'loading' || (isDefaultPickerMode && isDefaultTemplateLoading);

    if (isDefaultPickerMode) {
        return (
            <div className="min-h-screen bg-black/45 flex items-center justify-center p-1 sm:p-3">
                <div className="w-full max-w-[1600px] max-h-[98vh] sm:max-h-[94vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-200 flex flex-col">
                    <div className="border-b border-gray-200 bg-white">
                        <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-start justify-between">
                            <div className="flex items-start gap-4 flex-1 min-w-0">
                                <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center relative">
                                    <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png" alt="Cover Letter Icon" className="w-full h-full object-contain" />
                                </div>
                                <div>
                                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">Set Default Cover Letter Template</h1>
                                    <p className="text-sm text-gray-500 mt-1">
                                        Choose one template to become your default for one-click cover letter generation.
                                    </p>
                                </div>
                            </div>

                            <button onClick={() => navigate(-1)} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <main className="w-full px-4 sm:px-6 lg:px-8 py-3 flex-1 overflow-y-auto md:overflow-hidden flex flex-col md:py-4">
                        {isInitialPageLoading && (
                            <div className="flex items-center justify-center py-12">
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                            </div>
                        )}

                        {status === 'failed' && error && (
                            <div className="rounded-lg bg-red-50 p-6 text-center">
                                <p className="text-red-800">{error}</p>
                            </div>
                        )}

                        {!isInitialPageLoading && status === 'succeeded' && (
                            <div className="template-selection-layout flex-1 min-h-0">
                                <div className="template-list-panel pr-0 md:pr-4">
                                    <h2 className="text-xl font-bold text-gray-900 mb-3">Templates</h2>
                                    <div className="template-list flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                        {templates.map((template) => {
                                            const isSelected = template.id === localSelectedTemplateId;
                                            const isDefault = template.id === defaultTemplateId;

                                            return (
                                                <button
                                                    key={template.id}
                                                    onClick={() => setLocalSelectedTemplateId(template.id)}
                                                    className={`text-left p-4 transition-all w-full border-b border-gray-200 last:border-b-0 ${isSelected
                                                        ? 'border-2 border-[#10B981] rounded-md shadow-sm relative z-10 bg-emerald-50/20'
                                                        : 'border-x-0 border-t-0 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                        <h3 className={`text-[18px] font-bold m-0 ${isSelected ? 'text-[#10B981]' : 'text-gray-900'}`}>
                                                            {template.name}
                                                        </h3>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-700">
                                                            {(template.template_type || 'STANDARD').toUpperCase()}
                                                        </span>
                                                        {isDefault && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-teal-100 text-teal-700">
                                                                DEFAULT
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className={`text-[14px] leading-relaxed mb-0 ${isSelected ? 'text-[#047857]' : 'text-gray-500'}`}>
                                                        {shortenDescription(template.description)}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="flex md:hidden justify-center gap-3 pt-4 pb-2 mt-4 border-t border-gray-100">
                                        <button
                                            onClick={() => navigate(-1)}
                                            className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                        >
                                            Close
                                        </button>
                                        <button
                                            onClick={persistDefaultTemplate}
                                            disabled={!localSelectedTemplateId || isSavingDefault}
                                            className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${localSelectedTemplateId && !isSavingDefault && localSelectedTemplateId !== defaultTemplateId
                                                ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                                : localSelectedTemplateId && !isSavingDefault
                                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                    : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                                }`}
                                        >
                                            {localSelectedTemplateId === defaultTemplateId ? 'Default Template' : (isSavingDefault ? 'Setting Default...' : 'Set as Default')}
                                        </button>
                                    </div>
                                </div>

                                <div className="preview-panel pl-2">
                                    <div className="preview-container">
                                        {selectedTemplateForDefaultPicker ? (
                                            <>
                                                <div className="mb-2">
                                                    <h3 className="text-lg font-semibold text-gray-900 m-0">
                                                        {selectedTemplateForDefaultPicker.name}
                                                    </h3>
                                                    {selectedTemplateForDefaultPicker.id === defaultTemplateId && (
                                                        <p className="text-xs font-semibold text-emerald-700 mt-0.5 mb-0">
                                                            This is your current default template.
                                                        </p>
                                                    )}
                                                    <p className="text-sm text-gray-500 mt-0.5">
                                                        {selectedTemplateForDefaultPicker.description}
                                                    </p>
                                                </div>
                                                <div className="preview-iframe-container shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200">
                                                    <iframe
                                                        srcDoc={fillTemplateWithCardPreviewContent(
                                                            selectedTemplateForDefaultPicker.html_code,
                                                            selectedTemplateForDefaultPicker.template_type,
                                                            false
                                                        )}
                                                        title="Cover Letter Preview"
                                                        sandbox="allow-same-origin allow-scripts"
                                                        className="preview-iframe"
                                                    />
                                                </div>
                                            </>
                                        ) : (
                                            <div className="preview-placeholder">
                                                <div className="text-center text-gray-500">
                                                    <p className="text-lg font-medium">Select a template</p>
                                                    <p className="text-sm">Click on a template to see a preview</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {!isInitialPageLoading && status === 'succeeded' && (
                            <div className="hidden md:flex justify-center gap-4 pt-3 pb-1 border-t border-gray-100 mt-3 shrink-0">
                                <button
                                    onClick={() => navigate(-1)}
                                    className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={persistDefaultTemplate}
                                    disabled={!localSelectedTemplateId || isSavingDefault}
                                    className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${localSelectedTemplateId && !isSavingDefault && localSelectedTemplateId !== defaultTemplateId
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
                        <div className={`fixed right-6 top-6 z-1300 rounded-lg px-4 py-3 text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                            {toast.message}
                        </div>
                    )}

                    <style>{`
                        .template-selection-layout {
                            display: flex;
                            flex-direction: column;
                            gap: 0;
                            overflow: visible;
                        }

                        .template-list-panel {
                            width: 100%;
                            max-height: none;
                            overflow: visible;
                        }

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
                            position: relative;
                            background: #fff;
                            overflow: hidden;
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
                        }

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

                        .template-list-panel::-webkit-scrollbar {
                            width: 0;
                            background: transparent;
                        }
                    `}</style>

                    {showUpgradeModal && (
                        <UpgradeModal
                            isOpen={showUpgradeModal}
                            onClose={() => setShowUpgradeModal(false)}
                            usageStats={usageStats}
                            featureType="cover_letter"
                        />
                    )}
                </div>
            </div>
        );
    }

    if (isContextPopupMode) {
        return (
            <div className="min-h-screen bg-black/45 flex items-center justify-center p-1 sm:p-3">
                <div className="w-full max-w-[1600px] max-h-[98vh] sm:max-h-[94vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-200 flex flex-col">
                    <div className="border-b border-gray-200 bg-white">
                        <div className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-start justify-between">
                            <div className="flex items-start gap-4 flex-1 min-w-0">
                                <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center relative">
                                    <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1772427712/resume_14678722_1_tuv7qa.png" alt="Cover Letter Icon" className="w-full h-full object-contain" />
                                </div>
                                <div>
                                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 m-0">Choose a Cover Letter Template</h1>
                                    <p className="text-sm text-gray-500 mt-1">
                                        Select a template to create your professional cover letter.
                                    </p>
                                </div>
                            </div>

                            <button onClick={() => navigate(-1)} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <main className="w-full px-4 sm:px-6 lg:px-8 py-3 flex-1 overflow-y-auto md:overflow-hidden flex flex-col md:py-4">
                        {isInitialPageLoading && (
                            <div className="flex items-center justify-center py-12">
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                            </div>
                        )}

                        {status === 'failed' && error && (
                            <div className="rounded-lg bg-red-50 p-4 text-center">
                                <p className="text-red-800">{error}</p>
                            </div>
                        )}

                        {!isInitialPageLoading && status === 'succeeded' && (
                            <div className="template-selection-layout flex-1 min-h-0">
                                <div className="template-list-panel pr-0 md:pr-4">
                                    {existingCoverLetter && (
                                        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 flex flex-col gap-2">
                                            <div>
                                                <p className="text-sm font-semibold text-emerald-800">You already created a cover letter for this job.</p>
                                                <p className="text-xs text-emerald-700 mt-1">
                                                    {existingCoverLetter.title || 'Existing Cover Letter'} {existingCoverLetter.status ? `(${existingCoverLetter.status})` : ''}
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => navigate(`/cover-letters/editor/${existingCoverLetter.id}`)}
                                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                                            >
                                                Open Existing Cover Letter
                                            </button>
                                        </div>
                                    )}

                                    {defaultTemplateId && (
                                        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 flex flex-col gap-2">
                                            <div>
                                                <p className="text-sm font-semibold text-emerald-800">Continue with default cover letter template</p>
                                                <p className="text-xs text-emerald-700 mt-1">
                                                    {defaultTemplateName ? `Current default: ${defaultTemplateName}` : 'Use your saved default template instantly.'}
                                                </p>
                                            </div>
                                            <button
                                                onClick={handleUseDefaultAndContinue}
                                                className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                                            >
                                                Use Default Template and Continue
                                            </button>
                                        </div>
                                    )}

                                    <h2 className="text-xl font-bold text-gray-900 mb-3">Templates</h2>
                                    <div className="template-list flex flex-col gap-0 border border-gray-200 rounded-md overflow-hidden bg-white">
                                        {templates.map((template) => {
                                            const isSelected = template.id === selectedTemplateForContextPicker?.id;
                                            const isDefault = template.id === defaultTemplateId;

                                            return (
                                                <button
                                                    key={template.id}
                                                    onClick={() => dispatch(selectTemplate(template.id))}
                                                    className={`text-left p-4 transition-all w-full border-b border-gray-200 last:border-b-0 ${isSelected
                                                        ? 'border-2 border-[#10B981] rounded-md shadow-sm relative z-10 bg-emerald-50/20'
                                                        : 'border-x-0 border-t-0 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                                                        <h3 className={`text-[18px] font-bold m-0 ${isSelected ? 'text-[#10B981]' : 'text-gray-900'}`}>
                                                            {template.name}
                                                        </h3>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-700">
                                                            {(template.template_type || 'STANDARD').toUpperCase()}
                                                        </span>
                                                        {isDefault && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-teal-100 text-teal-700">
                                                                DEFAULT
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className={`text-[14px] leading-relaxed mb-0 ${isSelected ? 'text-[#047857]' : 'text-gray-500'}`}>
                                                        {shortenDescription(template.description)}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="flex md:hidden justify-center gap-3 pt-4 pb-2 mt-4 border-t border-gray-100">
                                        <button
                                            onClick={() => navigate(-1)}
                                            className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                        >
                                            Close
                                        </button>
                                        <button
                                            onClick={() => selectedTemplateForContextPicker && handleTemplateSelect(selectedTemplateForContextPicker.id)}
                                            disabled={!selectedTemplateForContextPicker || isCheckingSubscription}
                                            className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${selectedTemplateForContextPicker && !isCheckingSubscription
                                                ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                                : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                                }`}
                                        >
                                            {isCheckingSubscription ? 'Checking...' : 'Continue'}
                                        </button>
                                    </div>
                                </div>

                                <div className="preview-panel pl-2">
                                    <div className="preview-container">
                                        {selectedTemplateForContextPicker ? (
                                            <>
                                                <div className="preview-iframe-container shadow-[0_0_15px_rgba(0,0,0,0.1)] rounded-sm border border-gray-200">
                                                    <iframe
                                                        srcDoc={fillTemplateWithCardPreviewContent(
                                                            selectedTemplateForContextPicker.html_code,
                                                            selectedTemplateForContextPicker.template_type,
                                                            false
                                                        )}
                                                        title="Cover Letter Preview"
                                                        sandbox="allow-same-origin allow-scripts"
                                                        className="preview-iframe"
                                                    />
                                                </div>
                                            </>
                                        ) : (
                                            <div className="preview-placeholder">
                                                <div className="text-center text-gray-500">
                                                    <p className="text-lg font-medium">Select a template</p>
                                                    <p className="text-sm">Click on a template to see a preview</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {status === 'succeeded' && templates.length === 0 && (
                            <div className="rounded-lg bg-gray-100 p-12 text-center">
                                <p className="text-gray-600">No templates available</p>
                            </div>
                        )}

                        {!isInitialPageLoading && status === 'succeeded' && (
                            <div className="hidden md:flex justify-center gap-4 pt-3 pb-1 border-t border-gray-100 mt-3 shrink-0">
                                <button
                                    onClick={() => navigate(-1)}
                                    className="rounded-xl border-2 border-gray-300 bg-white px-8 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={() => selectedTemplateForContextPicker && handleTemplateSelect(selectedTemplateForContextPicker.id)}
                                    disabled={!selectedTemplateForContextPicker || isCheckingSubscription}
                                    className={`rounded-xl border-2 px-8 py-2.5 text-sm font-semibold transition-colors ${selectedTemplateForContextPicker && !isCheckingSubscription
                                        ? 'border-emerald-500 bg-white text-emerald-700 hover:bg-emerald-50'
                                        : 'cursor-not-allowed border-gray-300 bg-gray-100 text-gray-400'
                                        }`}
                                >
                                    {isCheckingSubscription ? 'Checking...' : 'Continue'}
                                </button>
                            </div>
                        )}
                    </main>

                    {toast && (
                        <div className={`fixed right-6 top-6 z-1300 rounded-lg px-4 py-3 text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                            {toast.message}
                        </div>
                    )}

                    <style>{`
                        .template-selection-layout {
                            display: flex;
                            flex-direction: column;
                            gap: 0;
                            overflow: visible;
                        }

                        .template-list-panel {
                            width: 100%;
                            max-height: none;
                            overflow: visible;
                        }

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
                            position: relative;
                            background: #fff;
                            overflow: hidden;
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
                        }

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

                        .template-list-panel::-webkit-scrollbar {
                            width: 0;
                            background: transparent;
                        }
                    `}</style>

                    {showUpgradeModal && (
                        <UpgradeModal
                            isOpen={showUpgradeModal}
                            onClose={() => setShowUpgradeModal(false)}
                            usageStats={usageStats}
                            featureType="cover_letter"
                        />
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />
            <main className="max-w-360 xl:max-w-400 2xl:max-w-480 mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
                {toast && (
                    <div className={`mb-6 rounded-lg px-4 py-3 text-sm font-semibold ${toast.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                        {toast.message}
                    </div>
                )}

                {showUpgradeModal && (
                    <UpgradeModal
                        isOpen={showUpgradeModal}
                        onClose={() => setShowUpgradeModal(false)}
                        usageStats={usageStats}
                        featureType="cover_letter"
                    />
                )}

                <div className="mb-8 text-center">
                    <h1 className="mb-2 text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900">Kickstart Your Cover Letter</h1>
                    <p className="text-sm sm:text-lg text-gray-600">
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

                {isInitialPageLoading && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#10B981] border-t-transparent"></div>
                    </div>
                )}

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
                        <button
                            onClick={handleUseDefaultAndContinue}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                            Use Default Template and Continue
                        </button>
                    </div>
                )}

                {status === 'succeeded' && (
                    <section style={{ marginBottom: '64px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                            <div>
                                <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#111827', margin: 0 }}>Choose a Template</h2>
                                <p style={{ color: '#6B7280', fontSize: '14px', marginTop: '4px' }}>Select a professional layout for your cover letter</p>
                            </div>
                        </div>

                        <div className="templates-grid" style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                            gap: '24px',
                        }}>
                            {templates.map((template, idx) => (
                                <TemplateCard
                                    key={template.id}
                                    template={template}
                                    isSelected={selectedTemplateId === template.id}
                                    initialExpanded={idx === 0}
                                    onUse={handleTemplateSelect}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {status === 'succeeded' && templates.length === 0 && (
                    <div className="rounded-lg bg-gray-100 p-12 text-center">
                        <p className="text-gray-600">No templates available</p>
                    </div>
                )}
            </main>

            <style>{`
                .templates-grid {
                    grid-template-columns: 1fr !important;
                    gap: 10px !important;
                }

                @media (min-width: 641px) and (max-width: 1023px) {
                    .templates-grid {
                        grid-template-columns: repeat(2, 1fr) !important;
                        gap: 20px !important;
                    }
                }

                @media (min-width: 768px) {
                    .templates-grid {
                        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)) !important;
                        gap: 24px !important;
                    }
                }

                @media (min-width: 1024px) {
                    .templates-grid {
                        grid-template-columns: repeat(3, 1fr) !important;
                    }
                }
            `}</style>
        </div>
    );
};
