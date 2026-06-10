# Railway Deployment Diagnostic Checklist

## Current Issue
Frontend showing "Application failed to respond" with 502 errors on all routes.

## Diagnosis Steps

### 1. Check Both Services Exist
In Railway dashboard, you should see **TWO services**:
- ✅ **frontend** (currently deployed, status: Active)
- ❓ **backend** (NEED TO VERIFY THIS EXISTS)

### 2. Backend Service Configuration (if exists)
**Root Directory:** `/backend`
**Builder:** Dockerfile
**Dockerfile path:** `backend/Dockerfile`
**Start Command:** Auto (from Dockerfile: `node dist/main.js`)

**Required Environment Variables:**
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=<your-railway-postgres-connection-string>
FRONTEND_URL=<your-frontend-railway-url>
CLERK_SECRET_KEY=<your-clerk-secret>
OPENAI_API_KEY=<your-openai-key>
CLOUDINARY_CLOUD_NAME=dinjlr7se
CLOUDINARY_API_KEY=888562799855828
CLOUDINARY_API_SECRET=<your-secret>
SENDGRID_API_KEY=<your-key>
EMAIL_QUEUE_ENABLED=true (if using campaigns)
REDIS_URL=<your-redis-url> (if using campaigns)
```

### 3. Frontend Service Configuration
**Root Directory:** `/frontend`
**Builder:** Dockerfile
**Dockerfile path:** `frontend/Dockerfile`

**Required Environment Variables:**
```env
VITE_API_URL=<your-backend-railway-url>
VITE_CLERK_PUBLISHABLE_KEY=pk_test_YWN0aXZlLXByaW1hdGUtMTcuY2xlcmsuYWNjb3VudHMuZGV2JA
VITE_CLOUDINARY_CLOUD_NAME=dinjlr7se
VITE_CLOUDINARY_API_KEY=888562799855828
VITE_CLOUDINARY_API_SECRET=9WkieR8k7Ara4GVFnz__Ub-A86Q
VITE_CLOUDINARY_UPLOAD_PRESET=profile_images
VITE_GEOAPIFY_API_KEY=c4c02267502548298cedf3f2de3598e4
```

### 4. Common Issues

#### Issue A: Backend Service Missing
**Symptom:** Only see "frontend" service in Railway
**Solution:** Create new service, point to backend folder

#### Issue B: Backend Crashed
**Symptom:** Backend service shows "Failed" or keeps restarting
**Check:** Backend deployment logs for errors
**Common causes:**
- Missing environment variables (DATABASE_URL, CLERK_SECRET_KEY)
- Database connection failed
- Port binding issue (should be `0.0.0.0`)

#### Issue C: Wrong VITE_API_URL
**Symptom:** Frontend loads but can't reach API (502 errors)
**Check:** Frontend env var `VITE_API_URL` points to localhost
**Solution:** Set to actual backend Railway URL

#### Issue D: CORS Issues
**Symptom:** API returns 403 or CORS errors
**Check:** Backend FRONTEND_URL env var
**Solution:** Set to actual frontend Railway URL

### 5. Verification Steps

Once both services are deployed:

1. **Test backend directly:**
   ```
   curl https://your-backend.railway.app/api/health
   ```
   Should return 200 OK

2. **Check backend logs:**
   Look for startup message:
   ```
   Backend running on port 3000
   Feature flags: {...}
   ```

3. **Check frontend logs:**
   Look for:
   ```
   Accepting connections at http://0.0.0.0:8080
   ```

4. **Test frontend:**
   Open `https://your-frontend.railway.app`
   Check browser console for API errors

### 6. Quick Fix Guide

If you deployed code and it broke:

**Option 1: Rollback**
```bash
git revert HEAD
git push
```

**Option 2: Check what changed**
```bash
git show HEAD
git diff HEAD~1
```

**Option 3: Force redeploy**
In Railway: Deployments → Click "Redeploy" on last working deployment

## Latest Changes
- Commit `37205aa`: Changed backend to bind to `0.0.0.0` instead of default
- This SHOULD fix Railway deployment issues, not break them
- If backend was working before, this change shouldn't cause 502s

## Next Steps
1. Screenshot Railway dashboard showing all services
2. If backend service missing: Create it
3. If backend exists: Check its deployment logs
4. Verify environment variables are set correctly in Railway (not just local .env)
