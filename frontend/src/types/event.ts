export type AdminEventStatus = 'draft' | 'published' | 'closed';

export interface AdminEventHost {
  id?: number | null;
  event_id?: number;
  name: string;
  image?: string | null;
  is_primary?: boolean;
}

export interface AdminEventCategory {
  id: number;
  category: string;
  description?: string | null;
  category_type?: string | null;
  icon?: string | null;
  image?: string | null;
  created_on?: string | null;
}

export interface AdminEvent {
  id: number;
  event_name: string;
  cover_image?: string | null;
  event_description: string;
  start_date: string;
  start_time: string;
  timezone?: string | null;
  payment_amount?: number;
  is_free: boolean;
  status: AdminEventStatus;
  registration_end_date?: string | null;
  meeting_link?: string | null;
  capacity?: number | null;
  total_registered?: number;
  media_assets?: string[];
  category_ids?: number[];
  categories?: AdminEventCategory[];
  hosts?: AdminEventHost[];
  primary_host?: AdminEventHost | null;
  co_hosts?: AdminEventHost[];
  created_at?: string | null;
  updated_at?: string | null;
  can_delete?: boolean;
}

export interface AdminEventsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminEventsListResponse {
  data: AdminEvent[];
  meta: AdminEventsMeta;
}

export interface UpsertEventCategoryPayload {
  category: string;
  description?: string | null;
  icon?: string | null;
  image?: string | null;
}

export interface CreateOrUpdateEventPayload {
  event_name: string;
  cover_image?: string | null;
  event_description: string;
  start_date: string;
  start_time: string;
  timezone?: string;
  is_free: boolean;
  payment_amount?: number | null;
  status?: AdminEventStatus;
  registration_end_date?: string | null;
  meeting_link?: string | null;
  capacity?: number | null;
  category_ids?: number[];
  media_assets?: string[];
  primary_host: AdminEventHost;
  co_hosts?: AdminEventHost[];
}

export type PublicEventStatus = 'published' | 'closed';

export interface EventRegistrationSummary {
  already_registered: boolean;
  payment_status: string | null;
  registration_open: boolean;
  registration_closed_reason: string | null;
  can_join: boolean;
  meeting_link: string | null;
}

export interface PublicEvent {
  id: number;
  event_name: string;
  cover_image?: string | null;
  event_description: string;
  start_date: string;
  start_time: string;
  duration_min?: number;
  timezone?: string | null;
  payment_amount?: number;
  is_free: boolean;
  status: PublicEventStatus;
  registration_end_date?: string | null;
  meeting_link?: string | null;
  capacity?: number | null;
  total_registered?: number;
  category_ids?: number[];
  categories?: AdminEventCategory[];
  hosts?: AdminEventHost[];
  primary_host?: AdminEventHost | null;
  co_hosts?: AdminEventHost[];
  registration_open?: boolean;
  registration_closed_reason?: string | null;
  suggested_events?: PublicEvent[];
}

export interface PublicEventsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicEventsListResponse {
  data: PublicEvent[];
  meta: PublicEventsMeta;
}

export interface EventBookingResponse {
  booking_type: 'free' | 'paid';
  checkout_url?: string;
  event_id: number;
  payment_status: string;
  locked_price?: number;
  currency?: string;
  meeting_link?: string | null;
  event?: {
    id: number;
    event_name: string;
    cover_image?: string | null;
    start_date: string;
    start_time: string;
    duration_min?: number;
    timezone?: string | null;
    is_free: boolean;
    payment_amount: number;
  };
}

export interface MyEventRegistrationItem extends PublicEvent {
  locked_price?: number;
  payment_status?: string;
  registration_status?: string;
  stripe_payment_id?: string | null;
  payment_date?: string | null;
  registered_at?: string | null;
  can_join?: boolean;
}
