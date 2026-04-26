# MasterDataTable Component

## Overview

The `MasterDataTable` component is a reusable table component for displaying master data with sorting, selection, and action capabilities.

## Features

- ✅ Sortable columns with visual indicators
- ✅ Row selection (individual and select all)
- ✅ Action buttons (edit, delete) per row
- ✅ Loading skeleton rows
- ✅ Empty state with illustration and CTA
- ✅ Date formatting (DD MMM YYYY, HH:mm UTC)
- ✅ Description truncation (60 chars with tooltip)
- ✅ Responsive design with TailwindCSS
- ✅ Hover states and transitions

## Usage

```tsx
import { MasterDataTable } from './components/master-data/MasterDataTable';
import type { MasterDataRow, ColumnConfig } from './types/masterData';

const columns: ColumnConfig[] = [
  { key: 'id', label: 'ID', sortable: true, width: '80px' },
  { key: 'name', label: 'Name', sortable: true },
  { key: 'slug', label: 'Slug', sortable: false },
  { key: 'description', label: 'Description', sortable: false },
  { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
];

const data: MasterDataRow[] = [
  {
    id: 1,
    name: 'Bachelor of Science',
    slug: 'bachelor-of-science',
    description: 'A 4-year undergraduate degree',
    created_on: '2024-01-15T10:30:00Z',
  },
];

function MyPage() {
  const [selectedRows, setSelectedRows] = useState(new Set<number>());
  const [sortColumn, setSortColumn] = useState('created_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortOrder('asc');
    }
  };

  const handleSelect = (id: number) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      setSelectedRows(new Set(data.map(row => row.id)));
    } else {
      setSelectedRows(new Set());
    }
  };

  return (
    <MasterDataTable
      data={data}
      columns={columns}
      loading={false}
      selectedRows={selectedRows}
      sortColumn={sortColumn}
      sortOrder={sortOrder}
      onSort={handleSort}
      onSelect={handleSelect}
      onSelectAll={handleSelectAll}
      onEdit={(row) => console.log('Edit', row)}
      onDelete={(id) => console.log('Delete', id)}
    />
  );
}
```

## Props

| Prop | Type | Description |
|------|------|-------------|
| `data` | `MasterDataRow[]` | Array of data rows to display |
| `columns` | `ColumnConfig[]` | Column configuration |
| `loading` | `boolean` | Show loading skeleton |
| `selectedRows` | `Set<number>` | Set of selected row IDs |
| `sortColumn` | `string` (optional) | Currently sorted column key |
| `sortOrder` | `'asc' \| 'desc'` (optional) | Current sort order |
| `onSort` | `(column: string) => void` | Sort handler |
| `onSelect` | `(id: number) => void` | Row selection handler |
| `onSelectAll` | `(selected: boolean) => void` | Select all handler |
| `onEdit` | `(row: MasterDataRow) => void` | Edit button handler |
| `onDelete` | `(id: number) => void` | Delete button handler |

## Styling

The component uses TailwindCSS for styling with the following color scheme:
- Primary color: `#059669` (green)
- Hover states: Gray and green backgrounds
- Border colors: Gray shades

## Testing

Run tests with:
```bash
npm test -- MasterDataTable.test.tsx
```

## Requirements

- Task 15.1: Create MasterDataTable component
- Requirements: 2.1-2.9


---

# SearchAndFilters Component

## Overview

The `SearchAndFilters` component provides search input, parent filter dropdown, page size selector, and bulk actions for master data tables.

## Features

- ✅ Search input with 300ms debounce
- ✅ Parent filter dropdown (conditional for child tables)
- ✅ Page size selector (10, 25, 50, 100)
- ✅ Bulk actions dropdown (enabled when rows selected)
- ✅ Responsive design with TailwindCSS
- ✅ Click-outside to close dropdowns
- ✅ Magnifying glass icon for search

## Usage

