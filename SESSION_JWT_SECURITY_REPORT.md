# Session & JWT Token Security Analysis Report

## Executive Summary

This report analyzes the session management and JWT token handling in your CareerPanda application. Overall, the implementation is **GOOD** with some areas for improvement.

**Security Rating: 7.5/10**

---

## 1. Authentication Architecture

### Frontend (Clerk React SDK)
- **Provider**: Clerk (Third-party authentication service)
- **Session Management**: Handled by Clerk SDK
- **Token Type**: JWT (JSON Web Tokens)
- **Storage**: Managed by Clerk (likely in httpOnly cookies + localStorage)

### Backend (NestJS)
- **Guard**: `ClerkAuthGuard` 
- **Verification**: Uses Clerk SDK to verify JWT tokens
- **Token Location**: `Authorization: Bearer <token>` header

---

## 2. How Sessions Work

### User Login Flow:
```
1. User logs in via Clerk (email/password or OAuth)
   ↓
2. Clerk creates a session and issues JWT token
   ↓
3. Frontend stores session (Clerk SDK handles this)
   ↓
4. For each API call:
   - Frontend calls getToken() from useAuth hook
   - Clerk SDK returns fresh JWT token
   - Token sent in Authorization header
   ↓
5. Backend verifies token with Clerk API
   ↓
6. Request processed if token valid
```

### Session Lifecycle:
- **Creation**: When user signs in successfully
- **Duration**: Controlled by Clerk dashboard settings (default: 7 days)
- **Refresh**: Clerk SDK automatically refreshes tokens
- **Expiration**: Tokens expire after configured time
- **Revocation**: Can be revoked from Clerk dashboard

---

## 3. Token Management Analysis

### ✅ GOOD Practices:

1. **Token Verification on Every Request**
   ```typescript
   // backend/src/auth/guards/clerk-auth.guard.ts
   const sessionClaims = await this.clerkClient.verifyToken(token);
   ```
   - Every protected endpoint verifies the JWT token
   - Uses Clerk's official SDK for verification
   - Prevents token tampering

2. **Protected Routes**
   ```typescript
   // frontend/src/components/ProtectedRoute.tsx
   <SignedIn>{children}</SignedIn>
   <SignedOut><Navigate to="/login" replace /></SignedOut>
   ```
   - All sensitive routes require authentication
   - Automatic redirect to login if not authenticated

3. **Fresh Tokens on Each Request**
   ```typescript
   const token = await getToken();
   headers: { Authorization: `Bearer ${token}` }
   ```
   - Clerk SDK provides fresh tokens automatically
   - Reduces risk of using expired tokens

4. **401 Error Detection**
   ```typescript
   // frontend/src/pages/job-seeker/resume-builder/api/resumeBuilderApi.ts
   if (error.response?.status === 401) {
       // Emit auth expired event after repeated 401s
   }
   ```
   - Detects unauthorized errors
   - Emits custom event for handling

### ⚠️ AREAS FOR IMPROVEMENT:

1. **No Global 401 Handler**
   - Only resume builder has 401 interceptor
   - Other API calls don't handle expired sessions
   - **Risk**: User might see errors instead of being redirected to login

2. **No Automatic Token Refresh on 401**
   - When token expires, user must manually re-login
   - **Risk**: Poor user experience on session expiration

3. **No Session Timeout Warning**
   - Users aren't warned before session expires
   - **Risk**: Unexpected logouts, data loss

4. **localStorage Usage for Onboarding State**
   ```typescript
   localStorage.setItem('onboardingCompleted', 'true');
   ```
   - Sensitive state stored in localStorage
   - **Risk**: Can be manipulated by user or XSS attacks

5. **No CSRF Protection**
   - No CSRF tokens for state-changing operations
   - **Risk**: Cross-Site Request Forgery attacks

---

## 4. What Happens When Session is Cleared?

### Scenario 1: User Clears Browser Cookies/Storage

