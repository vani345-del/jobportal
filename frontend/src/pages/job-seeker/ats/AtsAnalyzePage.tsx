import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { ChevronLeft, Upload, FileText, CheckCircle2, X } from "lucide-react";
import DashboardNavbar from "../../../components/layout/DashboardNavbar";
import { useSubscriptionUsage } from "../../../hooks/useSubscriptionUsage";
import UpgradeModal from "../../../components/modals/UpgradeModal";

import { resumeBuilderApi, type ResumeListItem } from "../resume-builder/api/resumeBuilderApi";
import { formatUtcToLocal } from '../../../lib/dateTime';

const ALLOWED_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
];
const MAX_SIZE = 5 * 1024 * 1024;

const fmt = (bytes?: number) => bytes ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : "";
const fmtDate = (iso?: string) => iso ? formatUtcToLocal(iso, { format: 'MMM DD, YYYY', fallback: '' }) : "";

export const AtsAnalyzePage: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { usage, checkLimit } = useSubscriptionUsage();
    const [tab, setTab] = useState<"upload" | "saved">("saved");
    const [resumes, setResumes] = useState<ResumeListItem[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [loadingResumes, setLoadingResumes] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [uploadedFile, setUploadedFile] = useState<{ id: number; name: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);
    const [limitModalAutoOpened, setLimitModalAutoOpened] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [jobTitle, setJobTitle] = useState('');
    const [jobDescription, setJobDescription] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);

    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const showToast = (type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "auto" });
    }, []);

    useEffect(() => {
        const load = async () => {
            try {
                setLoadingResumes(true);
                const token = await getToken();
                if (!token) return;
                const res = await resumeBuilderApi.fetchUserResumesForSelection(token);
                const resumeData = res.data.data || [];
                console.log('[ATS Debug] Loaded resumes:', resumeData);
                console.log('[ATS Debug] Resume count:', resumeData.length);
                setResumes(resumeData);
            } catch (e: any) {
                console.error('[ATS Debug] Error loading resumes:', e);
            } finally {
                setLoadingResumes(false);
            }
        };
        void load();
    }, [getToken]);

    useEffect(() => {
        if (limitModalAutoOpened) return;
        if (usage && usage.atsRuns.max > 0 && usage.atsRuns.current >= usage.atsRuns.max) {
            setShowUpgradeModal(true);
            setLimitModalAutoOpened(true);
        }
    }, [usage, limitModalAutoOpened]);

    const doUpload = async (file: File) => {
        if (!ALLOWED_TYPES.includes(file.type)) { setError("Only PDF and DOCX files are supported."); return; }
        if (file.size > MAX_SIZE) { setError("File must be under 5 MB."); return; }
        
        // Check for duplicate file name among existing resumes
        const uploadName = file.name.replace(/\.(pdf|docx?)$/i, '').trim().toLowerCase();
        const duplicate = resumes.find(r => {
            const existingName = (r.file_name || '').replace(/\.(pdf|docx?)$/i, '').trim().toLowerCase();
            return existingName === uploadName;
        });
        if (duplicate) {
            setError(`The PDF file already exists. Please try to change the file name or upload another resume.`);
            if (fileRef.current) fileRef.current.value = "";
            return;
        }

        try {
            setError(null);
            setUploading(true);
            const token = await getToken();
            if (!token) return;
            const res = await resumeBuilderApi.uploadResumeForOptimizer(file, token);
            const up = res.data.data;
            const newItem: ResumeListItem = {
                id: up.id,
                headline: up.headline || up.file_name || "Uploaded Resume",
                created_on: up.created_on,
                updated_on: up.created_on,
                completeness_percent: 0,
                template_name: up.template_name || "Uploaded",
                file_name: up.file_name,
                is_default: up.is_default,
                is_manual: true,
                resume_origin: 'user_upload',
                file_size: up.file_size,
            };
            setResumes(prev => [newItem, ...prev]);
            setSelectedId(up.id);
            setUploadedFile({ id: up.id, name: up.file_name || file.name });
        } catch (e: any) {
            setError(e.response?.data?.message || e.message || "Failed to upload");
        } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) void doUpload(f);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void doUpload(f);
    };

    const handleSubmit = async () => {
        showToast('error', 'The AI service is temporarily stopped. This feature will be available when we go live!');
        return;

        if (!selectedId) { setError("Please select a resume."); return; }
        
        setIsSubmitting(true);
        
        // Check ATS limit before proceeding
        const limitCheck = await checkLimit('ats');
        if (!limitCheck.allowed) {
            setShowUpgradeModal(true);
            setIsSubmitting(false);
            return;
        }
        setShowUpgradeModal(false);
        
        navigate("/ats-check/generating", {
            state: { 
                resume_id: selectedId,
            },
        });
    };

    // Uploaded/manual resumes for the Upload tab
    const manualResumes = resumes.filter(r => r.is_manual);
    // Show all non-manual resumes in Saved tab - backend already filters for completed resumes
    const savedResumes = resumes.filter(r => !r.is_manual);
    
    console.log('[ATS Debug] Manual resumes:', manualResumes.length);
    console.log('[ATS Debug] Saved resumes:', savedResumes.length);
    console.log('[ATS Debug] Saved resumes data:', savedResumes);

    const isFormValid = selectedId !== null;
    const usageLabel = usage
        ? `${usage.atsRuns.current} out of ${usage.atsRuns.max}`
        : 'Loading usage...';

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-jakarta">
            {toast && (
                <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-md rounded-lg px-4 py-3 text-sm font-semibold shadow-2xl text-center ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {toast.message}
                </div>
            )}
            <DashboardNavbar />

            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6">

                {/* Back Button */}
                <button
                    onClick={() => navigate('/ats-check')}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-500 hover:text-gray-800 transition-colors mb-4"
                >
                    <ChevronLeft size={16} /> Back to Resume Builder
                </button>

                {/* Main Content Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {/* Header inside card */}
                    <div className="p-6 md:p-8 border-b border-gray-100">
                        <div className="text-center">
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight flex items-center justify-center gap-2">
                                Panda-Powered Resume Score <span className="text-2xl">🐼</span>
                            </h1>
                            <p className="text-sm text-gray-600 mt-2 max-w-2xl mx-auto">
                                Let Panda take a peek! Our AI scans your resume for keywords, formatting, and content quality to give you a clear score.
                            </p>
                        </div>
                    </div>

                    {/* Resume Selection Section */}
                    <div className="p-6 md:p-8">
                        <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                                        <FileText size={20} className="text-emerald-600" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-lg font-bold text-emerald-600">Select a resume to Analyse</h3>
                                        <p className="text-xs text-gray-500">Choose which resume you want to optimize</p>
                                    </div>
                                </div>

                                {/* Tabs */}
                                <div className="flex gap-2 bg-gray-50 rounded-xl p-1.5 border border-gray-100">
                                    <button
                                        onClick={() => setTab("upload")}
                                        className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                                            tab === "upload"
                                                ? "bg-white text-emerald-600 shadow-sm"
                                                : "text-gray-600 hover:text-gray-900"
                                        }`}
                                    >
                                        Upload New
                                    </button>
                                    <button
                                        onClick={() => setTab("saved")}
                                        className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                                            tab === "saved"
                                                ? "bg-white text-emerald-600 shadow-sm"
                                                : "text-gray-600 hover:text-gray-900"
                                        }`}
                                    >
                                        Select Saved
                                    </button>
                                </div>

                                {tab === "upload" && (
                                    <div className="space-y-4">
                                        {/* Upload success message */}
                                        {uploadedFile && (
                                            <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                                                <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-bold text-emerald-800">Resume uploaded successfully!</p>
                                                    <p className="text-xs text-emerald-600 truncate">{uploadedFile.name}</p>
                                                </div>
                                            </div>
                                        )}

                                        {/* Drop zone */}
                                        <div
                                            onDragOver={e => { e.preventDefault(); setDragging(true); }}
                                            onDragLeave={() => setDragging(false)}
                                            onDrop={handleDrop}
                                            onClick={() => fileRef.current?.click()}
                                            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                                                dragging 
                                                    ? "border-emerald-500 bg-emerald-50" 
                                                    : uploading
                                                    ? "border-gray-300 bg-gray-50 cursor-not-allowed"
                                                    : "border-gray-300 hover:border-emerald-400 hover:bg-emerald-50/50"
                                            }`}
                                        >
                                            <input ref={fileRef} type="file" className="hidden" accept={ALLOWED_TYPES.join(",")} onChange={handleFileChange} />
                                            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
                                                {uploading ? (
                                                    <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                                                ) : (
                                                    <Upload size={24} className="text-emerald-600" />
                                                )}
                                            </div>
                                            <p className="text-sm font-semibold text-gray-700 mb-1">
                                                {uploading ? 'Uploading...' : 'Drag and drop your resume here, or click to select file'}
                                            </p>
                                            <p className="text-xs text-gray-500">PDF File • DOCX File</p>
                                        </div>

                                        {/* Previously uploaded (manual) resumes */}
                                        {manualResumes.length > 0 && (
                                            <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                                {manualResumes.map(r => (
                                                    <button 
                                                        key={r.id} 
                                                        type="button" 
                                                        onClick={() => { setSelectedId(r.id); setUploadedFile(null); }}
                                                        className={`w-full text-left rounded-xl border-2 px-3 py-3 flex items-center gap-3 transition-all ${
                                                            selectedId === r.id 
                                                                ? "border-emerald-500 bg-emerald-50" 
                                                                : "border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30"
                                                        }`}
                                                    >
                                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-red-100">
                                                            <FileText size={20} className="text-red-600" />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-sm font-semibold text-gray-900 truncate">
                                                                    {r.file_name || r.headline || "Uploaded Resume"}
                                                                </p>
                                                                {selectedId === r.id && (
                                                                    <span className="px-2 py-0.5 bg-emerald-500 text-white text-[10px] font-bold rounded-full flex-shrink-0">
                                                                        SELECTED
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-gray-500">Uploaded {fmtDate(r.created_on)} • 2.4 MB</p>
                                                        </div>
                                                        {selectedId === r.id && (
                                                            <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {tab === "saved" && (
                                    <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                        {loadingResumes && (
                                            <div className="flex items-center justify-center py-12">
                                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
                                            </div>
                                        )}
                                        {!loadingResumes && savedResumes.length === 0 && (
                                            <div className="text-center py-8">
                                                <p className="text-sm text-gray-500 font-medium">No completed resumes found.</p>
                                                <p className="text-xs text-gray-400 mt-1">Upload one or complete a resume to get started.</p>
                                            </div>
                                        )}
                                        {!loadingResumes && savedResumes.map(r => (
                                            <button 
                                                key={r.id} 
                                                type="button" 
                                                onClick={() => setSelectedId(r.id)}
                                                className={`w-full text-left rounded-xl border-2 px-3 py-3 flex items-center gap-3 transition-all ${
                                                    selectedId === r.id 
                                                        ? "border-emerald-500 bg-emerald-50" 
                                                        : "border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30"
                                                }`}
                                            >
                                                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-blue-100">
                                                    <FileText size={20} className="text-blue-600" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-sm font-semibold text-gray-900 truncate">
                                                            {r.file_name || r.headline || "Resume"}
                                                        </p>
                                                        {selectedId === r.id && (
                                                            <span className="px-2 py-0.5 bg-emerald-500 text-white text-[10px] font-bold rounded-full flex-shrink-0">
                                                                SELECTED
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-500">Updated {fmtDate(r.updated_on)} • {fmt(r.file_size)}</p>
                                                </div>
                                                {selectedId === r.id && (
                                                    <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-200 p-6 md:p-8 bg-gray-50">
                        {error && (
                            <div className="mb-4 bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-lg border border-red-100">
                                {error}
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-2 text-sm">
                                <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center">
                                    <span className="text-xs font-bold text-emerald-600">i</span>
                                </div>
                                <p className="text-gray-600">
                                    You've used <span className="font-bold text-gray-900">
                                        {usageLabel}
                                    </span> ATS analysis credits this month.
                                </p>
                                <button 
                                    onClick={() => navigate('/pricing')}
                                    className="text-emerald-600 font-semibold hover:text-emerald-700 transition-colors flex items-center gap-1"
                                >
                                    💚 Upgrade to pro!
                                </button>
                            </div>
                            <button
                                onClick={handleSubmit}
                                disabled={!isFormValid || uploading || isSubmitting}
                                className={`px-6 py-3 rounded-lg font-semibold text-white transition-all flex items-center gap-2 ${
                                    isFormValid && !uploading && !isSubmitting
                                        ? 'bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/30'
                                        : 'bg-gray-300 cursor-not-allowed'
                                }`}
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        Analyzing...
                                    </>
                                ) : (
                                    <>
                                        <span>🚀</span>
                                        Check ATS Now!
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                    </div>
                <UpgradeModal
                    isOpen={showUpgradeModal}
                    onClose={() => setShowUpgradeModal(false)}
                    message="You've reached your ATS analysis limit. Upgrade to run more scans and unlock premium features!"
                    featureType="ats"
                    usageStats={usage}
                />
            </main>
        </div>
    );
};

export default AtsAnalyzePage;