```tsx
import { SearchAndFilters } from './components/master-data/SearchAndFilters';
import type { ParentOption } from './types/masterData';

const parentOptions: ParentOption[] = [
  { id: 1, name: 'Computer Science', slug: 'computer-science' },
  { id: 2, name: 'Engineering', slug: 'engineering' },
];

function MyPage() {
  const [searchValue, setSearchValue] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [selectedCount, setSelectedCount] = useState(0);
  const [parentValue, setParentValue] = useState<number | null>(null);

  const handleBulkDelete = () => {
    console.log('Bulk delete selected rows');
  };

  return (
    <SearchAndFilters
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      pageSize={pageSize}
      onPageSizeChange={setPageSize}
      selectedCount={selectedCount}
      onBulkDelete={handleBulkDelete}
      hasParentFilter={true}
      parentOptions={parentOptions}
      parentValue={parentValue}
      onParentChange={setParentValue}
      parentLabel="Degree"
    />
  );
}
```

## Props

| Prop | Type | Description |
|------|------|-------------|
| `searchValue` | `string` | Current search value |
| `onSearchChange` | `(value: string) => void` | Search change handler (debounced 300ms) |
| `pageSize` | `number` | Current page size |
| `onPageSizeChange` | `(size: number) => void` | Page size change handler |
| `selectedCount` | `number` | Number of selected rows |
| `onBulkDelete` | `() => void` | Bulk delete handler |
| `hasParentFilter` | `boolean` (optional) | Whether to show parent filter |
| `parentOptions` | `ParentOption[]` (optional) | Array of parent options |
| `parentValue` | `number \| null` (optional) | Selected parent ID |
| `onParentChange` | `(parentId: number \| null) => void` (optional) | Parent change handler |
| `parentLabel` | `string` (optional) | Label for parent filter (default: "Parent") |

## Behavior

### Search Debouncing
The search input debounces user input for 300ms before calling `onSearchChange`. This prevents excessive API calls while the user is typing.

### Parent Filter
The parent filter is only rendered when `hasParentFilter` is `true`. It's used for child tables (fields-of-study, job-roles) to filter by parent (degree, industry).

### Bulk Actions
The bulk actions dropdown is disabled when `selectedCount` is 0. When enabled, it shows the count of selected rows and provides a "Delete Selected" option.

### Page Size Options
Available page sizes: 10, 25, 50, 100 records per page.

## Styling

The component uses TailwindCSS for styling with the following color scheme:
- Primary color: `#059669` (green)
- Disabled state: Gray background with reduced opacity
- Hover states: Gray backgrounds
- Destructive actions (delete): Red color

## Testing

Run tests with:
```bash
npm test -- SearchAndFilters.test.tsx
```

## Requirements

- Task 15.2: Create SearchAndFilters component
- Requirements: 3.1-3.6, 7.1-7.10


---

# Pagination Component

## Overview

The `Pagination` component provides page navigation with previous/next buttons and page numbers. It displays current page, total pages, and total record count with ellipsis for large page counts.

## Features

- ✅ Previous/Next buttons with disabled states at boundaries
- ✅ Page number buttons (shows 5-7 pages with ellipsis)
- ✅ Record count display ("Showing X-Y of Z records")
- ✅ Smart ellipsis placement for large page counts
- ✅ Responsive design with TailwindCSS
- ✅ Chevron icons from lucide-react
- ✅ Active page highlighting

## Usage

```tsx
import { Pagination } from './components/master-data/Pagination';

function MyPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = 10;
  const totalCount = 250;
  const pageSize = 25;

  return (
    <Pagination
      currentPage={currentPage}
      totalPages={totalPages}
      totalCount={totalCount}
      pageSize={pageSize}
      onPageChange={setCurrentPage}
    />
  );
}
```

## Props

| Prop | Type | Description |
|------|------|-------------|
| `currentPage` | `number` | Current active page (1-indexed) |
| `totalPages` | `number` | Total number of pages |
| `totalCount` | `number` | Total number of records |
| `pageSize` | `number` | Number of records per page |
| `onPageChange` | `(page: number) => void` | Page change handler |

## Behavior

### Page Number Display Logic

