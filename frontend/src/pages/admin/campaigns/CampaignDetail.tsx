import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  XCircle, 
  Loader2,
  Mail,
  CheckCircle,
  AlertCircle,
  Eye,
  MousePointer,
  Download,
  Clock
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { campaignApi, type Campaign, type FailedDelivery, type AuditLogEntry } from '../../../services/campaignApi';

/**
 * Convert a raw audit-log key (e.g. `recipientCount`, `deliveredCount`)
 * into a human-readable label.
 */
function humanizeAuditKey(key: string): string {
  return key
    // camelCase / snake_case → space-separated
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Render an audit-log detail value as a readable string. Numbers and
 * booleans pass through as-is, dates are localized, and objects/arrays
 * fall back to a compact JSON form.
 */
function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') {
    // ISO date heuristic — matches `2026-05-29T15:13:39…` style values.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d.toLocaleString();
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'failures' | 'audit'>('overview');
  
  // Failed deliveries
  const [failedDeliveries, setFailedDeliveries] = useState<FailedDelivery[]>([]);
  const [isLoadingFailures, setIsLoadingFailures] = useState(false);
  
  // Audit log
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  useEffect(() => {
    if (id) {
      loadCampaign();
    }
  }, [id]);

  useEffect(() => {
    if (id && activeTab === 'failures') {
      loadFailedDeliveries();
    } else if (id && activeTab === 'audit') {
      loadAuditLog();
    }
  }, [id, activeTab]);

  const loadCampaign = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await campaignApi.getById(id!);
      setCampaign(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load campaign');
    } finally {
      setIsLoading(false);
    }
  };

  const loadFailedDeliveries = async () => {
    setIsLoadingFailures(true);
    try {
      const response = await campaignApi.getFailedDeliveries(id!);
      setFailedDeliveries(response.data);
    } catch (err) {
      console.error('Failed to load failed deliveries:', err);
    } finally {
      setIsLoadingFailures(false);
    }
  };

  const loadAuditLog = async () => {
    setIsLoadingAudit(true);
    try {
      const response = await campaignApi.getAuditLog(id!);
      setAuditLog(response.data);
    } catch (err) {
      console.error('Failed to load audit log:', err);
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const handleAction = async (action: 'launch' | 'pause' | 'resume' | 'cancel') => {
    try {
      switch (action) {
        case 'launch':
          await campaignApi.launch(id!);
          break;
        case 'pause':
          await campaignApi.pause(id!);
          break;
        case 'resume':
          await campaignApi.resume(id!);
          break;
        case 'cancel':
          await campaignApi.cancel(id!);
          break;
      }
      loadCampaign();
    } catch (err: any) {
      setError(err.response?.data?.message || `Failed to ${action} campaign`);
    }
  };

  const handleExportFailures = async () => {
    try {
      const blob = await campaignApi.exportFailedDeliveries(id!);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `campaign-${id}-failed-deliveries.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export:', err);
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

  if (isLoading) {
    return (
      <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
        <DashboardNavbar />
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
        <DashboardNavbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-red-50 text-red-600 p-4 rounded-lg">
            {error || 'Campaign not found'}
          </div>
        </div>
      </div>
    );
  }

  const deliveryRate = campaign.sentCount > 0 
    ? ((campaign.deliveredCount / campaign.sentCount) * 100).toFixed(1) 
    : '0.0';
  const openRate = campaign.deliveredCount > 0 
    ? ((campaign.openedCount / campaign.deliveredCount) * 100).toFixed(1) 
    : '0.0';
  const clickRate = campaign.deliveredCount > 0 
    ? ((campaign.clickedCount / campaign.deliveredCount) * 100).toFixed(1) 
    : '0.0';
  const failureRate = campaign.sentCount > 0 
    ? ((campaign.failedCount / campaign.sentCount) * 100).toFixed(1) 
    : '0.0';

  return (
    <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
      <DashboardNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin/campaigns')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Campaigns
          </button>
          
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{campaign.name}</h1>
              <p className="mt-1 text-sm text-gray-500">
                {campaign.campaignType.replace('_', ' ')} • Created {formatDate(campaign.createdAt)}
              </p>
            </div>
            
            <div className="flex gap-2">
              {campaign.status === 'draft' && (
                <button
                  onClick={() => handleAction('launch')}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Launch
                </button>
              )}
              
              {campaign.status === 'in_progress' && (
                <button
                  onClick={() => handleAction('pause')}
                  className="flex items-center px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  Pause
                </button>
              )}
              
              {campaign.status === 'paused' && (
                <button
                  onClick={() => handleAction('resume')}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Resume
                </button>
              )}
              
              {['draft', 'scheduled', 'in_progress', 'paused'].includes(campaign.status) && (
                <button
                  onClick={() => handleAction('cancel')}
                  className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status Badge */}
        <div className="mb-6">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
            campaign.status === 'completed' ? 'bg-green-100 text-green-700' :
            campaign.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
            campaign.status === 'paused' ? 'bg-orange-100 text-orange-700' :
            campaign.status === 'failed' ? 'bg-red-100 text-red-700' :
            campaign.status === 'cancelled' ? 'bg-gray-100 text-gray-500' :
            'bg-blue-100 text-blue-700'
          }`}>
            {campaign.status.replace('_', ' ')}
          </span>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center">
              <Mail className="h-8 w-8 text-blue-500" />
              <div className="ml-4">
                <div className="text-2xl font-bold">{campaign.sentCount.toLocaleString()}</div>
                <div className="text-sm text-gray-500">Sent</div>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center">
              <CheckCircle className="h-8 w-8 text-green-500" />
              <div className="ml-4">
                <div className="text-2xl font-bold">{campaign.deliveredCount.toLocaleString()}</div>
                <div className="text-sm text-gray-500">Delivered ({deliveryRate}%)</div>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center">
              <Eye className="h-8 w-8 text-purple-500" />
              <div className="ml-4">
                <div className="text-2xl font-bold">{campaign.openedCount.toLocaleString()}</div>
                <div className="text-sm text-gray-500">Opened ({openRate}%)</div>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex items-center">
              <MousePointer className="h-8 w-8 text-indigo-500" />
              <div className="ml-4">
                <div className="text-2xl font-bold">{campaign.clickedCount.toLocaleString()}</div>
                <div className="text-sm text-gray-500">Clicked ({clickRate}%)</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white shadow rounded-lg">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'overview'
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('failures')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'failures'
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Failed Deliveries ({campaign.failedCount})
              </button>
              <button
                onClick={() => setActiveTab('audit')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'audit'
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Audit Log
              </button>
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-500">Subject Line</h3>
                  <p className="mt-1 text-lg">{campaign.subject || '-'}</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500">Target Audience</h3>
                  <p className="mt-1">{campaign.targetAudience?.replace('_', ' ') || 'All Users'}</p>
                </div>
                
                {campaign.locationFilter && campaign.locationFilter.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500">Location Filter</h3>
                    <p className="mt-1">{campaign.locationFilter.join(', ')}</p>
                  </div>
                )}
                
                {campaign.scheduledAt && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500">Scheduled For</h3>
                    <p className="mt-1">{formatDate(campaign.scheduledAt)}</p>
                  </div>
                )}
                
                {campaign.startedAt && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500">Started At</h3>
                    <p className="mt-1">{formatDate(campaign.startedAt)}</p>
                  </div>
                )}
                
                {campaign.completedAt && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500">Completed At</h3>
                    <p className="mt-1">{formatDate(campaign.completedAt)}</p>
                  </div>
                )}
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Email Content</h3>
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <div 
                      className="prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{ __html: campaign.bodyContent || '<p>No content</p>' }}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'failures' && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium">Failed Deliveries</h3>
                  {failedDeliveries.length > 0 && (
                    <button
                      onClick={handleExportFailures}
                      className="flex items-center px-3 py-1 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Export CSV
                    </button>
                  )}
                </div>
                
                {isLoadingFailures ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                  </div>
                ) : failedDeliveries.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <AlertCircle className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    No failed deliveries
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Error</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {failedDeliveries.map((failure) => (
                        <tr key={failure.id}>
                          <td className="px-4 py-2 text-sm">{failure.email}</td>
                          <td className="px-4 py-2 text-sm">
                            <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">
                              {failure.failureCategory.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-500">{failure.errorMessage}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{formatDate(failure.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'audit' && (
              <div>
                <h3 className="text-lg font-medium mb-4">Audit Log</h3>
                
                {isLoadingAudit ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                  </div>
                ) : auditLog.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Clock className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                    No audit entries
                  </div>
                ) : (
                  <div className="space-y-4">
                    {auditLog.map((entry) => (
                      <div key={entry.id} className="flex items-start border-l-2 border-purple-200 pl-4 py-2">
                        <div className="flex-1">
                          <div className="font-medium capitalize">{entry.action.replace('_', ' ')}</div>
                          <div className="text-sm text-gray-500">
                            by {entry.adminEmail || '—'} • {formatDate(entry.createdAt)}
                          </div>
                          {entry.details && Object.keys(entry.details).length > 0 && (
                            <div className="text-sm text-gray-600 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                              {Object.entries(entry.details).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="inline-flex items-center"
                                >
                                  <span className="text-gray-400 mr-1">
                                    {humanizeAuditKey(k)}:
                                  </span>
                                  <span className="text-gray-700">
                                    {formatAuditValue(v)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
