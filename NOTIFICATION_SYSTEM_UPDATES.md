# Notification System Updates - Redirect URLs & Mark as Read Fix

## Summary

Fixed and enhanced the in-app notification system to support:
1. **Redirect URLs** - Notifications now navigate to relevant pages when clicked
2. **Fixed Mark as Read** - Notifications are marked as read only when clicked, not when opening the panel
3. **Visual Feedback** - Clickable notifications show hover effects

## Changes Made

### Backend Changes

#### 1. Database Schema
- **File**: `backend/src/notifications/entities/notification.entity.ts`
- **Change**: Added `redirect_url` column (nullable varchar)
- **Migration**: `backend/src/migrations/20260504193510-add-redirect-url-to-notifications.ts`

#### 2. DTO Updates
- **File**: `backend/src/notifications/dto/create-notification.dto.ts`
- **Change**: Added optional `redirect_url` field

#### 3. Service Updates
- **File**: `backend/src/notifications/notification.service.ts`
- **Changes**:
  - Updated `create()` method to handle `redirect_url`
  - Updated `createPair()` to accept `userRedirectUrl` and `consultantRedirectUrl`
  - Updated `createForUser()` to accept `redirectUrl`

#### 4. Utility Helper
- **File**: `backend/src/notifications/utils/notification-redirect.util.ts`
- **Purpose**: Helper class to generate redirect URLs based on notification type and context
- **Features**:
  - Role-specific URLs (student, consultant, admin)
  - Entity-specific URLs (consultation ID, article ID, etc.)
  - Comprehensive mapping for all notification types

#### 5. Example Implementation
- **File**: `backend/src/consultation/consultation.service.ts`
- **Change**: Updated booking notification to include redirect URLs
- **Example**:
  ```typescript
  await this.notificationService.createPair({
    userId,
    consultantUserId,
    type: NotificationTypeId.BOOKING_SUCCESS,
    userSubject: 'Session Confirmed',
    userMessage: 'Your session has been booked successfully!',
    consultantSubject: 'New Session Booked',
    consultantMessage: 'A new session has been booked with you.',
    userRedirectUrl: `/consultations/${booking.id}`,
    consultantRedirectUrl: `/consultant/consultations/${booking.id}`,
  });
  ```

#### 6. Documentation
- **File**: `backend/src/notifications/README.md`
- **Content**: Comprehensive guide for developers on how to use redirect URLs

### Frontend Changes

#### 1. API Interface
- **File**: `frontend/src/services/notificationApi.ts`
- **Change**: Added `redirect_url: string | null` to `AppNotification` interface

#### 2. Notification Component
- **File**: `frontend/src/components/notifications/NotificationDropdown.tsx`
- **Changes**:
  1. Added `useNavigate` hook from react-router-dom
  2. Updated `NotificationRow` component:
     - Added `onNavigate` callback prop
     - Added click handler that marks as read AND navigates
     - Added hover effects for clickable notifications
     - Added cursor pointer for notifications with redirect URLs
  3. Created `handleNavigate` function to close panel and navigate
  4. **Fixed auto mark-as-read**: Removed automatic mark all as read when opening panel
  5. Notifications are now marked as read only when individually clicked

## How It Works

### User Flow

1. **User receives notification** (via SSE or page load)
2. **User opens notification panel** (bell icon)
   - Panel opens
   - Notifications are loaded
   - **Badge count remains** (not auto-cleared)
3. **User clicks a notification**:
   - If unread: Marked as read (badge count decreases)
   - If has redirect URL: Navigates to the relevant page
   - Panel closes
4. **User can manually mark all as read** using "Mark all read" button

### Notification Types & Redirect URLs

