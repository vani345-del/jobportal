import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { ArrowLeft, Search, Filter, Loader2, Calendar, FileText } from 'lucide-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { getApiUrl } from '../../../../config/api';
import { formatUtcToLocal } from '../../../../lib/dateTime';
import {
  fetchConsultationBenefits,
  isServiceEligibleForFree,
  type ConsultationBenefits,
} from '../../../../services/consultationBenefitsApi';

interface MasterService {
  id: number;
  service: string;
  description: string;
  default_price: number;
  default_duration_minutes: number;
  status?: boolean;
  icon?: string | null;
  category?: {
    id?: number;
    category?: string;
  };
}

function ServiceCardIcon({
  icon,
  serviceName,
}: {
  icon?: string | null;
  serviceName?: string;
}) {
  const [hasImageError, setHasImageError] = useState(false);
  const normalizedIcon = (icon || '').trim();
  const isUrlIcon = /^https?:\/\//i.test(normalizedIcon);

  if (!normalizedIcon || hasImageError) {
    return <FileText size={18} />;
  }

  if (!isUrlIcon) {
    return <span className="text-sm font-semibold leading-none">{normalizedIcon}</span>;
  }

  return (
    <img
      src={normalizedIcon}
      alt={`${serviceName || 'Service'} icon`}
      className="w-5 h-5 object-contain"
      onError={() => setHasImageError(true)}
    />
  );
}

interface PastConsultation {
  id: number;
  scheduled_at: string;
  status: number;
  service?: {
    title?: string;
    service?: string;
  };
  consultant?: {
    consultant?: {
      first_name?: string;
      last_name?: string;
    };
  };
}

const STATUS_LABELS: Record<number, string> = {
  1: 'Pending',
  2: 'Confirmed',
  3: 'Rejected',
  4: 'Cancelled',
  5: 'Rescheduled',
  6: 'Completed',
  7: 'Refund Requested',
  8: 'Reschedule Requested',
};

