# Careers Feature - Quick Start Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Run Database Migration
```bash
cd backend
psql -U postgres -d careerpanda -f database/create_careerpage_jobs_table.sql
```

### Step 2: Set Environment Variable (Optional)
Add to `backend/.env`:
```
CAREERS_EMAIL=careers@careerpanda.com
```

### Step 3: Restart Backend Server
```bash
cd backend
npm run start:dev
```

### Step 4: Test the Feature

#### Admin Side:
1. Login as admin
2. Go to: `http://localhost:5173/admin/careers`
3. Click "Add New Job"
4. Fill in job details and save

#### Public Side:
1. Go to: `http://localhost:5173/careers`
2. You should see the jobs you created
3. Click "Apply Now" to test the application form

## 📋 What Was Implemented

### Backend
✅ Database table: `cp.careerpage_jobs`  
✅ REST API endpoints for CRUD operations  
✅ Email service integration for applications  
✅ Admin-only access control  

### Frontend
✅ Admin careers management page (`/admin/careers`)  
✅ Dynamic public careers page (`/careers`)  
✅ Job application modal with email submission  
✅ Navigation menu updated with "Careers" link  

## 🎯 Key Features

1. **Admin Dashboard**
   - Create, edit, delete job postings
   - Toggle jobs active/inactive
   - Set custom application email per job

2. **Public Careers Page**
   - View all active jobs
   - Filter by department and location
   - Apply with application form
   - Email sent to company automatically

3. **Email Notifications**
   - Automatic email on job application
   - Includes applicant details
   - Resume and LinkedIn links
   - Cover letter text

## 📁 Files Created/Modified

### New Files:
```
backend/src/careers/                          (entire module)
backend/database/create_careerpage_jobs_table.sql
frontend/src/pages/admin/careers/AdminCareers.tsx
```

### Modified Files:
```
backend/src/app.module.ts                     (added CareersModule)
backend/src/db/datasource.ts                  (added CareerJob entity)
frontend/src/App.tsx                          (added route)
frontend/src/components/layout/DashboardNavbar.tsx  (added nav item)
frontend/src/pages/landing-pages/pages/CareersLandingPage.tsx  (made dynamic)
```

## 🧪 Testing Checklist

- [ ] Admin can create job posting
- [ ] Admin can edit job posting
- [ ] Admin can delete job posting
- [ ] Admin can toggle job active/inactive
- [ ] Public page shows only active jobs
- [ ] Filters work (department, location)
- [ ] Application form submits successfully
- [ ] Email is received with application details

## 🔧 Troubleshooting

**Jobs not showing on public page?**
- Make sure job is marked as "Active" in admin panel
- Check browser console for API errors

**Email not sending?**
- Verify email service is configured in backend
- Check `application_email` field or `CAREERS_EMAIL` env variable

**Can't access admin page?**
- Make sure you're logged in as admin or super admin
- Check user role in database

## 📞 Support

For detailed documentation, see `CAREERS_IMPLEMENTATION.md`

---

**Status**: ✅ Production Ready  
**Version**: 1.0.0  
**Last Updated**: 2026-04-21