The component intelligently displays page numbers with ellipsis based on the current page and total pages:

- **7 or fewer pages**: Shows all pages without ellipsis
  - Example: `[1] [2] [3] [4] [5] [6] [7]`

- **Near start (pages 1-3)**: Shows first 4 pages, ellipsis, and last page
  - Example: `[1] [2] [3] [4] ... [10]`

- **In middle**: Shows first page, ellipsis, current ±1 pages, ellipsis, last page
  - Example: `[1] ... [4] [5] [6] ... [10]`

- **Near end (pages totalPages-2 to totalPages)**: Shows first page, ellipsis, and last 4 pages
  - Example: `[1] ... [7] [8] [9] [10]`

### Record Count Display

The component calculates and displays the range of records shown on the current page:
- Format: "Showing X to Y of Z records"
- Example: "Showing 26 to 50 of 103 records"
- Handles partial last pages correctly

### Button States

- **Previous button**: Disabled on first page (page 1)
- **Next button**: Disabled on last page (page === totalPages)
- **Current page button**: Highlighted with green background
- **Other page buttons**: White background with hover effect

### Empty State

The component returns `null` when `totalCount` is 0, hiding the pagination controls entirely.

## Styling

The component uses TailwindCSS for styling with the following color scheme:
- Primary color: `#059669` (green) for active page
- Disabled state: Gray background with reduced opacity
- Hover states: Gray backgrounds for inactive pages
- Border colors: Gray shades

## Testing

Run tests with:
```bash
npm test -- Pagination.test.tsx
```

The test suite covers:
- Record count display for various page positions
- Previous/Next button states and behavior
- Page number generation with ellipsis
- Click handlers and page changes
- Edge cases (single page, exactly 7 pages, 8+ pages)

## Requirements

- Task 15.3: Create Pagination component
- Requirements: 2.4, 3.6


---

# MasterDataDrawer Component

## Overview

The `MasterDataDrawer` component is a slide-over drawer for creating and editing master data records. It provides a form with auto-slug generation, client-side validation, and keyboard shortcuts.

## Features

- ✅ Slide-over drawer from right side with backdrop blur
- ✅ Form fields based on table config (hasParent, hasCategory, hasDescription)
- ✅ Auto-slug generation from name (stops when user manually edits slug)
- ✅ Client-side validation with inline errors
- ✅ Character counter for description (500 max)
- ✅ Submit button with loading state
- ✅ Close on Escape key
- ✅ Submit on Cmd/Ctrl+Enter
- ✅ Success/error toast notifications
- ✅ Responsive design with TailwindCSS
- ✅ Accessibility (ARIA labels, keyboard navigation)

## Usage

```tsx
import { MasterDataDrawer } from './components/master-data/MasterDataDrawer';
import { degreesConfig } from './config/masterDataTables';
import type { MasterDataRow } from './types/masterData';

function MyPage() {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'create' | 'edit'>('create');
  const [selectedRecord, setSelectedRecord] = useState<MasterDataRow | undefined>();

  const handleSuccess = () => {
    console.log('Record saved successfully!');
    // Refresh table data
  };

  return (
    <>
      <button onClick={() => {
        setMode('create');
        setIsOpen(true);
      }}>
        Add New
      </button>

      <MasterDataDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        mode={mode}
        table="degrees"
        tableConfig={degreesConfig}
        initialData={selectedRecord}
        onSuccess={handleSuccess}
      />
    </>
  );
}
```

## Props

| Prop | Type | Description |
|------|------|-------------|
| `isOpen` | `boolean` | Controls drawer visibility |
| `onClose` | `() => void` | Callback when drawer closes |
| `mode` | `'create' \| 'edit'` | Form mode (create or edit) |
| `table` | `TableName` | Table name (degrees, fields-of-study, etc.) |
| `tableConfig` | `TableConfig` | Table configuration object |
| `initialData` | `MasterDataRow` (optional) | Pre-fill data for edit mode |
| `onSuccess` | `() => void` | Callback when save succeeds |

## Form Fields

