# Why Trial Plan Doesn't Show on Billing Page

## Quick Answer

The trial plan exists in the **plan definitions table** (`md.subscriptions`), but the billing page shows the user's **active subscriptions** (`cp.user_subscriptions`).

**To see the trial plan on billing page**, the user must:
1. Go to `/pricing` page
2. Click "Start Free Trial" button
3. Backend creates trial subscription
4. Then it shows on billing page

---

## Understanding the Two Tables

### 1. `md.subscriptions` (Plan Definitions)
**What it is**: A catalog of all available plans

**Contains**:
- Free plan
- Basic plan ($9.99/month)
- Premium plan ($19.99/month)
- **Premium Trial plan** (7 days free, then $19.99/month) ← This is what you see
- Add-on plans (Extra Resumes, Extra ATS Checks, etc.)

**Purpose**: Defines what plans exist and their features

**Analogy**: Like a restaurant menu - shows what's available to order

### 2. `cp.user_subscriptions` (User's Active Subscriptions)
**What it is**: The user's actual subscriptions

**Contains**:
- User's current plan (e.g., Free, Basic, or Premium)
- User's add-ons (if any)
- Start date, end date, payment info
- Usage limits and remaining counts

**Purpose**: Tracks what the user has subscribed to

**Analogy**: Like your order receipt - shows what you actually ordered

---

## What Shows on Billing Page

The billing page displays data from `cp.user_subscriptions`:

```
┌─────────────────────────────────────────┐
│ Billing Page                            │
├─────────────────────────────────────────┤
│ Your Current Plan: Basic                │
│ Price: $9.99/month                      │
│ Active until: May 26, 2026              │
│                                         │
│ Usage Summary:                          │
│ - Resumes: 2/10                         │
│ - Cover Letters: 5/10                   │
│ - ATS Checks: 3/20                      │
│                                         │
│ Active Add-ons:                         │
│ - Extra 5 Resumes ($4.99)               │
│                                         │
│ Total Monthly Cost: $14.98              │
└─────────────────────────────────────────┘
```

**What you WON'T see**:
- Plans you haven't subscribed to (including trial plans)
- Plans available in `md.subscriptions` but not activated

---

## How to Make Trial Plan Visible

### Option 1: User Starts Trial (Recommended)

**Steps**:
1. User goes to `/pricing` page
2. User sees "Try Premium Free for 7 Days" (only if eligible)
3. User clicks "Start Free Trial"
4. Backend creates trial subscription in `cp.user_subscriptions`
5. Billing page now shows:

```
┌─────────────────────────────────────────┐
│ 🎉 Free Trial Active                    │
│ 7 days remaining                        │
│ Trial ends on May 4, 2026               │
│ [Upgrade Now]                           │
├─────────────────────────────────────────┤
│ Your Current Plan: Premium Trial        │
│ Price: $0.00 (during trial)             │
│ Active until: May 26, 2026              │
└─────────────────────────────────────────┘
```

### Option 2: Show Available Trial Plans (Just Implemented)

I just added a banner on the billing page that shows available trial plans if the user is eligible:

```
┌─────────────────────────────────────────┐
│ 🎁 Free Trial Available!                │
│ Try premium features FREE for 7 days    │
│ - no payment required!                  │
│                                         │
│ ✓ Premium Trial - 7 days free,         │
│   then $19.99/month                     │
│                                         │
│ [Start Free Trial →]                    │
└─────────────────────────────────────────┘
```

This banner:
- ✅ Shows if trial plans exist in `md.subscriptions`
- ✅ Shows if user is eligible (Free plan, never used trial)
- ❌ Hides if user already on paid plan
- ❌ Hides if user already used trial before
- ❌ Hides if user is currently on trial

---

## Example Scenarios

### Scenario 1: New User (Eligible for Trial)

**Database State**:
```sql
-- md.subscriptions (Plan Definitions)
id | name           | is_trial | trial_duration_days
4  | Premium Trial  | true     | 7

-- cp.user_subscriptions (User's Subscriptions)
user_id | subscription_id | status
123     | 1 (Free)        | active
```

**Billing Page Shows**:
- Current Plan: Free
- **🎁 Free Trial Available banner** ← NEW!
- Button: "Start Free Trial →"

### Scenario 2: User Starts Trial

**User Action**: Clicks "Start Free Trial"

**Database State After**:
```sql
-- cp.user_subscriptions (User's Subscriptions)
user_id | subscription_id      | status  | trial_active | trial_end_date
123     | 1 (Free)             | expired | false        | null
123     | 4 (Premium Trial)    | active  | true         | 2026-05-04
```

**Billing Page Shows**:
- **🎉 Free Trial Active banner**
- Current Plan: Premium Trial
- Price: $0.00 (during trial)
- Days Remaining: 7
- Trial ends on: May 4, 2026

### Scenario 3: User on Basic Plan (Ineligible)

**Database State**:
```sql
-- cp.user_subscriptions (User's Subscriptions)
user_id | subscription_id | status
123     | 2 (Basic)       | active
```

**Billing Page Shows**:
- Current Plan: Basic
- Price: $9.99/month
- **NO trial banner** (user already paying)

---

## Summary

| Location | Shows | Source Table |
|----------|-------|--------------|
| **Pricing Page** | All available plans (Free, Basic, Premium, Trial, Add-ons) | `md.subscriptions` |
| **Billing Page** | User's active subscriptions + available trial banner | `cp.user_subscriptions` + `md.subscriptions` |

**Key Point**: The trial plan exists in `md.subscriptions`, but won't show as an active subscription on the billing page until the user actually starts the trial.

**What I Just Added**: A banner on the billing page that shows available trial plans to eligible users, so they can see the trial option without going to the pricing page.

---

## Files Modified

1. ✅ `frontend/src/pages/job-seeker/dashboard/components/SubscriptionOverview.tsx`
   - Added trial eligibility check
   - Added available trial plans fetch
   - Added "🎁 Free Trial Available" banner for eligible users

Now the billing page will show the trial plan as an available option (if user is eligible), even though the user hasn't started it yet!
