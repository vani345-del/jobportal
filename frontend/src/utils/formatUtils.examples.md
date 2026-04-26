# Format Utils - Usage Examples

This document provides examples of how to use the formatting utilities in the admin master tables feature.

## Import

```typescript
import { formatDate, truncateText, formatErrorMessage, formatFileSize, formatDuration } from '@/utils/formatUtils';
// Or use the namespace
import formatUtils from '@/utils/formatUtils';
```

## formatDate

Format dates as "DD MMM YYYY, HH:mm UTC" for display in tables.

**Requirement:** 2.8 - Format Created On column

```typescript
// In a table component
const TableRow = ({ record }) => {
  return (
    <tr>
      <td>{record.id}</td>
      <td>{record.name}</td>
      <td>{formatDate(record.created_on)}</td>
    </tr>
  );
};

// Examples:
formatDate('2024-01-15T14:30:00Z')  // → "15 Jan 2024, 14:30 UTC"
formatDate(new Date())               // → "15 Jan 2024, 14:30 UTC"
formatDate(null)                     // → ""
formatDate(null, 'N/A')             // → "N/A"
```

## truncateText

Truncate long descriptions with ellipsis and show full text in tooltip.

**Requirement:** 2.9, 17.12 - Truncate description to 60 chars with tooltip

```typescript
// In a table component with tooltip
const DescriptionCell = ({ description }) => {
  const truncated = truncateText(description, 60);
  const needsTooltip = description && description.length > 60;

  return (
    <td title={needsTooltip ? description : undefined}>
      {truncated}
    </td>
  );
};

// Examples:
truncateText('Short text', 60)                    // → "Short text"
truncateText('Very long description...', 60)      // → "Very long description that exceeds sixty characters and..."
truncateText(null)                                // → ""
```

## formatErrorMessage

Extract user-friendly error messages from API responses.

**Requirement:** 14.1-14.12 - Format error messages for display

```typescript
// In a mutation error handler
const handleCreateError = (error: unknown) => {
  const message = formatErrorMessage(error);
  toast.error(message);
};

// In a try-catch block
try {
  await createRecord(data);
} catch (error) {
  const message = formatErrorMessage(error, 'Failed to create record');
  setError(message);
}

// Examples:
formatErrorMessage({ response: { data: { message: 'Not found' } } })  // → "Not found"
formatErrorMessage(new Error('Network error'))                         // → "Network error"
formatErrorMessage('Custom error')                                     // → "Custom error"
formatErrorMessage(null)                                               // → "An unexpected error occurred"
```

## formatFileSize

Format file sizes for upload validation and display.

**Requirement:** 9.2 - Display file size in upload modal

```typescript
// In file upload component
const FileUploadInfo = ({ file }) => {
  const size = formatFileSize(file.size);
  const maxSize = formatFileSize(5 * 1024 * 1024); // 5MB

  return (
    <div>
      <p>File: {file.name}</p>
      <p>Size: {size} (max: {maxSize})</p>
    </div>
  );
};

// Examples:
formatFileSize(1024)           // → "1.00 KB"
formatFileSize(5242880)        // → "5.00 MB"
formatFileSize(1073741824)     // → "1.00 GB"
formatFileSize(0)              // → "0 B"
```

## formatDuration

Format durations for upload progress and session timeout.

**Requirement:** 11.12, 11.13 - Display upload progress and session expiration

```typescript
// In upload progress component
const UploadProgress = ({ startTime }) => {
  const elapsed = Date.now() - startTime;
  const duration = formatDuration(elapsed);

  return <p>Upload time: {duration}</p>;
};

// In session timeout warning
const SessionWarning = ({ expiresAt }) => {
  const remaining = expiresAt - Date.now();
  const timeLeft = formatDuration(remaining);

  return <p>Session expires in {timeLeft}</p>;
};

// Examples:
formatDuration(500)            // → "500ms"
formatDuration(5000)           // → "5.00s"
formatDuration(120000)         // → "2.00m"
formatDuration(600000)         // → "10.00m" (session timeout)
```

## Using the Namespace

All utilities are also available through the `formatUtils` namespace:

```typescript
import formatUtils from '@/utils/formatUtils';

// Use any utility
const date = formatUtils.date(record.created_on);
const text = formatUtils.truncate(record.description, 60);
const error = formatUtils.error(apiError);
const size = formatUtils.fileSize(file.size);
const duration = formatUtils.duration(elapsed);
```

## Integration with Components

### MasterDataTable Component

```typescript
import { formatDate, truncateText } from '@/utils/formatUtils';

const MasterDataTable = ({ data }) => {
  return (
    <table>
      <tbody>
        {data.map(row => (
          <tr key={row.id}>
            <td>{row.id}</td>
            <td>{row.name}</td>
            <td title={row.description}>
              {truncateText(row.description, 60)}
            </td>
            <td>{formatDate(row.created_on)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
```

### Upload Modal Component

```typescript
import { formatFileSize, formatDuration, formatErrorMessage } from '@/utils/formatUtils';

const UploadModal = () => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (selectedFile: File) => {
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    if (selectedFile.size > maxSize) {
      setError(`File size ${formatFileSize(selectedFile.size)} exceeds limit of ${formatFileSize(maxSize)}`);
      return;
    }

    setFile(selectedFile);
  };

  const handleUploadError = (err: unknown) => {
    const message = formatErrorMessage(err, 'Upload failed');
    setError(message);
  };

  return (
    <div>
      {file && <p>File size: {formatFileSize(file.size)}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
};
```

### Error Toast Component

```typescript
import { formatErrorMessage } from '@/utils/formatUtils';

const useErrorToast = () => {
  const showError = (error: unknown) => {
    const message = formatErrorMessage(error);
    toast.error(message, {
      duration: 4000,
      position: 'top-right',
    });
  };

  return { showError };
};
```

## Best Practices

1. **Always use formatDate for timestamps** - Ensures consistent date formatting across the application
2. **Truncate long text in tables** - Improves readability and performance
3. **Format errors before displaying** - Provides user-friendly error messages
4. **Show file sizes in human-readable format** - Better UX than showing bytes
5. **Format durations for progress indicators** - Makes time estimates clear

## Testing

All utilities have comprehensive unit tests. See `formatUtils.test.ts` for examples.

```bash
npm run test formatUtils.test.ts
```
