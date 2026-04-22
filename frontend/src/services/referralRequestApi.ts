import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../config/api';

export type ReferralRequestStatus =
  | 'pending'
  | 'eligible'
  | 'shortlisted'
  | 'placed'
  | 'rejected';

export type CreateReferralRequestPayload = {
  name: string;
  email: string;
  mobile_no: string;
  city?: string;
  state?: string;
  country?: string;
  appling_position: string;
  target_companies?: string;
  job_link?: string;
  linkedin_url?: string;
  git_hub_url?: string;
  resume: string;
  skills?: string[];
  extra_details?: string;
  currently_working?: boolean;
  current_company?: string;
  current_role_name?: string;
  current_salary?: number;
  y_refer?: string;
  terms_aggree: boolean;
  previously_applied?: boolean;
  notice_period?: number;
  expected_salary?: number;
};

type CreateReferralRequestResponse = {
  success: boolean;
  message: string;
  data: {
    id: number;
    status: ReferralRequestStatus;
    created_at: string;
  };
};

export type AdminReferralRequestRecord = {
  id: number;
  user_id: number | null;
  name: string | null;
  email: string | null;
  mobile_no: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  appling_position: string | null;
  target_companies: string | null;
  job_link: string | null;
  linkedin_url: string | null;
  git_hub_url: string | null;
  resume: string | null;
  skills: string[];
  extra_details: string | null;
  currently_working: boolean | null;
  current_company: string | null;
  current_role_name: string | null;
  current_salary: number | null;
  expected_salary: number | null;
  notice_period: number | null;
  placed_company: string | null;
  placed_salary: number | null;
  refered_by: string | null;
  handled_by: string | null;
  is_placed: boolean | null;
  commission_percentage: number | null;
  commission_amount: number | null;
  rejection_reason: string | null;
  referral_attempt_number: number | null;
  status: ReferralRequestStatus;
  created_at: string;
  updated_at: string;
};

export type AdminReferralRequestListResponse = {
  success: boolean;
  data: AdminReferralRequestRecord[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

const getAuthHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export async function createReferralRequest(
  token: string,
  payload: CreateReferralRequestPayload,
): Promise<CreateReferralRequestResponse> {
  const response = await axios.post<CreateReferralRequestResponse>(
    getApiUrl(API_ENDPOINTS.referralRequests.create),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function fetchAdminReferralRequests(
  token: string,
  params: { page: number; limit: number; search?: string; status?: ReferralRequestStatus | 'all' },
): Promise<AdminReferralRequestListResponse> {
  const normalizedParams: Record<string, string | number> = {
    page: params.page,
    limit: params.limit,
  };

  const search = params.search?.trim();
  if (search) {
    normalizedParams.search = search;
  }

  if (params.status && params.status !== 'all') {
    normalizedParams.status = params.status;
  }

  const response = await axios.get<AdminReferralRequestListResponse>(
    getApiUrl(API_ENDPOINTS.admin.referralRequests),
    {
      headers: getAuthHeaders(token),
      params: normalizedParams,
    },
  );

  return response.data;
}

export async function updateAdminReferralRequest(
  token: string,
  id: number,
  payload: {
    status?: ReferralRequestStatus;
    placed_company?: string;
    placed_salary?: number;
    refered_by?: string;
    is_placed?: boolean;
    handled_by?: string;
  },
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestById.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function markAdminReferralRequestEligible(
  token: string,
  id: number,
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestEligible.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    {},
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function markAdminReferralRequestShortlisted(
  token: string,
  id: number,
  payload: { placed_company?: string; refered_by?: string; placed_salary?: number },
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestShortlisted.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function markAdminReferralRequestPlaced(
  token: string,
  id: number,
  payload: { commission_percentage?: number; commission_amount?: number },
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestPlaced.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function markAdminReferralRequestRejected(
  token: string,
  id: number,
  payload: { rejection_reason?: string },
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestRejected.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function retryAdminReferralRequest(
  token: string,
  id: number,
): Promise<{ success: boolean; message: string; data: AdminReferralRequestRecord }> {
  const endpoint = API_ENDPOINTS.admin.referralRequestRetry.replace(':id', String(id));
  const response = await axios.patch(
    getApiUrl(endpoint),
    {},
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}
