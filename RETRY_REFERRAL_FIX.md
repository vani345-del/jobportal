# Retry Referral Fix - Summary

## Issue
When clicking "Retry Referral" on a rejected request, the system returned a 400 Bad Request error with message "Invalid status transition from rejected to pending".

## Root Cause
The `retry-referral` endpoint was calling the regular `updateReferralRequestByAdmin()` method, which enforces status transition rules. According to these rules:
- **Rejected** and **Placed** are terminal states
- No transitions are allowed FROM these states

This is correct for normal operations, but the retry feature needs to bypass this rule.

## Solution
Created a dedicated `retryReferralRequest()` method that:
1. **Bypasses status validation** - Allows transition from rejected/placed back to pending
2. **Increments attempt counter** - Tracks how many times the candidate has been referred
3. **Clears previous data** - Resets company, referrer, salary, commission, and rejection details
4. **Provides fresh start** - Candidate can be referred to a different company

## Changes Made

### 1. Backend Controller (`referrals-admin.controller.ts`)
**Before:**
```typescript
async retryReferral() {
  // Called updateReferralRequestByAdmin twice
  // This triggered status validation and failed
}
```

**After:**
```typescript
async retryReferral() {
  return this.referralsService.retryReferralRequest(id, handledBy);
}
```

### 2. Backend Service (`referrals.service.ts`)
**Added new method:**
```typescript
async retryReferralRequest(id: number, handledBy: string) {
  // Validates request exists
  // Checks current status is rejected or placed
  // Resets to pending WITHOUT status validation
  // Increments attempt number
  // Clears all previous tracking data
  // Returns success message with attempt number
}
```

## How It Works Now

### Retry Flow
1. Admin clicks "Retry Referral" on a rejected request
2. Frontend calls `PATCH /api/admin/referral-requests/:id/retry-referral`
3. Backend calls `retryReferralRequest()` method
4. Method validates:
   - Request exists
   - Current status is `rejected` or `placed`
5. Method updates:
   - Status: `rejected` → `pending`
   - Attempt number: increments by 1
   - Clears: company, referrer, salary, commission, rejection reason
6. Returns success with message: "Referral request reset to pending. This is attempt #2."

### What Gets Reset
✅ Status → `pending`  
✅ Attempt number → incremented  
✅ Company name → cleared  
✅ Referrer name → cleared  
✅ Offered salary → cleared  
✅ Commission % → cleared  
✅ Commission amount → cleared  
✅ Rejection reason → cleared  
✅ Is placed flag → false  

### What Stays
✅ Candidate information (name, email, resume, etc.)  
✅ Original submission date  
✅ Skills and experience  
✅ Target companies  
✅ Previous attempt history (tracked by attempt number)

## Status Transition Rules

### Normal Operations (Enforced)
```
Pending → Eligible, Shortlisted, Rejected
Eligible → Shortlisted, Rejected
Shortlisted → Placed, Rejected
Placed → ❌ TERMINAL (no transitions)
Rejected → ❌ TERMINAL (no transitions)
```

### Retry Operation (Bypass)
```
Rejected → Pending ✅ (via retry endpoint only)
Placed → Pending ✅ (via retry endpoint only)
```

## Testing

### Test Case: Retry Rejected Request
1. Find a request with status "Rejected"
2. Click "Retry Referral" button
3. ✅ Verify: Status changes to "Pending"
4. ✅ Verify: Badge shows "Attempt #2" (or higher)
5. ✅ Verify: Company name field is empty
6. ✅ Verify: Commission fields are empty
7. ✅ Verify: Rejection reason is cleared
8. ✅ Verify: Toast shows success message

### Test Case: Retry Placed Request
1. Find a request with status "Placed"
2. Click "Retry Referral" button
3. ✅ Verify: Status changes to "Pending"
4. ✅ Verify: Attempt number increments
5. ✅ Verify: Previous placement data cleared

### Test Case: Cannot Retry Non-Terminal Status
1. Try to call retry endpoint on "Pending" request
2. ✅ Verify: Returns 400 error
3. ✅ Verify: Message: "Can only retry referrals that are rejected or placed"

## Error Handling

### Before Fix
```
Status: 400 Bad Request
Message: "Invalid status transition from rejected to pending"
```

### After Fix
```
Status: 200 OK
Message: "Referral request reset to pending. This is attempt #2."
```

## Benefits

1. **Clear Separation**: Retry logic is separate from normal update logic
2. **Validation**: Still validates that only rejected/placed can be retried
3. **Data Integrity**: Properly clears old data for fresh start
4. **Tracking**: Maintains attempt counter for analytics
5. **User Friendly**: Clear success message with attempt number

## API Documentation

### Endpoint
```
PATCH /api/admin/referral-requests/:id/retry-referral
```

### Authorization
- Requires: Admin or Super Admin role
- Headers: `Authorization: Bearer <token>`

### Request
```json
// No body required
```

### Response (Success)
```json
{
  "success": true,
  "message": "Referral request reset to pending. This is attempt #2.",
  "data": {
    "id": 4,
    "status": "pending",
    "referral_attempt_number": 2,
    "placed_company": null,
    "refered_by": null,
    "placed_salary": null,
    "commission_percentage": null,
    "commission_amount": null,
    "rejection_reason": null,
    "is_placed": false,
    // ... other candidate fields remain unchanged
  }
}
```

### Response (Error - Not Found)
```json
{
  "statusCode": 404,
  "message": "Referral request not found."
}
```

### Response (Error - Invalid Status)
```json
{
  "statusCode": 400,
  "message": "Can only retry referrals that are rejected or placed."
}
```

## Files Modified

1. ✏️ `backend/src/referrals/referrals-admin.controller.ts`
   - Simplified `retryReferral()` endpoint
   - Now calls dedicated service method

2. ✏️ `backend/src/referrals/referrals.service.ts`
   - Added `retryReferralRequest()` method
   - Bypasses status validation for retry
   - Handles data cleanup and attempt increment

## Deployment Notes

- ✅ No database changes required
- ✅ No frontend changes required
- ✅ Backward compatible
- ✅ Just restart backend server

## Verification Commands

```bash
# Restart backend
cd backend
npm run start:dev

# Test the endpoint
curl -X PATCH http://localhost:3000/api/admin/referral-requests/4/retry-referral \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

**Status**: ✅ Fixed  
**Date**: April 21, 2026  
**Version**: 2.0.1
