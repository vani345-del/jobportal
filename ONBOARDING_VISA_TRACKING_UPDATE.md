# Onboarding Visa Tracking Update

## Overview
Updated the onboarding page (Step 2) to use a dropdown for visa selection with "Other" option and comprehensive date validation, matching the ProfileForm implementation.

## Changes Made

### 1. **Replaced ChipInput with Dropdown (Radio Buttons)**
**Before**: Users could add multiple visa statuses using chip input
**After**: Users select ONE visa status from a dropdown (radio buttons)

#### Benefits:
- ✅ Cleaner UI - no more chips
- ✅ Single selection enforced
- ✅ Consistent with ProfileForm
- ✅ Better mobile experience

### 2. **Added "Other" Option with Custom Input**
When user selects "Other" from the dropdown:
- ✅ Custom input field appears
- ✅ User enters custom visa name (e.g., "H1B", "L1", "O1")
- ✅ Validation ensures custom name is provided
- ✅ Custom name is saved to backend

### 3. **Added Loading State**
- ✅ Shows spinner while fetching visa types
- ✅ No more flickering "unavailable" message
- ✅ Smooth user experience

### 4. **Enhanced Date Validation**
Implemented comprehensive validation matching ProfileForm:

#### Start Date Rules:
- ❌ Cannot be in the future
- ✅ Can be today or in the past
- 🔒 HTML5 `max` attribute prevents future selection

#### Expiry Date Rules:
- ❌ Cannot be in the past
- ❌ Cannot be same day as start date
- ✅ Must be at least 1 day after start date
- 🔒 HTML5 `min` attribute dynamically set to start date + 1 day

#### Error Messages:
| Scenario | Error Message |
|----------|---------------|
| Start date in future | "Start date cannot be in the future" |
| Expiry date in past | "Expiry date cannot be in the past" |
| Expiry date ≤ start date | "Expiry date must be after start date (same day not allowed)" |
| Expiry date < start date + 1 | "Expiry date must be at least 1 day after start date" |

## Code Changes

### State Variables Updated:
```typescript
// BEFORE:
const [visaStatuses, setVisaStatuses] = useState<string[]>([]);
const [customVisaStatus, setCustomVisaStatus] = useState('');
const [isAddingCustomVisa, setIsAddingCustomVisa] = useState(false);

// AFTER:
const [selectedVisaTypeId, setSelectedVisaTypeId] = useState<number | null>(null);
const [customVisaName, setCustomVisaName] = useState('');
const [isLoadingAuthTypes, setIsLoadingAuthTypes] = useState(false);
```

### UI Changes:

#### Before (ChipInput):
```tsx
<ChipInput
    label="What is your current visa status"
    chips={visaStatuses}
    onAdd={(val) => {...}}
    onRemove={(val) => {...}}
    predefinedOptions={normalizedVisaOptions}
/>
```

#### After (Dropdown):
```tsx
<div>
    <label>What is your current visa status? *</label>
    {isLoadingAuthTypes ? (
        <LoadingSpinner />
    ) : (
        <div className="...">
            {workAuthTypes.map((authType) => (
                <label>
                    <input type="radio" name="visa_type" />
                    <span>{authType.name}</span>
                </label>
            ))}
        </div>
    )}
</div>

{/* Custom input when "Other" selected */}
{isOtherSelected && (
    <input
        type="text"
        placeholder="e.g., H1B, L1, O1, etc."
        value={customVisaName}
        onChange={...}
    />
)}
```

### Validation Function Updated:
```typescript
export function validateVisaDates(startDate: string, expiryDate: string): string | null {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Validate start date - cannot be in future
    if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (start > today) {
            return 'Start date cannot be in the future';
        }
    }

    // Validate expiry date - cannot be in past
    if (expiryDate) {
        const expiry = new Date(expiryDate);
        expiry.setHours(0, 0, 0, 0);
        if (expiry < today) {
            return 'Expiry date cannot be in the past';
        }
    }

    // Validate relationship - expiry must be after start (min 1 day)
    if (startDate && expiryDate) {
        const start = new Date(startDate);
        const expiry = new Date(expiryDate);
        start.setHours(0, 0, 0, 0);
        expiry.setHours(0, 0, 0, 0);

        if (expiry <= start) {
            return 'Expiry date must be after start date (same day not allowed)';
        }

        const daysDifference = Math.floor((expiry.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        if (daysDifference < 1) {
            return 'Expiry date must be at least 1 day after start date';
        }
    }

    return null;
}
```

