import axios from 'axios';
import { API_ENDPOINTS, getApiUrl } from '../config/api';
import type {
  AdminEventCategory,
  EventBookingResponse,
  EventRegistrationSummary,
  MyEventRegistrationItem,
  PublicEvent,
  PublicEventsListResponse,
} from '../types/event';

export interface PublicEventsQuery {
  page?: number;
  limit?: number;
  search?: string;
  category_id?: number;
}

export interface BookEventPayload {
  currency?: string;
  time_zone?: string;
}

export interface VerifyEventPaymentPayload {
  eventId: number;
  sessionId: string;
}

const getAuthHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export async function fetchPublicEvents(
  params: PublicEventsQuery = {},
): Promise<PublicEventsListResponse> {
  const response = await axios.get<PublicEventsListResponse>(
    getApiUrl(API_ENDPOINTS.events.list),
    { params },
  );

  return response.data;
}

export async function fetchPublicEventById(id: number): Promise<PublicEvent> {
  const endpoint = API_ENDPOINTS.events.detail.replace(':id', String(id));
  const response = await axios.get<PublicEvent>(getApiUrl(endpoint));

  return response.data;
}

export async function fetchPublicEventCategories(
  search = '',
): Promise<AdminEventCategory[]> {
  const response = await axios.get<AdminEventCategory[]>(
    getApiUrl(API_ENDPOINTS.events.categories),
    {
      params: { search },
    },
  );

  return response.data || [];
}

export async function fetchEventRegistrationStatus(
  token: string,
  eventId: number,
): Promise<EventRegistrationSummary> {
  const endpoint = API_ENDPOINTS.events.registrationStatus.replace(':id', String(eventId));
  const response = await axios.get<EventRegistrationSummary>(
    getApiUrl(endpoint),
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function fetchMyEventRegistrations(
  token: string,
): Promise<{ data: MyEventRegistrationItem[] }> {
  const response = await axios.get<{ data: MyEventRegistrationItem[] }>(
    getApiUrl(API_ENDPOINTS.events.myRegistrations),
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function bookEventTicket(
  token: string,
  eventId: number,
  payload: BookEventPayload = {},
): Promise<EventBookingResponse> {
  const endpoint = API_ENDPOINTS.events.book.replace(':id', String(eventId));
  const response = await axios.post<EventBookingResponse>(
    getApiUrl(endpoint),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}

export async function verifyEventTicketPayment(
  token: string,
  payload: VerifyEventPaymentPayload,
): Promise<EventBookingResponse> {
  const response = await axios.post<EventBookingResponse>(
    getApiUrl(API_ENDPOINTS.events.verifyPayment),
    payload,
    {
      headers: getAuthHeaders(token),
    },
  );

  return response.data;
}