The drawer dynamically renders form fields based on the table configuration:

### Always Rendered
- **Name**: Required, 2-100 characters
- **Slug**: Required, auto-generated from name, lowercase letters/numbers/hyphens only

### Conditional Fields
- **Parent Select**: Rendered when `tableConfig.hasParent` is true (fields-of-study, job-roles)
- **Category**: Rendered when `tableConfig.hasCategory` is true (skills)
- **Description**: Rendered when `tableConfig.hasDescription` is true (all except skills)

## Auto-Slug Generation

The component automatically generates a URL-safe slug from the name field:

1. **Initial state**: Slug is auto-generated as user types in name field
2. **Manual edit**: When user manually edits the slug field, auto-generation stops
3. **Edit mode**: Auto-generation is disabled (slug is pre-filled from existing data)

### Slug Generation Rules
- Convert to lowercase
- Replace spaces with hyphens
- Remove all non-alphanumeric characters except hyphens
- Collapse multiple consecutive hyphens into single hyphen
- Remove leading/trailing hyphens

### Examples
- "Software Engineer" → "software-engineer"
- "Bachelor of Science" → "bachelor-of-science"
- "C++ Programming" → "c-programming"
- "Data Science & ML" → "data-science-ml"

## Validation

The component performs client-side validation with inline error messages:

### Name Validation
- Required field
- Minimum 2 characters
- Maximum 100 characters

### Slug Validation
- Required field
- Must match pattern: `/^[a-z0-9-]+$/`
- Cannot start or end with hyphen
- Cannot contain consecutive hyphens
- Maximum 100 characters

### Description Validation
- Optional field
- Maximum 500 characters
- Character counter shows remaining characters
- Counter turns red when approaching limit (>450 chars)

### Parent Validation
- Required for child tables (fields-of-study, job-roles)
- Uses ParentSelect component for selection

### Category Validation
- Optional field (no validation)

## Keyboard Shortcuts

- **Escape**: Close drawer
- **Cmd/Ctrl+Enter**: Submit form

## Behavior

### Create Mode
1. Form fields are empty
2. Auto-slug generation is enabled
3. Submit button shows "Create"
4. On success: calls `onSuccess()` and closes drawer

### Edit Mode
1. Form fields are pre-filled with `initialData`
2. Auto-slug generation is disabled
3. Submit button shows "Save Changes"
4. On success: calls `onSuccess()` and closes drawer

### Loading State
- Submit button shows loading spinner
- All form fields are disabled
- Cancel button is disabled
- Drawer cannot be closed

### Error Handling
- API errors are displayed as inline field errors
- Duplicate slug errors are shown on slug field
- Other errors are shown on name field

## Styling

The component uses TailwindCSS for styling with the following color scheme:
- Primary color: `#059669` (green)
- Error color: Red
- Border colors: Gray shades
- Backdrop: Black with 30% opacity and blur effect

## Testing

Run tests with:
```bash
npm test -- MasterDataDrawer.test.tsx
```

The test suite covers:
- Rendering in create and edit modes
- Form field visibility based on table config
- Auto-slug generation and manual editing
- Client-side validation
- Character counter
- Close behavior (button, backdrop, Escape key)

## Example

See `MasterDataDrawer.example.tsx` for a complete working example with all table types.

## Requirements

- Task 16.3: Create MasterDataDrawer component
- Requirements: 4.1-4.13, 5.1-5.7, 17.8, 17.9


---

# DeleteConfirmModal Component

## Overview

The `DeleteConfirmModal` component is a confirmation modal for single and bulk delete operations in master data tables. It displays specific error messages for FK constraint violations and provides a clear, accessible interface for confirming destructive actions.

## Features

- ✅ Single delete mode: Shows record name
- ✅ Bulk delete mode: Shows count of selected records
- ✅ Red-colored delete button with loading state
- ✅ FK constraint error display with specific messaging
- ✅ Close on Escape key
- ✅ Accessible with ARIA labels
- ✅ Warning icon for visual emphasis
- ✅ Body scroll lock when modal is open
- ✅ Backdrop blur effect

