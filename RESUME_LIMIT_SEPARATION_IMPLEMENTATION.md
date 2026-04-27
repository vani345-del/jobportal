# Resume Limit Separation Implementation

## Overview
Fixed the critical bug where all resumes (manual + job-tailored) were counted under a single limit. Implemented separate limit tracking based on `resume_origin` field in the `cp.resumes` table.

## Problem
- All resumes were counted together under `remaining_resumes_download`
- Job-tailored resumes (AI-generated) should use `remaining_jobs_tailor` limit
- This caused incorrect limit deductions and user restrictions

## Solution

### Backend Changes

#### 1. Updated `SubscriptionsService.consumeLimit()` Method
**File**: `backend/src/subscriptions/subscriptions.service.ts`

**Changes**:
- Added optional `resumeOrigin` parameter to method signature
- Added logic to determine which limit field to decrement based on `resume_origin`:
  - `'ai-generated'` → decrements `remaining_jobs_tailor` (job-tailored limit)
  - `'user-builder'`, `'user-upload'`, `'system-placeholder'` → decrements `remaining_resumes_download` (normal resume limit)
- Updated logging to include `resume_origin` for debugging

**Code**:
```typescript
async consumeLimit(
    userId: number, 
    action: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply' | 'tailor' | 'build',
    resumeOrigin?: 'user-builder' | 'ai-generated' | 'user-upload' | 'system-placeholder'
): Promise<{ success: boolean; message?: string }>
```

#### 2. Updated `SubscriptionsService.canPerformAction()` Method
**File**: `backend/src/subscriptions/subscriptions.service.ts`

**Changes**:
- Added optional `resumeOrigin` parameter to method signature
- Added logic to check the correct limit based on `resume_origin`:
  - `'ai-generated'` → checks `remaining_jobs_tailor`
  - Other origins → checks `remaining_resumes_download`

**Code**:
```typescript
async canPerformAction(
    userId: number, 
    action: 'resume' | 'cover_letter' | 'ats' | 'match' | 'apply',
    resumeOrigin?: 'user-builder' | 'ai-generated' | 'user-upload' | 'system-placeholder'
): Promise<{ allowed: boolean; message?: string }>
```

#### 3. Updated Resume Builder Controller
**File**: `backend/src/resume-builder/controllers/resume-builder.controller.ts`

**Changes**:
- Updated `createResume()` endpoint to pass `resume.resume_origin` when calling `consumeLimit()`
- This ensures normal resumes (user-builder) decrement the correct limit

**Code**:
```typescript
const consumeResult = await this.subscriptionsService.consumeLimit(
    delegation.userId,
    'resume',
    resume.resume_origin as 'user-builder' | 'ai-generated' | 'user-upload' | 'system-placeholder'
);
```

#### 4. Updated Job Optimizer Controller
**File**: `backend/src/resume-builder/controllers/job-optimizer.controller.ts`

**Changes**:
- Updated `optimizeResume()` endpoint to pass `'ai-generated'` when checking and consuming limits
- Updated `canCreateResume()` endpoint to check job-tailored limits and return correct usage stats

**Code**:
```typescript
// Check limit
const canCreate = await this.subscriptionsService.canPerformAction(
    delegation.userId,
    'resume',
    'ai-generated' // CRITICAL: Check job-tailored limit
);

// Consume limit
const consumeResult = await this.subscriptionsService.consumeLimit(
    delegation.userId,
    'resume',
    'ai-generated' // CRITICAL: AI-generated resumes use job-tailored limit
);
```

## Database Schema
No database changes required. The system uses existing columns:
- `cp.resumes.resume_origin` - Source of truth for resume type
- `cp.user_subscription.remaining_resumes_download` - Normal resume limit
- `cp.user_subscription.remaining_jobs_tailor` - Job-tailored resume limit

## Resume Origin Values
- `'user-builder'` - Created manually in Resume Builder
- `'ai-generated'` - Created via Job Optimizer / Job Match
- `'user-upload'` - Uploaded by user
- `'system-placeholder'` - System-generated placeholder

## Limit Mapping
| Resume Origin | Limit Field | Description |
|--------------|-------------|-------------|
| `user-builder` | `remaining_resumes_download` | Normal resume downloads |
| `ai-generated` | `remaining_jobs_tailor` | Job-tailored resumes |
| `user-upload` | `remaining_resumes_download` | Uploaded resumes |
| `system-placeholder` | `remaining_resumes_download` | System placeholders |

## Testing Checklist
- [x] Backend builds successfully (TypeScript compilation)
- [ ] Test normal resume creation (Resume Builder) - should decrement `remaining_resumes_download`
- [ ] Test job-tailored resume creation (Job Optimizer) - should decrement `remaining_jobs_tailor`
- [ ] Test limit checking before resume creation
- [ ] Test upgrade modal shows correct limits
- [ ] Test that limits are tracked separately (no mixing)
- [ ] Test idempotent behavior (no double counting on refresh/retry)

## Next Steps (Frontend)
1. Update Resume Builder to check `remaining_resumes_download` and show "Upgrade Plan" button when limit reached
2. Update Job Optimizer page to check `remaining_job_tailored` before allowing template selection
3. Show usage message "You've used X out of Y optimization credits this month"
4. Show popup modal when job-tailored limit exceeded with message "You've used all your job-tailored resume credits this month" and CTA "Upgrade to Pro 💚"

## Important Notes
- Limits are decremented ONLY after successful generation/download
- Do NOT decrement on page load, preview, or template selection
- System prevents double counting through atomic database updates
- All changes are backward compatible with existing code
