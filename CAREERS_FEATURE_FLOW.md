# Careers Feature - User Flow Diagram

## 🎯 Complete Feature Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         ADMIN WORKFLOW                               │
└─────────────────────────────────────────────────────────────────────┘

1. Admin Login
   │
   ├─→ Navigate to Admin Dashboard
   │
   ├─→ Click "Careers" in Navigation Menu
   │
   ├─→ View All Job Postings (Active & Inactive)
   │
   ├─→ Click "Add New Job"
   │
   ├─→ Fill Job Details Form:
   │   ├─ Title (required)
   │   ├─ Description (required)
   │   ├─ Department (required)
   │   ├─ Location (required)
   │   ├─ Employment Type (required)
   │   ├─ Requirements (optional)
   │   ├─ Responsibilities (optional)
   │   ├─ Salary Range (optional)
   │   ├─ Tags (optional)
   │   ├─ Application Email (optional)
   │   └─ Active Status (checkbox)
   │
   ├─→ Click "Create Job"
   │
   ├─→ Job Saved to Database (cp.careerpage_jobs)
   │
   └─→ Job Appears on Public Careers Page (if active)


┌─────────────────────────────────────────────────────────────────────┐
│                      JOB SEEKER WORKFLOW                             │
└─────────────────────────────────────────────────────────────────────┘

1. Visit Careers Page (/careers)
   │
   ├─→ View All Active Job Postings
   │
   ├─→ Filter by Department (optional)
   │
   ├─→ Filter by Location (optional)
   │
   ├─→ Browse Job Listings
   │
   ├─→ Click "Apply Now" on Desired Job
   │
   ├─→ Application Modal Opens
   │
   ├─→ Fill Application Form:
   │   ├─ Full Name (required)
   │   ├─ Email (required)
   │   ├─ Phone (required)
   │   ├─ Resume URL (optional)
   │   ├─ LinkedIn Profile (optional)
   │   └─ Cover Letter (optional)
   │
   ├─→ Click "Submit Application"
   │
   ├─→ Application Sent to Backend API
   │
   ├─→ Email Generated with Application Details
   │
   ├─→ Email Sent to Company
   │   ├─ Job-specific email (if set)
   │   └─ Or default CAREERS_EMAIL
   │
   └─→ Success Message Displayed


┌─────────────────────────────────────────────────────────────────────┐
│                      DATA FLOW DIAGRAM                               │
└─────────────────────────────────────────────────────────────────────┘

ADMIN CREATES JOB:
┌──────────┐    POST /careers    ┌──────────┐    INSERT    ┌──────────┐
│  Admin   │ ─────────────────→  │   API    │ ──────────→  │ Database │
│  Panel   │                     │ Backend  │              │  Table   │
└──────────┘                     └──────────┘              └──────────┘

USER VIEWS JOBS:
┌──────────┐  GET /careers/public ┌──────────┐   SELECT    ┌──────────┐
│ Careers  │ ─────────────────→   │   API    │ ──────────→ │ Database │
│  Page    │ ←─────────────────   │ Backend  │ ←────────── │  Table   │
└──────────┘    JSON Response     └──────────┘   Active Jobs└──────────┘

USER APPLIES:
┌──────────┐  POST /careers/:id/  ┌──────────┐   Send Email ┌──────────┐
│  Apply   │      apply           │   API    │ ──────────→  │  Email   │
│  Modal   │ ─────────────────→   │ Backend  │              │ Service  │
└──────────┘                      └──────────┘              └──────────┘
                                                                  │
                                                                  ▼
                                                          ┌──────────────┐
                                                          │   Company    │
                                                          │   Inbox      │
                                                          └──────────────┘


┌─────────────────────────────────────────────────────────────────────┐
│                      EMAIL CONTENT EXAMPLE                           │
└─────────────────────────────────────────────────────────────────────┘

Subject: New Job Application: Senior Software Engineer

Body:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                    New Job Application Received
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

A new application has been submitted for the position:
Senior Software Engineer

