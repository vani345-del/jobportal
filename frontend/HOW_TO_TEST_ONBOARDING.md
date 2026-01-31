# 🎯 How to Test the Onboarding Flow

## ✅ Setup Complete!

The onboarding system is now integrated into your app. Here's how to test it:

## 🚀 Testing Steps

### Option 1: Test Directly (Without Signup)

1. **Navigate directly to the onboarding:**
   - Open your browser to: `http://localhost:5173/onboarding/step-1`
   - You should see the first onboarding page with 4 option cards

2. **Test the flow:**
   - Select an option (e.g., "Yes, I'm actively Applying")
   - Click "Next" → You'll go to Step 2
   - Upload a resume (optional) or click "Skip"
   - Click "Next" → You'll go to Step 3
   - Enter job preferences → Click "Complete Setup"
   - You'll be redirected to `/dashboard`

3. **Try accessing onboarding again:**
   - Navigate to `http://localhost:5173/onboarding/step-1` again
   - You should be automatically redirected to `/dashboard` (because `localStorage` shows you completed it)

4. **Reset to test again:**
   - Open browser console (F12)
   - Type: `localStorage.removeItem('onboardingCompleted')`
   - Press Enter
   - Refresh the page - you can now go through onboarding again

---

### Option 2: Test Full Signup Flow

1. **Sign up a new user:**
   - Go to `/register`
   - Fill out signup form
   - Click "Sign Up"
   - You'll be redirected to `/verify-email`

2. **Verify email:**
   - Check your email for verification code
   - Enter the code
   - Click "Verify"
   - **You'll automatically be redirected to `/onboarding/step-1`** ✅

3. **Complete onboarding:**
   - Go through all 3 steps
   - Click "Complete Setup" on step 3
   - You'll be redirected to `/dashboard`

4. **Log out and log back in:**
   - After logging in, you should NOT see onboarding again
   - It should go straight to dashboard

---

## 🐛 If Onboarding Doesn't Show:

### Check Browser Console:
1. Open DevTools (F12)
2. Check for any error messages
3. Common issues:
   - Import errors (TypeScript file extensions)
   - Missing components
   - Cloudinary image loading issues

### Verify Routes:
```bash
# Check if routes are registered
# Open App.tsx and ensure you see:
# - /onboarding/step-1
# - /onboarding/step-2
# - /onboarding/step-3
```

### Check localStorage:
```javascript
// In browser console:
localStorage.getItem('onboardingCompleted')
// Should return 'true' after completing, null otherwise
```

---

## 📸 What You Should See:

### Page 1:
- **Header:** Bag icon + "Set your intent, unlock your potential"
- **Question:** "Are you currently open to job opportunities?"
- **4 cards with images:**
  1. "Yes, I'm actively Applying"
  2. "Exploring Opportunities"
  3. "Not Looking Right Now"
  4. "Skip this Part"
- **Progress:** "Question 01 of 3"

### Page 2:
- **Header:** Resume icon + "Your resume is the key!"
- **Drag-and-drop zone** for PDF/DOCX files
- **Progress:** "Question 02 of 3"

### Page 3:
- **Header:** Bulb icon + "Clarity in your path brings opportunities closer!"
- **2 input fields:**
  - "What roles are you Targeting?"
  - "Do you have specific companies in mind?"
- **Progress:** "Question 03 of 3"

---

## 🎨 Check Your Cloudinary Images:

If images don't load, verify your Cloudinary URLs:
- Option cards: `Yesimactivelyapplying_qqf2yk`, `exploringOppertunities_ybreyk`, etc.
- Header icons: `onbording1bag_gfs6gs`, `onbording2resumeicon_eg3nc5`, `buldonbording3_a6aqvc`

---

## 📝 Next Steps (Backend Integration):

The onboarding currently saves to `localStorage` only. To persist to backend:

1. **Update `OnboardingContext.tsx`**:
   - Replace the TODO comments with actual API calls
   - Add your authentication token
   - Implement the backend endpoints

2. **Create Backend Endpoints**:
   - `GET /api/user/onboarding-status`
   - `POST /api/user/complete-onboarding`

---

## 🔗 Quick Links:

- **Test Onboarding:** http://localhost:5173/onboarding/step-1
- **Signup:** http://localhost:5173/register
- **Dashboard:** http://localhost:5173/dashboard

---

**Everything is ready to test! 🎉**

Just click the link: http://localhost:5173/onboarding/step-1
