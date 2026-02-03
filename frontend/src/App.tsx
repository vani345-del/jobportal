import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import VerifyEmail from './pages/VerifyEmail'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import { OnboardingProvider } from './context/OnboardingContext'
import { SSOProvider } from './context/SSOContext'
import OnboardingOne from './pages/onboarding/OnboardingOne'
import OnboardingTwo from './pages/onboarding/OnboardingTwo'
import OnboardingThree from './pages/onboarding/OnboardingThree'
import OnboardingSuccess from './pages/onboarding/OnboardingSuccess'
import SSOCallback from './pages/SSOCallback'
import UserSync from './components/UserSync'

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

          {/* Protected Routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />

          {/* Placeholder routes for other links in the navbar */}
          <Route path="/features" element={<Home />} />
          <Route path="/pricing" element={<Home />} />
          <Route path="/about" element={<Home />} />
          <Route path="/blog" element={<Home />} />
          <Route path="/sso-callback" element={<SSOCallback />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Signup />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/ats-check" element={<Home />} />
          <Route path="/consultation" element={<Home />} />
        </Routes>
      </OnboardingProvider>
    </SSOProvider>
    </BrowserRouter>
  )
}