## Usage

```tsx
import { DeleteConfirmModal } from './components/master-data/DeleteConfirmModal';

function MyPage() {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(undefined);
    
    try {
      await deleteMasterData('degrees', recordId, token);
      setIsDeleteOpen(false);
      // Show success toast
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DeleteConfirmModal
      isOpen={isDeleteOpen}
      onClose={() => setIsDeleteOpen(false)}
      onConfirm={handleDelete}
      mode="single"
      recordName="Bachelor of Science"
      isLoading={isDeleting}
      error={deleteError}
    />
  );
}
```

## Props

| Prop | Type | Description |
|------|------|-------------|
| `isOpen` | `boolean` | Controls modal visibility |
| `onClose` | `() => void` | Callback when modal closes |
| `onConfirm` | `() => void` | Callback when delete is confirmed |
| `mode` | `'single' \| 'bulk'` | Delete mode (single record or bulk) |
| `recordName` | `string` (optional) | Name of record to delete (for single mode) |
| `recordCount` | `number` (optional) | Count of records to delete (for bulk mode) |
| `isLoading` | `boolean` | Shows loading state on delete button |
| `error` | `string` (optional) | Error message to display |

## Behavior

### Single Delete Mode
- Displays the record name in the confirmation message
- Example: "Are you sure you want to delete **Bachelor of Science**?"
- Delete button aria-label includes the record name

### Bulk Delete Mode
- Displays the count of selected records
- Example: "Are you sure you want to delete **5 items**?"
- Uses singular "item" for count of 1
- Delete button aria-label includes the count

### Loading State
- Shows "Deleting..." text with spinner on delete button
- Disables both Cancel and Delete buttons
- Prevents closing the modal (Escape key disabled)
- Prevents clicking the close (X) button

### Error Handling

The component intelligently detects and displays errors:

#### FK Constraint Errors
Detected when error message contains:
- "referenced"
- "foreign key"
- "constraint"

Displays:
- **Title**: "Cannot Delete Record"
- **Message**: "Cannot delete — this record is referenced by existing data. Please remove or update the dependent records first."

#### Generic Errors
For all other errors:
- **Title**: "Deletion Failed"
- **Message**: The actual error message from the API

### Keyboard Shortcuts
- **Escape**: Close modal (disabled when loading)

### Body Scroll Lock
When the modal is open, the component:
- Sets `document.body.style.overflow = 'hidden'` to prevent background scrolling
- Restores `document.body.style.overflow = 'unset'` when closed

## Error Display

Errors are displayed in a red alert box with:
- Alert triangle icon
- Bold error title
- Descriptive error message
- `role="alert"` and `aria-live="assertive"` for screen readers

## Styling

The component uses TailwindCSS for styling with the following color scheme:
- **Delete button**: Red (`bg-red-600`, `hover:bg-red-700`)
- **Warning icon**: Red background (`bg-red-100`, `text-red-600`)
- **Error alert**: Red background (`bg-red-50`, `border-red-200`)
- **Backdrop**: Black with 50% opacity and blur effect
- **Modal**: White background with rounded corners and shadow

## Accessibility

The component follows accessibility best practices:

### ARIA Attributes
- `role="dialog"` on modal container
- `aria-modal="true"` to indicate modal behavior
- `aria-labelledby` pointing to modal title
- `aria-describedby` pointing to confirmation message
- `role="alert"` and `aria-live="assertive"` on error messages

### Keyboard Navigation
- Escape key closes modal (when not loading)
- Focus management (modal traps focus)
- Disabled state clearly indicated

### Screen Reader Support
- Descriptive aria-labels on all buttons
- Alert role announces errors immediately
- Proper heading hierarchy

## Testing

Run tests with:
```bash
npm test -- DeleteConfirmModal.test.tsx
```

The test suite covers:
- Rendering and visibility
- Single and bulk delete modes
- Loading states
- Error handling (generic and FK constraint)
- User interactions (buttons, keyboard)
- Body scroll lock
- Accessibility attributes
- Styling (red delete button, warning icon)

