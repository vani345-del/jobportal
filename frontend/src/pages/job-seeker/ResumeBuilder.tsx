import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import UpgradeModal from '../../components/modals/UpgradeModal';
import { Edit2, Trash2, FileText, Download, ArrowRight, Wand2, Plus, Search, Filter, Upload, X } from 'lucide-react';
import {
    fetchUserResumes,
    deleteResume,
    selectResumes,
    selectResumesStatus,
    selectResumesError,
} from '../../store/slices/resume-builder/resumesSlice';
import {
    fetchResumeTemplates,
    selectResumeTemplates,
    selectResumeTemplatesStatus,
} from '../../store/slices/resume-builder/templatesSlice';
import type { Resume } from './resume-builder/api/resumeBuilderApi';
import type { AppDispatch, RootState } from '../../store';
import { useToast } from '../../context/ToastContext';
import TemplatePreviewCard from './resume-builder/components/TemplatePreviewCard';
import { resumeBuilderApi } from './resume-builder/api/resumeBuilderApi';
import { useSubscriptionUsage } from '../../hooks/useSubscriptionUsage';

// Helper function to determine resume status for My Resumes table.
// We intentionally keep only two states in the UI: Draft and Completed.
const getResumeStatus = (resume: Resume): 'Completed' | 'Draft' => {
    const normalizedStatus = String(resume.status || '').toLowerCase();

    if (resume.is_manual) return 'Completed';
    if (normalizedStatus === 'completed' || normalizedStatus === 'downloaded') return 'Completed';
    if ((resume.completeness_percent || 0) >= 100) return 'Completed';

    return 'Draft';
};

const isSystemGeneratedResume = (resume: Resume): boolean => {
    const origin = String((resume as any).resume_origin || '').trim().toLowerCase();
    if (origin === 'system_placeholder' || origin === 'system_generated') {
        return true;
    }

    // Legacy fallback when resume_origin is absent.
    const headline = String(resume.headline || '').trim().toLowerCase();
    const status = String(resume.status || '').trim().toLowerCase();
    const completeness = Number(resume.completeness_percent || 0);
    const hasManualFile = Boolean(resume.is_manual) || Boolean(resume.file_name);

    return !origin && !hasManualFile && headline === 'my resume' && status === 'draft' && completeness === 0;
};

// Helper function to get ATS label from score
const getAtsLabel = (score: number): 'Excellent' | 'Good' | 'Medium' | 'Low' => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Medium';
    return 'Low';
};

// Helper function to format date
const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

// --- SUB-COMPONENTS ---

function CircularScore({ score }: { score: number }) {
    const radius = 16;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    let color = "text-red-500";
    if (score >= 80) color = "text-[#00A36C]";
    else if (score >= 60) color = "text-orange-500";
    else if (score >= 40) color = "text-yellow-500";

    return (
        <div className="relative flex items-center justify-center w-10 h-10">
            <svg className="transform -rotate-90 w-10 h-10">
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    className="text-gray-200"
                />
                <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className={color}
                />
            </svg>
            <span className={`absolute text-[10px] font-bold text-gray-700`}>{score}%</span>
        </div>
    );
}

// --- DELETE CONFIRMATION MODAL ---

interface DeleteConfirmModalProps {
    resumeName: string;
    onConfirm: () => void;
    onCancel: () => void;
    isDeleting: boolean;
}

