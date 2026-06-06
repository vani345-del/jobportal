import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import type { AppDispatch, RootState } from '../../../../store';
import {
    fetchOptimizerResumes,
    setSelectedResumeId,
    selectUserResumes,
    selectIsLoadingResumes,
    selectOptimizerResumesError,
    selectSelectedResumeId,
    selectJobContext,
} from '../../../../store/slices/resume-builder/jobOptimizerSlice';
import { resumeBuilderApi, type Resume } from '../api/resumeBuilderApi';
import PreviewPanel from '../components/PreviewPanel';
import type { ResumeContent } from '../types';

/**
 * ResumeSelector component for the Job Optimizer flow.
 * 
 * Allows users to select an existing resume as the base for AI optimization.
 * Displays a dropdown of user's resumes and shows a preview of the selected resume.
 * 
 * Features:
 * - Fetches user's resumes on mount
 * - Dropdown with resume headline and date
 * - Live preview of selected resume
 * - Empty state handling for users with no resumes
 * - "Choose Template" button to proceed to next step
 * 
 * Requirements: 3.1, 3.2, 3.5, 4.1, 12.1
 */
const ResumeSelector: React.FC = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const { getToken } = useAuth();

    // Redux state
    const resumes = useSelector(selectUserResumes);
    const isLoading = useSelector(selectIsLoadingResumes);
    const error = useSelector(selectOptimizerResumesError);
    const selectedResumeId = useSelector(selectSelectedResumeId);
    const jobContext = useSelector(selectJobContext);
    const agentManaged = useSelector((state: RootState) => state.agentManaged);

    // Local state for preview
    const [previewResume, setPreviewResume] = useState<Resume | null>(null);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const parseSkillsCategoryOrder = (value: unknown): string[] | undefined => {
        if (!value) return undefined;
        const extractCats = (arr: any[]): string[] =>
            arr.map((item) => {
                if (typeof item === 'string') return item.trim();
                if (item && typeof item === 'object' && 'cat' in item) return String((item as any).cat).trim();
                return '';
            }).filter(Boolean);
        if (Array.isArray(value)) {
            const cleaned = extractCats(value);
            return cleaned.length > 0 ? cleaned : undefined;
        }
        if (typeof value === 'string') {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed)) {
                    const cleaned = extractCats(parsed);
                    return cleaned.length > 0 ? cleaned : undefined;
                }
            } catch {
                return undefined;
            }
        }
        return undefined;
    };

    // Navigation guard: Redirect if no job context
    useEffect(() => {
        if (!jobContext) {
            navigate('/resume-builder/job-optimizer/input');
        }
    }, [jobContext, navigate]);

    // Fetch user's resumes on mount
    useEffect(() => {
        const loadResumes = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchOptimizerResumes(token));
            }
        };
        loadResumes();
    }, [dispatch, getToken]);

    // Fetch resume content when selection changes
    useEffect(() => {
        if (selectedResumeId) {
            fetchResumePreview(selectedResumeId);
        } else {
            setPreviewResume(null);
        }
    }, [selectedResumeId]);

    /**
     * Fetch the full resume content for preview
     */
    const fetchResumePreview = async (resumeId: number) => {
        setIsLoadingPreview(true);
        setPreviewError(null);
        try {
            const token = await getToken();
            if (token) {
                const response = await resumeBuilderApi.fetchResume(resumeId, token);
                setPreviewResume(response.data.data);
            }
        } catch (err: any) {
            setPreviewError(err.response?.data?.message || 'Failed to load resume preview');
            setPreviewResume(null);
        } finally {
            setIsLoadingPreview(false);
        }
    };

    /**
     * Handle resume selection from dropdown
     */
    const handleResumeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        const resumeId = parseInt(event.target.value);
        dispatch(setSelectedResumeId(resumeId));
    };

    /**
     * Handle "Choose Template" button click
     */
    const handleChooseTemplate = () => {
        if (!selectedResumeId) return;
        navigate('/resume-builder/job-optimizer/select-template');
    };

    /**
     * Handle "Create Resume" link click
     */
    const handleCreateResume = () => {
        navigate('/resume-builder/templates');
    };

    /**
     * Convert Resume to ResumeContent for PreviewPanel
     */
    const getResumeContent = (): ResumeContent | null => {
        if (!previewResume) return null;

        // Personal info comes from the user entity
        const personalInfo = previewResume.user || {};

        return {
            personal_info: {
                first_name: personalInfo.first_name || '',
                last_name: personalInfo.last_name || '',
                headline: previewResume.headline || '',
                phone: personalInfo.phone || '',
                email: personalInfo.email || '',
                linkedin: personalInfo.linkedin || '',
                github: personalInfo.github || '',
                website: personalInfo.website || '',
                address: personalInfo.address || '',
            },
            summary: previewResume.about || '',
            experiences: previewResume.experiences || [],
            educations: previewResume.educations || [],
            skills: previewResume.profile_skills?.map((s: any) => s.skill_name || s.name || '') || [],
            skills_category_order: parseSkillsCategoryOrder((previewResume as any).skills_category_order),
            projects: previewResume.projects || [],
            certifications: previewResume.certifications || [],
            publications: (previewResume as any).publications?.map((pub: any) => ({
                id: pub.id,
                title: pub.title || '',
                publisher: pub.publisher || pub.journal || '',
                publication_date: pub.publication_date || pub.issue_date || '',
                url: pub.url || '',
                description: pub.description || pub.abstract || '',
            })) || [],
        };
    };

    /**
     * Format date for display
     */
    const formatDate = (dateString: string): string => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Select Your Resume
                    </h1>
                    <p className="text-gray-600">
                        Choose an existing resume as the base for AI optimization
                    </p>
                </div>

                {/* Error Alert */}
                {error && (
                    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
                        <div className="flex items-start">
                            <svg
                                className="w-5 h-5 text-red-600 mt-0.5 mr-3 flex-shrink-0"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <p className="text-sm text-red-800">{error}</p>
                        </div>
                    </div>
                )}

                {/* Loading State */}
                {isLoading && (
                    <div className="flex justify-center items-center py-16">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
                    </div>
                )}

                {/* Empty State */}
                {!isLoading && resumes.length === 0 && (
                    <div className="bg-white rounded-lg shadow-md p-12 text-center">
                        <svg
                            className="w-16 h-16 text-gray-400 mx-auto mb-4"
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
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">
                            No Resumes Found
                        </h3>
                        <p className="text-gray-600 mb-6">
                            You need to create a resume first before using the Job Optimizer.
                        </p>
                        <button
                            onClick={() => {
                                if (agentManaged?.isManagedByAgent) return;
                                handleCreateResume();
                            }}
                            className={`px-6 py-3 rounded-lg transition-colors font-medium ${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-50' : 'bg-green-600 text-white hover:bg-green-700'}`}
                        >
                            {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Create Resume'}
                        </button>
                    </div>
                )}

                {/* Main Content */}
                {!isLoading && resumes.length > 0 && (
                    <div className="flex gap-6">
                        {/* Left Panel - Resume Selection */}
                        <div className="w-96 flex-shrink-0">
                            <div className="bg-white rounded-lg shadow-md p-6">
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                                    Your Resumes
                                </h2>

                                {/* Resume Dropdown */}
                                <div className="mb-6">
                                    <label
                                        htmlFor="resume-select"
                                        className="block text-sm font-medium text-gray-700 mb-2"
                                    >
                                        Select Resume
                                    </label>
                                    <select
                                        id="resume-select"
                                        value={selectedResumeId || ''}
                                        onChange={handleResumeChange}
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                    >
                                        <option value="">Choose a resume...</option>
                                        {resumes.map((resume) => (
                                            <option key={resume.id} value={resume.id}>
                                                {resume.file_name || resume.headline || 'Untitled Resume'} - Updated {formatDate(resume.updated_on)}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Resume Info */}
                                {selectedResumeId && (
                                    <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                                        <h3 className="text-sm font-medium text-gray-700 mb-3">
                                            Resume Details
                                        </h3>
                                        {resumes
                                            .filter((r) => r.id === selectedResumeId)
                                            .map((resume) => (
                                                <div key={resume.id} className="space-y-2 text-sm">
                                                    <div className="flex justify-between">
                                                        <span className="text-gray-600">Template:</span>
                                                        <span className="font-medium text-gray-900">
                                                            {resume.template_name}
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span className="text-gray-600">Completeness:</span>
                                                        <span className="font-medium text-gray-900">
                                                            {resume.completeness_percent}%
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <span className="text-gray-600">Created:</span>
                                                        <span className="font-medium text-gray-900">
                                                            {formatDate(resume.created_on)}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                )}

                                {/* Choose Template Button */}
                                <button
                                    onClick={() => {
                                        if (agentManaged?.isManagedByAgent) return;
                                        handleChooseTemplate();
                                    }}
                                    disabled={!selectedResumeId}
                                    className={`w-full py-3 rounded-lg font-medium transition-all ${agentManaged?.isManagedByAgent ? 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-50' : (selectedResumeId
                                        ? 'bg-green-600 text-white hover:bg-green-700 shadow-md hover:shadow-lg'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed')
                                        }`}
                                >
                                    {agentManaged?.isManagedByAgent ? 'Handled by Agent' : 'Choose Template'}
                                </button>
                            </div>
                        </div>

                        {/* Right Panel - Preview */}
                        <div className="flex-1 bg-white rounded-lg shadow-md overflow-hidden">
                            {!selectedResumeId && (
                                <div className="flex items-center justify-center h-full min-h-[600px]">
                                    <div className="text-center text-gray-500">
                                        <svg
                                            className="w-16 h-16 mx-auto mb-4 text-gray-400"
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
                                        <p className="text-lg">Select a resume to see preview</p>
                                    </div>
                                </div>
                            )}

                            {isLoadingPreview && (
                                <div className="flex items-center justify-center h-full min-h-[600px]">
                                    <div className="text-center">
                                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mb-4"></div>
                                        <p className="text-gray-600">Loading preview...</p>
                                    </div>
                                </div>
                            )}

                            {previewError && (
                                <div className="p-6">
                                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                                        <div className="flex items-start">
                                            <svg
                                                className="w-5 h-5 text-red-600 mt-0.5 mr-3 flex-shrink-0"
                                                fill="currentColor"
                                                viewBox="0 0 20 20"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                            <p className="text-sm text-red-800">{previewError}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {!isLoadingPreview && !previewError && previewResume && (
                                <PreviewPanel
                                    templateHtml={previewResume.template?.html_code || null}
                                    content={getResumeContent()}
                                />
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ResumeSelector;
