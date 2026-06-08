import React, { useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { ChevronLeft, FileUp, FileText, FileType2, Search, Pencil, Download } from 'lucide-react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { useToast } from '../../context/ToastContext';
import type { RootState } from '../../store';
import { useCareerDocs } from './dashboard/hooks/useCareerDocs';
import { resumeBuilderApi } from './resume-builder/api/resumeBuilderApi';
import type { DashboardCareerDoc } from './dashboard/types';
import { isEligibleCareerResume } from './dashboard/utils/resumeVisibility';

type FilterKey = 'all' | 'resume' | 'cover-letter' | 'uploaded-resume';

const formatDate = (value?: string) => {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
};

const routeForDoc = (doc: DashboardCareerDoc) => {
    if (doc.type === 'resume') return `/resume-builder/editor/${doc.id}`;
    return `/cover-letters/editor/${doc.id}`;
};

const badgeClassForType = (type: DashboardCareerDoc['type']) => {
    if (type === 'resume') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    return 'bg-sky-100 text-sky-700 border-sky-200';
};

const labelForType = (type: DashboardCareerDoc['type']) => {
    if (type === 'resume') return 'Resume';
    return 'Cover Letter';
};

const MyVaultPage: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const agentManaged = useSelector((state: RootState) => state.agentManaged);
    const { getToken } = useAuth();
    const { data, loading, error, retry } = useCareerDocs({ includeDefaultResumes: true });
    const [downloadingId, setDownloadingId] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [filter, setFilter] = useState<FilterKey>('all');
    const [query, setQuery] = useState('');

    const allDocs = useMemo(
        () => {
            if (!data) return [];
            return data.filter((doc) => {
                // Include all cover letters
                if (doc.type === 'cover-letter') return true;
                
                // For resumes, include uploaded resumes OR eligible career resumes
                if (doc.type === 'resume') {
                    // Include uploaded resumes (is_manual: true)
                    if (doc.isUploaded === true) return true;
                    
                    // Include other eligible resumes (builder resumes)
                    return isEligibleCareerResume(doc);
                }
                
                return false;
            });
        },
        [data],
    );
    const resumeCount = allDocs.filter((d) => d.type === 'resume').length;
    const uploadedResumeCount = allDocs.filter((d) => d.type === 'resume' && d.isUploaded === true).length;
    const coverLetterCount = allDocs.filter((d) => d.type === 'cover-letter').length;

    const filteredDocs = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        return allDocs
            .filter((d) => {
                if (filter === 'all') return true;
                if (filter === 'uploaded-resume') return d.type === 'resume' && d.isUploaded === true;
                return d.type === filter;
            })
            .filter((d) => !normalizedQuery || d.name.toLowerCase().includes(normalizedQuery))
            .sort((a, b) => {
                const aTs = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
                const bTs = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
                return bTs - aTs;
            });
    }, [allDocs, filter, query]);

    const folders = [
        { key: 'all' as const, label: 'All Documents', count: allDocs.length },
        { key: 'resume' as const, label: 'Resumes', count: resumeCount },
        { key: 'uploaded-resume' as const, label: 'Uploaded Resumes', count: uploadedResumeCount },
        { key: 'cover-letter' as const, label: 'Cover Letters', count: coverLetterCount },
    ];

    const handleDownload = async (doc: DashboardCareerDoc) => {
        const docKey = `${doc.type}-${doc.id}`;
        setDownloadingId(docKey);
        try {
            const token = await getToken();
            if (!token) return;

            let blob: Blob;
            let filename: string;

            if (doc.type === 'resume') {
                // Check if it's an uploaded resume with Cloudinary URL
                if (doc.isUploaded && doc.pdfPath) {
                    // Download directly from Cloudinary
                    const res = await fetch(doc.pdfPath);
                    if (!res.ok) throw new Error('Download failed');
                    blob = await res.blob();
                    filename = `${(doc.name || 'resume').replace(/\s+/g, '_')}.pdf`;
                } else {
                    // Download from backend API for builder resumes
                    const res = await resumeBuilderApi.downloadPDF(doc.id, token);
                    blob = res.data as Blob;
                    filename = `${(doc.name || 'resume').replace(/\s+/g, '_')}.pdf`;
                }
            } else {
                const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
                const res = await fetch(`${baseUrl}/api/cover-letters/${doc.id}/download/pdf`, {
                    method: 'POST',
                    headers: { 
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ fontFamily: 'Noto Sans' })
                });
                if (!res.ok) throw new Error('Download failed');
                blob = await res.blob();
                filename = `${(doc.name || 'cover_letter').replace(/\s+/g, '_')}.pdf`;
            }

            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Download failed:', err);
        } finally {
            setDownloadingId(null);
        }
    };

    const handleUploadClick = () => {
        setUploadError(null);
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        
        // Reset input so same file can be selected again
        e.target.value = '';

        // Validate file size (5MB max)
        const maxSize = 5 * 1024 * 1024;
        if (file.size > maxSize) {
            setUploadError('File size must be under 5 MB.');
            return;
        }

        // Validate file type
        const allowedTypes = ['.pdf', '.doc', '.docx'];
        const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (!allowedTypes.includes(fileExt)) {
            setUploadError('Please upload a PDF, DOC, or DOCX file.');
            return;
        }

        setIsUploading(true);
        setUploadError(null);

        try {
            const token = await getToken();
            if (!token) throw new Error('Authentication required');

            // Upload using the same API as resume-builder
            await resumeBuilderApi.uploadResumeForOptimizer(file, token);

            // Refresh the documents list
            retry();

            // Show success message
            setSuccessMessage('Resume uploaded successfully!');
            setTimeout(() => setSuccessMessage(null), 3000);
        } catch (error: any) {
            console.error('Upload failed:', error);
            setUploadError(error.response?.data?.message || 'Failed to upload. Please try again.');
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4]">
            <DashboardNavbar />

            <main className="max-w-[1400px] xl:max-w-[1680px] mx-auto px-4 lg:px-8 py-8">
                <div className="relative mb-6 md:mb-8 flex flex-col md:block">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="md:absolute left-0 top-1/2 md:-translate-y-1/2 flex items-center gap-1 text-sm font-semibold text-gray-700 hover:text-gray-900 self-start mb-4 md:mb-0"
                    >
                        <ChevronLeft size={18} /> Back to Dashboard
                    </button>
                    <div className="text-center">
                        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900">My Vault</h1>
                        <p className="text-sm text-gray-500 mt-1">Manage your resumes and cover letters in one place.</p>
                    </div>
                </div>

                <section className="bg-white/75 border border-gray-200 rounded-2xl p-4 md:p-6">
                    {/* Success Message */}
                    {successMessage && (
                        <div className="mb-4 rounded-lg bg-green-50 p-4 border border-green-200">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                    </svg>
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-green-800">{successMessage}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Upload Error Message */}
                    {uploadError && (
                        <div className="mb-4 rounded-lg bg-red-50 p-4 border border-red-200">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                    </svg>
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-red-800">{uploadError}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-5">
                        <aside className="bg-white border border-gray-200 rounded-xl p-3">
                            <p className="text-lg font-bold text-gray-800 mb-3">Your Folder</p>
                            <div className="space-y-2">
                                {folders.map((item) => {
                                    const active = filter === item.key;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() => setFilter(item.key)}
                                            className={`w-full flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${active
                                                ? 'bg-[#059669] text-white border-[#059669]'
                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                                }`}
                                        >
                                            <span>{item.label}</span>
                                            <span className={`flex items-center justify-center min-w-[24px] rounded-full px-2 py-0.5 text-xs ${active ? 'bg-white/25' : 'bg-gray-100 text-gray-700'}`}>
                                                {loading && !data ? (
                                                    <div className="w-3 h-3 border-[1.5px] border-current border-t-transparent rounded-full animate-spin"></div>
                                                ) : (
                                                    item.count
                                                )}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </aside>

                        <div className="space-y-4">
                            {/* Hidden file input */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf,.doc,.docx"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            {/* Upload Area - Now Clickable */}
                            <button
                                type="button"
                                onClick={handleUploadClick}
                                disabled={isUploading}
                                className={`w-full rounded-xl border-2 border-dashed p-7 text-center transition-all ${
                                    isUploading
                                        ? 'border-gray-300 bg-gray-50 cursor-not-allowed opacity-60'
                                        : 'border-emerald-300 bg-emerald-50/30 hover:bg-emerald-50 hover:border-emerald-400 cursor-pointer'
                                }`}
                            >
                                <div className="mx-auto w-10 h-10 rounded-full bg-white border border-emerald-200 flex items-center justify-center mb-2">
                                    {isUploading ? (
                                        <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <FileUp size={20} className="text-emerald-600" />
                                    )}
                                </div>
                                <p className="text-sm text-emerald-700 font-medium">
                                    {isUploading ? 'Uploading your resume...' : 'Click to upload your resume (PDF, DOC, DOCX)'}
                                </p>
                                {!isUploading && (
                                    <div className="mt-3 flex items-center justify-center gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (agentManaged?.isManagedByAgent) {
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                navigate('/resume-builder/templates');
                                            }}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 border border-emerald-300 bg-white rounded-full px-3 py-1 hover:bg-emerald-50 transition-colors"
                                        >
                                            <FileText size={13} /> Or Create Resume
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (agentManaged?.isManagedByAgent) {
                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                    return;
                                                }
                                                navigate('/cover-letters');
                                            }}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 border border-emerald-300 bg-white rounded-full px-3 py-1 hover:bg-emerald-50 transition-colors"
                                        >
                                            <FileType2 size={13} /> Cover Letter
                                        </button>
                                    </div>
                                )}
                            </button>

                            <div className="relative max-w-sm">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search documents"
                                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                                />
                            </div>

                            <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
                                <div className="min-w-[660px]">
                                <div className="grid grid-cols-[minmax(220px,1.6fr)_130px_130px_180px] gap-2 px-4 py-3 bg-gray-50 border-b border-gray-200 text-xs font-bold uppercase tracking-wide text-gray-500">
                                    <span>Name</span>
                                    <span>Type</span>
                                    <span>Date Added</span>
                                    <span className="text-right">Actions</span>
                                </div>

                                {loading && (
                                    <div className="p-6 text-sm text-gray-500">Loading documents...</div>
                                )}

                                {error && !loading && (
                                    <div className="p-6 text-sm text-red-600">
                                        <p>{error}</p>
                                        <button type="button" onClick={retry} className="mt-2 text-xs font-semibold text-emerald-700 underline">
                                            Retry
                                        </button>
                                    </div>
                                )}

                                {!loading && !error && filteredDocs.length === 0 && (
                                    <div className="p-6 text-sm text-gray-500">No documents found.</div>
                                )}

                                {!loading && !error && filteredDocs.length > 0 && (
                                    <div className="divide-y divide-gray-100">
                                        {filteredDocs.map((doc) => (
                                            <div key={`${doc.type}-${doc.id}`} className="grid grid-cols-[minmax(220px,1.6fr)_130px_130px_180px] gap-2 px-4 py-3 items-center">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-gray-900 truncate">{doc.name}</p>
                                                    {doc.isDefault && <span className="text-[11px] text-emerald-600 font-semibold">Default</span>}
                                                </div>
                                                <div>
                                                    <span className={`inline-block border rounded-full px-2.5 py-1 text-[11px] font-semibold ${badgeClassForType(doc.type)}`}>
                                                        {labelForType(doc.type)}
                                                    </span>
                                                </div>
                                                <div className="text-sm text-gray-600">{formatDate(doc.updatedAt)}</div>
                                                <div className="flex items-center justify-end gap-2">
                                                    {/* Only show Edit button for non-uploaded resumes and cover letters */}
                                                    {!doc.isUploaded && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (agentManaged?.isManagedByAgent) {
                                                                    showToast('Your assigned career agent is currently managing this feature on your behalf.', 'error');
                                                                    return;
                                                                }
                                                                navigate(routeForDoc(doc));
                                                            }}
                                                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                        >
                                                            <Pencil size={12} /> Edit
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownload(doc)}
                                                        disabled={downloadingId === `${doc.type}-${doc.id}`}
                                                        className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                                                    >
                                                        <Download size={12} /> {downloadingId === `${doc.type}-${doc.id}` ? '...' : 'PDF'}
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default MyVaultPage;
