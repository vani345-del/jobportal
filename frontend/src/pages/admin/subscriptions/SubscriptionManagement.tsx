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
  Users,
  CheckCircle2,
  TrendingUp,
  Tag,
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

      const enrichedPlans: EnrichedSubscriptionPlan[] = fetchedPlans.map((plan) => {
        const categoryName = plan.consultant_category_id
          ? fetchedCategories.find((c) => c.id === plan.consultant_category_id)?.category
          : undefined;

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

        return { ...plan, categoryName, serviceNames };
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
      toast.success('Subscription plan deleted');
      setDeleteModalOpen(false);
      setDeletingPlanId(null);
      fetchData();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to delete plan');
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

  /** Derive badge purely from plan data — no hardcoded IDs */
  const getPlanBadge = (plan: EnrichedSubscriptionPlan) => {
    if (plan.is_trial) return { label: 'Trial', color: 'bg-emerald-100 text-emerald-700' };
    if (plan.is_addon) return { label: 'Add-on', color: 'bg-amber-100 text-amber-700' };
    if (plan.price === 0) return { label: 'Free', color: 'bg-gray-100 text-gray-600' };
    return { label: 'Paid', color: 'bg-green-100 text-green-700' };
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F3F1E4' }}>
      <DashboardNavbar />

      {/* ── Page header ── */}
      <div className="bg-white border-b border-gray-200 sticky top-16 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Subscription Plans</h1>
            <p className="text-xs text-gray-500 mt-0.5">Manage pricing and features for all plans</p>
          </div>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors"
            style={{ backgroundColor: '#10B981' }}
            onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#059669')}
            onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#10B981')}
          >
            <Plus className="w-4 h-4" />
            New Plan
          </button>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm text-gray-500">Loading plans...</p>
          </div>
        )}

        {/* Empty */}
        {!loading && plans.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-800 mb-1">No plans yet</h3>
            <p className="text-sm text-gray-500 mb-5">Create your first subscription plan to get started.</p>
            <button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg"
              style={{ backgroundColor: '#10B981' }}
            >
              <Plus className="w-4 h-4" /> Create Plan
            </button>
          </div>
        )}

        {/* ── Plans grid ── */}
        {!loading && plans.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {plans.map((plan) => {
              const badge = getPlanBadge(plan);
              return (
                <div
                  key={plan.id}
                  className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                  {/* Card header */}
                  <div className="px-4 pt-4 pb-3 border-b border-gray-100">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="text-sm font-bold text-gray-900 capitalize truncate">{plan.name}</h3>
                      <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.color}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{plan.description}</p>
                  </div>

                  {/* Price + duration */}
                  <div className="px-4 py-3 border-b border-gray-100 flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-gray-900">${plan.price.toFixed(2)}</span>
                    <span className="text-xs text-gray-400 font-medium">/ {plan.duration} days</span>
                  </div>

                  {/* Details */}
                  <div className="px-4 py-3 flex-1 space-y-2 text-xs">
                    {/* Free sessions */}
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-gray-500">
                        <Users className="w-3 h-3" /> Free sessions
                      </span>
                      <span className="font-bold text-emerald-600">{plan.max_free_consultant}</span>
                    </div>

                    {/* Discount */}
                    {plan.max_discount > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-gray-500">
                          <Tag className="w-3 h-3" /> Max discount
                        </span>
                        <span className="font-bold text-amber-600">{plan.max_discount}% off</span>
                      </div>
                    )}

                    {/* Category */}
                    {plan.categoryName && (
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">Category</span>
                        <span className="font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md truncate max-w-[120px]">
                          {plan.categoryName}
                        </span>
                      </div>
                    )}

                    {/* Services */}
                    {plan.serviceNames && plan.serviceNames.length > 0 && (
                      <div>
                        <p className="text-gray-500 mb-1">Services</p>
                        <div className="flex flex-wrap gap-1">
                          {plan.serviceNames.map((s, i) => (
                            <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Flags */}
                    <div className="flex flex-wrap gap-1 pt-1">
                      {plan.is_trial && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Trial
                        </span>
                      )}
                      {plan.is_addon && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                          <TrendingUp className="w-2.5 h-2.5" /> Add-on
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="px-4 pb-4 pt-2 border-t border-gray-100 flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/admin/subscriptions/edit/${plan.id}`)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors"
                      style={{ backgroundColor: '#10B981' }}
                      onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#059669')}
                      onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#10B981')}
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    {![1, 2, 3].includes(plan.id) && (
                      <button
                        onClick={() => openDeleteModal(plan.id)}
                        className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <CreateSubscriptionModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={fetchData}
      />

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900">Delete Plan?</h3>
                <p className="text-xs text-gray-500">This cannot be undone.</p>
              </div>
            </div>
            <p className="text-xs text-gray-600 mb-5">
              All data associated with this plan will be permanently removed.
            </p>
            <div className="flex gap-2">
              <button
                onClick={closeDeleteModal}
                disabled={deleting}
                className="flex-1 py-2 text-sm font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {deleting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Deleting...</> : <><Trash2 className="w-3.5 h-3.5" /> Delete</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