## Example

See `DeleteConfirmModal.example.tsx` for a complete working example with all scenarios:
- Single delete
- Bulk delete
- Loading state
- Generic error
- FK constraint error
- Keyboard navigation

## Requirements

- Task 17.1: Create DeleteConfirmModal component
- Requirements: 6.1-6.6, 7.6-7.10, 17.7


---

# Bulk Upload Components

## Overview

The bulk upload feature provides a 3-step wizard for importing CSV/Excel files with comprehensive validation. The system consists of a container modal and individual step components.

## Components

### UploadModal (Container)

The main container component that orchestrates the 3-step wizard.

#### Features
- ✅ 3-step wizard with step indicator
- ✅ Step 1: Template download
- ✅ Step 2: File upload and client validation
- ✅ Step 3: Server validation and confirmation
- ✅ Session management with expiration tracking
- ✅ Progress tracking for large uploads
- ✅ Full-screen modal with backdrop
- ✅ Escape key to close
- ✅ Automatic state reset on close

#### Usage

```tsx
import { UploadModal } from './components/master-data/UploadModal';
import { degreesConfig } from './config/masterDataTables';

function MyPage() {
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const handleSuccess = () => {
    console.log('Upload completed successfully!');
    // Refresh table data
  };

  return (
    <>
      <button onClick={() => setIsUploadOpen(true)}>
        Upload
      </button>

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        table="degrees"
        tableConfig={degreesConfig}
        onSuccess={handleSuccess}
      />
    </>
  );
}
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `isOpen` | `boolean` | Controls modal visibility |
| `onClose` | `() => void` | Callback when modal closes |
| `table` | `TableName` | Table name (degrees, fields-of-study, etc.) |
| `tableConfig` | `TableConfig` | Table configuration object |
| `onSuccess` | `() => void` | Callback when upload succeeds |

---

### UploadStep1Template

First step: Template download and instructions.

#### Features
- ✅ Download template button
- ✅ Instructions for CSV format
- ✅ Preview of expected columns
- ✅ Next button to proceed to upload
- ✅ Dynamic column display based on table config

#### Usage

```tsx
import { UploadStep1Template } from './components/master-data/UploadStep1Template';

<UploadStep1Template
  tableConfig={degreesConfig}
  onDownloadTemplate={handleDownload}
  onNext={() => setStep(2)}
  isDownloading={false}
/>
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `tableConfig` | `TableConfig` | Table configuration object |
| `onDownloadTemplate` | `() => void` | Callback to download template |
| `onNext` | `() => void` | Callback to proceed to next step |
| `isDownloading` | `boolean` | Loading state for download button |

---

### UploadStep2Validate

Second step: File upload and client-side validation.

#### Features
- ✅ File dropzone with drag-and-drop
- ✅ File format and size validation (CSV/Excel, max 5MB)
- ✅ Client-side CSV/Excel parsing
- ✅ Validation summary display
- ✅ Error table for validation errors
- ✅ Navigation buttons (Back, Proceed to Review)
- ✅ Blocks proceeding if errors exist

#### Usage

```tsx
import { UploadStep2Validate } from './components/master-data/UploadStep2Validate';

<UploadStep2Validate
  tableConfig={degreesConfig}
  onFileValidated={handleFileValidated}
  onBack={() => setStep(1)}
  onNext={() => setStep(3)}
  parseAndValidateFile={parseAndValidateFile}
/>
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `tableConfig` | `TableConfig` | Table configuration object |
| `onFileValidated` | `(file: File, validation: ClientValidationResult) => void` | Callback when file is validated |
| `onBack` | `() => void` | Callback to go back to previous step |
| `onNext` | `() => void` | Callback to proceed to next step |
| `parseAndValidateFile` | `(file: File) => Promise<ClientValidationResult>` | Function to parse and validate file |

#### Client Validation Rules

- **File size**: Max 5MB
- **File format**: .csv, .xlsx, .xls only
- **Row count**: Max 5,000 rows
- **Column headers**: All required columns must be present
- **Name field**: Required, 2-100 characters
- **Slug field**: Optional, must match pattern `/^[a-z0-9-]+$/`
- **Description field**: Optional, max 500 characters
- **Duplicate slugs**: Detected within file

---

### UploadStep3Review

Third step: Server validation and confirmation.

#### Features
- ✅ Server validation trigger on mount
- ✅ Validation summary display
- ✅ Error table with download option
- ✅ Preview table (first 10 rows with resolved slugs/parent IDs)
- ✅ Session expiration countdown warning
- ✅ Insert button with progress tracking
- ✅ Navigation buttons (Back, Insert)
- ✅ Blocks insertion if errors exist

#### Usage

```tsx
import { UploadStep3Review } from './components/master-data/UploadStep3Review';

