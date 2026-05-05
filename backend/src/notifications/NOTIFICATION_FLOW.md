# Notification System Flow

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Backend Services                         │
│  (Consultation, Resources, Billing, etc.)                       │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         │ Creates notification with redirect_url
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    NotificationService                           │
│  • create()                                                      │
│  • createForUser()                                              │
│  • createPair()                                                 │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         │ Saves to database & emits event
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Database (cp.notifications)                   │
│  Columns: id, notification_type, target_user_id, message_text,  │
│           redirect_url, status, delivered_at                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         │ SSE stream pushes to connected clients
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Frontend (NotificationDropdown)               │
│  • Receives via SSE or REST API                                 │
│  • Displays in notification panel                               │
│  • Shows badge count                                            │
└─────────────────────────────────────────────────────────────────┘
```

## User Interaction Flow

```
┌──────────────────┐
│  User receives   │
│  notification    │
│  (SSE push)      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Badge count     │
│  increases       │
│  (unread++)      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  User clicks     │
│  bell icon       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Panel opens     │
│  Loads notifs    │
│  Badge STAYS     │ ◄── FIXED: No auto mark-all-read
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  User clicks     │
│  notification    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐     ┌──────────────────┐
│  If unread:      │────▶│  Mark as read    │
│  Call API        │     │  Badge count--   │
└────────┬─────────┘     └──────────────────┘
         │
         ▼
┌──────────────────┐     ┌──────────────────┐
│  If redirect_url │────▶│  Navigate to URL │
│  exists          │     │  Close panel     │
└──────────────────┘     └──────────────────┘
```

## Notification Creation Flow

### Example: Booking Success

```
┌─────────────────────────────────────────────────────────────────┐
│  1. User books consultation                                      │
│     consultation.service.ts: bookConsultation()                 │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. Create notification with redirect URL                        │
│                                                                  │
│  await notificationService.createPair({                         │
│    userId: studentId,                                           │
│    consultantUserId: consultantId,                              │
│    type: NotificationTypeId.BOOKING_SUCCESS,                    │
│    userSubject: 'Session Confirmed',                            │
│    userMessage: 'Your session has been booked!',                │
│    consultantSubject: 'New Session Booked',                     │
│    consultantMessage: 'A new session has been booked.',         │
│    userRedirectUrl: `/consultations/${booking.id}`,             │
│    consultantRedirectUrl: `/consultant/consultations/${id}`,    │
│  });                                                            │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. NotificationService creates 2 records                        │
│     • One for student (with student redirect URL)               │
│     • One for consultant (with consultant redirect URL)         │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. EventEmitter emits events                                    │
│     • notification.new.{studentId}                              │
│     • notification.new.{consultantId}                           │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  5. SSE streams push to connected clients                        │
│     • Student's browser receives notification                   │
│     • Consultant's browser receives notification                │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  6. Frontend updates UI                                          │
│     • Badge count increases                                     │
│     • Notification appears in panel (if open)                   │
└─────────────────────────────────────────────────────────────────┘
```

## Mark as Read Flow

### Before Fix (Auto Mark All)
```
User opens panel
    ↓
Load notifications
    ↓
❌ Automatically mark ALL as read
    ↓
Badge count = 0
    ↓
User never actually read them!
```

### After Fix (Click to Mark)
```
User opens panel
    ↓
Load notifications
    ↓
✅ Badge count STAYS (no auto mark)
    ↓
User clicks notification
    ↓
✅ Mark THAT notification as read
    ↓
Badge count decreases by 1
    ↓
Navigate to redirect URL (if exists)
```

## Redirect URL Patterns

### Role-Based URLs

```
┌─────────────────┐
│  Notification   │
│  Type           │
└────────┬────────┘
         │
         ├─────────────────────────────────────────┐
         │                                         │
         ▼                                         ▼
