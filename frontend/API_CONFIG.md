# API Configuration Guide

## Overview
This project uses environment variables to manage API URLs, preventing hardcoded localhost URLs that would fail in production.

## Environment Variables

### Development (`.env`)
```bash
VITE_API_URL=http://localhost:3000
```

### Production (`.env.production`)
```bash
VITE_API_URL=https://your-production-api.com
```

## Usage

All API calls now use the centralized configuration from `src/config/api.ts`:

```typescript
import { getApiUrl, API_ENDPOINTS } from '@/config/api';

// Example: Fetch user profile
const response = await axios.get(getApiUrl(API_ENDPOINTS.users.me), {
  headers: { Authorization: `Bearer ${token}` }
});
```

## Available Endpoints

The following endpoints are pre-configured in `API_ENDPOINTS`:

- **Users**
  - `API_ENDPOINTS.users.me` → `/api/users/me`

- **Profile**
  - `API_ENDPOINTS.profile.experiences` → `/api/profile/experiences`
  - `API_ENDPOINTS.profile.educations` → `/api/profile/educations`
  - `API_ENDPOINTS.profile.certifications` → `/api/profile/certifications`
  - `API_ENDPOINTS.profile.projects` → `/api/profile/projects`
  - `API_ENDPOINTS.profile.publications` → `/api/profile/publications`

## Adding New Endpoints

To add a new endpoint, update `src/config/api.ts`:

```typescript
export const API_ENDPOINTS = {
  users: {
    me: '/api/users/me',
  },
  profile: {
    // ... existing endpoints
  },
  // Add your new category
  newCategory: {
    endpoint: '/api/new-category/endpoint',
  },
} as const;
```

## Deployment

When deploying to production:

1. Set the `VITE_API_URL` environment variable in your hosting platform (Vercel, Netlify, etc.)
2. Or create a `.env.production.local` file with your production API URL
3. The build process will automatically use the correct environment variables

## Benefits

✅ **No hardcoded URLs** - Easy to switch between development and production  
✅ **Centralized configuration** - All API endpoints in one place  
✅ **Type-safe** - TypeScript ensures correct endpoint usage  
✅ **Environment-aware** - Automatically uses the right URL based on build mode
