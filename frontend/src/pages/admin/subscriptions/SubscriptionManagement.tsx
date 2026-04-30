import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import {
  Plus,
  Edit2,
  Trash2,
  Loader2,
  AlertCircle,
  Package,
  DollarSign,
  Clock,
  Users,
  CheckCircle2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import CreateSubscriptionModal from './CreateSubscriptionModal';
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

interface SubscriptionPlan {
  id: number;
  name: string;
  description: string;
  price: number;
  duration: number;
  is_trial: boolean;
  is_addon: boolean;
  max_free_consultant: number;
  consultant_category_id: number | null;
  consult_services_ids: number[] | null;
  max_discount: number;
  created_at: string;
  updated_at: string;
}

interface EnrichedSubscriptionPlan extends SubscriptionPlan {
  categoryName?: string;
  serviceNames?: string[];
}

export default function SubscriptionManagement() {
  const navigate = useNavigate();
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<EnrichedSubscriptionPlan[]>([]);
  const [categories, setCategories] = useState<ConsultationCategory[]>([]);
  const [services, setServices] = useState<ConsultationService[]>([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const [plansRes, categoriesRes, servicesRes] = await Promise.all([
        axios.get(getApiUrl('/api/admin/subscriptions'), {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(getApiUrl('/api/consultations/categories')),
        axios.get(getApiUrl('/api/consultations/master-services')),
      ]);

      const fetchedPlans: SubscriptionPlan[] = plansRes.data || [];
      const fetchedCategories: ConsultationCategory[] = categoriesRes.data || [];
      const fetchedServices: ConsultationService[] = servicesRes.data || [];

      setCategories(fetchedCategories);
      setServices(fetchedServices);

      // Enrich plans with category and service names
      const enrichedPlans: EnrichedSubscriptionPlan[] = fetchedPlans.map((plan) => {
        const categoryName = plan.consultant_category_id
          ? fetchedCategories.find((c) => c.id === plan.consultant_category_id)?.category
          : undefined;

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

        const serviceNames = serviceIds.length > 0
          ? serviceIds
              .map((id) => fetchedServices.find((s) => s.id === id)?.service)
              .filter(Boolean) as string[]
          : undefined;

        return {
          ...plan,
          categoryName,
          serviceNames,
        };
      });

      setPlans(enrichedPlans);
    } catch (error) {
      console.error('Failed to fetch subscription data:', error);
      toast.error('Failed to load subscription plans');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingPlanId) return;

    setDeleting(true);
    try {
      const token = await getToken();
      await axios.delete(getApiUrl(`/api/admin/subscriptions/${deletingPlanId}`), {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success('Subscription plan deleted successfully');
      setDeleteModalOpen(false);
      setDeletingPlanId(null);
      fetchData();
    } catch (error: any) {
      console.error('Failed to delete subscription plan:', error);
      toast.error(error?.response?.data?.message || 'Failed to delete subscription plan');
    } finally {
      setDeleting(false);
    }
  };

  const openDeleteModal = (planId: number) => {
    setDeletingPlanId(planId);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDeletingPlanId(null);
  };

  const handleCreateSuccess = () => {
    fetchData(); // Refresh the list
  };

  // Helper function to get plan card styling
  const getPlanCardStyle = (plan: EnrichedSubscriptionPlan) => {
    if (plan.id === 2) {
      // Basic plan - Most Popular
      return {
        border: 'border-[#2563EB]',
        bg: 'bg-gradient-to-br from-[#2563EB]/5 to-[#2563EB]/10',
        badge: 'bg-[#2563EB] text-white',
        badgeText: 'Most Popular',
        icon: Sparkles,
      };
    }
    if (plan.is_trial) {
      return {
        border: 'border-green-400',
        bg: 'bg-gradient-to-br from-green-50 to-emerald-50',
        badge: 'bg-green-500 text-white',
        badgeText: 'Trial',
        icon: CheckCircle2,
      };
    }
    if (plan.is_addon) {
      return {
        border: 'border-orange-400',
        bg: 'bg-gradient-to-br from-orange-50 to-amber-50',
        badge: 'bg-[#F97316] text-white',
        badgeText: 'Add-on',
        icon: TrendingUp,
      };
    }
    return {
      border: 'border-gray-200',
      bg: 'bg-white',
      badge: 'bg-gray-100 text-gray-700',
      badgeText: 'Standard',
      icon: Package,
    };
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F5FBFF] via-white to-[#F5FBFF]">
      <DashboardNavbar />

      {/* Header with gradient background */}
      <div className="bg-gradient-to-r from-[#2563EB] to-[#1E40AF] border-b border-blue-600 sticky top-20 z-10 shadow-lg">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <Package className="w-6 h-6 text-white" />
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold text-white">
                  Subscription Plans
                </h1>
              </div>
              <p className="mt-1 text-sm text-blue-100 ml-15">
                Manage and customize your subscription offerings
              </p>
            </div>
            <button
              onClick={() => setCreateModalOpen(true)}
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#2563EB] bg-white rounded-xl hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
            >
              <Plus className="w-5 h-5" />
              Create New Plan
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="relative">
              <div className="w-20 h-20 border-4 border-[#2563EB]/20 border-t-[#2563EB] rounded-full animate-spin"></div>
              <Package className="w-8 h-8 text-[#2563EB] absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" />
            </div>
            <p className="mt-4 text-sm font-medium text-gray-600">Loading subscription plans...</p>
          </div>
        ) : plans.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-16 text-center">
            <div className="w-24 h-24 bg-gradient-to-br from-[#2563EB]/10 to-[#2563EB]/20 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Package className="h-12 w-12 text-[#2563EB]" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3">No subscription plans yet</h3>
            <p className="text-base text-gray-600 mb-8 max-w-md mx-auto">
              Get started by creating your first subscription plan. Define pricing, features, and benefits for your users.
            </p>
            <button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1E40AF] transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
            >
              <Plus className="w-5 h-5" />
              Create Your First Plan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {plans.map((plan) => {
              const cardStyle = getPlanCardStyle(plan);
              const IconComponent = cardStyle.icon;

              return (
                <div
                  key={plan.id}
                  className={`${cardStyle.bg} rounded-2xl border-2 ${cardStyle.border} shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden group hover:scale-105 transform`}
                >
                  {/* Header with gradient */}
                  <div className="p-6 relative">
                    {/* Badge */}
                    <div className="absolute top-4 right-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ${cardStyle.badge} text-xs font-bold shadow-md`}>
                        <IconComponent className="w-3.5 h-3.5" />
                        {cardStyle.badgeText}
                      </span>
                    </div>

                    {/* Plan Name */}
                    <div className="mb-4 pr-20">
                      <h3 className="text-2xl font-bold text-gray-900 mb-2 capitalize">
                        {plan.name}
                      </h3>
                      <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                        {plan.description}
                      </p>
                    </div>

                    {/* Price Display */}
                    <div className="flex items-baseline gap-2 mb-6">
                      <span className="text-5xl font-bold text-gray-900">
                        ${plan.price.toFixed(0)}
                      </span>
                      <div className="flex flex-col">
                        {plan.price % 1 !== 0 && (
                          <span className="text-xl font-bold text-gray-600">
                            .{(plan.price % 1).toFixed(2).split('.')[1]}
                          </span>
                        )}
                        <span className="text-sm text-gray-500 font-medium">
                          / {plan.duration} days
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(`/admin/subscriptions/edit/${plan.id}`)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1E40AF] transition-all shadow-md hover:shadow-lg"
                      >
                        <Edit2 className="w-4 h-4" />
                        Edit
                      </button>
                      {/* HIDE DELETE BUTTON FOR MAIN PLANS: Free (1), Basic (2), Premium (3) */}
                      {![1, 2, 3].includes(plan.id) && (
                        <button
                          onClick={() => openDeleteModal(plan.id)}
                          className="px-4 py-2.5 text-sm font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-all shadow-md hover:shadow-lg"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Details Section */}
                  <div className="px-6 pb-6 space-y-4">
                    {/* Consultation Benefits */}
                    <div className="bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-gray-200/50">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-[#10B981]/10 rounded-lg flex items-center justify-center">
                          <Users className="w-4 h-4 text-[#10B981]" />
                        </div>
                        <span className="text-sm font-bold text-gray-900">
                          Consultation Benefits
                        </span>
                      </div>

                      <div className="space-y-2.5 text-sm">
                        <div className="flex items-center justify-between py-1">
                          <span className="text-gray-600 font-medium">Free Sessions:</span>
                          <span className="font-bold text-[#10B981] text-base">
                            {plan.max_free_consultant}
                          </span>
                        </div>

                        {plan.categoryName && (
                          <div className="flex items-center justify-between py-1">
                            <span className="text-gray-600 font-medium">Category:</span>
                            <span className="font-semibold text-gray-900 text-xs bg-gray-100 px-2 py-1 rounded-lg">
                              {plan.categoryName}
                            </span>
                          </div>
                        )}

                        {plan.serviceNames && plan.serviceNames.length > 0 && (
                          <div className="pt-2 border-t border-gray-200">
                            <span className="text-gray-600 font-medium block mb-2">Available Services:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {plan.serviceNames.map((serviceName, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#2563EB]/10 text-[#2563EB] text-xs font-semibold"
                                >
                                  {serviceName}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {plan.max_discount > 0 && (
                          <div className="flex items-center justify-between py-1 pt-2 border-t border-gray-200">
                            <span className="text-gray-600 font-medium">Max Discount:</span>
                            <span className="font-bold text-[#F97316] text-base">
                              {plan.max_discount}% OFF
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Additional Badges */}
                    <div className="flex flex-wrap gap-2">
                      {plan.is_trial && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-100 text-green-700 text-xs font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Trial Period
                        </span>
                      )}
                      {plan.is_addon && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-100 text-orange-700 text-xs font-bold">
                          <TrendingUp className="w-3 h-3" />
                          Boost Add-on
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Subscription Modal */}
      <CreateSubscriptionModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* Delete Confirmation Modal - Redesigned */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in duration-200">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-red-100 flex items-center justify-center">
                <AlertCircle className="w-7 h-7 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Delete Plan?</h3>
                <p className="text-sm text-gray-500 mt-0.5">This action is permanent</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-8 leading-relaxed">
              Are you sure you want to delete this subscription plan? All associated data will be permanently removed and cannot be recovered.
            </p>

            <div className="flex gap-3">
              <button
                onClick={closeDeleteModal}
                disabled={deleting}
                className="flex-1 px-5 py-3 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 px-5 py-3 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete Plan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
