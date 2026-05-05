# Files Deleted from Git

## Summary
Total files deleted: **17 files**

## 1. Test Files (2 files)
- `backend/src/subscriptions/new-user-registration.spec.ts`
- `backend/src/subscriptions/free-plan-limit-enforcement.spec.ts`

## 2. Markdown Documentation Files (5 files)
- `backend/README.md`
- `backend/src/notifications/README.md`
- `JOB_APPLICATION_TRACKING_IMPLEMENTATION.md`
- `NOTIFICATION_SYSTEM_UPDATES.md`
- `RESUME_NOTIFICATIONS_IMPLEMENTATION.md`

## 3. Unused Seed Files in backend/src/db (10 files)
- `backend/src/db/sample-resumes-data.ts`
- `backend/src/db/seed-cover-letters-only.ts`
- `backend/src/db/seed-filters.ts`
- `backend/src/db/seed-industries.ts`
- `backend/src/db/seed-job-roles.ts`
- `backend/src/db/seed-paypal.ts`
- `backend/src/db/seed-resource-terms.ts`
- `backend/src/db/seed-resumes-only.ts`
- `backend/src/db/seed-skills.ts`
- `backend/src/db/seed-stripe.ts`
- `backend/src/db/update-resume-templates-only.ts`

## Files Being Kept (Used)
- `backend/src/db/seed.ts` - Main seed orchestrator
- `backend/src/db/seed-cover-letter-templates.ts` - Used by seed.ts
- `backend/src/db/seed-resume-templates.ts` - Used by seed.ts
- `backend/src/db/datasource.ts` - Database configuration

## Reason for Deletion
These files are not imported or used anywhere in the codebase:
- Test files are not part of the production build
- README files are documentation only
- Unused seed files are not called by the main seed.ts file
