import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { ChevronLeft, Upload, FileText, Zap, CheckCircle } from "lucide-react";
import DashboardNavbar from "../../../components/layout/DashboardNavbar";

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
    const [tab, setTab] = useState<"upload" | "saved">("upload");
    const [resumes, setResumes] = useState<ResumeListItem[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [loadingResumes, setLoadingResumes] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadedFile, setUploadedFile] = useState<{ id: number; name: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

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
                setResumes(res.data.data || []);
            } catch (e: any) {
                console.error(e);
            } finally {
                setLoadingResumes(false);
            }
        };
        void load();
    }, [getToken]);

    const doUpload = async (file: File) => {
        if (!ALLOWED_TYPES.includes(file.type)) { setError("Only PDF and DOCX files are supported."); return; }
        if (file.size > MAX_SIZE) { setError("File must be under 5 MB."); return; }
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

    const handleSubmit = () => {
        if (!selectedId) { setError("Please select a resume."); return; }
        navigate("/ats-check/generating", {
            state: { resume_id: selectedId },
        });
    };

    // Uploaded/manual resumes for the Upload tab
    const manualResumes = resumes.filter(r => r.is_manual);
    // Show all non-manual resumes in Saved tab so default resume is always visible regardless of status.
    const savedResumes = resumes.filter(r => !r.is_manual);

    return (
        <div className="min-h-screen bg-[#F6F5EE] font-['Plus_Jakarta_Sans',sans-serif]">
            <DashboardNavbar />

            <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6 space-y-5 md:space-y-6">

                {/* Header */}
                <div className="bg-white/70 border border-[#EAE8DD] rounded-2xl px-4 py-4 md:px-6 md:py-5 shadow-sm flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <button
                        onClick={() => navigate('/ats-check')}
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-500 hover:text-gray-800 transition-colors shrink-0 w-fit"
                    >
                        <ChevronLeft size={16} /> Back to ATS Check
                    </button>

                    <div className="md:text-right md:max-w-[70%]">
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight">
                            Panda-Powered <span className="text-emerald-600">Resume Score</span> 🐼
                        </h1>
                        <p className="text-sm text-gray-600 mt-1.5 max-w-lg md:ml-auto leading-relaxed">
                            Let Panda take a peek! AI scans your resume for keywords, formatting, and content quality.
                        </p>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden max-w-3xl mx-auto">
                    <div className="flex flex-col">
                        <div className="p-6 md:p-8">
                            {/* Tabs */}
                            <div className="flex gap-2 mb-6 bg-gray-50 rounded-xl p-1.5 border border-gray-100">
                                <button
                                    onClick={() => setTab("upload")}
                                    className={`flex-1 text-sm font-semibold py-2 rounded-lg transition-all ${tab === "upload" ? "bg-white text-emerald-700 shadow-sm border border-gray-200" : "text-gray-500 hover:text-gray-700"}`}
                                >Upload New</button>
                                <button
                                    onClick={() => setTab("saved")}
                                    className={`flex-1 text-sm font-semibold py-2 rounded-lg transition-all ${tab === "saved" ? "bg-white text-emerald-700 shadow-sm border border-gray-200" : "text-gray-500 hover:text-gray-700"}`}
                                >Select Saved</button>
                            </div>

                            {tab === "upload" && (
                                <div className="space-y-4">
                                    {/* Upload success message */}
                                    {uploadedFile && (
                                        <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                                            <CheckCircle size={20} className="text-emerald-600 shrink-0" />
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
                                        className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[160px] ${dragging ? "border-emerald-500 bg-emerald-50" : "border-gray-300 hover:border-emerald-400 hover:bg-emerald-50/30"}`}
                                    >
                                        <input ref={fileRef} type="file" className="hidden" accept={ALLOWED_TYPES.join(",")} onChange={handleFileChange} />
                                        <Upload size={32} className="text-gray-400 mb-3" />
                                        <p className="text-sm font-bold text-gray-700 mb-2">Drag and drop, or click to select</p>
                                        {uploading ? (
                                            <p className="text-sm text-emerald-600 font-semibold">Uploading…</p>
                                        ) : (
                                            <div className="flex gap-2 mt-1">
                                                <span className="text-xs bg-gray-100 text-gray-600 px-3 py-1 rounded-md font-semibold">PDF File</span>
                                                <span className="text-xs bg-gray-100 text-gray-600 px-3 py-1 rounded-md font-semibold">DOCX File</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Previously uploaded (manual) resumes */}
                                    {manualResumes.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Previously Uploaded</p>
                                            {manualResumes.map(r => (
                                                <button key={r.id} type="button" onClick={() => { setSelectedId(r.id); setUploadedFile(null); }}
                                                    className={`w-full text-left rounded-xl border-2 px-4 py-3 flex items-center gap-4 transition-all ${selectedId === r.id ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-gray-100 bg-white hover:border-gray-300 hover:bg-gray-50"}`}>
                                                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-red-50 text-red-500">
                                                        <FileText size={20} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <p className="text-sm font-bold text-gray-900 truncate">{r.file_name || r.headline || "Uploaded Resume"}</p>
                                                            {r.is_default && (
                                                                <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wide">
                                                                    Default
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-500 font-medium mt-0.5">Uploaded {fmtDate(r.created_on)}</p>
                                                    </div>
                                                    {selectedId === r.id && (
                                                        <span className="shrink-0 text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded uppercase tracking-wider">Selected</span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {tab === "saved" && (
                                <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
                                    {loadingResumes && <p className="text-sm text-gray-500 text-center py-6 font-medium">Loading your resumes…</p>}
                                    {!loadingResumes && savedResumes.length === 0 && (
                                        <div className="text-center py-8">
                                            <p className="text-sm text-gray-500 font-medium">No resumes found.</p>
                                            <p className="text-xs text-gray-400 mt-1">Upload one to get started.</p>
                                        </div>
                                    )}
                                    {!loadingResumes && savedResumes.map(r => (
                                        <button key={r.id} type="button" onClick={() => setSelectedId(r.id)}
                                            className={`w-full text-left rounded-xl border-2 px-4 py-3 flex items-center gap-4 transition-all ${selectedId === r.id ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-gray-100 bg-white hover:border-gray-300 hover:bg-gray-50"}`}>
                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${r.file_name?.endsWith(".pdf") ? "bg-red-50 text-red-500" : "bg-blue-50 text-blue-500"}`}>
                                                <FileText size={20} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <p className="text-sm font-bold text-gray-900 truncate">{r.file_name || r.headline || "Resume"}</p>
                                                    {r.is_default && (
                                                        <span className="shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded uppercase tracking-wide">
                                                            Default
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <p className="text-xs text-gray-500 font-medium tracking-wide">Updated {fmtDate(r.updated_on)}</p>
                                                    <span className="text-gray-300 mx-1">•</span>
                                                    <p className="text-xs text-gray-400">{fmt(r.file_size)}</p>
                                                </div>
                                            </div>
                                            {selectedId === r.id && (
                                                <span className="shrink-0 text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded uppercase tracking-wider">Selected</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Footer / CTA */}
                    <div className="p-6 md:p-8 bg-white border-t border-gray-100">
                        {error && <div className="mb-4 bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-lg border border-red-100 flex items-center gap-2"><Zap size={16} /> {error}</div>}

                        <div className="flex flex-col items-center">
                            <button
                                onClick={handleSubmit}
                                disabled={!selectedId || uploading}
                                className="w-full md:w-2/3 rounded-xl bg-emerald-600 py-3.5 text-base font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
                            >
                                <Zap size={18} /> Analyze Resume
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AtsAnalyzePage;