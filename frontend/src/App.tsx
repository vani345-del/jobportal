import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import VerifyEmail from './pages/VerifyEmail'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/job-seeker/Dashboard'
import { OnboardingProvider } from './context/OnboardingContext'
import { SSOProvider } from './context/SSOContext'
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
import ResumeBuilder from './pages/job-seeker/ResumeBuilder'
import CareerHub from './pages/job-seeker/CareerHub'
import SuccessStories from './pages/job-seeker/SuccessStories'

export default function App() {
  return (
    <BrowserRouter>
      <SSOProvider>
        <UserSync />
        <OnboardingProvider>
          <Routes>
            {/* Onboarding Routes - UNPROTECTED FOR TESTING */}
            <Route path="/onboarding/step-1" element={<OnboardingOne />} />
            <Route path="/onboarding/step-2" element={<OnboardingTwo />} />
            <Route path="/onboarding/step-3" element={<OnboardingThree />} />
            <Route path="/onboarding/success" element={<OnboardingSuccess />} />

            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Signup />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/sso-callback" element={<SSOCallback />} />

            {/* Protected Job Seeker Routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            } />
            <Route path="/jobs" element={
              <ProtectedRoute>
                <JobsPage />
              </ProtectedRoute>
            } />
            <Route path="/my-jobs" element={
              <ProtectedRoute>
                <MyJobs />
              </ProtectedRoute>
            } />
            <Route path="/companies" element={
              <ProtectedRoute>
                <Companies />
              </ProtectedRoute>
            } />
            <Route path="/resume-builder" element={
              <ProtectedRoute>
                <ResumeBuilder />
              </ProtectedRoute>
            } />
            <Route path="/career-hub" element={
              <ProtectedRoute>
                <CareerHub />
              </ProtectedRoute>
            } />
            <Route path="/success-stories" element={
              <ProtectedRoute>
                <SuccessStories />
              </ProtectedRoute>
            } />

            {/* Placeholder routes for links not yet implemented */}
            <Route path="/consultation" element={<Home />} />
            <Route path="/resources" element={<Home />} />
            <Route path="/notifications" element={<Home />} />
            <Route path="/features" element={<Home />} />
            <Route path="/pricing" element={<Home />} />
            <Route path="/about" element={<Home />} />
            <Route path="/blog" element={<Home />} />
            <Route path="/ats-check" element={<Home />} />
          </Routes>
        </OnboardingProvider>
      </SSOProvider>
    </BrowserRouter>
  )
}
