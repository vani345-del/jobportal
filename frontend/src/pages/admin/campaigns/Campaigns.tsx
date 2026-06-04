import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Megaphone, 
  Plus, 
  TrendingUp, 
  Search, 
  Filter,
  Play,
  Pause,
  XCircle,
  Eye,
  Loader2,
  CheckCircle,
  Clock,
  AlertCircle,
  Mail
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { Pagination } from '../../../components/master-data/Pagination';
import { campaignApi, type Campaign } from '../../../services/campaignApi';

const STATUS_COLORS: Record<string, { bg: string; text: string; icon: any }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-700', icon: Clock },
  scheduled: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Clock },
  in_progress: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: Play },
  paused: { bg: 'bg-orange-100', text: 'text-orange-700', icon: Pause },
  completed: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle },
  failed: { bg: 'bg-red-100', text: 'text-red-700', icon: AlertCircle },
  cancelled: { bg: 'bg-gray-100', text: 'text-gray-500', icon: XCircle },
};

const PAGE_SIZE = 10;

export default function Campaigns() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState({
    /**
     * Count of campaigns matching the current filters across all pages
     * (sourced from `response.total`, not the visible page).
     */
    total: 0,
    totalSent: 0,
    avgDeliveryRate: 0,
  });

  useEffect(() => {
    loadCampaigns();
  }, [page, statusFilter, searchQuery]);

  // Poll the campaigns list while any campaign is in_progress or scheduled,
  // so the table reflects status / sent / delivered changes without a manual
  // refresh. Polling stops automatically when no rows are active.
  useEffect(() => {
    const hasActive = campaigns.some(
      (c) => c.status === 'in_progress' || c.status === 'scheduled',
    );
    if (!hasActive) {
      return;
    }
    const intervalId = window.setInterval(() => {
      // Silent refresh: no setIsLoading toggle so the UI doesn't flicker.
      void refreshCampaignsSilent();
    }, 10_000);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [campaigns]);

  const refreshCampaignsSilent = async () => {
    try {
      const response = await campaignApi.list({
        page,
        limit: PAGE_SIZE,
        status: statusFilter || undefined,
        search: searchQuery || undefined,
      });
      const campaignData = response.data || [];
      setCampaigns(campaignData);
      setTotalPages(response.totalPages || 1);
      setTotalCount(response.total || 0);

      // `Total` is the count of all campaigns matching the current filters,
      // taken from the paginated response metadata so it isn't capped to
      // the visible page. `totalSent` / `avgDeliveryRate` are still
      // computed from the visible page; a true global aggregate would
      // need a dedicated backend endpoint.
      const totalSent = campaignData.reduce((sum, c) => sum + (c.sentCount || 0), 0);
      const completedCampaigns = campaignData.filter((c) => (c.sentCount || 0) > 0);
      const avgDeliveryRate =
        completedCampaigns.length > 0
          ? completedCampaigns.reduce((sum, c) => {
              const rate =
                c.sentCount > 0 ? ((c.deliveredCount || 0) / c.sentCount) * 100 : 0;
              return sum + rate;
            }, 0) / completedCampaigns.length
          : 0;
      setStats({ total: response.total || 0, totalSent, avgDeliveryRate });
    } catch {
      // Swallow polling errors — the next tick will retry. We don't want to
      // surface a transient error to the operator while they're watching.
    }
  };

  const loadCampaigns = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await campaignApi.list({
        page,
        limit: PAGE_SIZE,
        status: statusFilter || undefined,
        search: searchQuery || undefined,
      });
      setCampaigns(response.data || []);
      setTotalPages(response.totalPages || 1);
      setTotalCount(response.total || 0);

      // Calculate stats from response data
      const campaignData = response.data || [];
      const totalSent = campaignData.reduce((sum, c) => sum + (c.sentCount || 0), 0);
      const completedCampaigns = campaignData.filter(c => (c.sentCount || 0) > 0);
      const avgDeliveryRate = completedCampaigns.length > 0
        ? completedCampaigns.reduce((sum, c) => {
            const rate = c.sentCount > 0 ? ((c.deliveredCount || 0) / c.sentCount) * 100 : 0;
            return sum + rate;
          }, 0) / completedCampaigns.length
        : 0;

      setStats({
        total: response.total || 0,
        totalSent,
        avgDeliveryRate,
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load campaigns');
      setCampaigns([]);
      setTotalPages(1);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAction = async (campaignId: string, action: 'launch' | 'pause' | 'resume' | 'cancel') => {
    try {
      switch (action) {
        case 'launch':
          await campaignApi.launch(campaignId);
          break;
        case 'pause':
          await campaignApi.pause(campaignId);
          break;
        case 'resume':
          await campaignApi.resume(campaignId);
          break;
        case 'cancel':
          await campaignApi.cancel(campaignId);
          break;
      }
      loadCampaigns();
    } catch (err: any) {
      setError(err.response?.data?.message || `Failed to ${action} campaign`);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    const config = STATUS_COLORS[status] || STATUS_COLORS.draft;
    const Icon = config.icon;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        <Icon className="h-3 w-3 mr-1" />
        {status.replace('_', ' ')}
      </span>
    );
  };

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Campaign Management</h1>
            <p className="mt-2 text-sm text-gray-600">
              Create and manage email marketing campaigns
            </p>
          </div>
          <button 
            onClick={() => navigate('/admin/campaigns/create')}
            className="flex items-center px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-5 w-5 mr-2" />
            New Campaign
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 mb-8">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Megaphone className="h-6 w-6 text-blue-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Total Campaigns
                    </dt>
                    <dd className="text-lg font-semibold text-gray-900">{stats.total}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Mail className="h-6 w-6 text-green-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Total Emails Sent
                    </dt>
                    <dd className="text-lg font-semibold text-gray-900">
                      {stats.totalSent.toLocaleString()}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <TrendingUp className="h-6 w-6 text-[#059669]" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      Avg. Delivery Rate
                    </dt>
                    <dd className="text-lg font-semibold text-gray-900">
                      {stats.avgDeliveryRate.toFixed(1)}%
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white shadow rounded-lg p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search campaigns..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent"
              >
                <option value="">All Status</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Campaign List */}
        <div className="bg-white shadow rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-[#059669]" />
            </div>
          ) : campaigns.length === 0 ? (
            <div className="text-center py-12">
              <Megaphone className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No campaigns</h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by creating a new campaign.
              </p>
              <div className="mt-6">
                <button
                  onClick={() => navigate('/admin/campaigns/create')}
                  className="inline-flex items-center px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857]"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  New Campaign
                </button>
              </div>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Campaign
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Sent / Delivered
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Delivery Rate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Open Rate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {campaigns.map((campaign) => {
                  const deliveryRate = campaign.deliveryRate !== undefined
                    ? campaign.deliveryRate.toFixed(1)
                    : campaign.sentCount > 0
                      ? ((campaign.deliveredCount / campaign.sentCount) * 100).toFixed(1)
                      : '0.0';
                  const openRate = campaign.openRate !== undefined
                    ? campaign.openRate.toFixed(1)
                    : campaign.deliveredCount > 0
                      ? ((campaign.openedCount / campaign.deliveredCount) * 100).toFixed(1)
                      : '0.0';
                  
                  return (
                    <tr key={campaign.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {campaign.name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {campaign.campaignType?.replace('_', ' ') ?? '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(campaign.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {campaign.sentCount.toLocaleString()} / {campaign.deliveredCount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <span className={`font-medium ${Number(deliveryRate) >= 90 ? 'text-green-600' : Number(deliveryRate) >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                          {deliveryRate}%
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {openRate}%
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(campaign.createdOn)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => navigate(`/admin/campaigns/${campaign.id}`)}
                            className="text-[#059669] hover:text-[#047857]"
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          
                          {campaign.status === 'draft' && (
                            <button
                              onClick={() => handleAction(campaign.id, 'launch')}
                              className="text-green-600 hover:text-green-900"
                              title="Launch"
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          
                          {campaign.status === 'in_progress' && (
                            <button
                              onClick={() => handleAction(campaign.id, 'pause')}
                              className="text-orange-600 hover:text-orange-900"
                              title="Pause"
                            >
                              <Pause className="h-4 w-4" />
                            </button>
                          )}
                          
                          {campaign.status === 'paused' && (
                            <button
                              onClick={() => handleAction(campaign.id, 'resume')}
                              className="text-green-600 hover:text-green-900"
                              title="Resume"
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          
                          {['draft', 'scheduled', 'in_progress', 'paused'].includes(campaign.status) && (
                            <button
                              onClick={() => handleAction(campaign.id, 'cancel')}
                              className="text-red-600 hover:text-red-900"
                              title="Cancel"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalCount={totalCount}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            className="mt-0 border-t border-gray-200 px-6 py-4"
          />
        </div>
      </div>
    </div>
  );
}