export default function ConsultationServices() {
  const navigate = useNavigate();
  const { getToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<MasterService[]>([]);
  const [pastConsultations, setPastConsultations] = useState<PastConsultation[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [benefits, setBenefits] = useState<ConsultationBenefits | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const token = await getToken();
        const [servicesResponse, sessionsResponse, benefitsData] = await Promise.all([
          axios.get(getApiUrl('/api/consultations/master-services')),
          token
            ? axios.get(getApiUrl('/api/consultations/my-sessions'), {
                headers: { Authorization: `Bearer ${token}` },
              })
            : Promise.resolve({ data: [] }),
          token ? fetchConsultationBenefits(token) : Promise.resolve(null),
        ]);

        setServices(servicesResponse.data || []);

        const sessions: PastConsultation[] = sessionsResponse.data || [];
        setPastConsultations(
          [...sessions].sort(
            (a, b) =>
              new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
          ),
        );

        setBenefits(benefitsData);
      } catch (error) {
        console.error('Failed to load consultation services page:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [getToken]);

  const filteredServices = useMemo(() => {
    if (!searchTerm.trim()) {
      return services;
    }

    const normalized = searchTerm.toLowerCase();
    return services.filter((service) => {
      const serviceName = (service.service || '').toLowerCase();
      const categoryName = (service.category?.category || '').toLowerCase();
      const description = (service.description || '').toLowerCase();
      return (
        serviceName.includes(normalized) ||
        categoryName.includes(normalized) ||
        description.includes(normalized)
      );
    });
  }, [services, searchTerm]);

  return (
    <div className="min-h-screen bg-[#F9F8F4] text-gray-800 font-sans">
      <DashboardNavbar />

      <main className="max-w-[1440px] mx-auto px-6 py-8">
        <button
          onClick={() => navigate('/consultation')}
          className="inline-flex items-center gap-2 text-[#00A859] font-semibold text-sm hover:underline mb-5"
        >
          <ArrowLeft size={16} />
          Go to Consultation Hub
        </button>

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-7">
          <div>
            <h1 className="text-[32px] font-bold text-gray-900 leading-tight">Expertise Distilled service Categories</h1>
            <p className="text-sm text-gray-600 mt-2">Unlock your full academic potential with one-on-one expert sessions.</p>
            {benefits && benefits.hasActivePlan && benefits.remainingFreeConsultations > 0 && (
              <p className="text-sm text-green-600 font-semibold mt-1">
                You have {benefits.remainingFreeConsultations} free consultation{benefits.remainingFreeConsultations !== 1 ? 's' : ''} remaining
              </p>
            )}
          </div>

          <div className="flex gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-[260px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search"
                className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#00A859]"
              />
            </div>
            <button className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-600">
              <Filter size={14} />
              Filters
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#00A859]" />
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-12">
              {filteredServices.map((service) => {
                const isFree = benefits
                  ? isServiceEligibleForFree(service.id, service.category?.id || null, benefits)
                  : false;

                return (
                  <button
                    key={service.id}
                    onClick={() => navigate(`/consultation/service/${service.id}`)}
                    className="text-left bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md hover:border-[#00A859]/30 transition-all"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#00A859] flex items-center justify-center shrink-0">
                        <ServiceCardIcon icon={service.icon} serviceName={service.service} />
                      </div>
                      <div className="flex items-center gap-2">
                        {isFree && (
                          <span className="inline-flex items-center px-2 py-1 rounded-md bg-green-600 text-white text-xs font-semibold">
                            FREE
                          </span>
                        )}
                        {service.status === false ? (
                          <span className="inline-flex rounded-md bg-red-100 text-red-700 px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
                            Inactive
                          </span>
                        ) : null}
                        <span className="inline-flex rounded-md bg-[#E6F7ED] text-[#00A859] px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
                          {service.category?.category || 'Category'}
                        </span>
                      </div>
                    </div>
                    <h2 className="text-lg font-bold text-gray-900 mb-2">{service.service}</h2>
                    <p className="text-sm text-gray-600 line-clamp-3 mb-4">{service.description}</p>
                    <div className="text-xs text-gray-500 flex items-center justify-between">
                      <span>
                        {service.status === false
                          ? 'Currently unavailable'
                          : isFree
                          ? 'Included in your plan'
                          : `${Number(service.default_price || 0).toFixed(0)} / session`}
                      </span>
                      <span>{service.default_duration_minutes || 50} mins</span>
                    </div>
                  </button>
                );
              })}
            </section>

            <section>
              <div className="flex items-center gap-2 mb-4">
                <Calendar size={18} className="text-[#00A859]" />
                <h2 className="text-2xl font-bold text-gray-900">Past Consultations</h2>
              </div>

              <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wide">
                    <tr>
                      <th className="px-6 py-4">Service Name</th>
                      <th className="px-6 py-4">Consultant Name</th>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pastConsultations.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-gray-400">
                          No consultations found.
                        </td>
                      </tr>
                    )}
                    {pastConsultations.map((session) => {
                      const consultantName = `${session.consultant?.consultant?.first_name || ''} ${session.consultant?.consultant?.last_name || ''}`.trim() || 'Consultant';
                      const serviceName = session.service?.title || session.service?.service || 'Consultation';
                      return (
                        <tr key={session.id} className="hover:bg-gray-50/70">
                          <td className="px-6 py-4 text-gray-900 font-semibold">{serviceName}</td>
                          <td className="px-6 py-4 text-gray-700">{consultantName}</td>
                          <td className="px-6 py-4 text-gray-600">
                            {formatUtcToLocal(session.scheduled_at, { format: 'MMM D, YYYY', fallback: '' })}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="inline-flex items-center rounded-full bg-[#E6F7ED] px-3 py-1 text-xs font-semibold text-[#00A859]">
                              {STATUS_LABELS[Number(session.status)] || 'Unknown'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
