# Dynamic Usage Card Implementation

## Overview
Updated the Job Optimizer input page to display dynamic usage statistics based on the user's actual subscription instead of showing static hardcoded values.

## Changes Made

### Frontend: JobInputForm Component
**File**: `frontend/src/pages/job-seeker/resume-builder/job-optimizer/JobInputForm.tsx`

#### 1. Added State Management
```typescript
const [usageStats, setUsageStats] = useState<{ current: number; max: number; remaining: number } | null>(null);
const [isLoadingUsageStats, setIsLoadingUsageStats] = useState(false);
```

#### 2. Added useEffect to Fetch Usage Stats
- Fetches job-tailored resume usage stats on component mount
- Calls `resumeBuilderApi.canCreateResume(token)` endpoint
- Extracts `current`, `max`, and `remaining` from response
- Handles loading and error states gracefully

```typescript
useEffect(() => {
    let isMounted = true;

    const fetchUsageStats = async () => {
        setIsLoadingUsageStats(true);
        try {
            const token = await getToken();
            if (!token || !isMounted) return;

            const response = await resumeBuilderApi.canCreateResume(token);
            if (!isMounted) return;

            const data = response.data?.data;
            if (data?.usage) {
                setUsageStats({
                    current: data.usage.current || 0,
                    max: data.usage.max || 0,
                    remaining: data.usage.remaining || 0,
                });
            }
        } catch (error) {
            console.warn('Failed to fetch usage stats:', error);
            if (isMounted) {
                setUsageStats(null);
            }
        } finally {
            if (isMounted) {
                setIsLoadingUsageStats(false);
            }
        }
    };

    fetchUsageStats();

    return () => {
        isMounted = false;
    };
}, [getToken]);
```

#### 3. Updated Usage Card UI
Replaced static text with dynamic values:

**Before**:
```tsx
<span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
    ℹ️ You've used <strong className="text-gray-700">1 out of 3</strong> optimization credits this month.
</span>
```

**After**:
```tsx
{isLoadingUsageStats ? (
    <span className="inline-flex items-center gap-2 bg-gray-100 px-2.5 py-1 rounded-full">
        <div className="h-3 w-3 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
        <span className="text-gray-600">Loading usage...</span>
    </span>
) : usageStats ? (
    <>
        <span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
            ℹ️ You've used <strong className="text-gray-700">{usageStats.current} out of {usageStats.max}</strong> optimization credits this month.
        </span>
        <span className="text-sm text-gray-400">want need more?</span>
        <button 
            onClick={() => navigate('/billing')}
            className="text-green-600 font-bold text-xs hover:underline"
        >
            💚 Upgrade to pro !
        </button>
    </>
) : (
    <span className="inline-flex items-center gap-1 bg-gray-100 px-2.5 py-1 rounded-full">
        ℹ️ <span className="text-gray-600">Unable to load usage stats</span>
    </span>
)}
```

#### 4. Added Navigation to Billing Page
- Updated "Upgrade to pro" button to navigate to `/billing` page
- Users can now easily upgrade their plan when they see the usage card

## Features

### ✅ Dynamic Data Display
- Shows real-time usage: `{current} out of {max}` optimization credits
- Data fetched from backend API on page load
- Reflects actual user subscription limits

### ✅ Loading State
- Shows spinner and "Loading usage..." text while fetching data
- Prevents layout shift during data load

### ✅ Error Handling
- Gracefully handles API failures
- Shows "Unable to load usage stats" message if fetch fails
- Doesn't break the page if API is unavailable

### ✅ User Experience
- Clear visual feedback on usage
- Easy access to upgrade via billing page
- Consistent with existing design patterns

## API Endpoint Used
**Endpoint**: `GET /api/resume-builder/can-create-resume`

**Response Structure**:
```json
{
    "success": true,
    "allowed": true,
    "message": "You can create a job-tailored resume",
    "data": {
        "canCreate": true,
        "message": null,
        "usage": {
            "current": 1,
            "max": 3,
            "remaining": 2,
            "planName": "Pro",
            "planDurationDays": 30,
            "endDate": "2026-05-27T00:00:00.000Z"
        }
    }
}
```

## Testing Checklist
- [x] Frontend builds successfully
- [x] Changes committed to git
- [ ] Test with different subscription plans (Free, Pro, Premium)
- [ ] Test loading state appears briefly on page load
- [ ] Test error state when API fails
- [ ] Test "Upgrade to pro" button navigates to billing page
- [ ] Test usage numbers update correctly after creating a job-tailored resume
- [ ] Test with users who have 0 remaining credits
- [ ] Test with users who have unlimited credits

## Related Files
- Backend: `backend/src/resume-builder/controllers/job-optimizer.controller.ts` (already updated in previous commit)
- Backend: `backend/src/subscriptions/subscriptions.service.ts` (already updated in previous commit)
- Frontend: `frontend/src/pages/job-seeker/resume-builder/job-optimizer/JobInputForm.tsx` (updated in this commit)

## Next Steps
The usage card is now dynamic! Users will see their actual subscription usage when they visit the Job Optimizer page.

Additional improvements could include:
1. Add real-time updates when user creates a resume (refresh usage stats)
2. Show warning when user is close to limit (e.g., "Only 1 credit remaining!")
3. Add tooltip explaining what optimization credits are
4. Show upgrade modal when user clicks "Choose Template" with 0 remaining credits
