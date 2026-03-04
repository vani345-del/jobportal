import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { X, Upload, FileText, Zap } from "lucide-react";

import { resumeBuilderApi, type ResumeListItem } from "../resume-builder/api/resumeBuilderApi";

const ALLOWED_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
];
const MAX_SIZE = 5 * 1024 * 1024;

const fmt = (bytes?: number) => bytes ? (bytes / (1024 * 1024)).toFixed(1) + " MB" : "";
const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "";

export const AtsAnalyzePage: React.FC = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const [tab, setTab] = useState<"upload" | "saved">("upload");
    const [resumes, setResumes] = useState<ResumeListItem[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [jobTitle, setJobTitle] = useState("");
    const [jobDesc, setJobDesc] = useState("");
    const [loadingResumes, setLoadingResumes] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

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
                is_manual: up.is_manual,
                file_size: up.file_size,
            };
            setResumes(prev => [newItem, ...prev]);
            setSelectedId(up.id);
            setTab("saved");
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
        if (!jobTitle.trim() || !jobDesc.trim()) { setError("Please provide a job title and description."); return; }
        navigate("/ats-check/generating", {
            state: { resume_id: selectedId, job_title: jobTitle, job_description: jobDesc },
        });
    };

    return (
        <div className="flex items-start justify-center min-h-screen py-8 px-4">
            <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
                    <div className="text-center flex-1">
                        <h1 className="text-xl font-bold text-gray-900">Panda-Powered Resume Score 🐼</h1>
                        <p className="text-xs text-gray-500 mt-0.5">Let Panda take a peek! Our AI scans your resume for keywords, formatting, and content quality to give you a clear score.</p>
                    </div>
                    <button onClick={() => navigate("/ats-check")} className="ml-4 text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100">
                        <X size={20} />
                    </button>
                </div>

                <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-100">
                    {/* Left - Resume */}
                    <div className="p-5 md:p-6">
                        <h2 className="text-sm font-bold text-gray-900 mb-3">Select a resume to Analyse</h2>
                        {/* Tabs */}
                        <div className="flex gap-1 mb-4 bg-gray-100 rounded-xl p-1">
                            <button
                                onClick={() => setTab("upload")}
                                className={`flex-1 text-xs font-semibold py-1.5 rounded-lg transition-colors ${tab === "upload" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                            >Upload New</button>
                            <button
                                onClick={() => setTab("saved")}
                                className={`flex-1 text-xs font-semibold py-1.5 rounded-lg transition-colors ${tab === "saved" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                            >Select Saved</button>
                        </div>

                        {tab === "upload" && (
                            <div
                                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={handleDrop}
                                onClick={() => fileRef.current?.click()}
                                className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors h-40 ${dragging ? "border-emerald-500 bg-emerald-50" : "border-gray-300 hover:border-emerald-400 hover:bg-emerald-50/30"}`}
                            >
                                <input ref={fileRef} type="file" className="hidden" accept={ALLOWED_TYPES.join(",")} onChange={handleFileChange} />
                                <Upload size={28} className="text-gray-300 mb-2" />
                                <p className="text-xs font-semibold text-gray-700 mb-1">Drag and drop your resume here, or click to select file</p>
                                {uploading ? (
                                    <p className="text-xs text-emerald-600 font-medium">Uploading…</p>
                                ) : (
                                    <div className="flex gap-2 mt-1">
                                        <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-medium">PDF File</span>
                                        <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-medium">DOCX File</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {tab === "saved" && (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {loadingResumes && <p className="text-xs text-gray-400 text-center py-4">Loading…</p>}
                                {!loadingResumes && resumes.length === 0 && (
                                    <p className="text-xs text-gray-400 text-center py-4">No resumes yet. Upload one first.</p>
                                )}
                                {!loadingResumes && resumes.map(r => (
                                    <button key={r.id} type="button" onClick={() => setSelectedId(r.id)}
                                        className={`w-full text-left rounded-xl border px-3 py-2.5 flex items-center gap-3 transition-all ${selectedId === r.id ? "border-emerald-500 bg-emerald-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                                        <div className={`w-8 h-9 rounded flex items-center justify-center shrink-0 ${r.file_name?.endsWith(".pdf") ? "bg-red-100" : "bg-blue-100"}`}>
                                            <FileText size={16} className={r.file_name?.endsWith(".pdf") ? "text-red-600" : "text-blue-600"} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-semibold text-gray-900 truncate">{r.file_name || r.headline || "Resume"}</p>
                                            <p className="text-[10px] text-gray-400">Uploaded {fmtDate(r.updated_on)} · {fmt(r.file_size)}</p>
                                        </div>
                                        {selectedId === r.id && (
                                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded uppercase">Details</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right - Job */}
                    <div className="p-5 md:p-6 flex flex-col">
                        <h2 className="text-sm font-bold text-gray-900 mb-1">Choose your target job</h2>
                        <p className="text-xs text-gray-500 mb-4">Copy and paste a job posting to get started. The more details, the better the optimisation.</p>
                        <p className="text-xs font-semibold text-gray-700 mb-2">Paste Description</p>
                        <div className="flex flex-col h-full gap-3">
                            <div>
                                <p className="text-[10px] text-gray-500 mb-1">Description</p>
                                <input
                                    type="text"
                                    value={jobTitle}
                                    onChange={e => setJobTitle(e.target.value)}
                                    placeholder="Job Title: e.g. Senior Software Engineer"
                                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-400 bg-white"
                                />
                            </div>
                            <textarea
                                value={jobDesc}
                                onChange={e => setJobDesc(e.target.value)}
                                placeholder="Paste the full job description here…"
                                rows={10}
                                className="flex-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-400 resize-none bg-gray-50"
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 pb-6 pt-4 border-t border-gray-100">
                    {error && <p className="text-xs text-red-600 mb-3 text-center">{error}</p>}
                    <button
                        onClick={handleSubmit}
                        disabled={!selectedId || uploading}
                        className="w-full rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2"
                    >
                        <Zap size={16} /> Check ATS Now!
                    </button>
                    <p className="text-center text-[11px] text-gray-400 mt-3">
                        <span className="inline-flex items-center gap-1">ℹ You've used 1 out of 3 optimization credits this month, want need more?{" "}
                            <button className="text-emerald-600 font-semibold hover:underline">⚡ Upgrade to pro!</button>
                        </span>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AtsAnalyzePage;
