import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl.replace(/\/$/, '')}/api`;

// Create axios instance
const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000, // 30 seconds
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
            const now = Date.now();

            // Reset counter if more than 30 seconds since last 401
            if (now - last401Time > 30000) {
                recent401Count = 0;
                hasRedirectedToLogin = false;
            }

            recent401Count++;
            last401Time = now;

            // If we're already refreshing, queue this request
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(() => {
                    return api(originalRequest);
                }).catch(err => {
                    return Promise.reject(err);
                });
            }

            // Mark this request as retried
            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Try to get a fresh token from Clerk
                // We can't directly use useAuth here, so we'll rely on Clerk's automatic refresh
                // If the token is truly expired, Clerk will handle the redirect

                // Wait a bit for Clerk to refresh the token
                await new Promise(resolve => setTimeout(resolve, 100));

                // Process queued requests
                processQueue();
                isRefreshing = false;

                // Retry the original request
                return api(originalRequest);
            } catch (refreshError) {
                // Token refresh failed - session is truly expired
                processQueue(refreshError);
                isRefreshing = false;

                // Silently redirect to login after multiple 401s (no modal shown)
                if (recent401Count >= 2 && !hasRedirectedToLogin && typeof window !== 'undefined') {
                    hasRedirectedToLogin = true;
                    console.log('[Auth] Session expired, redirecting to login...');

                    // Clear local storage
                    try {
                        localStorage.removeItem('onboardingCompleted');
                        localStorage.removeItem('userRole');
                    } catch (e) {
                        // Ignore errors
                    }

                    // Emit event for logging/analytics
                    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, {
                        detail: { count: recent401Count, silent: true }
                    }));

                    // Redirect to login
                    window.location.href = '/login';
                }

                return Promise.reject(refreshError);
            }
        }

        // For other errors, just reject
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
async function getClerkToken(): Promise<string | null> {
    try {
        // Check if Clerk is available in window
        if (typeof window !== 'undefined' && (window as any).Clerk) {
            const clerk = (window as any).Clerk;
            const session = await clerk.session;
            if (session) {
                return await session.getToken();
            }
        }
    } catch (error) {
        // Ignore errors
    }
    return null;
}

export default api;
