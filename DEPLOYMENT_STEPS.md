# Deployment Steps - Referral Requests Redesign

## 🚀 Quick Deployment Guide

Follow these steps in order to deploy the redesigned referral requests system.

---

## Step 1: Database Migration

### Run the SQL migration

```bash
# Option A: Using psql command line
psql -U your_username -d your_database_name -f backend/database/add_referral_tracking_columns.sql

# Option B: Using a database GUI (pgAdmin, DBeaver, etc.)
# Open: backend/database/add_referral_tracking_columns.sql
# Execute the SQL script
```

### Verify migration success

```sql
-- Check if new columns exist
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_schema = 'cp' 
  AND table_name = 'referrals_requests'
  AND column_name IN (
    'commission_percentage',
    'commission_amount',
    'rejection_reason',
    'referral_attempt_number'
  );
```

Expected output:
```
column_name              | data_type
-------------------------+-----------
commission_percentage    | numeric
commission_amount        | numeric
rejection_reason         | text
referral_attempt_number  | smallint
```

---

## Step 2: Backend Deployment

### Install dependencies (if needed)

```bash
cd backend
npm install
```

### Compile TypeScript

```bash
npm run build
```

### Run tests (optional but recommended)

```bash
npm run test
```

### Start the backend server

```bash
# Development
npm run start:dev

# Production
npm run start:prod
```

### Verify backend is running

```bash
# Check if server is responding
curl http://localhost:3000/api/health

# Or open in browser
# http://localhost:3000/api/health
```

---

## Step 3: Frontend Deployment

### Install dependencies (if needed)

```bash
cd frontend
npm install
```

### Build for production

```bash
npm run build
```

### Start the frontend

```bash
# Development
npm run dev

# Production (after build)
npm run preview
```

### Verify frontend is running

Open browser and navigate to:
```
http://localhost:5173/admin/referral-requests
```

---

## Step 4: Verification Checklist

### ✅ Database Checks

- [ ] Migration script executed successfully
- [ ] All 4 new columns exist in `cp.referrals_requests`
- [ ] Existing records have `referral_attempt_number = 1`

### ✅ Backend Checks

- [ ] Server starts without errors
- [ ] No TypeScript compilation errors
- [ ] API endpoints respond:
  - `GET /api/admin/referral-requests`
  - `PATCH /api/admin/referral-requests/:id/eligible`
  - `PATCH /api/admin/referral-requests/:id/shortlisted`
  - `PATCH /api/admin/referral-requests/:id/placed`
  - `PATCH /api/admin/referral-requests/:id/rejected`
  - `PATCH /api/admin/referral-requests/:id/retry-referral`

### ✅ Frontend Checks

- [ ] Page loads without errors
- [ ] Total Commission card displays
- [ ] Status filter dropdown includes "Placed"
- [ ] Request cards expand/collapse
- [ ] Workflow progress indicator shows
- [ ] All buttons are visible and functional

---

## Step 5: Functional Testing

### Test Case 1: Mark as Eligible

1. Navigate to `/admin/referral-requests`
2. Find a request with status "Pending"
3. Click to expand the card
4. Click "Mark Eligible" button
5. ✅ Verify: Status changes to "Eligible" (green badge)

### Test Case 2: Mark as Shortlisted

1. Find a request with status "Eligible"
2. Expand the card
3. Enter company name: "Test Company"
4. Enter referral user: "John Doe"
5. Click "Mark Shortlisted" button
6. ✅ Verify: Status changes to "Shortlisted" (blue badge)

### Test Case 3: Mark as Placed

1. Find a request with status "Shortlisted"
2. Expand the card
3. Enter commission percentage: "10"
4. Enter commission amount: "5000"
5. Click "Mark Placed" button
6. ✅ Verify: 
   - Status changes to "Placed" (dark green badge)
   - Commission details show in green box
   - Total Commission card updates

### Test Case 4: Reject Request

1. Find any request (not Placed)
2. Expand the card
3. Enter rejection reason: "Not qualified"
4. Click "Reject" button
5. ✅ Verify: Status changes to "Rejected" (red badge)

### Test Case 5: Retry Referral

1. Find a request with status "Rejected"
2. Expand the card
3. Click "Retry Referral" button
4. ✅ Verify:
   - Status changes to "Pending"
   - Badge shows "Attempt #2"
   - Previous company details cleared

### Test Case 6: Commission Calculation

