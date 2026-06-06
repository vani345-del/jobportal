import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';
import { setErrorContext, logError } from '../utils/errorContext';
import type { ErrorContext } from '../types/error.types';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Create axios instance
const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 120000, // 120 seconds (2 minutes) for large file uploads
    withCredentials: true, // Enable cookies for CSRF protection
});

// Track if we're currently refreshing the token
let isRefreshing = false;
let failedQueue: Array<{
    resolve: (value?: any) => void;
    reject: (reason?: any) => void;
}> = [];

// Process queued requests after token refresh
const processQueue = (error: any = null) => {
    failedQueue.forEach(promise => {
        if (error) {
            promise.reject(error);
        } else {
            promise.resolve();
        }
    });
    failedQueue = [];
};

// Custom event for session expiry (for internal use only, no UI shown)
export const SESSION_EXPIRED_EVENT = 'app:session-expired';

// Track 401 errors to detect session expiry
let recent401Count = 0;
let last401Time = 0;
let hasRedirectedToLogin = false;

// Response interceptor for handling 401 errors
api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // Handle 401 Unauthorized errors
        if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
            const responseData = error.response?.data as any;
            const isTokenExpired =
                responseData?.message === 'TOKEN_EXPIRED' ||
                /token.*expired|expired.*token/i.test(responseData?.message || '');

            // For token expiry — silently refresh via Clerk and retry once
            if (isTokenExpired) {
                // If already refreshing, queue this request
                if (isRefreshing) {
                    return new Promise((resolve, reject) => {
                        failedQueue.push({ resolve, reject });
                    }).then(() => api(originalRequest)).catch(err => Promise.reject(err));
                }

                originalRequest._retry = true;
                isRefreshing = true;

                try {
                    // Ask Clerk to issue a fresh token
                    const freshToken = await getClerkToken({ forceRefresh: true });
                    if (freshToken) {
                        // Update the retried request with the new token
                        originalRequest.headers.Authorization = `Bearer ${freshToken}`;
                    }

                    processQueue();
                    isRefreshing = false;

                    // Retry with fresh token — no toast shown
                    return api(originalRequest);
                } catch (refreshError) {
                    processQueue(refreshError);
                    isRefreshing = false;

                    // Genuine session expiry — redirect silently
                    if (!hasRedirectedToLogin && typeof window !== 'undefined') {
                        hasRedirectedToLogin = true;
                        try {
                            localStorage.removeItem('onboardingCompleted');
                            localStorage.removeItem('userRole');
                        } catch (_) { /* ignore */ }
                        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { silent: true } }));
                        window.location.href = '/login';
                    }

                    return Promise.reject(refreshError);
                }
            }

            // Non-expiry 401 (e.g. truly invalid token) — track and redirect after threshold
            const now = Date.now();
            if (now - last401Time > 30000) {
                recent401Count = 0;
                hasRedirectedToLogin = false;
            }
            recent401Count++;
            last401Time = now;

            if (recent401Count >= 3 && !hasRedirectedToLogin && typeof window !== 'undefined') {
                hasRedirectedToLogin = true;
                try {
                    localStorage.removeItem('onboardingCompleted');
                    localStorage.removeItem('userRole');
                } catch (_) { /* ignore */ }
                window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { silent: true } }));
                window.location.href = '/login';
            }
        }

        return Promise.reject(error);
    }
);

// Request interceptor to add auth token
// Note: This is optional since most code already adds the token manually
// But it provides a fallback
api.interceptors.request.use(
    async (config) => {
        // If Authorization header is not set, try to get token from Clerk
        if (!config.headers.Authorization) {
            try {
                // Try to get token from Clerk session
                // This will only work if Clerk SDK is initialized
                const clerkToken = await getClerkToken();
                if (clerkToken) {
                    config.headers.Authorization = `Bearer ${clerkToken}`;
                }
            } catch (error) {
                // Ignore - request will proceed without token
                // Backend will return 401 if auth is required
            }
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Helper to get Clerk token
// This is a fallback - most code should use useAuth().getToken() directly
async function getClerkToken(options?: { forceRefresh?: boolean }): Promise<string | null> {
    try {
        if (typeof window !== 'undefined' && (window as any).Clerk) {
            const clerk = (window as any).Clerk;
            const session = clerk.session;
            if (session) {
                // forceRefresh: true tells Clerk to issue a brand-new token
                return await session.getToken({ skipCache: options?.forceRefresh ?? false });
            }
        }
    } catch (_) {
        // Ignore errors
    }
    return null;
}

// Second response interceptor: redirect to error pages for 403, 404, 500, network errors
// Requests can opt-out by setting config.skipErrorPage = true
api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        // Allow requests to opt-out of error page redirect
        const skipErrorPage = (error.config as any)?.skipErrorPage === true;
        if (skipErrorPage) {
            return Promise.reject(error);
        }

        // Skip redirect if the request URL contains known self-handling paths
        // These paths handle errors in-component (e.g. toast notifications, inline error states)
        const url = error.config?.url || '';
        const selfHandlingPaths = [
            '/optimize',
            '/generate',
            '/upload',
            '/parse',
            '/download',
            '/ats-optimize',
            '/job-optimizer',
            '/jobs',
            '/resume',
            '/cover-letter',
            '/my-jobs',
        ];
        const isSelfHandling = selfHandlingPaths.some(path => url.includes(path));
        if (isSelfHandling) {
            return Promise.reject(error);
        }

        if (error.response) {
            const status = error.response.status;

            // Skip 401 - already handled above
            if (status === 401) {
                return Promise.reject(error);
            }

            const context: ErrorContext = {
                statusCode: status,
                message: (error.response.data as any)?.message || error.message || 'Unknown error',
                requestUrl: error.config?.url || 'unknown',
                timestamp: Date.now(),
            };

            switch (status) {
                case 404:
                    setErrorContext(context);
                    logError(context);
                    window.location.href = '/error/404';
                    break;
                case 403:
                    if ((error.response.data as any)?.errorCode === 'AGENT_MANAGED') {
                        toast.error("Your agent is currently handling this feature for you. You are in read-only mode.", { id: 'agent-managed-error', duration: 5000 });
                        return Promise.reject(error);
                    }
                    setErrorContext(context);
                    logError(context);
                    window.location.href = '/error/403';
                    break;
                case 500:
                case 502:
                case 503:
                case 504:
                    setErrorContext(context);
                    logError(context);
                    window.location.href = '/error/500';
                    break;
            }
        } else if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
            // Timeout or network error — log but do NOT hard-redirect.
            // Let the calling code (Redux thunks, component-level catch blocks)
            // handle it gracefully with toast notifications or inline error states.
            // Hard redirects via window.location.href destroy React state and cause
            // the entire page to reload, which is a terrible UX when the user is
            // in the middle of filtering jobs or editing a resume.
            const context: ErrorContext = {
                statusCode: 407,
                message: error.code === 'ECONNABORTED' ? 'Request timed out' : 'Network error',
                requestUrl: error.config?.url || 'unknown',
                timestamp: Date.now(),
            };
            logError(context);
            console.warn('[axios] Network/timeout error — not redirecting, letting caller handle:', context.message, context.requestUrl);
        }

        return Promise.reject(error);
    }
);

export default api;