| Notification Type | User Role | Redirect URL |
|------------------|-----------|--------------|
| Booking Success | Student | `/consultations/{id}` |
| Booking Success | Consultant | `/consultant/consultations/{id}` |
| Session Completed | Student | `/consultations/{id}` |
| Session Completed | Consultant | `/consultant/consultations/{id}` |
| Session Cancelled | Student | `/consultations/{id}` |
| Session Rescheduled | Student | `/consultations/{id}` |
| Consultation Reminder | Student/Consultant | Role-specific consultation page |
| Refund Approved | Student | `/consultations/{id}` |
| Article Approved | Author | `/author/resources/{id}` |
| Article Rejected | Author | `/author/resources/{id}` |
| Withdrawal Approved | Consultant | `/consultant/wallet` |
| Plan Expiry Reminder | Student | `/subscriptions` |
| Consultant Profile Approved | Consultant | `/consultant/profile` |

## Migration Steps

### 1. Run Database Migration

```bash
cd backend
npm run migration:run
```

This will add the `redirect_url` column to the `cp.notifications` table.

### 2. Update Existing Notification Calls (Optional)

Gradually update existing notification creation calls to include redirect URLs:

```typescript
// Before
await this.notificationService.createForUser({
  userId: userId,
  senderId: senderId,
  type: NotificationTypeId.BOOKING_SUCCESS,
  subject: 'Session Confirmed',
  message: 'Your session has been booked!',
});

// After
await this.notificationService.createForUser({
  userId: userId,
  senderId: senderId,
  type: NotificationTypeId.BOOKING_SUCCESS,
  subject: 'Session Confirmed',
  message: 'Your session has been booked!',
  redirectUrl: `/consultations/${consultationId}`, // Add this
});
```

### 3. Test the Changes

1. Create a test notification with a redirect URL
2. Open the notification panel
3. Verify badge count is NOT cleared automatically
4. Click the notification
5. Verify:
   - Notification is marked as read
   - Badge count decreases
   - User is navigated to the correct page
   - Panel closes

## Benefits

1. **Better UX**: Users can quickly navigate to relevant pages from notifications
2. **Reduced Clicks**: Direct navigation instead of searching for the related item
3. **Context Preservation**: Users land on the exact page related to the notification
4. **Proper Badge Behavior**: Badge count only decreases when user actually reads notifications
5. **Flexible**: Notifications without redirect URLs still work (just mark as read)

## Backward Compatibility

- ✅ Existing notifications without `redirect_url` continue to work
- ✅ Old notification creation calls work (redirect_url is optional)
- ✅ Frontend gracefully handles missing redirect URLs
- ✅ No breaking changes to existing API

## Future Enhancements

1. Add redirect URLs to all existing notification creation calls
2. Add analytics to track notification click-through rates
3. Add notification preferences (which types to receive)
4. Add notification grouping (e.g., "3 new consultations")
5. Add notification actions (e.g., "Accept", "Decline" buttons)

## Files Changed

### Backend
- `backend/src/notifications/entities/notification.entity.ts`
- `backend/src/notifications/dto/create-notification.dto.ts`
- `backend/src/notifications/notification.service.ts`
- `backend/src/notifications/utils/notification-redirect.util.ts` (new)
- `backend/src/notifications/README.md` (new)
- `backend/src/migrations/20260504193510-add-redirect-url-to-notifications.ts` (new)
- `backend/src/consultation/consultation.service.ts` (example update)

### Frontend
- `frontend/src/services/notificationApi.ts`
- `frontend/src/components/notifications/NotificationDropdown.tsx`

### Documentation
- `NOTIFICATION_SYSTEM_UPDATES.md` (this file)

## Testing Checklist

- [ ] Run database migration
- [ ] Create a notification with redirect URL
- [ ] Open notification panel (verify badge NOT cleared)
- [ ] Click notification (verify marked as read)
- [ ] Verify navigation works
- [ ] Verify panel closes after click
- [ ] Test "Mark all read" button
- [ ] Test notification without redirect URL
- [ ] Test as different user roles (student, consultant, admin)
- [ ] Test SSE real-time notifications
- [ ] Verify unread count updates correctly

## Support

For questions or issues, refer to:
- Backend documentation: `backend/src/notifications/README.md`
- Notification utility: `backend/src/notifications/utils/notification-redirect.util.ts`
- Example implementation: `backend/src/consultation/consultation.service.ts` (line ~3707)
