import React, { useState } from 'react';
import axios from '../../config/axios';
import { uploadFileToCloudinary } from '../../utils/cloudinaryUpload';
import { validateFile, formatFileSize } from '../../utils/fileValidation';
import { useSubscriptionUsage } from '../../hooks/useSubscriptionUsage';
import UpgradeModal from '../modals/UpgradeModal';

interface ApplicationFormProps {
  jobId: number;
  jobTitle: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface ApplicationFormState {
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantLinkedin: string;
  resumeFile: File | null;
  resumeUrl: string;
  coverLetterFile: File | null;
  coverLetterUrl: string;
  coverLetterText: string;
  coverLetterType: 'text' | 'file';
  isUploadingResume: boolean;
  isUploadingCoverLetter: boolean;
  isSubmitting: boolean;
  errors: Record<string, string>;
}

export const ApplicationForm: React.FC<ApplicationFormProps> = ({
  jobId,
  jobTitle,
  onSuccess,
  onCancel,
}) => {
  const { checkLimit, usage, fetchUsage } = useSubscriptionUsage();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const [formState, setFormState] = useState<ApplicationFormState>({
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '',
    applicantLinkedin: '',
    resumeFile: null,
    resumeUrl: '',
    coverLetterFile: null,
    coverLetterUrl: '',
    coverLetterText: '',
    coverLetterType: 'text',
    isUploadingResume: false,
    isUploadingCoverLetter: false,
    isSubmitting: false,
    errors: {},
  });

  const updateField = (field: string, value: any) => {
    setFormState((prev) => ({
      ...prev,
      [field]: value,
      errors: { ...prev.errors, [field]: '' },
    }));
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.valid) {
      setFormState((prev) => ({
        ...prev,
        errors: { ...prev.errors, resume: validation.error || '' },
      }));
      return;
    }

    try {
      setFormState((prev) => ({ ...prev, isUploadingResume: true, errors: { ...prev.errors, resume: '' } }));

      const url = await uploadFileToCloudinary(file, {
        folder: 'job-applications/resumes',
        publicIdHint: `${formState.applicantName || 'applicant'}-resume`,
      });

      setFormState((prev) => ({
        ...prev,
        resumeFile: file,
        resumeUrl: url,
        isUploadingResume: false,
      }));
    } catch (error) {
      setFormState((prev) => ({
        ...prev,
        isUploadingResume: false,
        errors: { ...prev.errors, resume: 'Failed to upload resume. Please try again.' },
      }));
    }
  };