1. Note the current Total Commission value
2. Mark a shortlisted request as Placed with commission $5,000
3. ✅ Verify: Total Commission increases by $5,000

---

## Step 6: Production Deployment

### Environment Variables

Ensure these are set in production:

```bash
# Backend (.env)
DATABASE_URL=your_production_database_url
FRONTEND_URL=your_production_frontend_url

# Frontend (.env)
VITE_API_URL=your_production_api_url
```

### Build Commands

```bash
# Backend
cd backend
npm run build
npm run start:prod

# Frontend
cd frontend
npm run build
# Deploy the 'dist' folder to your hosting service
```

### Deployment Platforms

#### Option A: Railway / Heroku
```bash
# Backend
git push railway main

# Frontend
git push heroku main
```

#### Option B: Vercel / Netlify
```bash
# Frontend only (backend deployed separately)
vercel --prod
# or
netlify deploy --prod
```

#### Option C: Docker
```bash
# Build images
docker build -t referral-backend ./backend
docker build -t referral-frontend ./frontend

# Run containers
docker run -p 3000:3000 referral-backend
docker run -p 5173:5173 referral-frontend
```

---

## Step 7: Post-Deployment Monitoring

### Check Logs

```bash
# Backend logs
tail -f backend/logs/application.log

# Or check your hosting platform's logs
railway logs
heroku logs --tail
```

### Monitor Errors

Watch for:
- Database connection errors
- API endpoint failures
- Frontend console errors
- Missing environment variables

### Performance Checks

- Page load time < 2 seconds
- API response time < 500ms
- No memory leaks
- Database queries optimized

---

## 🔧 Troubleshooting

### Issue: "Column does not exist" error

**Solution**: Run the database migration again
```bash
psql -U user -d db -f backend/database/add_referral_tracking_columns.sql
```

### Issue: "Cannot find module" error

**Solution**: Reinstall dependencies
```bash
rm -rf node_modules package-lock.json
npm install
```

### Issue: Frontend shows old version

**Solution**: Clear cache and rebuild
```bash
npm run build
# Clear browser cache (Ctrl+Shift+Delete)
```

### Issue: API endpoints return 404

**Solution**: Check backend routes are registered
```typescript
// In backend/src/referrals/referrals.module.ts
// Ensure ReferralsAdminController is imported
```

### Issue: Total Commission not updating

**Solution**: Check database query
```sql
-- Verify commission_amount values
SELECT id, status, commission_amount 
FROM cp.referrals_requests 
WHERE status = 'placed';
```

---

## 📊 Rollback Plan

If something goes wrong:

### 1. Rollback Database

```sql
-- Remove new columns (if needed)
ALTER TABLE cp.referrals_requests 
DROP COLUMN IF EXISTS commission_percentage,
DROP COLUMN IF EXISTS commission_amount,
DROP COLUMN IF EXISTS rejection_reason,
DROP COLUMN IF EXISTS referral_attempt_number;
```

### 2. Rollback Code

```bash
# Revert to previous commit
git revert HEAD
git push origin main
```

### 3. Restore Previous Version

```bash
# Checkout previous version
git checkout <previous-commit-hash>

# Rebuild and deploy
npm run build
npm run start:prod
```

---

## ✅ Success Criteria

Deployment is successful when:

- [x] Database migration completed without errors
- [x] Backend server starts and responds to requests
- [x] Frontend loads without console errors
- [x] All 5 test cases pass
- [x] Total Commission card displays correctly
- [x] Retry functionality works
- [x] No performance degradation
- [x] All existing features still work

---

## 📞 Support Contacts

If you need help:

1. **Technical Issues**: Check logs first
2. **Database Issues**: Contact DBA team
3. **Deployment Issues**: Contact DevOps team
4. **Feature Questions**: Refer to WORKFLOW_GUIDE.md

---

## 📝 Deployment Checklist

Print this and check off as you go:

```
□ Step 1: Database migration executed
□ Step 2: Backend deployed and running
□ Step 3: Frontend deployed and running
□ Step 4: All verification checks passed
□ Step 5: All functional tests passed
□ Step 6: Production environment configured
□ Step 7: Monitoring set up
□ Rollback plan documented
□ Team notified of deployment
□ Documentation updated
```

---

**Deployment Date**: _____________
**Deployed By**: _____________
**Version**: 2.0.0
**Status**: ✅ Ready for Production

---

Good luck with your deployment! 🚀
