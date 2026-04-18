import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../../../../config/api';
import type {
  AdminEvent,
  AdminEventCategory,
  AdminEventsListResponse,
  CreateOrUpdateEventPayload,
  UpsertEventCategoryPayload,
} from '../../../../types/event';

type ListEventsParams = {
  page: number;
  limit: number;
  search?: string;
  status?: 'draft' | 'published';
};

const getAuthHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export async function fetchAdminEvents(
  token: string,
  params: ListEventsParams,
): Promise<AdminEventsListResponse> {
  const response = await axios.get<AdminEventsListResponse>(
    getApiUrl(API_ENDPOINTS.admin.events),
    {
      headers: getAuthHeaders(token),
      params,
    },
  );

  return response.data;
}

export async function fetchAdminEventById(
  token: string,
  id: number,
): Promise<AdminEvent> {
  const endpoint = API_ENDPOINTS.admin.eventById.replace(':id', String(id));
  const response = await axios.get<AdminEvent>(
    getApiUrl(endpoint),
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function createAdminEvent(
  token: string,
  payload: CreateOrUpdateEventPayload,
): Promise<AdminEvent> {
  const response = await axios.post<AdminEvent>(
    getApiUrl(API_ENDPOINTS.admin.events),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function updateAdminEvent(
  token: string,
  id: number,
  payload: Partial<CreateOrUpdateEventPayload>,
): Promise<AdminEvent> {
  const endpoint = API_ENDPOINTS.admin.eventById.replace(':id', String(id));
  const response = await axios.put<AdminEvent>(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function deleteAdminEvent(token: string, id: number) {
  const endpoint = API_ENDPOINTS.admin.eventById.replace(':id', String(id));
  const response = await axios.delete<{ success: boolean; id: number }>(
    getApiUrl(endpoint),
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function fetchEventCategories(
  token: string,
  search = '',
): Promise<AdminEventCategory[]> {
  const response = await axios.get<AdminEventCategory[]>(
    getApiUrl(API_ENDPOINTS.admin.eventCategories),
    {
      headers: getAuthHeaders(token),
      params: { search },
    },
  );

  return response.data || [];
}

export async function createEventCategory(
  token: string,
  payload: UpsertEventCategoryPayload,
): Promise<AdminEventCategory> {
  const response = await axios.post<AdminEventCategory>(
    getApiUrl(API_ENDPOINTS.admin.eventCategories),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function updateEventCategory(
  token: string,
  id: number,
  payload: Partial<UpsertEventCategoryPayload>,
): Promise<AdminEventCategory> {
  const endpoint = API_ENDPOINTS.admin.eventCategoryById.replace(':id', String(id));
  const response = await axios.put<AdminEventCategory>(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}