  const handleCoverLetterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.valid) {
      setFormState((prev) => ({
        ...prev,
        errors: { ...prev.errors, coverLetter: validation.error || '' },
      }));
      return;
    }

    try {
      setFormState((prev) => ({ ...prev, isUploadingCoverLetter: true, errors: { ...prev.errors, coverLetter: '' } }));

      const url = await uploadFileToCloudinary(file, {
        folder: 'job-applications/cover-letters',
        publicIdHint: `${formState.applicantName || 'applicant'}-cover-letter`,
      });

      setFormState((prev) => ({
        ...prev,
        coverLetterFile: file,
        coverLetterUrl: url,
        isUploadingCoverLetter: false,
      }));
    } catch (error) {
      setFormState((prev) => ({
        ...prev,
        isUploadingCoverLetter: false,
        errors: { ...prev.errors, coverLetter: 'Failed to upload cover letter. Please try again.' },
      }));
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formState.applicantName.trim()) {
      errors.applicantName = 'Name is required';
    }

    if (!formState.applicantEmail.trim()) {
      errors.applicantEmail = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.applicantEmail)) {
      errors.applicantEmail = 'Please enter a valid email address';
    }

    if (formState.applicantPhone && !/^[\d\s\-\+\(\)]+$/.test(formState.applicantPhone)) {
      errors.applicantPhone = 'Please enter a valid phone number';
    }

    if (formState.applicantLinkedin && !/^https?:\/\/(www\.)?linkedin\.com\/.+/.test(formState.applicantLinkedin)) {
      errors.applicantLinkedin = 'Please enter a valid LinkedIn URL';
    }

    if (!formState.resumeUrl && !formState.coverLetterUrl && !formState.coverLetterText.trim()) {
      errors.general = 'Please provide either a resume or cover letter';
    }

    setFormState((prev) => ({ ...prev, errors }));
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    // Check subscription limit before submitting
    const limitCheck = await checkLimit('apply');
    if (!limitCheck.allowed) {
      await fetchUsage(); // Refresh usage stats
      setShowUpgradeModal(true);
      return;
    }

    try {
      setFormState((prev) => ({ ...prev, isSubmitting: true }));

      // Build payload, omitting empty/undefined values
      const payload: Record<string, string> = {
        applicantName: formState.applicantName.trim(),
        applicantEmail: formState.applicantEmail.trim(),
      };
      if (formState.applicantPhone?.trim()) payload.applicantPhone = formState.applicantPhone.trim();
      if (formState.applicantLinkedin?.trim()) payload.applicantLinkedin = formState.applicantLinkedin.trim();
      if (formState.resumeUrl) payload.resumeUrl = formState.resumeUrl;
      if (formState.coverLetterUrl) payload.coverLetterUrl = formState.coverLetterUrl;
      if (formState.coverLetterType === 'text' && formState.coverLetterText?.trim()) {
        payload.coverLetterText = formState.coverLetterText.trim();
      }

      await axios.post(`/careers/public/${jobId}/apply`, payload);

      onSuccess();
    } catch (error: any) {
      console.error('Error submitting application:', error);

      // Check if error is due to subscription limit
      if (error?.response?.status === 401 && error?.response?.data?.message?.includes('limit')) {
        await fetchUsage(); // Refresh usage stats
        setShowUpgradeModal(true);
        setFormState((prev) => ({ ...prev, isSubmitting: false }));
        return;
      }

      const message =
        error?.response?.data?.message ||
        (Array.isArray(error?.response?.data?.message)
          ? error.response.data.message.join(', ')
          : null) ||
        'Failed to submit application. Please try again.';
      setFormState((prev) => ({
        ...prev,
        isSubmitting: false,
        errors: { ...prev.errors, general: Array.isArray(message) ? message.join(', ') : message },
      }));
    }
  };

  return (
    <>
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureType="apply"
        usageStats={usage}
      />

      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto bg-white rounded-lg shadow-md p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Apply for: {jobTitle}</h2>
        </div>

        {formState.errors.general && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800 text-sm">{formState.errors.general}</p>
          </div>
        )}

        {/* Personal Information */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Personal Information</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formState.applicantName}
                onChange={(e) => updateField('applicantName', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="John Doe"
              />
              {formState.errors.applicantName && (
                <p className="mt-1 text-sm text-red-600">{formState.errors.applicantName}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={formState.applicantEmail}
                onChange={(e) => updateField('applicantEmail', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="john@example.com"
              />
              {formState.errors.applicantEmail && (
                <p className="mt-1 text-sm text-red-600">{formState.errors.applicantEmail}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="tel"
                value={formState.applicantPhone}
                onChange={(e) => updateField('applicantPhone', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="+1 (555) 123-4567"
              />
              {formState.errors.applicantPhone && (
                <p className="mt-1 text-sm text-red-600">{formState.errors.applicantPhone}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={formState.applicantLinkedin}
                onChange={(e) => updateField('applicantLinkedin', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="https://linkedin.com/in/johndoe"
              />
              {formState.errors.applicantLinkedin && (
                <p className="mt-1 text-sm text-red-600">{formState.errors.applicantLinkedin}</p>
              )}
            </div>
          </div>
        </div>

        {/* Documents */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Documents</h3>

          {/* Resume Upload */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Resume <span className="text-red-500">*</span>
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center">
              {formState.resumeUrl ? (
                <div className="flex items-center justify-between bg-green-50 p-4 rounded-md">
                  <div className="flex items-center">
                    <svg className="w-6 h-6 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-sm text-gray-700">
                      {formState.resumeFile?.name} ({formatFileSize(formState.resumeFile?.size || 0)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormState((prev) => ({ ...prev, resumeFile: null, resumeUrl: '' }))}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleResumeUpload}
                    disabled={formState.isUploadingResume}
                    className="hidden"
                    id="resume-upload"
                  />
                  <label
                    htmlFor="resume-upload"
                    className="cursor-pointer inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {formState.isUploadingResume ? 'Uploading...' : 'Upload Resume'}
                  </label>
                  <p className="mt-2 text-xs text-gray-500">PDF, DOC, or DOCX (Max 10MB)</p>
                </>
              )}
            </div>
            {formState.errors.resume && (
              <p className="mt-1 text-sm text-red-600">{formState.errors.resume}</p>
            )}
          </div>

          {/* Cover Letter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Cover Letter <span className="text-red-500">*</span>
            </label>

            <div className="flex gap-4 mb-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={formState.coverLetterType === 'text'}
                  onChange={() => updateField('coverLetterType', 'text')}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Write cover letter</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={formState.coverLetterType === 'file'}
                  onChange={() => updateField('coverLetterType', 'file')}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Upload file</span>
              </label>
            </div>

            {formState.coverLetterType === 'text' ? (
              <textarea
                value={formState.coverLetterText}
                onChange={(e) => updateField('coverLetterText', e.target.value)}
                rows={8}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Tell us why you're interested in this position..."
              />
            ) : (
              <div className="border-2 border-dashed border-gray-300 rounded-md p-6 text-center">
                {formState.coverLetterUrl ? (
                  <div className="flex items-center justify-between bg-green-50 p-4 rounded-md">
                    <div className="flex items-center">
                      <svg className="w-6 h-6 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-sm text-gray-700">
                        {formState.coverLetterFile?.name} ({formatFileSize(formState.coverLetterFile?.size || 0)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormState((prev) => ({ ...prev, coverLetterFile: null, coverLetterUrl: '' }))}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleCoverLetterUpload}
                      disabled={formState.isUploadingCoverLetter}
                      className="hidden"
                      id="cover-letter-upload"
                    />
                    <label
                      htmlFor="cover-letter-upload"
                      className="cursor-pointer inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                    >
                      {formState.isUploadingCoverLetter ? 'Uploading...' : 'Upload Cover Letter'}
                    </label>
                    <p className="mt-2 text-xs text-gray-500">PDF, DOC, or DOCX (Max 10MB)</p>
                  </>
                )}
              </div>
            )}
            {formState.errors.coverLetter && (
              <p className="mt-1 text-sm text-red-600">{formState.errors.coverLetter}</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={formState.isSubmitting}
            className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={formState.isSubmitting || formState.isUploadingResume || formState.isUploadingCoverLetter}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {formState.isSubmitting ? 'Submitting...' : 'Submit Application'}
          </button>
        </div>
      </form>
    </>
  );
};
