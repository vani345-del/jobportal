# Careers Feature - Deployment Checklist

## 📋 Pre-Deployment Checklist

### 1. Database Setup ✓
- [ ] Run migration: `psql -U postgres -d careerpanda -f backend/database/create_careerpage_jobs_table.sql`
- [ ] Verify table created: `SELECT * FROM cp.careerpage_jobs;`
- [ ] Check indexes created: `\d cp.careerpage_jobs`
- [ ] Verify sample data loaded (optional)

### 2. Environment Variables ✓
- [ ] Add `CAREERS_EMAIL=careers@careerpanda.com` to `backend/.env`
- [ ] Verify email service is configured
- [ ] Test email sending functionality

### 3. Backend Setup ✓
- [ ] Install dependencies: `cd backend && npm install`
- [ ] Build project: `npm run build`
- [ ] Start server: `npm run start:dev`
- [ ] Verify no compilation errors
- [ ] Check server logs for startup errors

### 4. Frontend Setup ✓
- [ ] Install dependencies: `cd frontend && npm install`
- [ ] Build project: `npm run build`
- [ ] Start dev server: `npm run dev`
- [ ] Verify no compilation errors
- [ ] Check browser console for errors

### 5. API Testing ✓

#### Admin Endpoints (Requires Admin Auth)
- [ ] `POST /careers` - Create job
  ```bash
  curl -X POST http://localhost:3000/careers \
    -H "Authorization: Bearer YOUR_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
      "title": "Test Job",
      "description": "Test Description",
      "department": "Engineering",
      "location": "Remote",
      "employment_type": "Full-time",
      "is_active": true
    }'
  ```

- [ ] `GET /careers` - List all jobs
  ```bash
  curl http://localhost:3000/careers \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

- [ ] `PATCH /careers/:id` - Update job
  ```bash
  curl -X PATCH http://localhost:3000/careers/1 \
    -H "Authorization: Bearer YOUR_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"title": "Updated Title"}'
  ```

- [ ] `DELETE /careers/:id` - Delete job
  ```bash
  curl -X DELETE http://localhost:3000/careers/1 \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```

#### Public Endpoints (No Auth Required)
- [ ] `GET /careers/public` - List active jobs
  ```bash
  curl http://localhost:3000/careers/public
  ```

- [ ] `POST /careers/public/:id/apply` - Apply for job
  ```bash
  curl -X POST http://localhost:3000/careers/public/1/apply \
    -H "Content-Type: application/json" \
    -d '{
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "+1234567890"
    }'
  ```

### 6. Frontend Testing ✓

#### Admin Panel (`/admin/careers`)
- [ ] Login as admin user
- [ ] Navigate to `/admin/careers`
- [ ] Verify page loads without errors
- [ ] Click "Add New Job" button
- [ ] Fill in all required fields
- [ ] Submit form
- [ ] Verify job appears in list
- [ ] Click edit icon on job
- [ ] Modify job details
- [ ] Save changes
- [ ] Verify changes reflected
- [ ] Click eye icon to toggle active/inactive
- [ ] Verify status changes
- [ ] Click delete icon
- [ ] Confirm deletion
- [ ] Verify job removed

#### Public Careers Page (`/careers`)
- [ ] Navigate to `/careers`
- [ ] Verify page loads without errors
- [ ] Verify active jobs are displayed
- [ ] Verify inactive jobs are NOT displayed
- [ ] Test department filter
- [ ] Test location filter
- [ ] Test combined filters
- [ ] Click "Apply Now" on a job
- [ ] Verify modal opens
- [ ] Fill in application form
- [ ] Submit application
- [ ] Verify success message
- [ ] Check email inbox for application email

### 7. UI/UX Testing ✓
- [ ] Test on Chrome
- [ ] Test on Firefox
- [ ] Test on Safari
- [ ] Test on mobile device
- [ ] Test on tablet
- [ ] Verify responsive design works
- [ ] Check all buttons are clickable
- [ ] Verify forms are accessible
- [ ] Test keyboard navigation
- [ ] Check color contrast for accessibility

### 8. Security Testing ✓
- [ ] Verify non-admin cannot access `/admin/careers`
- [ ] Verify admin endpoints require authentication
- [ ] Test SQL injection protection
- [ ] Test XSS protection
- [ ] Verify rate limiting works
- [ ] Check CORS configuration

### 9. Performance Testing ✓
- [ ] Load 100+ jobs and verify performance
- [ ] Test filter performance with many jobs
- [ ] Check API response times
- [ ] Verify database query performance
- [ ] Test email sending performance

### 10. Error Handling ✓
- [ ] Test form validation errors
- [ ] Test API error responses
- [ ] Test network error handling
- [ ] Test email sending failures
- [ ] Verify error messages are user-friendly

## 🚀 Deployment Steps

### Production Deployment

1. **Database Migration**
   ```bash
   # On production database
   psql -U prod_user -d prod_db -f backend/database/create_careerpage_jobs_table.sql
   ```

2. **Environment Variables**
   ```bash
   # Add to production .env
   CAREERS_EMAIL=careers@careerpanda.com
   NODE_ENV=production
   ```

3. **Backend Deployment**
   ```bash
   cd backend
   npm install --production
   npm run build
   pm2 start dist/main.js --name careerpanda-api
   ```

4. **Frontend Deployment**
   ```bash
   cd frontend
   npm install
   npm run build
   # Deploy dist/ folder to your hosting service
   ```

5. **Verify Deployment**
   - [ ] Check production API health
   - [ ] Test admin careers page
   - [ ] Test public careers page
   - [ ] Submit test application
   - [ ] Verify email received

## 📊 Monitoring

### Metrics to Monitor
- [ ] API response times
- [ ] Database query performance
- [ ] Email delivery rate
- [ ] Error rates
- [ ] User engagement (applications submitted)

### Logs to Check
- [ ] Backend application logs
- [ ] Database logs
- [ ] Email service logs
- [ ] Frontend error logs (Sentry, etc.)

## 🔄 Rollback Plan

If issues occur:

1. **Database Rollback**
   ```sql
   DROP TABLE IF EXISTS cp.careerpage_jobs;
   ```

2. **Code Rollback**
   ```bash
   git revert <commit-hash>
   git push origin main
   ```

3. **Remove Navigation**
   - Comment out careers route in App.tsx
   - Comment out careers nav item in DashboardNavbar.tsx

## ✅ Post-Deployment Verification

- [ ] Admin can create jobs
- [ ] Jobs appear on public page
- [ ] Users can apply
- [ ] Emails are received
- [ ] No errors in logs
- [ ] Performance is acceptable
- [ ] All features working as expected

## 📞 Support Contacts

- **Backend Issues**: [Backend Team]
- **Frontend Issues**: [Frontend Team]
- **Database Issues**: [DBA Team]
- **Email Issues**: [DevOps Team]

## 📝 Documentation

- [ ] Update API documentation
- [ ] Update user guide
- [ ] Update admin guide
- [ ] Update deployment docs
- [ ] Update changelog

## 🎉 Launch Announcement

Once everything is verified:

- [ ] Announce to team
- [ ] Notify admins of new feature
- [ ] Update marketing materials
- [ ] Add to release notes
- [ ] Celebrate! 🎊

---

**Deployment Date**: _____________  
**Deployed By**: _____________  
**Version**: 1.0.0  
**Status**: ⬜ Pending / ⬜ In Progress / ⬜ Complete
