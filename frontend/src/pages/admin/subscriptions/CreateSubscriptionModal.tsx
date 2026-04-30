import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import { X, Loader2, Save } from 'lucide-react';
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
  max_free_consultant: string;
  consultant_category_id: string;
  consult_services_ids: number[];
  max_discount: string;
}

interface CreateSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateSubscriptionModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateSubscriptionModalProps) {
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
    max_free_consultant: '0',
    consultant_category_id: '',
    consult_services_ids: [],
    max_discount: '0',
  });

  useEffect(() => {
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [categoriesRes, servicesRes] = await Promise.all([
        axios.get(getApiUrl('/api/consultations/categories')),
        axios.get(getApiUrl('/api/consultations/master-services')),
      ]);

      setCategories(categoriesRes.data || []);
      setServices(servicesRes.data || []);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load form data');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: '',
      duration: '',
      is_trial: false,
      is_addon: false,
      max_free_consultant: '0',
      consultant_category_id: '',
      consult_services_ids: [],
      max_discount: '0',
    });
    setErrors({});
  };

  const handleClose = () => {
    resetForm();
    onClose();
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

    const maxDiscount = parseFloat(formData.max_discount);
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
        max_free_consultant: parseInt(formData.max_free_consultant),
        consultant_category_id: formData.consultant_category_id
          ? parseInt(formData.consultant_category_id)
          : null,
        consult_services_ids:
          formData.consult_services_ids.length > 0
            ? formData.consult_services_ids
            : null,
        max_discount: parseFloat(formData.max_discount),
      };

      await axios.post(getApiUrl('/api/admin/subscriptions'), payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success('Subscription plan created successfully');
      resetForm();
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to create subscription plan:', error);
      toast.error(
        error?.response?.data?.message || 'Failed to create subscription plan'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">Create Subscription Plan</h2>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-10 h-10 animate-spin text-[#059669]" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900">Basic Information</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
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

                  <div className="md:col-span-2">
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

                  <div className="md:col-span-2 flex gap-6">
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

              {/* Consultation Benefits */}
              <div className="space-y-4 border-t border-gray-200 pt-6">
                <h3 className="text-lg font-semibold text-gray-900">Consultation Benefits</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      Max Discount (%) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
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

                  <div className="md:col-span-2">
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

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Consultation Services (Optional)
                    </label>
                    <div className="border border-gray-300 rounded-lg p-4 max-h-40 overflow-y-auto">
                      {services.length === 0 ? (
                        <p className="text-sm text-gray-500">No services available</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {services.map((service) => (
                            <label
                              key={service.id}
                              className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded text-sm"
                            >
                              <input
                                type="checkbox"
                                checked={formData.consult_services_ids.includes(
                                  service.id
                                )}
                                onChange={() => handleServiceToggle(service.id)}
                                className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669]"
                              />
                              <span className="text-gray-700">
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
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-200">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={submitting || loading}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-[#059669] rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Create Plan
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}