<UploadStep3Review
  tableConfig={degreesConfig}
  file={file}
  serverValidation={validationResult}
  isValidating={false}
  onValidate={handleServerValidate}
  onConfirm={handleConfirmInsert}
  onDownloadErrorReport={handleDownloadErrorReport}
  onBack={() => setStep(2)}
  isInserting={false}
  insertProgress={0}
  sessionTimeRemaining={600000}
/>
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `tableConfig` | `TableConfig` | Table configuration object |
| `file` | `File` | The uploaded file |
| `serverValidation` | `ValidationResult \| null` | Server validation result |
| `isValidating` | `boolean` | Loading state for server validation |
| `onValidate` | `() => void` | Callback to trigger server validation |
| `onConfirm` | `() => void` | Callback to confirm and insert |
| `onDownloadErrorReport` | `() => void` | Callback to download error report |
| `onBack` | `() => void` | Callback to go back to previous step |
| `isInserting` | `boolean` | Loading state for insertion |
| `insertProgress` | `number` | Progress percentage (0-100) |
| `sessionTimeRemaining` | `number \| null` | Time remaining in milliseconds |

#### Server Validation Rules

- **Slug uniqueness**: Checks against database
- **Parent resolution**: Resolves parent names to IDs
- **Name duplicates**: Warns (not error) if name already exists
- **Auto-slug generation**: Generates slugs for empty slug fields

#### Session Management

- **TTL**: 10 minutes from validation
- **Warning**: Displays countdown when < 60 seconds remaining
- **Expiration**: Returns 410 Gone if session expired

---

### UploadErrorTable

Displays validation errors in a scrollable table.

#### Features
- ✅ Scrollable table with fixed header
- ✅ Row number, field, value, and error columns
- ✅ Alternating row colors for readability
- ✅ Empty state when no errors
- ✅ Responsive design

#### Usage

```tsx
import { UploadErrorTable } from './components/master-data/UploadErrorTable';

<UploadErrorTable
  errors={validationErrors}
  maxHeight="400px"
/>
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `errors` | `RowError[]` | Array of validation errors |
| `maxHeight` | `string` (optional) | Max height for scrollable area (default: "400px") |

---

### UploadProgressBar

Displays progress during batch insertion.

#### Features
- ✅ Animated progress bar with percentage
- ✅ Status message display
- ✅ Loading spinner
- ✅ Smooth transitions
- ✅ Shimmer effect

#### Usage

```tsx
import { UploadProgressBar } from './components/master-data/UploadProgressBar';

<UploadProgressBar
  progress={75}
  message="Inserting batch 3 of 4..."