**Current Behavior:**
```
1. User clears browser data
   ↓
2. Clerk session is destroyed
   ↓
3. getToken() returns null
   ↓
4. ProtectedRoute detects no session
   ↓
5. User redirected to /login
```

**Status**: ✅ **WORKS CORRECTLY**

### Scenario 2: Token Expires During Active Session

**Current Behavior:**
```
1. User is actively using the app
   ↓
2. Token expires (after 7 days or configured time)
   ↓
3. Next API call fails with 401
   ↓
4. Resume builder: Emits auth-expired event (after 2 failures)
5. Other pages: Shows error, no automatic handling
```

**Status**: ⚠️ **PARTIALLY HANDLED**

### Scenario 3: User Logs Out

**Current Behavior:**
```
1. User clicks logout (if implemented)
   ↓
2. Clerk SDK destroys session
   ↓
3. User redirected to login page
```

**Status**: ✅ **WORKS CORRECTLY** (if logout is implemented)

---

## 5. Security Vulnerabilities & Risks

### HIGH PRIORITY:

1. **XSS (Cross-Site Scripting) Risk**
   - **Issue**: localStorage can be accessed by malicious scripts
   - **Impact**: Attacker could read onboarding state, user preferences
   - **Mitigation**: Move sensitive data to httpOnly cookies or backend

2. **No Global Session Expiry Handling**
   - **Issue**: Most API calls don't handle 401 errors
   - **Impact**: Users see cryptic errors instead of being logged out
   - **Mitigation**: Add global axios interceptor

### MEDIUM PRIORITY:

3. **No CSRF Protection**
   - **Issue**: No CSRF tokens for POST/PUT/DELETE requests
   - **Impact**: Attacker could perform actions on behalf of user
   - **Mitigation**: Implement CSRF tokens or use SameSite cookies

4. **No Session Activity Tracking**
   - **Issue**: No way to detect suspicious activity
   - **Impact**: Compromised accounts go unnoticed
   - **Mitigation**: Log session activity, detect anomalies

### LOW PRIORITY:

5. **No Session Timeout Warning**
   - **Issue**: Users aren't warned before logout
   - **Impact**: Poor UX, potential data loss
   - **Mitigation**: Show warning 5 minutes before expiry

---

## 6. Recommendations

### IMMEDIATE FIXES (High Priority):

#### 1. Add Global 401 Interceptor
```typescript
// frontend/src/config/axios.ts
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL
});

let isRefreshing = false;
let failedQueue: any[] = [];

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
            if (isRefreshing) {
                // Queue requests while refreshing
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(() => {
                    return api(originalRequest);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Try to get fresh token from Clerk
                const { getToken } = useAuth();
                const newToken = await getToken({ skipCache: true });
                
                if (newToken) {
                    originalRequest.headers.Authorization = `Bearer ${newToken}`;
                    processQueue(null);
                    return api(originalRequest);
                }
            } catch (refreshError) {
                processQueue(refreshError);
                // Redirect to login
                window.location.href = '/login';
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

function processQueue(error: any) {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve();
        }
    });
    failedQueue = [];
}

export default api;
```

#### 2. Move Sensitive Data to Backend
```typescript
// Instead of:
localStorage.setItem('onboardingCompleted', 'true');

// Use backend API:
await axios.patch('/api/users/me', { 
    onboarding_completed: true 
});
```

#### 3. Add Session Timeout Warning
```typescript
// frontend/src/hooks/useSessionTimeout.ts
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';

export function useSessionTimeout() {
    const { getToken } = useAuth();
    const [showWarning, setShowWarning] = useState(false);

    useEffect(() => {
        const checkSession = async () => {
            try {
                const token = await getToken();
                if (!token) {
                    // Session expired
                    window.location.href = '/login';
                }
            } catch (error) {
                // Token refresh failed
                setShowWarning(true);
            }
        };

        // Check every 5 minutes
        const interval = setInterval(checkSession, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [getToken]);

    return { showWarning };
}
```

