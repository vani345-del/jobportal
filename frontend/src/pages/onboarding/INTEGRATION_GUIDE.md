# ONBOARDING SYSTEM - INTEGRATION GUIDE

This guide provides instructions and examples for integrating the onboarding system into your application.

---

## Step 1: Add Routes to Your App

In your main routing file (e.g., `App.jsx` or `routes.jsx`), add the following:

```jsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { OnboardingProvider } from './context/OnboardingContext';
import OnboardingGuard from './components/guards/OnboardingGuard';
import OnboardingOne from './pages/onboarding/OnboardingOne';
import OnboardingTwo from './pages/onboarding/OnboardingTwo';
import OnboardingThree from './pages/onboarding/OnboardingThree';

function App() {
  return (
    <BrowserRouter>
      <OnboardingProvider>
        <Routes>
          {/* Onboarding Routes - Protected */}
          <Route
            path="/onboarding/step-1"
            element={
              <OnboardingGuard>
                <OnboardingOne />
              </OnboardingGuard>
            }
          />
          <Route
            path="/onboarding/step-2"
            element={
              <OnboardingGuard>
                <OnboardingTwo />
              </OnboardingGuard>
            }
          />
          <Route
            path="/onboarding/step-3"
            element={
              <OnboardingGuard>
                <OnboardingThree />
              </OnboardingGuard>
            }
          />

          {/* Other routes */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </OnboardingProvider>
    </BrowserRouter>
  );
}
```

---

## Step 2: Redirect After Signup

In your signup/register component, redirect to the onboarding flow after a successful account creation:

```javascript
const handleSignup = async (userData) => {
  try {
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });

    if (response.ok) {
      // Signup successful - redirect to onboarding
      navigate('/onboarding/step-1');
    }
  } catch (error) {
    console.error('Signup error:', error);
  }
};
```

---

## Step 3: Backend API Endpoints

You need to implement the following endpoints in your backend:

1.  **`GET /api/user/onboarding-status`**
    *   **Returns**: `{ isOnboardingCompleted: boolean }`
    *   **Purpose**: Checks if the user has already completed the flow.

2.  **`POST /api/user/complete-onboarding`**
    *   **Body**:
        ```json
        {
          "jobIntent": "string",
          "resume": "File (Multipart)",
          "preferences": {
            "roles": "string",
            "companies": "string"
          }
        }
        ```
    *   **Returns**: `{ success: boolean, message: string }`
    *   **Purpose**: Finalizes the onboarding and saves user data.

---

## Step 4: Database Schema Updates

Add the following fields to your **User** model:

```javascript
{
  isOnboardingCompleted: {
    type: Boolean,
    default: false
  },
  onboardingData: {
    jobIntent: String,
    resumeUrl: String,
    preferences: {
      roles: String,
      companies: String
    },
    completedAt: Date
  }
}
```

---

## Step 5: Media Assets

Upload these images to your Cloudinary account under the `onboardingimages` folder:

*   `panda-building.png` (Actively Applying)
*   `panda-board.png` (Exploring)
*   `panda-desk.png` (Not looking)
*   `panda-video.png` (Skip)

Final URLs will look like:
`https://res.cloudinary.com/dinjlr7se/image/upload/onboardingimages/{image-name}`

---

## Step 6: Testing Checklist

- [ ] Signup redirects to Step 1.
- [ ] All 3 steps can be completed sequentially.
- [ ] Onboarding is skipped if `isOnboardingCompleted` is true.
- [ ] File validation (PDF/DOCX only, <5MB) works.
- [ ] API correctly saves all provided data.
- [ ] Mobile/Tablet responsiveness is maintained.
```javascript
// Example helper functions provided in context:
export const checkStatus = async () => { /* ... */ };
export const complete = async (data) => { /* ... */ };
```
