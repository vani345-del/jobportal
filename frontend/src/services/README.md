# Services

This directory contains service classes for external API integrations.

## GeolocationService

Provides location autocomplete functionality using the Geoapify API.

### Usage

```typescript
import { geolocationService } from './services/geolocation.service';

// Get location suggestions
const suggestions = await geolocationService.getSuggestions('New York');

// suggestions will be an array of LocationSuggestion objects:
// [
//   {
//     formatted: 'New York, NY, USA',
//     city: 'New York',
//     state: 'New York',
//     country: 'United States'
//   },
//   ...
// ]
```

### Features

- **Graceful error handling**: Returns empty array on API errors, allowing manual location entry
- **Input validation**: Requires at least 2 characters before making API calls
- **URL encoding**: Properly encodes special characters in search text
- **Configurable**: Uses `VITE_GEOAPIFY_API_KEY` environment variable
- **Limit**: Returns up to 5 location suggestions

### Configuration

The service requires the `VITE_GEOAPIFY_API_KEY` environment variable to be set in `.env`:

```
VITE_GEOAPIFY_API_KEY=your_api_key_here
```

If the API key is not configured, the service will log a warning and return empty arrays for all requests.

### Error Handling

The service handles errors gracefully:
- Network errors: Returns empty array
- API errors (non-200 responses): Returns empty array
- Missing API key: Returns empty array with console warning
- Invalid input (empty or < 2 chars): Returns empty array without API call

This ensures that location autocomplete failures don't block the user from manually entering locations.