/>
```

#### Props

| Prop | Type | Description |
|------|------|-------------|
| `progress` | `number` | Progress percentage (0-100) |
| `message` | `string` (optional) | Status message (default: "Inserting records...") |

---

## Upload Flow

### Step 1: Template Download

1. User clicks "Upload" button on master data page
2. Modal opens to Step 1
3. User clicks "Download Template"
4. CSV template is generated and downloaded
5. User clicks "Next: Upload File"

### Step 2: Client Validation

1. User drags/drops or selects CSV/Excel file
2. File is parsed (papaparse for CSV, xlsx for Excel)
3. Client-side validation runs:
   - File size check (max 5MB)
   - File format check (.csv, .xlsx, .xls)
   - Row count check (max 5,000)
   - Column header validation
   - Row-level validation (name, slug, description)
   - Duplicate slug detection within file
4. Validation summary is displayed
5. If errors exist, error table is shown and "Proceed" is disabled
6. If no errors, user clicks "Proceed to Review"

### Step 3: Server Validation & Insertion

1. File is sent to server for validation
2. Server performs:
   - Slug uniqueness check against database
   - Parent name resolution to IDs
   - Name duplicate detection (warnings)
   - Auto-slug generation for empty slugs
3. Validation result is stored in session cache (10-minute TTL)
4. Session token is returned to client
5. Validation summary and preview table are displayed
6. If errors exist, error table is shown with download option
7. If no errors, user clicks "Insert X Valid Rows"
8. Server retrieves validated data from session cache
9. Records are inserted in batches of 500
10. Progress bar updates during insertion
11. On success, modal closes and table refreshes

---

## Error Handling

### Client-Side Errors

- **File too large**: "File size exceeds 5MB limit"
- **Invalid format**: "Only .csv and .xlsx files are supported"
- **Too many rows**: "File has X rows. Maximum allowed per upload is 5,000. Please split the file."
- **Missing columns**: "Missing required columns: name, degree_name"
- **Empty name**: "Name is required"
- **Invalid slug**: "Slug must contain only lowercase letters, numbers, and hyphens"
- **Long description**: "Description exceeds 500 characters"
- **Duplicate slug**: "Duplicate slug within file"

### Server-Side Errors

- **Slug exists**: "Slug already exists in database"
- **Parent not found**: "Degree 'Computer Science' not found in system"
- **Session expired**: "Upload session has expired. Please start over."
- **Insert failed**: "Failed to insert records"

### Error Recovery

- **Client errors**: User must fix file and re-upload
- **Server errors**: User can download error report CSV with all errors
- **Session expiration**: User must start over from Step 2

---

## Session Management

### Session Creation

- Created when server validation completes
- Stores validated rows in Redis/in-memory cache
- TTL: 10 minutes
- Token: Cryptographically secure UUID v4

### Session Expiration

- Countdown warning displays when < 60 seconds remaining
- Format: "Your upload session expires in 0:45. Click Insert now or start over."
- On expiration: Returns 410 Gone status
- User must return to Step 2 and re-upload file

### Session Cleanup

- Automatically deleted after successful insertion
- Automatically expires after 10 minutes
- No manual cleanup required

---

## Performance Considerations

### File Parsing

- CSV: Uses papaparse with streaming for large files
- Excel: Uses xlsx library with array buffer
- Max file size: 5MB
- Max rows: 5,000

### Batch Insertion

- Batch size: 500 rows per transaction
- Transactional: Each batch is all-or-nothing
- Partial failure: Failed batches are rolled back, successful batches are committed
- Progress tracking: Updates after each batch

### Caching

- Session data cached in Redis (production) or in-memory (development)
- TTL: 10 minutes
- Automatic cleanup on expiration

---

## Testing

Run tests with:
```bash
npm test -- UploadProgressBar.test.tsx
npm test -- UploadErrorTable.test.tsx
npm test -- UploadStep1Template.test.tsx
```

The test suites cover:
- Component rendering
- User interactions
- Validation logic
- Error handling
- Progress tracking
- Session management

---

## Example

See `UploadModal.example.tsx` for a complete working example with all features:
- Template download
- File upload and validation
- Error handling
- Progress tracking
- Success callback

---

## Requirements

- Task 18.1: Create UploadModal container component
- Task 18.2: Create UploadStep1Template component
- Task 18.3: Create UploadStep2Validate component
- Task 18.4: Create UploadStep3Review component
- Task 18.5: Create UploadErrorTable component
- Task 18.6: Create UploadProgressBar component
- Requirements: 8.1-8.8, 9.1-9.14, 10.1-10.15, 11.1-11.13
