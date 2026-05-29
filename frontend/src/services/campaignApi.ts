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
  /**
   * Flat list of every selected location value across city/state/country.
   * Kept for backwards compatibility with chip-style summaries.
   */
  locationFilter: string[] | null;
  /**
   * Structured location filter as persisted on the campaign. Populated
   * when at least one filter is set; null otherwise. Frontends that show
   * city/state/country fields separately should consume this.
   */
  locationFilters?: {
    cities: string[];
    states: string[];
    countries: string[];
    locations: string[];
  } | null;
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
  /** Legacy free-form location values (rarely needed). */
  locationFilter?: string[];
  cities?: string[];
  states?: string[];
  countries?: string[];
}

export interface UpdateCampaignDto {
  name?: string;
  campaignType?: 'welcome_email' | 'newsletter' | 'promotion' | 're_engagement';
  subject?: string;
  bodyContent?: string;
  targetAudience?: 'all_users' | 'active_subscribers' | 'inactive_users';
  locationFilter?: string[];
  cities?: string[];
  states?: string[];
  countries?: string[];
}

export interface AudienceEstimate {
  /** Backend returns `estimatedReach`; older callers used `totalCount`. */
  estimatedReach?: number;
  totalCount?: number;
  targetAudience?: string;
  locations?: string[];
  locationBreakdown?: { location: string; count: number }[];
}

export type LocationField = 'city' | 'state' | 'country';

export interface Location {
  /** Distinct value for this field (city / state / country / legacy location). */
  location: string;
  userCount: number;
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
    cities?: string[];
    states?: string[];
    countries?: string[];
  }): Promise<AudienceEstimate> => {
    const response = await api.get('/admin/campaigns/audience-estimate', {
      params,
      // Default axios serialization is `cities[]=a&cities[]=b`, but
      // class-validator on the backend expects `cities=a&cities=b`.
      // Use `repeat` so single-value fields land as `cities=a`, which
      // class-validator's `@IsArray` accepts when paired with
      // `enableImplicitConversion`.
      paramsSerializer: { indexes: null },
    });
    const data = response.data ?? {};
    // Normalize legacy `totalCount` callers — backend now returns
    // `estimatedReach`. Expose both so existing components keep working.
    const total = data.estimatedReach ?? data.totalCount ?? 0;
    return {
      ...data,
      totalCount: total,
      estimatedReach: total,
    };
  },

  // Get available locations (legacy: union of city + location columns)
  getLocations: async (search?: string): Promise<Location[]> => {
    const response = await api.get('/admin/campaigns/locations', {
      params: search ? { search } : undefined,
    });
    return response.data;
  },

  /**
   * Get distinct values for a single user-table column with user counts.
   * Used by the campaign create form to populate city / state / country
   * autocomplete dropdowns.
   *
   * @param field   one of: 'city' | 'state' | 'country'
   * @param search  optional case-insensitive substring filter
   */
  getLocationField: async (
    field: LocationField,
    search?: string,
  ): Promise<Location[]> => {
    const response = await api.get('/admin/campaigns/locations', {
      params: { field, ...(search ? { search } : {}) },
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
