import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import VerifyEmail from './pages/VerifyEmail'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/job-seeker/Dashboard'
import { OnboardingProvider } from './context/OnboardingContext'
import { SSOProvider } from './context/SSOContext'
import { ToastProvider } from './context/ToastContext'
import OnboardingOne from './pages/onboarding/OnboardingOne'
import OnboardingTwo from './pages/onboarding/OnboardingTwo'
import OnboardingThree from './pages/onboarding/OnboardingThree'
import OnboardingSuccess from './pages/onboarding/OnboardingSuccess'
import SSOCallback from './pages/SSOCallback'
import UserSync from './components/UserSync'
import ProfilePage from './pages/job-seeker/ProfilePage'
import JobsPage from './pages/job-seeker/JobsPage'
import MyJobs from './pages/job-seeker/MyJobs'
import Companies from './pages/job-seeker/Companies'
import CareerHub from './pages/job-seeker/CareerHub'
import ResumeBuilder from './pages/job-seeker/ResumeBuilder'
import SuccessStories from './pages/job-seeker/SuccessStories'
import PlaceholderPage from './pages/job-seeker/PlaceholderPage'

export default function App() {
  return (
    <BrowserRouter>
      <SSOProvider>
        <ToastProvider>
          <UserSync />
          <OnboardingProvider>
            <Routes>
              {/* ... routes ... */}
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

              <Route path="/onboarding">
                <Route path="step-1" element={<ProtectedRoute><OnboardingOne /></ProtectedRoute>} />
                <Route path="step-2" element={<ProtectedRoute><OnboardingTwo /></ProtectedRoute>} />
                <Route path="step-3" element={<ProtectedRoute><OnboardingThree /></ProtectedRoute>} />
                <Route path="success" element={<ProtectedRoute><OnboardingSuccess /></ProtectedRoute>} />
              </Route>

              {/* Feature Routes - PROTECTED */}
              <Route path="/jobs" element={<ProtectedRoute><JobsPage /></ProtectedRoute>} />
              <Route path="/my-jobs" element={<ProtectedRoute><MyJobs /></ProtectedRoute>} />
              <Route path="/companies" element={<ProtectedRoute><Companies /></ProtectedRoute>} />
              <Route path="/resume-builder" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
              <Route path="/career-hub" element={<ProtectedRoute><CareerHub /></ProtectedRoute>} />
              <Route path="/success-stories" element={<ProtectedRoute><SuccessStories /></ProtectedRoute>} />

              {/* Remaining Placeholders */}
              <Route path="/resources" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />
              <Route path="/ats-check" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />
              <Route path="/consultation" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />

              {/* Public Marketing/Auth Routes */}
              <Route path="/features" element={<Home />} />
              <Route path="/pricing" element={<Home />} />
              <Route path="/about" element={<Home />} />
              <Route path="/blog" element={<Home />} />
              <Route path="/sso-callback" element={<SSOCallback />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Signup />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
            </Routes>
          </OnboardingProvider>
        </ToastProvider>
      </SSOProvider>
    </BrowserRouter>
  )
}
