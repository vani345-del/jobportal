# Careers Email Fix - Summary

## Issue Fixed
**Error:** `Nest can't resolve dependencies of the CareersService (CareerJobRepository, EmailDeliveryService)`

**Root Cause:** The `CareersService` was trying to inject `EmailDeliveryService` which wasn't available in the `CareersModule`.

## Solution
Removed the email sending functionality and changed the behavior to return email details for the frontend to handle via `mailto:` link.

---

## What Changed

### Backend Changes

#### File: `backend/src/careers/careers.service.ts`

**Before:**
```typescript
import { EmailDeliveryService } from '../email/email-delivery.service';

constructor(
  @InjectRepository(CareerJob)
  private careerJobRepo: Repository<CareerJob>,
  private emailDeliveryService: EmailDeliveryService, // ❌ Dependency issue
) {}

async applyForJob(...) {
  // Sent email via EmailDeliveryService
  await this.emailDeliveryService.sendEmail({...});
}
```

**After:**
```typescript
// ✅ No email dependency

constructor(
  @InjectRepository(CareerJob)
  private careerJobRepo: Repository<CareerJob>,
) {}

async applyForJob(...): Promise<{ 
  success: boolean; 
  message: string; 
  emailTo: string;      // ← Returns email address
  subject: string;      // ← Returns subject
  body: string;         // ← Returns body
}> {
  const recipientEmail = 'hello@careerpanda.ai'; // ← Always this email
  
  return {
    success: true,
    message: 'Opening your email client...',
    emailTo: recipientEmail,
    subject: `Job Application: ${job.title} - ${applyJobDto.name}`,
    body: '...' // Plain text email body
  };
}
```

---

## How It Works Now

### Backend Flow
1. User submits job application
2. Backend validates the job exists and is active
3. Backend returns email details (to, subject, body)
4. **No email is sent from backend**

### Frontend Flow (You need to implement)
1. Call the API: `POST /api/careers/jobs/:id/apply`
2. Receive response with `emailTo`, `subject`, `body`
3. Open mailto link:
```typescript
const { emailTo, subject, body } = response.data;
const mailtoLink = `mailto:${emailTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
window.location.href = mailtoLink;
```

---

## Email Details

### Always Sends To
```
hello@careerpanda.ai
```

### Subject Format
```
Job Application: [Job Title] - [Applicant Name]
```

### Body Format
```
Job Application for: [Job Title]

Applicant Details:
Name: [Name]
Email: [Email]
Phone: [Phone]
LinkedIn: [LinkedIn URL] (if provided)
Resume: [Resume URL] (if provided)

Cover Letter:
[Cover Letter Text] (if provided)

---
This application was submitted through the CareerPanda careers page.
```

---

## Frontend Implementation Example

```typescript
// In your career job application component

const handleApply = async (formData) => {
  try {
    const response = await axios.post(
      `/api/careers/jobs/${jobId}/apply`,
      formData
    );

    if (response.data.success) {
      // Open email client with pre-filled data
      const { emailTo, subject, body } = response.data;
      const mailtoLink = `mailto:${emailTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      window.location.href = mailtoLink;
      
      // Show success message
      toast.success('Opening your email client...');
    }
  } catch (error) {
    toast.error('Failed to prepare application');
  }
};
```

---

## Testing

### 1. Restart Backend
```bash
cd backend
# Press Ctrl+C
npm run start:dev
```

### 2. Test API Endpoint
```bash
curl -X POST http://localhost:3000/api/careers/jobs/1/apply \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1234567890",
    "linkedin_url": "https://linkedin.com/in/johndoe",
    "resume_url": "https://example.com/resume.pdf",
    "cover_letter": "I am interested in this position..."
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Opening your email client to send the application...",
  "emailTo": "hello@careerpanda.ai",
  "subject": "Job Application: Software Engineer - John Doe",
  "body": "Job Application for: Software Engineer\n\nApplicant Details:\nName: John Doe\n..."
}
```

### 3. Test Frontend
1. Navigate to career page
2. Click "Apply" on a job
3. Fill out the form
4. Submit
5. ✅ Email client should open with pre-filled data

---

## Benefits

✅ **No Email Service Dependency** - Removed EmailDeliveryService requirement  
✅ **Simple & Reliable** - Uses user's email client  
✅ **No Email Configuration** - No SMTP setup needed  
✅ **User Control** - User can edit email before sending  
✅ **Always Goes to hello@careerpanda.ai** - Centralized inbox  

---

## Migration Notes

- ✅ No database changes required
- ✅ No environment variables needed
- ✅ Backward compatible API (just returns more fields)
- ✅ Frontend needs to be updated to use mailto link

---

## Files Modified

1. ✏️ `backend/src/careers/careers.service.ts`
   - Removed `EmailDeliveryService` dependency
   - Changed `applyForJob` to return email details
   - Hardcoded recipient to `hello@careerpanda.ai`

---

## Next Steps

### Backend ✅ DONE
- Removed email dependency
- Returns email details in response

### Frontend ⏳ TODO
- Update career application component
- Implement mailto link opening
- Handle response with emailTo, subject, body

---

**Status**: ✅ Backend Fixed  
**Date**: April 21, 2026  
**Version**: 1.0.0
