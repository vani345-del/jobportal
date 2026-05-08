# Work Authorization "Other" Option Feature

## Overview
Added support for users to enter custom visa/authorization type names when they select "Other" from the work authorization types list.

## Changes Made

### 1. Database Migration
**File**: `backend/src/db/migrations/1804000000000-AddCustomTypeNameToUserWorkAuthorizations.ts`
- Added `custom_type_name` VARCHAR(255) column to `cp.user_work_authorizations` table
- Column stores custom visa/authorization type name when user selects "Other"
- Migration executed successfully ✅

### 2. Backend Entity Update
**File**: `backend/src/profile/entities/user-work-authorization.entity.ts`
- Added `custom_type_name` field to UserWorkAuthorization entity

### 3. Backend Service Updates
**File**: `backend/src/profile/services/work-authorization.service.ts`

#### `getWorkAuthorizations()`:
- Added `custom_type_name` to SELECT query
- Updated `type_name` logic to prioritize custom name:
  ```typescript
  type_name: row.custom_type_name || row.type_name || 'Unknown'
  ```
- If user entered custom name, it displays instead of master data name

#### `createWorkAuthorization()`:
- Added `customTypeName` parameter
- Saves custom name to database when provided

#### `updateWorkAuthorization()`:
- Added `customTypeName` parameter
- Updates custom name when provided

### 4. Backend Controller Updates
**File**: `backend/src/profile/controllers/profile.controller.ts`

#### POST `/work-authorizations`:
- Added `body.custom_type_name` to create call

#### PATCH `/work-authorizations/:id`:
- Added `body.custom_type_name` to update call

### 5. Frontend Form Updates
**File**: `frontend/src/components/job-seeker/profile/ProfileForm.tsx`

#### Initialization:
- Load `custom_type_name` from initialData when editing

#### Validation:
- Check if selected authorization type name contains "other" (case-insensitive)
- If "Other" is selected, require `custom_type_name` field
- Show error: "Please specify the visa/authorization type"

#### UI:
- Added conditional custom type name input field
- Shows only when authorization type containing "other" is selected
- Placeholder: "e.g., H1B, L1, O1, etc."
- Required field with validation error display

#### Form Submission:
- Include `custom_type_name` in API payload for both create and update

### 6. Frontend Display
**File**: `frontend/src/pages/job-seeker/ProfilePage.tsx`
- No changes needed - already displays `auth.type_name`
- Backend service returns custom name as `type_name` when available
- Seamless display of custom visa types

## How It Works

### User Flow:
1. User opens Work Authorization form
2. User selects "Other" from authorization type radio buttons
3. **New input field appears**: "Specify Visa/Authorization Type *"
4. User enters custom visa name (e.g., "H1B", "L1", "O1")
5. User fills in dates and source (optional)
6. User clicks Save
7. Custom visa name is saved to `custom_type_name` column
8. Profile page displays the custom name instead of "Other"

### Technical Flow:
```
Frontend Form
  ↓ (detects "Other" selected)
  ↓ (shows custom input field)
  ↓ (validates custom name required)
  ↓ (sends to API)
Backend API
  ↓ (receives custom_type_name)
  ↓ (saves to database)
Database
  ↓ (stores in custom_type_name column)
Backend Service
  ↓ (retrieves data)
  ↓ (prioritizes custom_type_name over type_name)
Frontend Display
  ↓ (shows custom visa name)
```

## Database Schema

### Before:
```sql
cp.user_work_authorizations
- id
- user_id
- wa_type_id (references md.work_authorization_types)
- start_date
- end_date
- is_active
- source
- created_on
- updated_on
```

### After:
```sql
cp.user_work_authorizations
- id
- user_id
- wa_type_id (references md.work_authorization_types)
- start_date
- end_date
- is_active
- source
- custom_type_name  ← NEW FIELD
- created_on
- updated_on
```

## API Changes

### POST /api/profile/work-authorizations
**Request Body**:
```json
{
  "wa_type_id": 123,
  "start_date": "2024-01-01",
  "end_date": "2026-01-01",
  "source": "Applied",
  "custom_type_name": "H1B"  ← NEW FIELD
}
```

### PATCH /api/profile/work-authorizations/:id
**Request Body**:
```json
{
  "wa_type_id": 123,
  "start_date": "2024-01-01",
  "end_date": "2026-01-01",
  "source": "Approved",
  "custom_type_name": "H1B"  ← NEW FIELD
}
```

### GET /api/profile/work-authorizations
**Response**:
```json
[
  {
    "id": 1,
    "user_id": 456,
    "wa_type_id": 123,
    "start_date": "2024-01-01",
    "end_date": "2026-01-01",
    "is_active": true,
    "source": "Approved",
    "custom_type_name": "H1B",  ← NEW FIELD
    "type_name": "H1B",  ← Shows custom_type_name when available
    "created_on": "2024-01-01T00:00:00Z",
    "updated_on": "2024-01-01T00:00:00Z"
  }
]
```

## Testing Checklist

- [ ] Select "Other" authorization type → Custom input field appears
- [ ] Try to save without entering custom name → Validation error shows
- [ ] Enter custom visa name (e.g., "H1B") → Saves successfully
- [ ] View profile page → Custom visa name displays correctly
- [ ] Edit work authorization with custom name → Custom name pre-fills
- [ ] Change from "Other" to different type → Custom input field hides
- [ ] Change back to "Other" → Custom input field shows again
- [ ] Select non-"Other" type → No custom input field shows
- [ ] Save with non-"Other" type → custom_type_name is null/undefined

## Notes

- The feature is **dynamic** - it detects any authorization type with "other" in the name (case-insensitive)
- No hardcoded IDs - works with any "Other" option in the master data
- Custom names are stored separately from master data (good for tracking)
- Display logic prioritizes custom names over master data names
- Validation ensures users can't save "Other" without specifying the actual type
- The implementation is backward compatible - existing records without custom names still work

## Future Enhancements

1. Add autocomplete for common visa types (H1B, L1, O1, etc.)
2. Add validation to prevent duplicate custom names
3. Add analytics to track most common custom visa types
4. Consider adding popular custom types to master data
