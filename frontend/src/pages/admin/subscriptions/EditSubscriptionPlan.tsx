import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../config/api';
import toast from 'react-hot-toast';

interface ConsultationCategory {
  id: number;
  category: string;
}

interface ConsultationService {
  id: number;
  service: string;
}

interface FormData {
  name: string;
  description: string;
  price: string;
  duration: string;
  is_trial: boolean;
  is_addon: boolean;
  // Usage limits
  max_resumes_download: string;
  max_cover_letters_download: string;
  max_jobs_apply: string;
  max_jobs_tailor: string;
  max_ats_checks: string;
  max_job_match: string;
  max_resumes_build: string;
  // Consultation benefits
  max_free_consultant: string;
  consultant_category_id: string;
  consult_services_ids: number[];
  max_discount: string;
  features: string[];
}

export default function EditSubscriptionPlan() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<ConsultationCategory[]>([]);
  const [services, setServices] = useState<ConsultationService[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    price: '',
    duration: '',
    is_trial: false,
    is_addon: false,
    // Usage limits
    max_resumes_download: '0',
    max_cover_letters_download: '0',
    max_jobs_apply: '0',
    max_jobs_tailor: '0',
    max_ats_checks: '0',
    max_job_match: '0',
    max_resumes_build: '0',
    // Consultation benefits
    max_free_consultant: '0',
    consultant_category_id: '',
    consult_services_ids: [],
    max_discount: '0',
    features: [],
  });

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const [planRes, categoriesRes, servicesRes] = await Promise.all([
        axios.get(getApiUrl(`/api/admin/subscriptions/${id}`), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(getApiUrl('/api/consultations/categories')),
        axios.get(getApiUrl('/api/consultations/master-services')),
      ]);

      const plan = planRes.data;
      setCategories(categoriesRes.data || []);
      setServices(servicesRes.data || []);

      // Handle consult_services_ids which might be a string (JSON), array, or null
      let serviceIds: number[] = [];
      if (plan.consult_services_ids) {
        if (Array.isArray(plan.consult_services_ids)) {
          serviceIds = plan.consult_services_ids;
        } else if (typeof plan.consult_services_ids === 'string') {
          try {
            const parsed = JSON.parse(plan.consult_services_ids);
            serviceIds = Array.isArray(parsed) ? parsed : [];
          } catch {
            serviceIds = [];
          }
        }
      }

      // Handle features which might be a string (JSON), array, or null
      let features: string[] = [];
      if (plan.features) {
        if (Array.isArray(plan.features)) {
          features = plan.features;
        } else if (typeof plan.features === 'string') {
          try {
            const parsed = JSON.parse(plan.features);
            features = Array.isArray(parsed) ? parsed : [];
          } catch {
            features = [];
          }
        }
      }

      setFormData({
        name: plan.name || '',
        description: plan.description || '',
        price: plan.price?.toString() || '',
        duration: plan.duration?.toString() || '',
        is_trial: plan.is_trial || false,
        is_addon: plan.is_addon || false,
        // Usage limits
        max_resumes_download: plan.max_resumes_download?.toString() || '0',
        max_cover_letters_download: plan.max_cover_letters_download?.toString() || '0',
        max_jobs_apply: plan.max_jobs_apply?.toString() || '0',
        max_jobs_tailor: plan.max_jobs_tailor?.toString() || '0',
        max_ats_checks: plan.max_ats_checks?.toString() || '0',
        max_job_match: plan.max_job_match?.toString() || '0',
        max_resumes_build: plan.max_resumes_build?.toString() || '0',
        // Consultation benefits
        max_free_consultant: plan.max_free_consultant?.toString() || '0',
        consultant_category_id: plan.consultant_category_id?.toString() || '',
        consult_services_ids: serviceIds,
        max_discount: plan.max_discount?.toString() || '0',
        features: features,
      });
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load subscription plan');
      navigate('/admin/subscriptions');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    field: keyof FormData,
    value: string | boolean | number[]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleServiceToggle = (serviceId: number) => {
    setFormData((prev) => {
      const currentServices = prev.consult_services_ids;
      const newServices = currentServices.includes(serviceId)
        ? currentServices.filter((id) => id !== serviceId)
        : [...currentServices, serviceId];
      return { ...prev, consult_services_ids: newServices };
    });
  };

  const handleAddFeature = () => {
    setFormData((prev) => ({
      ...prev,
      features: [...prev.features, ''],
    }));
  };

  const handleFeatureChange = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.map((feature, i) => (i === index ? value : feature)),
    }));
  };

  const handleRemoveFeature = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Plan name is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }

    const price = parseFloat(formData.price);
    if (isNaN(price) || price < 0) {
      newErrors.price = 'Valid price is required';
    }

    const duration = parseInt(formData.duration);
    if (isNaN(duration) || duration <= 0) {
      newErrors.duration = 'Valid duration is required';
    }

    const maxFreeConsultant = parseInt(formData.max_free_consultant);
    if (isNaN(maxFreeConsultant) || maxFreeConsultant < 0) {
      newErrors.max_free_consultant = 'Valid number is required';
    }

    const maxDiscount = parseInt(formData.max_discount);
    if (isNaN(maxDiscount) || maxDiscount < 0 || maxDiscount > 100) {
      newErrors.max_discount = 'Discount must be between 0 and 100';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      toast.error('Please fix the errors in the form');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getToken();

      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        price: parseFloat(formData.price),
        duration: parseInt(formData.duration),
        is_trial: formData.is_trial,
        is_addon: formData.is_addon,
        // Usage limits
        max_resumes_download: parseInt(formData.max_resumes_download) || 0,
        max_cover_letters_download: parseInt(formData.max_cover_letters_download) || 0,
        max_jobs_apply: parseInt(formData.max_jobs_apply) || 0,
        max_jobs_tailor: parseInt(formData.max_jobs_tailor) || 0,
        max_ats_checks: parseInt(formData.max_ats_checks) || 0,
        max_job_match: parseInt(formData.max_job_match) || 0,
        max_resumes_build: parseInt(formData.max_resumes_build) || 0,
        // Consultation benefits
        max_free_consultant: parseInt(formData.max_free_consultant),
        consultant_category_id: formData.consultant_category_id
          ? parseInt(formData.consultant_category_id)
          : null,
        consult_services_ids:
          formData.consult_services_ids.length > 0
            ? formData.consult_services_ids
            : null,
        max_discount: parseInt(formData.max_discount) || 0,
        features: formData.features.filter(f => f.trim() !== ''), // Remove empty features
      };

      await axios.patch(getApiUrl(`/api/admin/subscriptions/${id}`), payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success('Subscription plan updated successfully');
      navigate('/admin/subscriptions');
    } catch (error: any) {
      console.error('Failed to update subscription plan:', error);
      toast.error(
        error?.response?.data?.message || 'Failed to update subscription plan'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <DashboardNavbar />
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-10 h-10 animate-spin text-[#059669]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNavbar />

      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            onClick={() => navigate('/admin/subscriptions')}
            className="inline-flex items-center gap-2 text-[#059669] font-semibold text-sm hover:underline mb-4"
          >
            <ArrowLeft size={16} />
            Back to Subscription Plans
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Edit Subscription Plan
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Update subscription plan details and consultation benefits
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              Basic Information
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Plan Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                    errors.name ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="e.g., Premium Plan"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-600">{errors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={3}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                    errors.description ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Describe the plan benefits..."
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-red-600">{errors.description}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Price (USD) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => handleChange('price', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                      errors.price ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="0.00"
                  />
                  {errors.price && (
                    <p className="mt-1 text-xs text-red-600">{errors.price}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Duration (days) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.duration}
                    onChange={(e) => handleChange('duration', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                      errors.duration ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="30"
                  />
                  {errors.duration && (
                    <p className="mt-1 text-xs text-red-600">{errors.duration}</p>
                  )}
                </div>
              </div>

              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_trial}
                    onChange={(e) => handleChange('is_trial', e.target.checked)}
                    className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669]"
                  />
                  <span className="text-sm text-gray-700">Trial Plan</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_addon}
                    onChange={(e) => handleChange('is_addon', e.target.checked)}
                    className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669]"
                  />
                  <span className="text-sm text-gray-700">Add-on Plan</span>
                </label>
              </div>
            </div>
          </div>

          {/* Features Section */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              Plan Features
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              These features will be displayed on the pricing page. Add bullet points that describe what's included in this plan.
            </p>

            <div className="space-y-3">
              {formData.features.map((feature, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    type="text"
                    value={feature}
                    onChange={(e) => handleFeatureChange(index, e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                    placeholder="e.g., Advanced Resume Builder"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveFeature(index)}
                    className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove feature"
                  >
                    ✕
                  </button>
                </div>
              ))}
              
              <button
                type="button"
                onClick={handleAddFeature}
                className="w-full px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-600 hover:border-[#059669] hover:text-[#059669] transition-colors"
              >
                + Add Feature
              </button>
            </div>
          </div>

          {/* Usage Limits Section */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              Usage Limits
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              Set the maximum number of actions users can perform with this plan. Use 0 for no access, or a high number (e.g., 999999) for unlimited.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Resumes Build
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_resumes_build}
                  onChange={(e) => handleChange('max_resumes_build', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of resumes user can build</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Resumes Download
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_resumes_download}
                  onChange={(e) => handleChange('max_resumes_download', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of resume downloads allowed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Cover Letters Download
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_cover_letters_download}
                  onChange={(e) => handleChange('max_cover_letters_download', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of cover letter downloads allowed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Jobs Apply
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_jobs_apply}
                  onChange={(e) => handleChange('max_jobs_apply', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of job applications allowed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Jobs Tailor
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_jobs_tailor}
                  onChange={(e) => handleChange('max_jobs_tailor', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of resume tailoring actions allowed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max ATS Checks
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_ats_checks}
                  onChange={(e) => handleChange('max_ats_checks', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of ATS score checks allowed</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Job Match
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_job_match}
                  onChange={(e) => handleChange('max_job_match', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-500">Number of job match analyses allowed</p>
              </div>
            </div>
          </div>

          {/* Consultation Benefits */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              Consultation Benefits
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Free Consultations <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.max_free_consultant}
                  onChange={(e) =>
                    handleChange('max_free_consultant', e.target.value)
                  }
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                    errors.max_free_consultant
                      ? 'border-red-500'
                      : 'border-gray-300'
                  }`}
                  placeholder="0"
                />
                {errors.max_free_consultant && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.max_free_consultant}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  Number of free consultations included in this plan
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Consultation Category (Optional)
                </label>
                <select
                  value={formData.consultant_category_id}
                  onChange={(e) =>
                    handleChange('consultant_category_id', e.target.value)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]"
                >
                  <option value="">All Categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.category}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  Restrict free consultations to a specific category
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Consultation Services (Optional)
                </label>
                <div className="border border-gray-300 rounded-lg p-4 max-h-60 overflow-y-auto">
                  {services.length === 0 ? (
                    <p className="text-sm text-gray-500">No services available</p>
                  ) : (
                    <div className="space-y-2">
                      {services.map((service) => (
                        <label
                          key={service.id}
                          className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={formData.consult_services_ids.includes(
                              service.id
                            )}
                            onChange={() => handleServiceToggle(service.id)}
                            className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669]"
                          />
                          <span className="text-sm text-gray-700">
                            {service.service}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Select specific services eligible for free consultations
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Discount (%) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  value={formData.max_discount}
                  onChange={(e) => handleChange('max_discount', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#059669] ${
                    errors.max_discount ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="0"
                />
                {errors.max_discount && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.max_discount}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  Maximum discount percentage for paid consultations
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/subscriptions')}
              disabled={submitting}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-[#059669] rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Update Plan
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
