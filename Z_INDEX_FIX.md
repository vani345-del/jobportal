# Z-Index Fix for Job Match Analyze Page

## Problem
The upload toast notification on `/job-match/analyze` was overlapping with the DashboardNavbar at the top of the page.

## Root Cause
Z-index hierarchy conflict:
- **DashboardNavbar**: `z-[9999]` (extremely high)
- **Upload Toast**: `z-50` (lower than navbar)
- **Position**: `top-5` (too close to navbar)

## Solution

### Changed Upload Toast Positioning

**Before:**
```tsx
<div className="fixed top-5 right-5 z-50 flex items-center gap-3 bg-emerald-600 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-lg animate-in slide-in-from-top-2 transition-all">
```

**After:**
```tsx
<div className="fixed top-20 right-5 z-40 flex items-center gap-3 bg-emerald-600 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-lg animate-in slide-in-from-top-2 transition-all">
```

### Changes Made:
1. **Position**: Changed from `top-5` (1.25rem) to `top-20` (5rem)
   - This positions the toast below the navbar (navbar height is ~80px/5rem)
2. **Z-Index**: Changed from `z-50` to `z-40`
   - Ensures toast stays below navbar in the stacking order

## Z-Index Hierarchy

Current z-index values in the application:

| Element | Z-Index | Purpose |
|---------|---------|---------|
| DashboardNavbar | `z-[9999]` | Always on top, sticky navigation |
| Navbar Dropdowns | `z-[9999]` | Dropdown menus from navbar |
| Mobile Menu | `z-40` | Mobile navigation menu |
| UpgradeModal | `z-50` | Subscription upgrade modal |
| Upload Toast | `z-40` | Success/error notifications |

## Visual Layout

```
┌─────────────────────────────────────┐
│   DashboardNavbar (z-9999)          │ ← Always on top
├─────────────────────────────────────┤
│                                     │
│   ┌─────────────────────┐          │
│   │ Upload Toast (z-40) │          │ ← Below navbar
│   │ top-20 (5rem)       │          │
│   └─────────────────────┘          │
│                                     │
│   Main Content                      │
│                                     │
└─────────────────────────────────────┘
```

## Testing

### Test Scenarios:

1. **Upload Resume**:
   - Click "Upload New Resume"
   - Select a file
   - Toast should appear below the navbar
   - Toast should not overlap navbar

2. **Scroll Page**:
   - Scroll down the page
   - Navbar should stay on top (sticky)
   - Toast should remain visible below navbar

3. **Mobile View**:
   - Test on mobile screen size
   - Toast should be positioned correctly
   - No overlap with navbar

## Files Modified

- `frontend/src/pages/job-seeker/job-match/JobMatchAnalyzer.tsx`
  - Changed upload toast position from `top-5` to `top-20`
  - Changed z-index from `z-50` to `z-40`

## Result

✅ Upload toast now appears below the navbar without overlap
✅ Proper z-index hierarchy maintained
✅ Consistent with other toast notifications in the app