Applicant Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Name:       John Doe
Email:      john.doe@example.com
Phone:      +1 (555) 123-4567
LinkedIn:   https://linkedin.com/in/johndoe
Resume:     https://drive.google.com/file/d/xyz

Cover Letter:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
I am excited to apply for the Senior Software Engineer position...
[Full cover letter text]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
This application was submitted through the CareerPanda careers page.


┌─────────────────────────────────────────────────────────────────────┐
│                      ADMIN MANAGEMENT ACTIONS                        │
└─────────────────────────────────────────────────────────────────────┘

From Admin Careers Page, you can:

1. CREATE NEW JOB
   └─→ Click "Add New Job" button
       └─→ Fill form
           └─→ Click "Create Job"

2. EDIT EXISTING JOB
   └─→ Click Edit icon (pencil) on job card
       └─→ Modify details
           └─→ Click "Update Job"

3. DELETE JOB
   └─→ Click Delete icon (trash) on job card
       └─→ Confirm deletion
           └─→ Job removed from database

4. TOGGLE ACTIVE/INACTIVE
   └─→ Click Eye icon on job card
       └─→ Job status toggled
           └─→ Active jobs appear on public page
           └─→ Inactive jobs hidden from public

5. VIEW ALL JOBS
   └─→ See complete list with status indicators
       └─→ Green badge = Active
       └─→ Gray badge = Inactive


┌─────────────────────────────────────────────────────────────────────┐
│                      FILTER FUNCTIONALITY                            │
└─────────────────────────────────────────────────────────────────────┘

Public Careers Page Filters:

1. DEPARTMENT FILTER
   ├─ Dynamically populated from available jobs
   ├─ Options: All Departments, Engineering, Design, Marketing, etc.
   └─ Updates job list in real-time

2. LOCATION FILTER
   ├─ Dynamically populated from available jobs
   ├─ Options: All Locations, Remote, San Francisco, New York, etc.
   └─ Updates job list in real-time

3. COMBINED FILTERS
   └─ Both filters work together
       └─ Shows only jobs matching BOTH criteria


┌─────────────────────────────────────────────────────────────────────┐
│                      RESPONSIVE DESIGN                               │
└─────────────────────────────────────────────────────────────────────┘

Desktop (1280px+):
├─ 2-column job grid
├─ Full navigation menu
└─ Side-by-side filters

Tablet (768px - 1279px):
├─ 2-column job grid
├─ Compact navigation
└─ Stacked filters

Mobile (< 768px):
├─ 1-column job grid
├─ Hamburger menu
└─ Stacked filters


┌─────────────────────────────────────────────────────────────────────┐
│                      ERROR HANDLING                                  │
└─────────────────────────────────────────────────────────────────────┘

1. Form Validation
   ├─ Required fields checked
   ├─ Email format validated
   └─ Error messages displayed

2. API Errors
   ├─ Network errors caught
   ├─ User-friendly messages shown
   └─ Retry options provided

3. Email Failures
   ├─ Logged to console
   ├─ User notified
   └─ Admin can check logs


┌─────────────────────────────────────────────────────────────────────┐
│                      PERFORMANCE OPTIMIZATIONS                       │
└─────────────────────────────────────────────────────────────────────┘

1. Database Indexes
   ├─ is_active column indexed
   └─ created_at column indexed

2. API Caching
   └─ Public jobs endpoint cacheable

3. Frontend Optimization
   ├─ Lazy loading of images
   ├─ Debounced filter updates
   └─ Memoized filter options


┌─────────────────────────────────────────────────────────────────────┐
│                      SECURITY MEASURES                               │
└─────────────────────────────────────────────────────────────────────┘

1. Authentication
   ├─ Admin endpoints require login
   └─ JWT token validation

2. Authorization
   ├─ Role-based access control
   └─ Only Admin/Super Admin can manage jobs

3. Input Validation
   ├─ Backend DTO validation
   ├─ Frontend form validation
   └─ SQL injection prevention

4. Rate Limiting
   └─ Public endpoints rate-limited

5. XSS Protection
   └─ React auto-escaping
```

---

**This diagram shows the complete flow of the careers feature from admin job creation to user application submission.**
