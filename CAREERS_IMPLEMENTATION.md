# Careers Page Implementation

## Overview
This document describes the implementation of the dynamic careers page feature for CareerPanda. The feature allows admins to post job openings through an admin dashboard, and users can view and apply for these jobs on the public careers page.

## Features Implemented

### 1. Backend (NestJS)
- **Database Table**: `cp.careerpage_jobs` - Stores all job postings
- **Entity**: `CareerJob` - TypeORM entity for job postings
- **Module**: `CareersModule` - Handles all careers-related functionality
- **Controller**: `CareersController` - API endpoints for CRUD operations
- **Service**: `CareersService` - Business logic for job management

#### API Endpoints

**Public Endpoints (No Authentication Required):**
- `GET /careers/public` - Get all active job postings
- `GET /careers/public/:id` - Get single job details
- `POST /careers/public/:id/apply` - Submit job application

**Admin Endpoints (Admin/Super Admin Only):**
- `POST /careers` - Create new job posting
- `GET /careers` - Get all job postings (including inactive)
- `GET /careers/:id` - Get single job posting
- `PATCH /careers/:id` - Update job posting
- `DELETE /careers/:id` - Delete job posting

### 2. Database Schema

```sql
CREATE TABLE cp.careerpage_jobs (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    department VARCHAR(100) NOT NULL,
    location VARCHAR(100) NOT NULL,
    employment_type VARCHAR(50) NOT NULL,
    requirements TEXT,
    responsibilities TEXT,
    salary_range VARCHAR(100),
    tags JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    application_email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3. Frontend (React + TypeScript)

#### Admin Dashboard
- **Route**: `/admin/careers`
- **Component**: `AdminCareers.tsx`
- **Features**:
  - View all job postings
  - Create new job postings
  - Edit existing job postings
  - Delete job postings
  - Toggle job active/inactive status
  - Full form validation

#### Public Careers Page
- **Route**: `/careers`
- **Component**: `CareersLandingPage.tsx`
- **Features**:
  - Display all active job postings
  - Filter by department and location
  - Dynamic filters based on available jobs
  - Application modal with form
  - Email submission to company

### 4. Email Functionality
When a user applies for a job, an email is sent to:
1. The job-specific `application_email` if provided
2. Falls back to `CAREERS_EMAIL` environment variable
3. Falls back to `careers@careerpanda.com`

Email includes:
- Applicant name, email, phone
- Resume URL (if provided)
- LinkedIn profile (if provided)
- Cover letter (if provided)
- Job title and details

## Installation & Setup

### 1. Run Database Migration

```bash
cd backend
psql -U your_username -d careerpanda -f database/create_careerpage_jobs_table.sql
```

Or use your preferred database migration tool.

### 2. Update Environment Variables

Add to your `.env` file:
```
CAREERS_EMAIL=careers@careerpanda.com
```

### 3. Backend Setup

The careers module is already integrated into the main app module. No additional setup required.

### 4. Frontend Setup

Routes and navigation are already configured. The careers page is accessible at:
- Public: `http://localhost:5173/careers`
- Admin: `http://localhost:5173/admin/careers`

## Usage

### For Admins

1. Navigate to Admin Dashboard
2. Click on "Careers" in the navigation menu
3. Click "Add New Job" to create a new posting
4. Fill in the job details:
   - Title (required)
   - Description (required)
   - Department (required)
   - Location (required)
   - Employment Type (required)
   - Requirements (optional)
   - Responsibilities (optional)
   - Salary Range (optional)
   - Tags (optional, comma-separated)
   - Application Email (optional)
   - Active status (checkbox)
5. Click "Create Job" to publish

### For Job Seekers

1. Visit `/careers` page
2. Browse available job openings
3. Filter by department or location
4. Click "Apply Now" on any job
5. Fill in the application form:
   - Name (required)
   - Email (required)
   - Phone (required)
   - Resume URL (optional)
   - LinkedIn Profile (optional)
   - Cover Letter (optional)
6. Click "Submit Application"
7. Application is sent via email to the company

## File Structure

```
backend/
├── src/
│   ├── careers/
│   │   ├── dto/
│   │   │   ├── create-career-job.dto.ts
│   │   │   ├── update-career-job.dto.ts
│   │   │   └── apply-job.dto.ts
│   │   ├── entities/
│   │   │   └── career-job.entity.ts
│   │   ├── careers.controller.ts
│   │   ├── careers.service.ts
│   │   └── careers.module.ts
│   ├── app.module.ts (updated)
│   └── db/
│       └── datasource.ts (updated)
└── database/
    └── create_careerpage_jobs_table.sql

frontend/
├── src/
│   ├── pages/
│   │   ├── admin/
│   │   │   └── careers/
│   │   │       └── AdminCareers.tsx
│   │   └── landing-pages/
│   │       └── pages/
│   │           └── CareersLandingPage.tsx (updated)
│   ├── components/
│   │   └── layout/
│   │       └── DashboardNavbar.tsx (updated)
│   └── App.tsx (updated)
```

## Security

- Admin endpoints are protected with `ClerkAuthGuard` and `RolesGuard`
- Only users with 'admin' or 'super admin' roles can manage jobs
- Public endpoints are rate-limited
- Input validation on all forms
- SQL injection protection via TypeORM
- XSS protection via React's built-in escaping

## Testing

### Manual Testing Checklist

**Admin Side:**
- [ ] Create a new job posting
- [ ] Edit an existing job posting
- [ ] Delete a job posting
- [ ] Toggle job active/inactive status
- [ ] Verify form validation works
- [ ] Check that only admins can access the page

**Public Side:**
- [ ] View all active jobs on careers page
- [ ] Filter jobs by department
- [ ] Filter jobs by location
- [ ] Apply for a job
- [ ] Verify email is sent
- [ ] Check that inactive jobs don't appear

## Future Enhancements

1. **File Upload**: Allow direct resume file uploads instead of URLs
2. **Application Tracking**: Store applications in database for tracking
3. **Analytics**: Track application metrics and job performance
4. **Email Templates**: Use branded email templates
5. **Notifications**: Notify admins of new applications in real-time
6. **Applicant Portal**: Allow applicants to track their application status
7. **Advanced Filters**: Add more filter options (salary range, employment type, etc.)
8. **Search**: Full-text search across job titles and descriptions

## Troubleshooting

### Jobs not appearing on careers page
- Check if jobs are marked as `is_active = true`
- Verify API endpoint is accessible: `GET /careers/public`
- Check browser console for errors

### Email not sending
- Verify email service is configured correctly
- Check `application_email` field in job posting
- Verify `CAREERS_EMAIL` environment variable is set
- Check email service logs for errors

### Admin can't access careers page
- Verify user has 'admin' or 'super admin' role
- Check authentication token is valid
- Verify route is protected with `AdminGuard`

## Support

For issues or questions, contact the development team or create an issue in the project repository.
