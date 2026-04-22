import React, { useState, useRef, useCallback, useMemo } from 'react';
import { X, Upload, FileText, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';

interface Resume {
  id: number;
  headline: string;
  file_name?: string;
  updated_at: string;
  is_manual?: boolean;
  is_default?: boolean;
}

interface ATSResumeScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  resumes: Resume[];
  onAnalyze: (resumeId: number, jobTitle: string, jobDescription: string) => void;
  isLoading?: boolean;
}

type TabType = 'upload' | 'saved';

const ATSResumeScoreModal: React.FC<ATSResumeScoreModalProps> = ({
  isOpen,
  onClose,
  resumes,
  onAnalyze,
  isLoading = false,
}) => {
  const { getToken } = useAuth();
  const [selectedResumeId, setSelectedResumeId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('saved');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter resumes based on tab
  const uploadedResumes = useMemo(
    () => resumes.filter((r) => r.is_manual === true),
    [resumes]
  );

  const savedResumes = useMemo(
    () => resumes.filter((r) => r.is_manual !== true),
    [resumes]
  );

  const visibleResumes = activeTab === 'upload' ? uploadedResumes : savedResumes;

  // File upload handlers
  const validateFile = useCallback((file: File): string | null => {
    const ALLOWED_TYPES = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only PDF and DOCX files are supported.';
    }
    if (file.size > MAX_FILE_SIZE) {
      return 'File size must be under 5 MB.';
    }
    return null;
  }, []);

  const handleFileUpload = useCallback(
    async (file: File) => {
      const validationError = validateFile(file);
      if (validationError) {
        setUploadError(validationError);
        return;
      }

      setUploadError(null);
      setIsUploading(true);

      try {
        const token = await getToken();
        if (!token) throw new Error('Authentication required');

        // TODO: Implement actual upload API call
        // await resumeBuilderApi.uploadResumeForOptimizer(file, token);
        
        // Simulate upload
        await new Promise((resolve) => setTimeout(resolve, 1500));
        
        // Switch to uploaded tab after successful upload
        setActiveTab('upload');
      } catch (error: any) {
        console.error('Upload failed:', error);
        setUploadError(error.response?.data?.message || 'Failed to upload. Please try again.');
      } finally {
        setIsUploading(false);
      }
    },
    [getToken, validateFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFileUpload(file);
    },
    [handleFileUpload]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileUpload(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [handleFileUpload]
  );

  const handleAnalyze = () => {
    if (!selectedResumeId || !jobTitle.trim() || !jobDescription.trim()) return;
    onAnalyze(selectedResumeId, jobTitle.trim(), jobDescription.trim());
  };

  const isFormValid = selectedResumeId !== null && jobTitle.trim() !== '' && jobDescription.trim().length >= 50;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return '1 week ago';
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="relative w-full max-w-5xl max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-6 pb-4 border-b border-gray-200">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">Panda-Powered Resume Score</h2>
              <span className="text-2xl">🐼</span>
            </div>
            <p className="text-sm text-gray-600">
              Let Panda take a peek! Our AI scans your resume for keywords, formatting, and content quality to give you a clear score.
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-2 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Close modal"
          >
            <X size={24} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column - Resume Selection */}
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
                  onClick={() => setActiveTab('upload')}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === 'upload'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Upload New
                </button>
                <button
                  onClick={() => setActiveTab('saved')}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === 'saved'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Select Saved
                </button>
              </div>

              {/* Upload Area (visible when upload tab is active) */}
              {activeTab === 'upload' && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                      isDragging
                        ? 'border-emerald-500 bg-emerald-50'
                        : isUploading
                        ? 'border-gray-300 bg-gray-50 cursor-not-allowed'
                        : 'border-gray-300 bg-gray-50 hover:border-emerald-400 hover:bg-emerald-50/50'
                    }`}
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                        {isUploading ? (
                          <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Upload size={24} className="text-emerald-600" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">
                          {isUploading ? 'Uploading...' : 'Drag and drop your resume here, or click to select file'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">PDF File • DOCX File</p>
                      </div>
                    </div>
                  </div>

                  {uploadError && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                      <p className="text-sm text-red-800">{uploadError}</p>
                    </div>
                  )}
                </>
              )}

              {/* Resume List */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {visibleResumes.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-500">
                    {activeTab === 'upload' ? 'No uploaded resumes yet' : 'No saved resumes yet'}
                  </div>
                ) : (
                  visibleResumes.map((resume) => (
                    <button
                      key={resume.id}
                      onClick={() => setSelectedResumeId(resume.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                        selectedResumeId === resume.id
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                        <FileText size={20} className="text-red-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {resume.headline || resume.file_name || `Resume #${resume.id}`}
                          </p>
                          {selectedResumeId === resume.id && (
                            <span className="px-2 py-0.5 bg-emerald-500 text-white text-[10px] font-bold rounded-full flex-shrink-0">
                              SELECTED
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          Uploaded {formatDate(resume.updated_at)} • 2.4 MB
                        </p>
                      </div>
                      {selectedResumeId === resume.id && (
                        <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right Column - Job Description */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center flex-shrink-0">
                  <FileText size={20} className="text-emerald-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-emerald-600">Choose your target job</h3>
                  <p className="text-xs text-gray-500">
                    Copy and paste the full job posting to get started. The more details, the better the optimization.
                  </p>
                </div>
              </div>

              {/* Paste Description Button */}
              <button className="w-full px-4 py-2.5 bg-gray-100 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-200 transition-colors">
                Paste Description
              </button>

              {/* Job Title */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Add Title</label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Senior Software Engineer"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />
              </div>

              {/* Job Description */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                <textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Job Title: Senior Software Engineer&#10;About the Role&#10;&#10;We're a fast-growing startup looking for a Senior Software Engineer who loves building products from the ground up. You'll work closely with founders, product, and design teams to turn ideas into scalable, real-world solutions. This role is perfect for someone who enjoys ownership, impact, and moving fast.&#10;&#10;What You'll Do&#10;&#10;Build, ship, and maintain core product features end-to-end&#10;&#10;Take ownership of technical decisions and system architecture&#10;&#10;Write clean, scalable, and high-quality code&#10;&#10;Collaborate closely with product managers and designers to shape features&#10;&#10;Review code, share best practices, and mentor junior developers&#10;&#10;Debug production issues and continuously improve performance&#10;&#10;Experiment with new tools and technologies to move faster"
                  rows={12}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                />
                <p className="text-xs text-gray-500 mt-1">{jobDescription.length} characters</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-6 bg-gray-50">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm">
              <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center">
                <span className="text-xs font-bold text-emerald-600">i</span>
              </div>
              <p className="text-gray-600">
                You've used <span className="font-bold text-gray-900">1 out of 3</span> optimization credits this month.
              </p>
              <button className="text-emerald-600 font-semibold hover:text-emerald-700 transition-colors flex items-center gap-1">
                💚 Upgrade to pro!
              </button>
            </div>
            <button
              onClick={handleAnalyze}
              disabled={!isFormValid || isLoading}
              className={`px-6 py-3 rounded-lg font-semibold text-white transition-all flex items-center gap-2 ${
                isFormValid && !isLoading
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/30'
                  : 'bg-gray-300 cursor-not-allowed'
              }`}
            >
              {isLoading ? (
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
    </div>
  );
};

export default ATSResumeScoreModal;
