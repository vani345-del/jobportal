/**
 * ONBOARDING SYSTEM - INTEGRATION GUIDE
 * =====================================
 * 
 * This file provides examples and instructions for integrating the onboarding system
 * into your existing application.
 */

// ============================================
// STEP 1: Add Routes to Your App
// ============================================

/*
In your main routing file (e.g., App.jsx or routes.jsx), add the following:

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

{/* Other routes */ }
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/register" element={<Register />} />
{/* ... */ }
        </Routes >
      </OnboardingProvider >
    </BrowserRouter >
  );
}
*/

// ============================================
// STEP 2: Redirect to Onboarding After Signup
// ============================================

/*
In your signup/register component, after successful signup:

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
*/

// ============================================
// STEP 3: Backend API Endpoints Needed
// ============================================

/*
You need to create the following API endpoints in your backend:

1. GET /api/user/onboarding-status
   - Returns: { isOnboardingCompleted: boolean }
   - Used to check if user has completed onboarding

2. POST /api/user/complete-onboarding
   - Body: {
       jobIntent: string,
       resume: File,
       preferences: {
         roles: string,
         companies: string
       }
     }
   - Returns: { success: boolean, message: string }
   - Marks onboarding as complete in the database

Example implementation in OnboardingContext.jsx:
*/

const checkOnboardingStatusExample = async () => {
    const token = localStorage.getItem('authToken'); // or get from your auth context

    const response = await fetch('/api/user/onboarding-status', {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    const data = await response.json();
    return data.isOnboardingCompleted;
};

const completeOnboardingExample = async (onboardingData) => {
    const token = localStorage.getItem('authToken');
    const formData = new FormData();

    formData.append('jobIntent', onboardingData.jobIntent);
    formData.append('resume', onboardingData.resume);
    formData.append('preferences', JSON.stringify(onboardingData.preferences));

    const response = await fetch('/api/user/complete-onboarding', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: formData
    });

    return response.ok;
};

// ============================================
// STEP 4: Database Schema
// ============================================

/*
Add the following fields to your User model:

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
*/

// ============================================
// STEP 5: Upload Images to Cloudinary
// ============================================

/*
Upload the following images to your Cloudinary account in the "onboardingimages" folder:

Required images for Page 1:
- panda-building.png (Panda with building - "Yes, I'm actively Applying")
- panda-board.png (Panda with board - "Exploring Opportunities")
- panda-desk.png (Panda at desk - "Not Looking Right Now")
- panda-video.png (Panda with video icon - "Skip this Part")

You can either:
1. Export the illustrations from Figma
2. Use similar panda illustrations
3. Or I can generate them using the generate_image tool

The images will be automatically loaded from:
https://res.cloudinary.com/dinjlr7se/image/upload/onboardingimages/{image-name}
*/

// ============================================
// STEP 6: Testing Checklist
// ============================================

/*
✅ Test signup flow redirects to /onboarding/step-1
✅ Test completing all 3 steps
✅ Test that onboarding doesn't show again after completion
✅ Test "Skip" buttons work correctly
✅ Test "Back" button on step 3
✅ Test file upload validation (PDF, DOCX only, max 5MB)
✅ Test localStorage caching prevents re-onboarding
✅ Test API integration for saving data
✅ Test responsive design on mobile, tablet, desktop
✅ Test direct URL access to onboarding pages redirects if completed
*/

export default {
    checkOnboardingStatusExample,
    completeOnboardingExample,
};