### Date Input HTML5 Validation:
```tsx
{/* Start Date */}
<input
    type="date"
    value={startDate}
    max={new Date().toISOString().split('T')[0]}  // Cannot select future
    onChange={...}
/>

{/* Expiry Date */}
<input
    type="date"
    value={expiryDate}
    min={
        startDate 
            ? (() => {
                const start = new Date(startDate);
                start.setDate(start.getDate() + 1);  // Start date + 1 day
                return start.toISOString().split('T')[0];
            })()
            : new Date().toISOString().split('T')[0]  // Today if no start date
    }
    onChange={...}
/>
```

## User Experience Flow

### Visa Selection:
```
1. Page loads → Shows loading spinner
2. Visa types load → Shows dropdown with radio buttons
3. User selects "H-1B" → Selection saved
   OR
   User selects "Other" → Custom input field appears
4. User enters "L1" → Custom name saved
5. User clicks Next → Validates and saves
```

### Date Validation:
```
1. User selects start date: Jan 15, 2024
2. Expiry date picker updates: min = Jan 16, 2024
3. User tries Jan 15 → BLOCKED by HTML5
4. User selects Jan 20 → ✅ ALLOWED
5. Form validates on submit → ✅ PASSES
```

## API Changes

### Request Payload Updated:
```json
{
  "visaStatuses": ["H1B"],  // Single item array
  "visaTypeIds": [123],     // Single item array
  "customTypeName": "H1B",  // NEW: Custom name when "Other" selected
  "startDate": "2024-01-15",
  "expiryDate": "2026-01-15",
  "requiresH1bSponsorship": false
}
```

## Testing Checklist

### Visa Selection:
- [ ] Page loads → Loading spinner shows
- [ ] Visa types load → Dropdown appears
- [ ] Select "US Citizen" → Works
- [ ] Select "Other" → Custom input appears
- [ ] Enter custom name "H1B" → Saves correctly
- [ ] Switch from "Other" to "Green Card" → Custom input hides
- [ ] Try to submit without selection → Shows error

### Date Validation:
- [ ] Try future start date → Blocked by HTML5
- [ ] Try past expiry date → Shows error
- [ ] Select start date Jan 15 → Expiry min becomes Jan 16
- [ ] Try same day for expiry → Blocked
- [ ] Select expiry 1 day after start → Works ✅
- [ ] Leave dates empty → Works (optional fields)

### Loading State:
- [ ] No flickering "unavailable" message
- [ ] Smooth transition from loading to loaded
- [ ] Error message only shows if fetch fails

## Benefits

1. **Consistency**: Matches ProfileForm implementation exactly
2. **Better UX**: Single selection is clearer than multiple chips
3. **Validation**: Comprehensive date validation prevents invalid data
4. **Flexibility**: "Other" option allows custom visa types
5. **Performance**: Loading state prevents UI flicker
6. **Accessibility**: Radio buttons are more accessible than chips
7. **Mobile-Friendly**: Dropdown works better on mobile than chips

## Files Modified

- `frontend/src/pages/onboarding/OnboardingTwo.tsx`
  - Replaced ChipInput with dropdown
  - Added "Other" option with custom input
  - Added loading state
  - Enhanced date validation
  - Updated API payload

## Notes

- The implementation is identical to ProfileForm for consistency
- All validation rules match ProfileForm exactly
- Custom visa names are saved to backend with `customTypeName` field
- Loading state prevents the flickering "unavailable" message
- HTML5 validation provides immediate feedback
- JavaScript validation provides detailed error messages
