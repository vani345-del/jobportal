# Notification System with Redirect URLs

## Overview

The notification system now supports redirect URLs that allow users to navigate to relevant pages when clicking on notifications in the frontend.

## Features

1. **Redirect URLs**: Each notification can have an optional `redirect_url` field
2. **Auto Mark as Read**: Notifications are marked as read when clicked (not when opening the panel)
3. **Click Navigation**: Clicking a notification with a redirect URL navigates to that page
4. **Visual Feedback**: Notifications with redirect URLs show hover effects

## Backend Implementation

### Entity

The `Notification` entity includes a `redirect_url` field:

```typescript
@Column({ type: 'varchar', nullable: true })
redirect_url: string | null;
```

### Creating Notifications with Redirect URLs

#### Using `createForUser`

```typescript
await this.notificationService.createForUser({
  userId: targetUserId,
  senderId: senderUserId,
  type: NotificationTypeId.BOOKING_SUCCESS,
  subject: 'Session Confirmed',
  message: 'Your session has been booked successfully!',
  redirectUrl: `/consultations/${consultationId}`, // Add redirect URL
});
```

#### Using `createPair`

```typescript
await this.notificationService.createPair({
  userId: studentUserId,
  consultantUserId: consultantUserId,
  type: NotificationTypeId.SESSION_COMPLETED,
  userSubject: 'Session Completed',
  userMessage: 'Your consultation session has been completed.',
  consultantSubject: 'Session Completed',
  consultantMessage: 'Your consultation session with the student has been completed.',
  userRedirectUrl: `/consultations/${consultationId}`, // Student redirect
  consultantRedirectUrl: `/consultant/consultations/${consultationId}`, // Consultant redirect
});
```

### Redirect URL Utility

Use the `NotificationRedirectUtil` helper to generate redirect URLs:

```typescript
import { NotificationRedirectUtil } from '../notifications/utils/notification-redirect.util';

// Generate redirect URL for consultation
const redirectUrl = NotificationRedirectUtil.generate({
  type: NotificationTypeId.BOOKING_SUCCESS,
  consultationId: booking.id,
  userRole: 'student', // or 'consultant'
});

// Use in notification
await this.notificationService.createForUser({
  userId: userId,
  senderId: senderId,
  type: NotificationTypeId.BOOKING_SUCCESS,
  subject: 'Session Confirmed',
  message: 'Your session has been booked!',
  redirectUrl: redirectUrl,
});
```

## Frontend Implementation

### AppNotification Interface

```typescript
export interface AppNotification {
  id: number;
  notification_type: number;
  target_user_id: number;
  email_subject: string | null;
  message_text: string | null;
  redirect_url: string | null; // New field
  status: number; // 0 = unread, 1 = read
  delivered_at: string;
}
```

### Notification Click Behavior

1. **With Redirect URL**: Marks as read (if unread) and navigates to the URL
2. **Without Redirect URL**: Only marks as read (if unread)

### Visual Indicators

- Notifications with redirect URLs show a hover effect (background changes to gray-50)
- Cursor changes to pointer for clickable notifications
- Unread notifications show a green dot indicator

## Notification Type to URL Mapping

### Consultation Notifications
- `BOOKING_SUCCESS`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)
- `SESSION_COMPLETED`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)
- `SESSION_CANCELLED`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)
- `SESSION_RESCHEDULED`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)
- `CONSULTATION_REMINDER`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)
- `CONSULTATION_STARTED`: `/consultations/{id}` (student) or `/consultant/consultations/{id}` (consultant)

### Refund Notifications
- `REFUND_REQUESTED`: `/consultations/{id}`
- `REFUND_APPROVED`: `/consultations/{id}`
- `REFUND_DENIED`: `/consultations/{id}`

### Article/Resource Notifications
- `ARTICLE_SUBMITTED_FOR_REVIEW`: `/admin/resources`
- `ARTICLE_APPROVED`: `/author/resources/{id}`
- `ARTICLE_REJECTED`: `/author/resources/{id}`
- `RESOURCE_SUBMITTED`: `/admin/resources`

### Withdrawal Notifications
- `WITHDRAWAL_REQUESTED`: `/admin/withdrawals`
- `WITHDRAWAL_APPROVED`: `/consultant/wallet`
- `WITHDRAWAL_PAID`: `/consultant/wallet`
- `WITHDRAWAL_FAILED`: `/consultant/wallet`
- `BANK_VERIFIED`: `/consultant/wallet`

### Other Notifications
- `REFERRAL_REQUEST_SUBMITTED`: `/admin/referrals`
- `PLAN_EXPIRY_REMINDER`: `/subscriptions`
- `CONSULTANT_PROFILE_APPROVED`: `/consultant/profile`
- `DAILY_SUMMARY`: `/dashboard`

### Resume Notifications
- `RESUME_DOWNLOADED`: `/resume-builder/resumes/{id}`
- `RESUME_ATS_CHECK_COMPLETED`: `/ats/reports/{id}`
- `RESUME_JOB_MATCH_COMPLETED`: `/job-match/history`
- `RESUME_TAILORED_COMPLETED`: `/resume-builder/resumes/{id}`

## Migration

Run the migration to add the `redirect_url` column:

```bash
npm run migration:run
```

The migration file: `20260504193510-add-redirect-url-to-notifications.ts`

## Best Practices

1. **Always provide redirect URLs** for user-facing notifications
2. **Use role-specific URLs** (student vs consultant vs admin)
3. **Include entity IDs** in URLs when relevant (e.g., consultation ID, article ID)
4. **Test navigation** to ensure URLs are valid and accessible
5. **Handle missing entities** gracefully (e.g., deleted consultations)

## Example: Complete Notification Flow

```typescript
// In consultation.service.ts
async bookConsultation(userId: number, dto: BookConsultationDto) {
  // ... booking logic ...
  
  const booking = await this.consultationRepo.save(newConsultation);
  
  // Send notification with redirect URL
  const consultantUserId = booking.consultant.consultant_id;
  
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
  
  return booking;
}
```

## Testing

1. Create a notification with a redirect URL
2. Open the notification panel
3. Click on the notification
4. Verify:
   - Notification is marked as read
   - User is navigated to the correct page
   - Panel closes after navigation

## Troubleshooting

### Notification not clickable
- Check if `redirect_url` is set in the database
- Verify the URL format is correct (starts with `/`)

### Navigation not working
- Check if the route exists in the frontend router
- Verify user has permission to access the route
- Check browser console for navigation errors

### Mark as read not working
- Verify the notification ID is correct
- Check if the user owns the notification
- Review backend logs for errors
