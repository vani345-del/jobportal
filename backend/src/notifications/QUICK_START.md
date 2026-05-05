# Quick Start: Adding Redirect URLs to Notifications

## TL;DR

Add `redirectUrl` (or `userRedirectUrl`/`consultantRedirectUrl` for pairs) when creating notifications:

```typescript
// Single user notification
await this.notificationService.createForUser({
  userId: userId,
  senderId: senderId,
  type: NotificationTypeId.BOOKING_SUCCESS,
  subject: 'Session Confirmed',
  message: 'Your session has been booked!',
  redirectUrl: `/consultations/${consultationId}`, // 👈 Add this
});

// Pair notification (user + consultant)
await this.notificationService.createPair({
  userId: studentId,
  consultantUserId: consultantId,
  type: NotificationTypeId.SESSION_COMPLETED,
  userSubject: 'Session Completed',
  userMessage: 'Your session is complete.',
  consultantSubject: 'Session Completed',
  consultantMessage: 'Your session is complete.',
  userRedirectUrl: `/consultations/${id}`, // 👈 Add this
  consultantRedirectUrl: `/consultant/consultations/${id}`, // 👈 Add this
});
```

## Common Patterns

### Consultations
```typescript
// Student view
redirectUrl: `/consultations/${consultationId}`

// Consultant view
redirectUrl: `/consultant/consultations/${consultationId}`

// Admin view
redirectUrl: `/admin/consultations/${consultationId}`
```

### Articles/Resources
```typescript
// Author view
redirectUrl: `/author/resources/${articleId}`

// Admin view
redirectUrl: `/admin/resources`
```

### Wallet/Withdrawals
```typescript
// Consultant view
redirectUrl: `/consultant/wallet`

// Admin view
redirectUrl: `/admin/withdrawals`
```

### Subscriptions
```typescript
redirectUrl: `/subscriptions`
```

### Profile
```typescript
// Consultant profile
redirectUrl: `/consultant/profile`

// User profile
redirectUrl: `/profile`
```

## Using the Helper Utility

```typescript
import { NotificationRedirectUtil } from '../notifications/utils/notification-redirect.util';

const redirectUrl = NotificationRedirectUtil.generate({
  type: NotificationTypeId.BOOKING_SUCCESS,
  consultationId: booking.id,
  userRole: 'student', // or 'consultant' or 'admin'
});

await this.notificationService.createForUser({
  // ... other fields
  redirectUrl: redirectUrl,
});
```

## What Happens When User Clicks?

1. ✅ Notification marked as read (if unread)
2. ✅ User navigated to the redirect URL
3. ✅ Notification panel closes
4. ✅ Badge count updates

## Migration

Already done! The `redirect_url` column exists in the database.

## Need Help?

See full documentation: `backend/src/notifications/README.md`
