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
import PlaceholderPage from './pages/job-seeker/PlaceholderPage'
import JobPage from './pages/job-seeker/jobs/JobPage'
import JobDetailsPage from './pages/job-seeker/jobs/JobDetailsPage'
import MyJobs from './pages/job-seeker/MyJobs'
import Companies from './pages/job-seeker/companies/Companies'
import CompanyDetails from './pages/job-seeker/companies/CompanyDetails'
import AddSalary from './pages/job-seeker/companies/AddSalary'
import AddBenefits from './pages/job-seeker/companies/AddBenefits'
import CareerHub from './pages/job-seeker/CareerHub'
import AtsLandingPage from './pages/job-seeker/ats/AtsLandingPage'
import AtsAnalyzePage from './pages/job-seeker/ats/AtsAnalyzePage'
import AtsGeneratingPage from './pages/job-seeker/ats/AtsGeneratingPage'
import AtsReportPage from './pages/job-seeker/ats/AtsReportPage'
import SuccessStories from './pages/job-seeker/SuccessStories'
import ResumeBuilder from './pages/job-seeker/ResumeBuilder'
import { TemplateSelection, ResumeEditor, ResumeSuccess, ResumeDirectory } from './pages/job-seeker/resume-builder'
import { JobInputForm, TemplateSelector, OptimizationProgress, AIResumeReview } from './pages/job-seeker/resume-builder/job-optimizer'
import {
  MyCoverLetters,
  CoverLetterTemplateSelection,
  ResumeSelection,
  JobDetailsForm,
  GenerationProgress,
  CoverLetterEditor,
  CoverLetterSuccess,
  AIGeneratedCoverLetter
} from './pages/job-seeker/cover-letters'

export default function App() {
  return (
    <BrowserRouter>
      <SSOProvider>
        <UserSync />
        <ToastProvider>
          <OnboardingProvider>
            <Routes>
              {/* Dashboard & Onboarding Routes - ALL PROTECTED */}
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

              <Route path="/onboarding">
                <Route path="step-1" element={<ProtectedRoute><OnboardingOne /></ProtectedRoute>} />
                <Route path="step-2" element={<ProtectedRoute><OnboardingTwo /></ProtectedRoute>} />
                <Route path="step-3" element={<ProtectedRoute><OnboardingThree /></ProtectedRoute>} />
                <Route path="success" element={<ProtectedRoute><OnboardingSuccess /></ProtectedRoute>} />
              </Route>

              {/* Feature Pages - PROTECTED */}
              <Route path="/jobs" element={<ProtectedRoute><JobPage /></ProtectedRoute>} />
              <Route path="/jobs/:id" element={<ProtectedRoute><JobDetailsPage /></ProtectedRoute>} />
              <Route path="/my-jobs" element={<ProtectedRoute><MyJobs /></ProtectedRoute>} />
              <Route path="/companies" element={<ProtectedRoute><Companies /></ProtectedRoute>} />
              <Route path="/companies/:id" element={<ProtectedRoute><CompanyDetails /></ProtectedRoute>} />
              <Route path="/companies/:id/add-salary" element={<ProtectedRoute><AddSalary /></ProtectedRoute>} />
              <Route path="/companies/:id/add-benefits" element={<ProtectedRoute><AddBenefits /></ProtectedRoute>} />
              <Route path="/career-hub" element={<ProtectedRoute><CareerHub /></ProtectedRoute>} />
              <Route path="/resources" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />
              <Route path="/success-stories" element={<ProtectedRoute><SuccessStories /></ProtectedRoute>} />
              <Route path="/resume-builder" element={<ProtectedRoute><ResumeBuilder /></ProtectedRoute>} />
              <Route path="/resume-builder/templates" element={<ProtectedRoute><TemplateSelection /></ProtectedRoute>} />
              <Route path="/resume-builder/editor/:id" element={<ProtectedRoute><ResumeEditor /></ProtectedRoute>} />
              <Route path="/resume-builder/success/:id" element={<ProtectedRoute><ResumeSuccess /></ProtectedRoute>} />
              <Route path="/resume-builder/directory" element={<ProtectedRoute><ResumeDirectory /></ProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/input" element={<ProtectedRoute><JobInputForm /></ProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/select-template" element={<ProtectedRoute><TemplateSelector /></ProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/progress" element={<ProtectedRoute><OptimizationProgress /></ProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/review" element={<ProtectedRoute><AIResumeReview /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />
              <Route path="/ats-check" element={<ProtectedRoute><AtsLandingPage /></ProtectedRoute>} />
              <Route path="/ats-check/analyze" element={<ProtectedRoute><AtsAnalyzePage /></ProtectedRoute>} />
              <Route path="/ats-check/generating" element={<ProtectedRoute><AtsGeneratingPage /></ProtectedRoute>} />
              <Route path="/ats-check/report/:resumeId" element={<ProtectedRoute><AtsReportPage /></ProtectedRoute>} />
              <Route path="/consultation" element={<ProtectedRoute><PlaceholderPage /></ProtectedRoute>} />

              {/* Cover Letter Routes */}
              <Route path="/cover-letters" element={<ProtectedRoute><AIGeneratedCoverLetter /></ProtectedRoute>} />
              <Route path="/cover-letters/list" element={<ProtectedRoute><MyCoverLetters /></ProtectedRoute>} />
              <Route path="/cover-letters/templates" element={<ProtectedRoute><CoverLetterTemplateSelection /></ProtectedRoute>} />
              <Route path="/cover-letters/resumes" element={<ProtectedRoute><ResumeSelection /></ProtectedRoute>} />
              <Route path="/cover-letters/job-details" element={<ProtectedRoute><JobDetailsForm /></ProtectedRoute>} />
              <Route path="/cover-letters/generating" element={<ProtectedRoute><GenerationProgress /></ProtectedRoute>} />
              <Route path="/cover-letters/editor/:id" element={<ProtectedRoute><CoverLetterEditor /></ProtectedRoute>} />
              <Route path="/cover-letters/success/:id" element={<ProtectedRoute><CoverLetterSuccess /></ProtectedRoute>} />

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
