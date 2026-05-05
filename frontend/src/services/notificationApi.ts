import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const BASE = `${API_BASE_URL}/api/notifications`;

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

export interface AppNotification {
    id: number;
    notification_type: number;
    target_user_id: number;
    email_subject: string | null;
    message_text: string | null;
    redirect_url: string | null;
    status: number; // 0 = unread, 1 = read
    delivered_at: string;
}

export interface GetNotificationsResponse {
    data: AppNotification[];
    total: number;
    unreadCount: number;
}

export const notificationApi = {
    getNotifications: (
        token: string,
        page = 1,
        limit = 20,
    ): Promise<import('axios').AxiosResponse<GetNotificationsResponse>> =>
        axios.get(`${BASE}?page=${page}&limit=${limit}`, {
            headers: authHeader(token),
        }),

    getUnreadCount: (
        token: string,
    ): Promise<import('axios').AxiosResponse<{ count: number }>> =>
        axios.get(`${BASE}/unread-count`, { headers: authHeader(token) }),

    markAsRead: (
        token: string,
        id: number,
    ): Promise<import('axios').AxiosResponse<{ success: boolean }>> =>
        axios.patch(`${BASE}/${id}/read`, {}, { headers: authHeader(token) }),

    markAllAsRead: (
        token: string,
    ): Promise<import('axios').AxiosResponse<{ success: boolean }>> =>
        axios.patch(`${BASE}/mark-all-read`, {}, { headers: authHeader(token) }),
};