┌─────────────────┐                      ┌─────────────────┐
│  Student Role   │                      │ Consultant Role │
│  /consultations │                      │ /consultant/... │
│  /subscriptions │                      │ /consultant/... │
│  /profile       │                      │ /consultant/... │
└─────────────────┘                      └─────────────────┘
```

### Entity-Specific URLs

```
Consultation Notification
    ↓
Has consultation_id = 123
    ↓
Student: /consultations/123
Consultant: /consultant/consultations/123
Admin: /admin/consultations/123
```

## SSE (Server-Sent Events) Flow

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend: NotificationDropdown mounts                           │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Connect to /api/notifications/stream                            │
│  with Authorization header                                       │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Backend: NotificationController.stream()                        │
│  • Validates user                                               │
│  • Subscribes to notification.new.{userId} events               │
│  • Sends heartbeat every 25s                                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         │ When new notification created
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  EventEmitter emits notification.new.{userId}                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  SSE stream sends notification to frontend                       │
│  data: {"id": 123, "message_text": "...", "redirect_url": "..."} │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Frontend: addNotification() action                              │
│  • Adds to Redux store                                          │
│  • Updates badge count                                          │
│  • Shows in panel (if open)                                     │
└─────────────────────────────────────────────────────────────────┘
```

## Database Schema

```sql
CREATE TABLE cp.notifications (
  id                  BIGSERIAL PRIMARY KEY,
  template_id         BIGINT NOT NULL,
  notification_type   BIGINT NOT NULL,
  target_user_id      BIGINT NOT NULL,
  target_email_id     VARCHAR,
  target_mobile_no    VARCHAR,
  sender_id           BIGINT NOT NULL,
  sender_email_id     VARCHAR,
  sender_mobile_no    VARCHAR,
  email_subject       VARCHAR,
  message_text        TEXT,
  redirect_url        VARCHAR,        -- ✨ NEW FIELD
  status              SMALLINT DEFAULT 0,  -- 0=unread, 1=read
  delivered_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_target_user ON cp.notifications(target_user_id);
CREATE INDEX idx_notifications_status ON cp.notifications(status);
```

## API Endpoints

```
GET    /api/notifications?page=1&limit=20
       → Returns paginated notifications with redirect_url

GET    /api/notifications/unread-count
       → Returns unread count

PATCH  /api/notifications/:id/read
       → Marks single notification as read

PATCH  /api/notifications/mark-all-read
       → Marks all user's notifications as read

GET    /api/notifications/stream (SSE)
       → Real-time notification stream
```

## Redux State

```typescript
interface NotificationState {
  notifications: AppNotification[];  // List of notifications
  total: number;                     // Total count
  unreadCount: number;               // Unread count (for badge)
  page: number;                      // Current page
  loading: boolean;                  // Loading state
  loadingMore: boolean;              // Loading more state
  error: string | null;              // Error message
}

interface AppNotification {
  id: number;
  notification_type: number;
  target_user_id: number;
  email_subject: string | null;
  message_text: string | null;
  redirect_url: string | null;      // ✨ NEW FIELD
  status: number;                    // 0=unread, 1=read
  delivered_at: string;
}
```

## Component Hierarchy

```
NotificationDropdown
├── Bell Button (with badge)
├── Backdrop (overlay)
└── Drawer Panel
    ├── Header
    │   ├── Title
    │   ├── "Mark all read" button
    │   └── Close button
    └── Content
        ├── Loading spinner
        ├── Empty state
        └── Notification Groups
            ├── "Today" section
            │   └── NotificationRow (clickable)
            └── "Earlier" section
                └── NotificationRow (clickable)
```

## Key Features

✅ **Real-time updates** via SSE
✅ **Redirect URLs** for navigation
✅ **Click to mark as read** (not auto)
✅ **Badge count** shows unread
✅ **Role-specific URLs** (student/consultant/admin)
✅ **Hover effects** for clickable notifications
✅ **Grouped by date** (Today/Earlier)
✅ **Pagination** support
✅ **Error handling** (non-blocking)
✅ **Backward compatible** (redirect_url optional)