function DeleteConfirmModal({ resumeName, onConfirm, onCancel, isDeleting }: DeleteConfirmModalProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-red-100 rounded-full">
                        <Trash2 className="w-6 h-6 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Delete Resume</h3>
                </div>
                <p className="text-gray-600 mb-6">
                    Are you sure you want to delete "<span className="font-semibold truncate inline-block max-w-[250px] align-bottom" title={resumeName}>{resumeName}</span>"? This action cannot be undone.
                </p>
                <div className="flex gap-3 justify-end">
                    <button
                        onClick={onCancel}
                        disabled={isDeleting}
                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isDeleting}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                        {isDeleting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                Deleting...
                            </>
                        ) : (
                            'Delete'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ResumeBuilder() {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const dispatch = useDispatch<AppDispatch>();

    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { showToast } = useToast();

    const resumes = useSelector(selectResumes);
    const resumesStatus = useSelector(selectResumesStatus);
    const resumesError = useSelector(selectResumesError);

    const templates = useSelector(selectResumeTemplates);
    const templatesStatus = useSelector(selectResumeTemplatesStatus);

    // Fetch usage stats for the upgrade modal
    const { usage, refetch: refetchUsage } = useSubscriptionUsage();

    const [deleteConfirm, setDeleteConfirm] = useState<Resume | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [templateFilterExp, setTemplateFilterExp] = useState('All');
    const [templateSortType, setTemplateSortType] = useState('Trending');
    const [defaultTemplateId, setDefaultTemplateId] = useState<number | null>(null);
    const [statusFilter, setStatusFilter] = useState<'All' | 'Draft' | 'Completed'>('All');
    const [scoreSort, setScoreSort] = useState<'none' | 'asc' | 'desc'>('none');
    const [dateSort, setDateSort] = useState<'newest' | 'oldest'>('newest');
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [uploadModalOpen, setUploadModalOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [resumePage, setResumePage] = useState(1);
    const resumePageSize = 10;

    // Fetch resumes and templates on mount
    useEffect(() => {
        const loadInitialData = async () => {
            const token = await getToken();
            if (token) {
                dispatch(fetchUserResumes(token));
                dispatch(fetchResumeTemplates(token));
                try {
                    const response = await resumeBuilderApi.fetchDefaultTemplate(token);
                    setDefaultTemplateId(response.data.data.default_resume_template_id ?? null);
                } catch (error) {
                    console.warn('Failed to fetch default template id:', error);
                }
            }
        };
        loadInitialData();
    }, [dispatch, getToken]);

    const defaultTemplateName = templates.find((template) => template.id === defaultTemplateId)?.template_name || null;

    const handleDownload = async (resume: Resume) => {
        console.log('[Download] Button clicked for resume:', resume.id, 'is_manual:', resume.is_manual, 'pdf_path:', resume.pdf_path);

        if (downloadingId === resume.id) {
            console.log('[Download] Already downloading, skipping');
            return;
        }

        setDownloadingId(resume.id);

        try {
            const token = await getToken();
            if (!token) {
                console.log('[Download] No token available');
                return;
            }

            if (resume.is_manual) {
                console.log('[Download] Processing manual/uploaded resume');
                // Uploaded resume — download via backend proxy
                if (resume.pdf_path) {
                    console.log('[Download] Fetching file from backend proxy');
                    const response = await resumeBuilderApi.downloadManualFile(resume.id, token);
                    console.log('[Download] Response received:', response.headers);

                    // Get content type from response headers or default to PDF
                    const contentType = response.headers['content-type'] || 'application/pdf';
                    console.log('[Download] Content type:', contentType);

                    const blob = new Blob([response.data], { type: contentType });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;

                    // Determine file extension from content type
                    let fileName = resume.file_name || 'Resume';
                    if (!fileName.includes('.')) {
                        if (contentType.includes('pdf')) {
                            fileName += '.pdf';
                        } else if (contentType.includes('word') || contentType.includes('document')) {
                            fileName += '.docx';
                        } else {
                            fileName += '.pdf'; // default
                        }
                    }

                    console.log('[Download] Downloading as:', fileName);
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                    console.log('[Download] Manual resume download complete');
                } else {
                    console.log('[Download] No pdf_path found for manual resume');
                    setSuccessMessage('No downloadable file found for this resume.');
                    setTimeout(() => setSuccessMessage(null), 3000);
                }
            } else {
                console.log('[Download] Processing builder resume');
                // Builder resume — fetch PDF blob
                const response = await resumeBuilderApi.downloadPDF(resume.id, token);
                console.log('[Download] Builder PDF response received');

                const blob = new Blob([response.data], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${resume.file_name || 'Resume'}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                console.log('[Download] Builder resume download complete');

                // Refetch usage stats after successful download
                refetchUsage();
            }
        } catch (error: any) {
            console.error('[Download] Error occurred:', error);
            console.error('[Download] Error response:', error.response);

            const errorMessage = error.response?.data?.message || 'Failed to download resume. Please try again.';

            // Check if it's a limit reached error
            if (errorMessage.includes('limit') || errorMessage.includes('upgrade') || error.response?.status === 400) {
                console.log('[Download] Limit reached, showing upgrade modal');
                // Refetch usage stats to show current limits in modal
                await refetchUsage();
                setShowUpgradeModal(true);
            } else {
                console.log('[Download] Showing error message:', errorMessage);
                setSuccessMessage(errorMessage);
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } finally {
            console.log('[Download] Cleaning up, resetting downloadingId');
            setDownloadingId(null);
        }
    };

    const handleDelete = async () => {
        if (!deleteConfirm) return;

        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            setDeleteConfirm(null);
            return;
        }

        setIsDeleting(true);
        try {
            const token = await getToken();
            if (token) {
                await dispatch(deleteResume({ id: deleteConfirm.id, token })).unwrap();
                setSuccessMessage('Resume deleted successfully');
                setTimeout(() => setSuccessMessage(null), 3000);
            }
        } catch (error) {
            console.error('Failed to delete resume:', error);
        } finally {
            setIsDeleting(false);
            setDeleteConfirm(null);
        }
    };

    const handleEdit = (id: number) => {
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        navigate(`/resume-builder/editor/${id}`);
    };

    const handleCreate = () => {
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        navigate('/resume-builder/templates');
    };

    const handleGenerate = () => {
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        navigate('/resume-builder/job-optimizer/input');
    };

    const handleSetTemplate = () => {
        if (agentManaged?.isManagedByAgent) {
            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
            return;
        }
        navigate('/resume-builder/templates?mode=default');
    };

    const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        const maxSize = 5 * 1024 * 1024;
        if (file.size > maxSize) {
            setUploadError('File size must be under 5 MB.');
            return;
        }
        setIsUploading(true);
        setUploadError(null);
        try {
            const token = await getToken();
            if (!token) throw new Error('Authentication required');
            await resumeBuilderApi.uploadResumeForOptimizer(file, token);
            dispatch(fetchUserResumes(token));
            setUploadModalOpen(false);
            setSuccessMessage('Resume uploaded successfully!');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (error: any) {
            setUploadError(error.response?.data?.message || 'Failed to upload. Please try again.');
        } finally {
            setIsUploading(false);
        }
    };

    // Filter and sort resumes — includes both builder and uploaded resumes
    const filteredResumes = resumes
        .filter((resume) => {
            // Always exclude version resumes
            if (resume.is_version) return false;

            // Hide system-generated placeholders from My Resumes section.
            if (isSystemGeneratedResume(resume)) return false;

            // Keep only Draft/Completed-family backend states in this section.
            const st = (resume.status || '').toLowerCase();
            if (resume.is_manual) {
                // Manual uploads are effectively completed docs in this table.
                if (st && st !== 'completed' && st !== 'saved' && st !== 'downloaded') return false;
            } else {
                // Builder resumes can be draft or completed.
                if (st && st !== 'draft' && st !== 'saved' && st !== 'completed' && st !== 'downloaded') return false;
            }

            // Search by file name or headline
            const searchLower = searchQuery.toLowerCase();
            const fileName = (resume.file_name || resume.headline || '').toLowerCase();
            return fileName.includes(searchLower);
        })
        .filter((resume) => {
            if (statusFilter === 'All') return true;
            const s = getResumeStatus(resume);
            if (statusFilter === 'Draft') return s === 'Draft';
            if (statusFilter === 'Completed') return s === 'Completed';
            return true;
        })
        .sort((a, b) => {
            // Score sort takes priority when set
            if (scoreSort !== 'none') {
                const sa = (a.ats_score ?? a.completeness_percent) || 0;
                const sb = (b.ats_score ?? b.completeness_percent) || 0;
                return scoreSort === 'asc' ? sa - sb : sb - sa;
            }
            // Default: sort by date
            const da = new Date(a.updated_at || a.created_at).getTime();
            const db = new Date(b.updated_at || b.created_at).getTime();
            return dateSort === 'newest' ? db - da : da - db;
        });

    // Pagination for My Resumes
    const totalResumePages = Math.ceil(filteredResumes.length / resumePageSize);
    const paginatedResumes = filteredResumes.slice(
        (resumePage - 1) * resumePageSize,
        resumePage * resumePageSize
    );

    // Apply template filters and sorting
    const processedTemplates = templates
        .filter(t => {
            if (templateFilterExp === 'All') return true;
            if (templateFilterExp === 'Fresher') return t.id % 2 === 0;
            if (templateFilterExp === '1-3 Years') return t.id % 3 === 0;
            if (templateFilterExp === '3+ Years') return t.id % 2 !== 0;
            return true;
        })
        .sort((a, b) => {
            if (templateSortType === 'Alphabetical') return (a.template_name || '').localeCompare(b.template_name || '');
            if (templateSortType === 'Newest') return b.id - a.id;
            return a.id - b.id; // Trending (default)
        });

    const loading = resumesStatus === 'loading';

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-12">

                {/* HEADER */}
                <div className="flex flex-col md:flex-row justify-between md:items-end gap-4">
                    <div>
                        <h1 className="text-2xl md:text-3xl xl:text-4xl font-bold text-gray-900 mb-2">Resume Manager</h1>
                        <p className="text-gray-600 text-sm md:text-lg max-w-2xl">
                            Create, organize, and tailor your resumes in one place. Set a default resume, customize for each job, track usage, and optimize instantly with smart tools.
                        </p>
                    </div>
                    <button
                        onClick={handleCreate}
                        className="bg-[#00A36C] hover:bg-[#008f5d] text-white px-6 py-2.5 rounded-lg text-sm md:text-base font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                        Create Resume <Plus size={16} />
                    </button>
                </div>

                {/* Success Notification */}
                {successMessage && (
                    <div className="rounded-lg bg-green-50 p-4 border border-green-200">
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
                {resumesStatus === 'failed' && (
                    <div className="rounded-lg bg-red-50 p-4 border border-red-200">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-red-800">
                                {resumesError || 'Failed to load resumes'}
                            </p>
                            <button
                                onClick={async () => {
                                    const token = await getToken();
                                    if (token) dispatch(fetchUserResumes(token));
                                }}
                                className="text-sm font-medium text-red-600 hover:text-red-800"
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                )}

                {/* TOP CARDS SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Card 1 */}
                    <motion.div whileHover={{ y: -5 }} className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between h-full">
                        <div className="flex flex-col gap-2 mb-4">
                            <div className="w-16 h-16 shrink-0 bg-purple-50 rounded-lg flex items-center justify-center p-2 mb-2">
                                <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355307/Adobe_Express_-_file_11_1_tbfppx.png" alt="Optimization" className="w-full h-full object-contain" />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg md:text-xl text-gray-900 leading-tight mb-2">Job-Optimized Resume Builder</h3>
                                <p className="text-xs md:text-sm text-gray-500">Pick a template, fill new info, and your professional resume ready in minutes.</p>
                            </div>
                        </div>
                        <button
                            onClick={handleGenerate}
                            className="w-full bg-[#8B5CF6] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold uppercase tracking-wide hover:bg-[#7C3AED] transition-colors flex items-center justify-center gap-2"
                        >
                            <Wand2 size={14} className="md:w-4 md:h-4" /> Generate My Resume
                        </button>
                    </motion.div>

                    {/* Card 2 */}
                    <motion.div whileHover={{ y: -5 }} className="bg-[#EFFFF6] rounded-xl p-6 border border-[#A7F3D0] shadow-sm flex flex-col justify-between h-full">
                        <div className="flex flex-col gap-2 mb-4">
                            <div className="flex justify-between items-start mb-2">
                                <div className="w-16 h-16 shrink-0 bg-white rounded-lg flex items-center justify-center p-2 border border-[#A7F3D0]">
                                    <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355305/Adobe_Express_-_file_10_1_x6jwy8.png" alt="Settings" className="w-full h-full object-contain" />
                                </div>
                                <span className={`px-2.5 py-1 rounded-md text-[10px] md:text-xs font-semibold border ${defaultTemplateName ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                                    {defaultTemplateName ? 'Default Set' : 'Not Set'}
                                </span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg md:text-xl text-gray-900 leading-tight mb-2">Ready-to-Use Resume Template</h3>
                                <p className="text-xs md:text-sm text-gray-500">Pick a template, fill in your info, and your professional resume is ready in minutes.</p>
                                <p className="text-xs md:text-sm font-medium text-gray-700 mt-2">
                                    {defaultTemplateName ? `Current default: ${defaultTemplateName}` : 'Set your default template to enable one-click tailored resume generation.'}
                                </p>
                            </div>
                        </div>
                        <button onClick={handleSetTemplate} className="w-full bg-[#00A36C] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold tracking-wide hover:bg-[#008f5d] transition-colors flex items-center justify-center gap-2">
                            Set Template <ArrowRight size={14} className="md:w-4 md:h-4" />
                        </button>
                    </motion.div>

                    {/* Card 3 - Stats */}
                    <motion.div whileHover={{ y: -5 }} className="bg-[#E0F2FE] rounded-xl p-6 border border-blue-100 shadow-sm flex flex-col justify-between h-full">
                        <div>
                            <h3 className="font-bold text-lg md:text-xl text-gray-900 mb-1">Resume Optimization History</h3>
                            <p className="text-xs md:text-sm text-gray-500 mb-4">Access all your job-tailored resumes with match scores and insights.</p>

                            <div className="space-y-3">
                                <div>
                                    <div className="flex justify-between text-xs md:text-sm font-semibold text-gray-700 mb-1">
                                        <span className="flex items-center gap-1"><Download size={12} className="text-blue-500 md:w-4 md:h-4" /> Downloads</span>
                                        <span>2/10</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-blue-100 rounded-full overflow-hidden">
                                        <div className="h-full w-[20%] bg-blue-500 rounded-full"></div>
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs md:text-sm font-semibold text-gray-700 mb-1">
                                        <span className="flex items-center gap-1"><Wand2 size={12} className="text-purple-500 md:w-4 md:h-4" /> AI Tailoring</span>
                                        <span>3/4</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-purple-100 rounded-full overflow-hidden">
                                        <div className="h-full w-[75%] bg-purple-500 rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button onClick={() => navigate('/resume-builder/directory')} className="w-full mt-4 bg-[#3B82F6] text-white py-2.5 rounded-lg text-xs md:text-sm font-bold uppercase tracking-wide hover:bg-[#2563EB] transition-colors">
                            View All Insights
                        </button>
                    </motion.div>
                </div>

                {/* TEMPLATES GRID */}
                <section>
                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl md:text-3xl font-bold text-gray-900 mb-1">Resume Templates</h2>
                            <p className="text-sm md:text-lg text-gray-500">Choose a template to design a polished, job-ready resume</p>
                        </div>
                        <div className="flex gap-3 mt-4 md:mt-0">
                            <div className="relative">
                                <select
                                    value={templateFilterExp}
                                    onChange={(e) => setTemplateFilterExp(e.target.value)}
                                    className="appearance-none bg-white border border-gray-300 text-gray-700 py-2 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm"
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
                                    value={templateSortType}
                                    onChange={(e) => setTemplateSortType(e.target.value)}
                                    className="appearance-none bg-white border border-gray-300 text-gray-700 py-2 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm"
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
                    </div>

                    {templatesStatus === 'loading' ? (
                        <div className="flex justify-center py-12">
                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#00A36C] border-t-transparent"></div>
                        </div>
                    ) : templatesStatus === 'succeeded' && processedTemplates.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {processedTemplates.slice(0, 6).map((template) => (
                                <TemplatePreviewCard key={template.id} template={template} />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-lg bg-gray-50 border-2 border-dashed border-gray-200 p-12 text-center text-gray-500">
                            No templates match the selected filters.
                        </div>
                    )}
                </section>

                {/* AI SUGGESTION BANNER */}
                <div className="bg-[#F6FBF7] rounded-2xl border border-[#D1FAE5] shadow-sm relative overflow-hidden flex min-h-[140px] md:min-h-[160px] w-full items-center my-8">
                    {/* Background Image */}
                    <div className="absolute inset-0 z-0">
                        <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1773643673/Gemini_Generated_Image_1dzp3k1dzp3k1dzp_1_oeviks.png" alt="Background" className="w-full h-full object-cover opacity-90 object-bottom" />
                    </div>

                    {/* Content Container */}
                    <div className="relative z-10 flex flex-row items-center w-full h-full px-4 md:px-10">
                        {/* Content Left */}
                        <div className="w-[65%] md:w-[60%] flex flex-col justify-center text-left py-4 md:py-8">
                            <h2 className="text-lg md:text-2xl lg:text-3xl font-serif font-bold text-gray-900 mb-3 md:mb-4 leading-tight">
                                <span className="text-[#00A36C]">Psst...</span> Panda Has a Smart<br className="hidden md:block" /> Suggestion Just for You 👀
                            </h2>
                            <div>
                                <button onClick={() => navigate('/billing')} className="bg-[#00A36C] hover:bg-[#008f5d] text-white px-5 py-2 md:px-6 md:py-2.5 rounded-lg text-xs md:text-sm font-bold shadow-lg transition-colors flex items-center gap-2 w-max">
                                    Upgrade Now <span className="text-sm">👑</span>
                                </button>
                            </div>
                        </div>
                        {/* Panda Right */}
                        <div className="w-[35%] md:w-[40%] h-full flex items-end justify-center pt-2 md:pt-4">
                            <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770355300/Adobe_Express_-_file_13_1_1_tjjjxr.png" alt="Panda" className="h-[120px] md:h-[180px] object-contain drop-shadow-xl" />
                        </div>
                    </div>
                </div>

                {/* RESUME TABLE DASHBOARD */}
                <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 md:p-8 border-b border-gray-100">
                        {/* 3-column responsive header: heading | filters | search+upload */}
                        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                            {/* Left: Heading */}
                            <div className="lg:shrink-0">
                                <h2 className="text-xl md:text-2xl font-bold text-gray-900">My Resumes</h2>
                                <p className="text-xs md:text-sm text-gray-400 mt-0.5">Builder-created &amp; uploaded resumes</p>
                            </div>

                            {/* Center: Filter & Sort Controls */}
                            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 lg:flex-1 lg:justify-center w-full lg:w-auto">
                                <Filter size={14} className="text-gray-400 shrink-0 hidden md:block" />

                                {/* Status Filter */}
                                <div className="relative w-full md:w-auto">
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => { setStatusFilter(e.target.value as 'All' | 'Draft' | 'Completed'); setResumePage(1); }}
                                        className="appearance-none bg-white border border-gray-300 text-gray-700 py-3 md:py-2 pl-3 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm w-full"
                                    >
                                        <option value="All">All Status</option>
                                        <option value="Draft">Draft</option>
                                        <option value="Completed">Completed</option>
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>

                                {/* Score Sort */}
                                <div className="relative w-full md:w-auto">
                                    <select
                                        value={scoreSort}
                                        onChange={(e) => { setScoreSort(e.target.value as 'none' | 'asc' | 'desc'); setResumePage(1); }}
                                        className="appearance-none bg-white border border-gray-300 text-gray-700 py-3 md:py-2 pl-3 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm w-full"
                                    >
                                        <option value="none">Score</option>
                                        <option value="desc">Score ↓ High</option>
                                        <option value="asc">Score ↑ Low</option>
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>

                                {/* Date Sort */}
                                <div className="relative w-full md:w-auto">
                                    <select
                                        value={dateSort}
                                        onChange={(e) => { setDateSort(e.target.value as 'newest' | 'oldest'); setResumePage(1); }}
                                        className="appearance-none bg-white border border-gray-300 text-gray-700 py-3 md:py-2 pl-3 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm w-full"
                                    >
                                        <option value="newest">New Modified</option>
                                        <option value="oldest">Old Modified</option>
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Search + Upload */}
                            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 lg:shrink-0 w-full lg:w-auto">
                                <div className="relative w-full lg:w-52">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="text"
                                        placeholder="Search by file name..."
                                        value={searchQuery}
                                        onChange={(e) => { setSearchQuery(e.target.value); setResumePage(1); }}
                                        className="w-full pl-9 pr-4 py-3 md:py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-1 focus:ring-green-500"
                                    />
                                </div>
                                <button
                                    onClick={() => {
                                        if (agentManaged?.isManagedByAgent) {
                                            showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                            return;
                                        }
                                        setUploadModalOpen(true); 
                                        setUploadError(null); 
                                    }}
                                    className="flex items-center justify-center gap-1.5 px-3 py-3 md:py-2 rounded-lg border border-green-500 text-green-600 text-sm font-semibold hover:bg-green-50 transition-colors whitespace-nowrap w-full md:w-auto"
                                >
                                    <Upload size={14} /> Upload
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Desktop Table View - Hidden on mobile */}
                    <div className="hidden md:block overflow-x-auto w-full">
                        <table className="w-full text-left border-collapse table-fixed">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[40%]">File Name</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Status</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Last Modified</th>
                                    <th className="px-6 py-4 text-left text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Score</th>
                                    <th className="px-6 py-4 text-right text-xs md:text-sm font-semibold text-gray-500 uppercase tracking-wider w-[15%]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    // Loading Skeletons
                                    Array(4).fill(null).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-3/4"></div></td>
                                            <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded-full w-20"></div></td>
                                            <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24"></div></td>
                                            <td className="px-6 py-4"><div className="h-10 w-10 rounded-full bg-gray-200"></div></td>
                                            <td className="px-6 py-4 text-right"><div className="h-4 bg-gray-200 rounded w-8 ml-auto"></div></td>
                                        </tr>
                                    ))
                                ) : paginatedResumes.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-12 text-center">
                                            <div className="flex flex-col items-center gap-3">
                                                <FileText className="w-12 h-12 text-gray-300" />
                                                <p className="text-gray-500 font-medium">
                                                    {searchQuery ? 'No resumes match your search' : 'No resumes yet'}
                                                </p>
                                                {!searchQuery && (
                                                    <button
                                                        onClick={handleCreate}
                                                        className="mt-2 bg-[#00A36C] hover:bg-[#008f5d] text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors"
                                                    >
                                                        <Plus size={16} /> Create Your First Resume
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedResumes.map((resume) => {
                                        const status = getResumeStatus(resume);
                                        const hasAtsScore = resume.ats_score != null && resume.ats_score > 0;
                                        const displayScore = hasAtsScore ? (resume.ats_score as number) : (resume.completeness_percent || 0);
                                        const scoreKind = hasAtsScore ? 'ATS Score' : 'Completed';
                                        const atsLabel = getAtsLabel(displayScore);
                                        const displayName = resume.file_name
                                            ? resume.file_name.replace(/^.*[\\/]/, '').replace(/\.[^/.]+$/, '') || 'Untitled Resume'
                                            : resume.headline || 'Untitled Resume';

                                        return (
                                            <tr key={resume.id} className="group hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`p-2 rounded-lg flex items-center justify-center ${resume.is_manual ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                                                            <FileText size={20} className="md:w-6 md:h-6" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <div
                                                                className={`font-semibold text-gray-900 md:text-base transition-colors line-clamp-2 break-words ${!resume.is_manual
                                                                    ? 'group-hover:text-[#00A36C] cursor-pointer'
                                                                    : 'cursor-default'
                                                                    }`}
                                                                onClick={() => !resume.is_manual && handleEdit(resume.id)}
                                                                title={displayName}
                                                            >
                                                                {displayName}
                                                            </div>
                                                            <div className="text-xs md:text-sm text-gray-400 flex items-center gap-1 mt-1">
                                                                {resume.is_manual ? (
                                                                    <span className="px-1.5 py-0.5 bg-orange-50 text-orange-500 rounded text-[10px] font-medium border border-orange-100">Uploaded</span>
                                                                ) : (
                                                                    <span className="px-1.5 py-0.5 bg-blue-50 text-blue-500 rounded text-[10px] font-medium border border-blue-100">Builder</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`px-3 py-1 rounded-full text-xs md:text-sm font-semibold border 
                                                ${status === 'Completed' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                                            'bg-gray-100 text-gray-600 border-gray-200'}`}>
                                                        {status === 'Completed' ? '✓ Completed' : 'Draft'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm md:text-base text-gray-500">
                                                    {formatDate(resume.updated_at || resume.created_at)}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <CircularScore score={displayScore} />
                                                        <div className="flex flex-col">
                                                            <span className="text-xs md:text-sm font-medium text-gray-600">{atsLabel}</span>
                                                            <span className="text-[10px] md:text-xs text-gray-400">{scoreKind}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2 transition-opacity">
                                                        {/* Download button — visible for all resumes */}
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                console.log('[Download] Button clicked!', resume);
                                                                handleDownload(resume);
                                                            }}
                                                            className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                            title="Download PDF"
                                                            disabled={downloadingId === resume.id}
                                                        >
                                                            {downloadingId === resume.id ? (
                                                                <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                                                            ) : (
                                                                <Download size={16} />
                                                            )}
                                                        </button>
                                                        {/* Edit button — only for builder resumes (is_manual=false) */}
                                                        {!resume.is_manual && (
                                                            <button
                                                                onClick={() => handleEdit(resume.id)}
                                                                className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                                title="Edit"
                                                            >
                                                                <Edit2 size={16} />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => setDeleteConfirm(resume)}
                                                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Delete"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Card View - Visible only on mobile */}
                    <div className="block md:hidden">
                        {loading ? (
                            // Mobile Loading Skeletons
                            <div className="divide-y divide-gray-100">
                                {Array(4).fill(null).map((_, i) => (
                                    <div key={i} className="p-4 animate-pulse">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
                                            <div className="flex-1">
                                                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                                                <div className="h-3 bg-gray-200 rounded w-16"></div>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center mb-2">
                                            <div className="h-6 bg-gray-200 rounded-full w-20"></div>
                                            <div className="h-3 bg-gray-200 rounded w-24"></div>
                                        </div>
                                        <div className="flex items-center gap-2 mb-3">
                                            <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                                            <div className="h-3 bg-gray-200 rounded w-16"></div>
                                        </div>
                                        <div className="flex gap-2">
                                            <div className="h-11 bg-gray-200 rounded-lg flex-1"></div>
                                            <div className="h-11 bg-gray-200 rounded-lg flex-1"></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : paginatedResumes.length === 0 ? (
                            // Mobile Empty State
                            <div className="px-6 py-12 text-center">
                                <div className="flex flex-col items-center gap-3">
                                    <FileText className="w-12 h-12 text-gray-300" />
                                    <p className="text-gray-500 font-medium">
                                        {searchQuery ? 'No resumes match your search' : 'No resumes yet'}
                                    </p>
                                    {!searchQuery && (
                                        <button
                                            onClick={handleCreate}
                                            className="mt-2 bg-[#00A36C] hover:bg-[#008f5d] text-white px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors w-full justify-center"
                                        >
                                            <Plus size={16} /> Create Your First Resume
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            // Mobile Resume Cards
                            <div className="divide-y divide-gray-100">
                                {paginatedResumes.map((resume) => {
                                    const status = getResumeStatus(resume);
                                    const hasAtsScore = resume.ats_score != null && resume.ats_score > 0;
                                    const displayScore = hasAtsScore ? (resume.ats_score as number) : (resume.completeness_percent || 0);
                                    const scoreKind = hasAtsScore ? 'ATS Score' : 'Completed';
                                    const atsLabel = getAtsLabel(displayScore);
                                    const displayName = resume.file_name
                                        ? resume.file_name.replace(/^.*[\\/]/, '').replace(/\.[^/.]+$/, '') || 'Untitled Resume'
                                        : resume.headline || 'Untitled Resume';

                                    return (
                                        <div key={resume.id} className="p-4 hover:bg-gray-50 transition-colors">
                                            {/* File Name Row */}
                                            <div className="flex items-start gap-3 mb-3">
                                                <div className={`p-2.5 rounded-lg flex items-center justify-center shrink-0 ${resume.is_manual ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                                                    <FileText size={24} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div
                                                        className={`font-semibold text-gray-900 text-base leading-tight line-clamp-2 break-words mb-1 ${!resume.is_manual
                                                            ? 'text-[#00A36C] cursor-pointer active:text-[#008f5d]'
                                                            : 'cursor-default'
                                                            }`}
                                                        onClick={() => !resume.is_manual && handleEdit(resume.id)}
                                                    >
                                                        {displayName}
                                                    </div>
                                                    {resume.is_manual ? (
                                                        <span className="px-2 py-0.5 bg-orange-50 text-orange-500 rounded text-xs font-medium border border-orange-100">Uploaded</span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 bg-blue-50 text-blue-500 rounded text-xs font-medium border border-blue-100">Builder</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Status & Date Row */}
                                            <div className="flex justify-between items-center mb-3">
                                                <span className={`px-3 py-1 rounded-full text-sm font-semibold border 
                                                    ${status === 'Completed' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                                        'bg-gray-100 text-gray-600 border-gray-200'}`}>
                                                    {status === 'Completed' ? '✓ Completed' : 'Draft'}
                                                </span>
                                                <span className="text-sm text-gray-500">
                                                    {formatDate(resume.updated_at || resume.created_at)}
                                                </span>
                                            </div>

                                            {/* Score Row */}
                                            <div className="flex items-center gap-3 mb-4">
                                                <CircularScore score={displayScore} />
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-medium text-gray-600">{atsLabel}</span>
                                                    <span className="text-xs text-gray-400">{scoreKind}</span>
                                                </div>
                                            </div>

                                            {/* Actions Row */}
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        console.log('[Download] Mobile button clicked!', resume);
                                                        handleDownload(resume);
                                                    }}
                                                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg transition-colors font-medium text-sm"
                                                    disabled={downloadingId === resume.id}
                                                >
                                                    {downloadingId === resume.id ? (
                                                        <>
                                                            <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                                                            <span>Downloading...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Download size={16} />
                                                            <span>Download</span>
                                                        </>
                                                    )}
                                                </button>
                                                {!resume.is_manual && (
                                                    <button
                                                        onClick={() => handleEdit(resume.id)}
                                                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-white bg-[#00A36C] hover:bg-[#008f5d] rounded-lg transition-colors font-medium text-sm"
                                                    >
                                                        <Edit2 size={16} />
                                                        <span>Edit</span>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => setDeleteConfirm(resume)}
                                                    className="px-3 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Pagination / Footer */}
                    <div className="p-4 border-t border-gray-100 text-xs md:text-sm text-gray-500 flex flex-col md:flex-row justify-between items-center gap-3">
                        <span>Showing {Math.min(resumePage * resumePageSize, filteredResumes.length)} of {filteredResumes.length} resumes</span>
                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <button
                                onClick={() => setResumePage((p) => Math.max(1, p - 1))}
                                disabled={resumePage <= 1}
                                className="flex-1 md:flex-none px-3 py-3 md:py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Previous
                            </button>
                            <span className="text-xs font-medium text-gray-600">
                                Page {resumePage} of {totalResumePages || 1}
                            </span>
                            <button
                                onClick={() => setResumePage((p) => Math.min(totalResumePages, p + 1))}
                                disabled={resumePage >= totalResumePages}
                                className="flex-1 md:flex-none px-3 py-3 md:py-1 border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </section>

            </main>

            {/* Upload Resume Modal */}
            {uploadModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20 p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-900">Upload Resume</h3>
                            <button
                                onClick={() => { setUploadModalOpen(false); setUploadError(null); }}
                                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
                                disabled={isUploading}
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <p className="text-sm text-gray-500 mb-4">Upload your existing resume (PDF, DOCX, DOC). Max 5 MB.</p>
                        {uploadError && (
                            <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600">{uploadError}</div>
                        )}
                        <label className={`flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${isUploading ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed' : 'border-green-300 bg-green-50 hover:bg-green-100'}`}>
                            <input
                                type="file"
                                className="hidden"
                                accept=".pdf,.docx,.doc"
                                onChange={handleUploadFile}
                                disabled={isUploading}
                            />
                            {isUploading ? (
                                <div className="flex flex-col items-center gap-2">
                                    <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin"></div>
                                    <span className="text-sm text-gray-500">Uploading...</span>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2 pointer-events-none">
                                    <Upload size={24} className="text-green-500" />
                                    <span className="text-sm font-semibold text-green-700">Click to select file</span>
                                    <span className="text-xs text-gray-400">PDF, DOCX, DOC up to 5 MB</span>
                                </div>
                            )}
                        </label>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteConfirm && (
                <DeleteConfirmModal
                    resumeName={deleteConfirm.file_name || 'Untitled Resume'}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteConfirm(null)}
                    isDeleting={isDeleting}
                />
            )}

            {/* Upgrade Modal */}
            <UpgradeModal
                isOpen={showUpgradeModal}
                onClose={() => setShowUpgradeModal(false)}
                message="You've reached your resume download limit. Upgrade to download more resumes and unlock premium features!"
                featureType="resume"
                usageStats={usage}
            />
        </div>
    );
}