### MEDIUM PRIORITY:

#### 4. Implement CSRF Protection
```typescript
// backend: Add CSRF middleware
import { csurf } from 'csurf';

app.use(csurf({ 
    cookie: { 
        httpOnly: true,
        sameSite: 'strict'
    } 
}));
```

#### 5. Add Session Activity Logging
```typescript
// backend: Log all authenticated requests
@Injectable()
export class SessionLoggerInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler) {
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.sub;
        
        if (userId) {
            this.logActivity(userId, request.method, request.url);
        }
        
        return next.handle();
    }
}
```

---

## 7. Testing Scenarios

### Test Case 1: Session Expiry
```
1. Login to application
2. Wait for token to expire (or manually expire in Clerk dashboard)
3. Try to perform an action (e.g., save resume)
4. Expected: User should be redirected to login with message
5. Actual: Currently shows error (needs fix)
```

### Test Case 2: Clear Browser Data
```
1. Login to application
2. Open DevTools → Application → Clear storage
3. Refresh page
4. Expected: Redirected to login
5. Actual: ✅ Works correctly
```

### Test Case 3: Multiple Devices
```
1. Login on Device A
2. Login on Device B
3. Logout on Device A
4. Try to use Device B
5. Expected: Device B should still work (separate sessions)
6. Actual: ✅ Works correctly (Clerk manages multiple sessions)
```

### Test Case 4: Concurrent Requests with Expired Token
```
1. Login to application
2. Expire token
3. Make 5 API calls simultaneously
4. Expected: All should be queued and retried with new token
5. Actual: Currently fails (needs global interceptor)
```

---

## 8. Clerk Dashboard Configuration

### Recommended Settings:

1. **Session Lifetime**
   - Current: Check your Clerk dashboard
   - Recommended: 7 days for web, 30 days for mobile
   - Path: Settings → Sessions → Session lifetime

2. **Multi-Session Handling**
   - Current: Check your Clerk dashboard
   - Recommended: Allow multiple sessions
   - Path: Settings → Sessions → Multi-session handling

3. **Token Refresh**
   - Current: Automatic (Clerk SDK handles)
   - Recommended: Keep automatic
   - No configuration needed

4. **Session Activity**
   - Current: Check your Clerk dashboard
   - Recommended: Enable session activity tracking
   - Path: Settings → Sessions → Activity tracking

---

## 9. Summary & Action Items

### Current State:
- ✅ Basic authentication works correctly
- ✅ Tokens are verified on every request
- ✅ Protected routes redirect to login
- ⚠️ No global 401 handling
- ⚠️ Sensitive data in localStorage
- ⚠️ No CSRF protection

### Action Items:

**Week 1 (Critical):**
- [ ] Implement global 401 interceptor
- [ ] Add session timeout warning
- [ ] Test session expiry scenarios

**Week 2 (Important):**
- [ ] Move onboarding state to backend
- [ ] Add CSRF protection
- [ ] Implement session activity logging

**Week 3 (Nice to have):**
- [ ] Add session management UI (view active sessions)
- [ ] Implement "Remember me" functionality
- [ ] Add security notifications (new device login)

---

## 10. Conclusion

Your application's session and JWT token management is **functional and secure for basic use cases**, but needs improvements for production-grade security and user experience.

**Key Strengths:**
- Clerk handles complex authentication logic
- Tokens are properly verified
- Protected routes work correctly

**Key Weaknesses:**
- No global error handling for expired sessions
- Sensitive data in localStorage
- No CSRF protection

**Overall Assessment**: The foundation is solid, but implementing the recommended fixes will significantly improve security and user experience, especially for users on multiple devices or with intermittent connectivity.

---

**Report Generated**: 2026-03-24
**Application**: CareerPanda
**Authentication Provider**: Clerk
**Backend**: NestJS
**Frontend**: React + Clerk SDK
