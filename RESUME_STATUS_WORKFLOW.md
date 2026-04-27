# Resume Status Workflow Documentation

## Overview
The `cp.resumes` table has a `status` column that tracks the lifecycle of a resume. This document explains what each status means and when it's used.

## Status Values

### 1. **`draft`** (Default)
- **Meaning**: Resume is being created or edited but has NOT been downloaded yet
- **When it's set**: 
  - When a new resume is created (default value)
  - When user is building/editing a resume in the Resume Builder
- **User actions in this state**:
  - Edit resume content
  - Switch templates
  - Save changes (auto-save)
  - Preview resume
- **Important**: The "saved" you see in the UI is NOT a database status - it's just a UI indicator showing that auto-save has successfully persisted your changes to the database while the resume remains in `draft` status

### 2. **`completed`** (or `downloaded`)
- **Meaning**: Resume has been downloaded at least once (PDF or DOCX)
- **When it's set**:
  - When user downloads the resume as PDF (`/api/resume-builder/:id/download-pdf`)
  - When user downloads the resume as DOCX (`/api/resume-builder/:id/download-docx`)
  - When AI-generated resume is created (job optimizer)
  - When resume is finalized/completed
- **Code location**: `backend/src/resume-builder/controllers/resume-builder.controller.ts`
  ```typescript
  // Mark resume as completed once a download succeeds.
  await this.resumeBuilderService.updateResumeStatus(delegation.userId, id, 'completed');
  ```
- **Email notification**: When status changes from any other status to `completed`, an email notification is sent to the user

### 3. **`saved`** (UI-only, NOT a database status)
- **Important**: `saved` is NOT stored in the database `status` column
- **What it means**: It's a UI indicator in the Resume Builder showing that:
  - Auto-save has successfully persisted your changes
  - Your work is safe and won't be lost
- **Where you see it**: In the Resume Builder editor, near the file name field
- **Technical details**: 
  - Managed by the `useAutoSave` hook in the frontend
  - Shows "Saving..." while saving
  - Shows "Saved" after successful save
  - Shows "Error" if save fails
  - The resume remains in `draft` status in the database

## Resume Origin and Status Relationship

The `resume_origin` field affects how status is handled:

### `user_builder`
- User manually creates resume in Resume Builder
- Starts as `draft`
- Changes to `completed` when downloaded

### `user_upload`
- User uploads an existing resume file
- Status handling varies based on implementation

### `ai_generated`
- Resume created by AI (Job Optimizer)
- Automatically set to `completed` when created
- Code location: `backend/src/resume-builder/services/resume-builder.service.ts`
  ```typescript
  // For AI-generated resumes, mark as completed immediately
  if (isSystemGenerated && String(resume.status || '').toLowerCase() === 'draft') {
      resume.status = 'completed';
  }
  ```

### `system_placeholder`
- System-generated placeholder resume
- Usually set to `completed`

## Status Workflow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Resume Created                          │
│                    (status = 'draft')                       │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ User edits resume
                         │ (auto-save persists changes)
                         │ UI shows "Saved" indicator
                         │ Database status remains 'draft'
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              User Downloads Resume                          │
│              (PDF or DOCX)                                  │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Status = 'completed'                           │
│              Email notification sent                        │
│              Resume is now "finalized"                      │
└─────────────────────────────────────────────────────────────┘
```

## Database Schema

```sql
-- From backend/src/profile/entities/resume.entity.ts
@Column({ name: 'status', type: 'varchar', length: 20, default: 'draft' })
status: string;
```

**Valid values in database**: `draft`, `completed` (or `downloaded`)

## API Endpoints Related to Status

### Update Status Manually
```
PUT /api/resume-builder/:id/status
Body: { "status": "completed" }
```

### Download PDF (auto-updates status to 'completed')
```
GET /api/resume-builder/:id/download-pdf
```

### Download DOCX (auto-updates status to 'completed')
```
GET /api/resume-builder/:id/download-docx
```

## Common Misconceptions

### ❌ "Saved" is a database status
**Wrong**: "Saved" is only a UI indicator. The database status remains `draft` until the resume is downloaded.

### ❌ Auto-save changes the status to "saved"
**Wrong**: Auto-save persists your changes to the database but keeps the status as `draft`. The UI shows "Saved" to indicate successful persistence.

### ❌ You need to manually change status to "completed"
**Wrong**: Status automatically changes to `completed` when you download the resume (PDF or DOCX).

## Summary

| Status | Database Value | Meaning | When Set |
|--------|---------------|---------|----------|
| Draft | `draft` | Resume is being created/edited | Default, when resume is created |
| Saved (UI only) | Still `draft` | Auto-save succeeded, changes persisted | After successful auto-save |
| Completed | `completed` | Resume has been downloaded | After PDF/DOCX download |

**Key Takeaway**: The "saved" status you see in the UI is NOT a database status - it's just a UI indicator. The actual database status is either `draft` (being edited) or `completed` (downloaded).
