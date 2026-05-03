import api from '../config/axios';

// Types
export interface Campaign {
  id: string;
  name: string;
  campaignType: 'welcome_email' | 'newsletter' | 'promotion' | 're_engagement' | null;
  status: 'draft' | 'scheduled' | 'in_progress' | 'paused' | 'completed' | 'failed' | 'cancelled';
  subject: string | null;
  bodyContent: string | null;
  targetAudience: 'all_users' | 'active_subscribers' | 'inactive_users' | null;
  locationFilter: string[] | null;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  userCount: number | null;
  createdOn: string;   // backend returns createdOn not createdAt
  updatedOn: string | null;
  deliveryRate?: number;
  openRate?: number;
  failureRate?: number;
}

export interface CampaignListResponse {
  data: Campaign[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateCampaignDto {
  name: string;
  campaignType: 'welcome_email' | 'newsletter' | 'promotion' | 're_engagement';
  subject?: string;
  bodyContent?: string;
  targetAudience?: 'all_users' | 'active_subscribers' | 'inactive_users';
  locationFilter?: string[];
}

export interface UpdateCampaignDto {
  name?: string;
  campaignType?: 'welcome_email' | 'newsletter' | 'promotion' | 're_engagement';
  subject?: string;
  bodyContent?: string;
  targetAudience?: 'all_users' | 'active_subscribers' | 'inactive_users';
  locationFilter?: string[];
}

export interface AudienceEstimate {
  totalCount: number;
  targetAudience: string;
  locations: string[];
}

export interface Location {
  name: string;
  count: number;
}

export interface CampaignMetrics {
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  failureRate: number;
}

export interface FailedDelivery {
  id: string;
  email: string;
  failureCategory: string;
  errorMessage: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  adminEmail: string;
  details: Record<string, any>;
  createdAt: string;
}

// API Functions
export const campaignApi = {
  // List campaigns with pagination and filters
  list: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<CampaignListResponse> => {
    const response = await api.get('/admin/campaigns', { params });
    const payload = response.data;
    const data = payload?.data ?? [];
    const meta = payload?.meta ?? {};
    const total = meta.total ?? payload.total ?? data.length ?? 0;
    const limit = meta.limit ?? payload.limit ?? params?.limit ?? data.length ?? 0;
    const safeLimit = limit || 1;
    const totalPages = meta.totalPages ?? payload.totalPages ?? Math.max(1, Math.ceil(total / safeLimit));

    return {
      data,
      total,
      page: meta.page ?? payload.page ?? params?.page ?? 1,
      limit: safeLimit,
      totalPages,
    };
  },

  // Get single campaign by ID
  getById: async (id: string): Promise<Campaign> => {
    const response = await api.get(`/admin/campaigns/${id}`);
    return response.data;
  },

  // Create new campaign
  create: async (data: CreateCampaignDto): Promise<Campaign> => {
    const response = await api.post('/admin/campaigns', data);
    return response.data;
  },

  // Update campaign
  update: async (id: string, data: UpdateCampaignDto): Promise<Campaign> => {
    const response = await api.patch(`/admin/campaigns/${id}`, data);
    return response.data;
  },

  // Launch campaign immediately
  launch: async (id: string): Promise<Campaign> => {
    const response = await api.post(`/admin/campaigns/${id}/launch`);
    return response.data;
  },

  // Schedule campaign for later
  schedule: async (id: string, scheduledAt: string): Promise<Campaign> => {
    const response = await api.post(`/admin/campaigns/${id}/schedule`, { scheduledAt });
    return response.data;
  },

  // Pause running campaign
  pause: async (id: string): Promise<Campaign> => {
    const response = await api.post(`/admin/campaigns/${id}/pause`);
    return response.data;
  },

  // Resume paused campaign
  resume: async (id: string): Promise<Campaign> => {
    const response = await api.post(`/admin/campaigns/${id}/resume`);
    return response.data;
  },

  // Cancel campaign
  cancel: async (id: string): Promise<Campaign> => {
    const response = await api.post(`/admin/campaigns/${id}/cancel`);
    return response.data;
  },

  // Get audience estimate
  getAudienceEstimate: async (params: {
    targetAudience?: string;
    locations?: string[];
  }): Promise<AudienceEstimate> => {
    const response = await api.get('/admin/campaigns/audience-estimate', { params });
    return response.data;
  },

  // Get available locations
  getLocations: async (search?: string): Promise<Location[]> => {
    const response = await api.get('/admin/campaigns/locations', { 
      params: search ? { search } : undefined 
    });
    return response.data;
  },

  // Get campaign metrics
  getMetrics: async (id: string): Promise<CampaignMetrics> => {
    const response = await api.get(`/admin/campaigns/${id}/metrics`);
    return response.data;
  },

  // Get failed deliveries
  getFailedDeliveries: async (id: string, params?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: FailedDelivery[]; total: number }> => {
    const response = await api.get(`/admin/campaigns/${id}/failed-deliveries`, { params });
    return response.data;
  },

  // Export failed deliveries as CSV
  exportFailedDeliveries: async (id: string): Promise<Blob> => {
    const response = await api.get(`/admin/campaigns/${id}/failed-deliveries/export`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Get audit log
  getAuditLog: async (id: string, params?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: AuditLogEntry[]; total: number }> => {
    const response = await api.get(`/admin/campaigns/${id}/audit-log`, { params });
    return response.data;
  },

  // Preview campaign email
  preview: async (id: string): Promise<{ html: string; subject: string }> => {
    const response = await api.get(`/admin/campaigns/${id}/preview`);
    return response.data;
  },
};

export default campaignApi;
