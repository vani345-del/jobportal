import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { setupAxiosInterceptors } from './utils/axiosInterceptors'
import ErrorBoundary from './components/ErrorBoundary'
import Login from './pages/Login'
import Signup from './pages/Signup'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import ChangePassword from './pages/ChangePassword'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/job-seeker/dashboard'
import { OnboardingProvider } from './context/OnboardingContext'
import { SSOProvider } from './context/SSOContext'
import { ToastProvider } from './context/ToastContext'
import { SubscriptionProvider } from './context/SubscriptionContext'
import OnboardingOne from './pages/onboarding/OnboardingOne'
import OnboardingTwo from './pages/onboarding/OnboardingTwo'
import OnboardingThree from './pages/onboarding/OnboardingThree'
import OnboardingFour from './pages/onboarding/OnboardingFour'
import OnboardingSuccess from './pages/onboarding/OnboardingSuccess'
import SSOCallback from './pages/SSOCallback'
import UserSync from './components/UserSync'
import RequireOnboardingGuard from './components/guards/RequireOnboardingGuard'
import OnboardingGuard from './components/guards/OnboardingGuard'
import AdminGuard from './components/guards/AdminGuard'
import ProfilePage from './pages/job-seeker/ProfilePage'
import MyVaultPage from './pages/job-seeker/MyVaultPage'
import AccountSettings from './pages/job-seeker/AccountSettings'
import PricingPage from './pages/job-seeker/pricing/PricingPage'
import BillingPage from './pages/job-seeker/billing/BillingPage'
import ReferralsPage from './pages/job-seeker/referrals/ReferralsPage'
import ReferralRequestPage from './pages/referrals/ReferralRequestPage'
import PaymentCallbackPage from './pages/job-seeker/billing/PaymentCallbackPage'
import JobPage from './pages/job-seeker/jobs/JobPage'
import JobDetailsPage from './pages/job-seeker/jobs/JobDetailsPage'
import MyJobs from './pages/job-seeker/MyJobs'
import Companies from './pages/job-seeker/companies/Companies'
import CompanyDetails from './pages/job-seeker/companies/CompanyDetails'
import AddSalary from './pages/job-seeker/companies/AddSalary'
import AddBenefits from './pages/job-seeker/companies/AddBenefits'
import SalaryCalculatorPage from './pages/job-seeker/calculator/SalaryCalculatorPage'
import CareerHub from './pages/job-seeker/CareerHub'
import AtsLandingPage from './pages/job-seeker/ats/AtsLandingPage'
import AtsAnalyzePage from './pages/job-seeker/ats/AtsAnalyzePage'
import AtsGeneratingPage from './pages/job-seeker/ats/AtsGeneratingPage'
import AtsReportPage from './pages/job-seeker/ats/AtsReportPage'
import SuccessStories from './pages/job-seeker/SuccessStories'
import ResumeBuilder from './pages/job-seeker/ResumeBuilder'
import { TemplateSelection, ResumeEditor, ResumeSuccess, ResumeDirectory } from './pages/job-seeker/resume-builder'
import { JobInputForm, OptimizationProgress, AIResumeReview, JobOptimizerSuccess } from './pages/job-seeker/resume-builder/job-optimizer'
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
import {
  JobMatchLanding,
  JobMatchAnalyzer,
  JobMatchProcessing,
  JobMatchResults,
  JobMatchHistory,
} from './pages/job-seeker/job-match'
import { AtsOptimizeProcessing, AtsOptimizeReview } from './pages/job-seeker/ats-optimize'

// Error Pages
import NotFoundPage from './pages/errors/NotFoundPage'
import ForbiddenPage from './pages/errors/ForbiddenPage'
import ServerErrorPage from './pages/errors/ServerErrorPage'
import NetworkErrorPage from './pages/errors/NetworkErrorPage'

// Resources — Author pages
import AuthorDashboard from './pages/resources/author/dashboard/AuthorDashboard'
import ContentLibrary from './pages/resources/author/posts/ContentLibrary'
import CreatePost from './pages/resources/author/posts/CreatePost'
import EditPost from './pages/resources/author/posts/EditPost'
import RankingBuilder from './pages/resources/author/ranking/RankingBuilder'
import InterviewBuilder from './pages/resources/author/interview/InterviewBuilder'
import AuthorArticlesPage from './pages/resources/author/articles/AuthorArticlesPage'
import AuthorRankingsPage from './pages/resources/author/ranking/AuthorRankingsPage'
import AuthorInterviewsPage from './pages/resources/author/interview/AuthorInterviewsPage'
import AuthorProfile from './pages/resources/author/profile/AuthorProfile'

// Admin pages
import AdminDashboard from './pages/admin/dashboard/AdminDashboard'
import UserManagement from './pages/admin/users/UserManagement'
import EventEditorPage from './pages/admin/events/EventEditorPage'
import AdminConsultantDetails from './pages/admin/users/ConsultantDetails'
import AdminServiceEnrolled from './pages/admin/users/ServiceEnrolled'
import Approvals from './pages/admin/approvals/Approvals'
import AdminReferralRequests from './pages/admin/referrals/AdminReferralRequests'
import ArticleReviewDetailPage from './pages/admin/approvals/articles/ArticleReviewDetailPage'
import Campaigns from './pages/admin/campaigns/Campaigns'
import CreateCampaign from './pages/admin/campaigns/CreateCampaign'
import CampaignDetail from './pages/admin/campaigns/CampaignDetail'
import Finance from './pages/admin/finance/Finance'
import ConsultantFinancialHistory from './pages/admin/finance/ConsultantFinancialHistory'
import AdminMeetings from './pages/admin/meetings/AdminMeetings'
import AdminSelfMarketing from './pages/admin/self-marketing/AdminSelfMarketing'
import AdminSelfMarketingAgentDetails from './pages/admin/self-marketing/AdminSelfMarketingAgentDetails'
import AdminSelfMarketingUserTracking from './pages/admin/self-marketing/AdminSelfMarketingUserTracking'
import AddService from './pages/admin/services/AddService'
import ActiveService from './pages/admin/services/ActiveService'
import AdminCareers from './pages/admin/careers/AdminCareers'
import { AdminJobApplicationsPage } from './pages/admin/careers/AdminJobApplicationsPage'
import AdminConsultationRedirect from './pages/admin/consultations/AdminConsultationRedirect'
import MasterDataIndex from './pages/admin/master-data/MasterDataIndex'
import DegreesPage from './pages/admin/master-data/degrees'
import FieldsOfStudyPage from './pages/admin/master-data/fields-of-study'
import IndustriesPage from './pages/admin/master-data/industries'
import JobRolesPage from './pages/admin/master-data/job-roles'
import SkillsPage from './pages/admin/master-data/skills'
import CountriesPage from './pages/admin/master-data/countries'
import SubscriptionManagement from './pages/admin/subscriptions/SubscriptionManagement'
import EditSubscriptionPlan from './pages/admin/subscriptions/EditSubscriptionPlan'
import JobDashboard from './pages/admin/jobs-dashboard/JobDashboard'

// Consultant pages
import ConsultantDashboard from './pages/consultant/dashboard/ConsultantDashboard'
import ConsultantGuard from './components/guards/ConsultantGuard'
import AuthorGuard from './components/guards/AuthorGuard'
import {
  ConsultantExpertise,
  ConsultantServiceDetails,
  ConsultantServiceEnrollment,
  ConsultantServiceEnrollStep,
  ConsultantServiceRequestPending,
} from './pages/consultant/expertise'
import ConsultantEarnings from './pages/consultant/dashboard/ConsultantEarnings'
import ConsultantCalendar from './pages/consultant/dashboard/ConsultantCalendar'
import ConsultantAvailabilityPage from './pages/consultant/dashboard/ConsultantAvailabilityPage'
import ConsultantScheduledDetails from './pages/consultant/dashboard/ConsultantScheduledDetails'
import ConsultantFeedback from './pages/consultant/dashboard/ConsultantFeedback'
import ConsultantSettings from './pages/consultant/settings/ConsultantSettings'
import ConsultantList from './pages/consultation/booking/consultant-list/ConsultantList'
import SessionDetails from './pages/consultation/booking/session-details/SessionDetails'
import ConsultationProfileDetails from './pages/consultation/booking/consultant-details/ConsultantDetails'
import ConsultationPaymentCallback from './pages/consultation/booking/payment-callback/ConsultationPaymentCallback'
import ConsultationSuccess from './pages/consultation/booking/booked-successfully/BookedSuccessfully'
import ConsultationFeedback from './pages/consultation/booking/review/ConsultationReview'
import ConsultationThankYou from './pages/consultation/booking/review/ThankYouFeedback'
import ConsultationServices from './pages/consultation/booking/services/ConsultationServices'
import ConsultationServiceDetail from './pages/consultation/booking/service-detail/ConsultationServiceDetail'
import ConsultationInvoiceRedirect from './pages/consultation/booking/invoice/ConsultationInvoiceRedirect'
import CancellationSuccess from './pages/consultation/booking/cancellation-success/CancellationSuccess'

// Resources — Public pages
import ArticleDetailPage from './pages/resources/public/ArticleDetailPage'
import AuthorPublicPage from './pages/resources/public/AuthorPublicPage'
import RankingListPage from './pages/resources/public/RankingListPage'
import RankingDetailPage from './pages/resources/public/RankingDetailPage'
import InterviewListPage from './pages/resources/public/InterviewListPage'
import InterviewDetailPage from './pages/resources/public/InterviewDetailPage'
import ReferralTracker from './components/ReferralTracker'
import ConsultantSignup from './pages/signup-roles/ConsultantSignup'
import ConsultantVerifyEmail from './pages/signup-roles/ConsultantVerifyEmail'
import ConsultantInfo from './pages/signup-roles/ConsultantInfo.tsx'
import PendingVerification from './pages/PendingVerification'
import RecruiterDashboard from './pages/recruiter/RecruiterDashboard'

// Self-Marketing pages
import SelfMarketingLanding from './pages/self-marketing/SelfMarketingLanding'
import SelfMarketingCheckout from './pages/self-marketing/SelfMarketingCheckout'
import SelfMarketingSuccess from './pages/self-marketing/SelfMarketingSuccess'
import SelfMarketingDashboard from './pages/self-marketing/SelfMarketingDashboard'
import SelfMarketingManagement from './pages/self-marketing/SelfMarketingManagement'

// Agent pages
import AgentGuard from './components/guards/AgentGuard'
import BlockAgentGuard from './components/guards/BlockAgentGuard'
import DelegationScopeGuard from './components/guards/DelegationScopeGuard'
import AgentManagedGuard from './components/guards/AgentManagedGuard'
import AgentLayout from './components/agent/AgentLayout'
import AgentDashboard from './pages/agent/AgentDashboard'
import AgentUserView from './pages/agent/AgentUserView'
import {
  EventBookingSuccessPage,
  EventDetailPage,
  EventPaymentCallbackPage,
} from './pages/events'
import {
  HomeLandingPage,
  AiResumeBuilderLandingPage,
  ConsultationLandingPage,
  ResourcesLandingPage,
  AtsScoreCheckerLandingPage,
  JobMatchLandingPage,
  BlogLandingPage,
  EventsLandingPage,
  ReferralLandingPage,
  ContactLandingPage,
  AboutUsLandingPage,
  PrivacyPolicyLandingPage,
  FaqQuestionsLandingPage,
  CareersLandingPage,
} from './pages/landing-pages'
import { JobApplicationPage } from './pages/careers/JobApplicationPage'
import CareersJobDetailsPage from './pages/careers/JobDetailsPage'

const SHOW_SUCCESS_STORIES = false

function ScopedProtectedRoute({
  requiredScopes,
  children,
}: {
  requiredScopes: string[]
  children: ReactNode
}) {
  return (
    <ProtectedRoute>
      <DelegationScopeGuard requiredScopes={requiredScopes}>
        {children}
      </DelegationScopeGuard>
    </ProtectedRoute>
  )
}

function RouteScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, hash])

  return null
}

function ConsultationSessionLegacyRedirect() {
  const { id } = useParams()
  const target = id ? `/consultation/session/${id}` : '/consultation'
  return <Navigate to={target} replace />
}

export default function App() {
  // Setup axios interceptors on app initialization
  useEffect(() => {
    setupAxiosInterceptors();
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <RouteScrollToTop />
        <ReferralTracker />
        <Toaster
          position="top-right"
          containerStyle={{
            top: 80, // Position below the navbar
            zIndex: 99999, // Ensure it's above everything
          }}
          toastOptions={{
            duration: 4000,
            success: {
              style: {
                background: '#10B981',
                color: '#fff',
              },
              iconTheme: {
                primary: '#fff',
                secondary: '#10B981',
              },
            },
            error: {
              style: {
                background: '#EF4444',
                color: '#fff',
              },
              iconTheme: {
                primary: '#fff',
                secondary: '#EF4444',
              },
            },
            // Warning toasts (yellow, 4s auto-dismiss)
            custom: {
              style: {
                background: '#F59E0B',
                color: '#fff',
              },
              iconTheme: {
                primary: '#fff',
                secondary: '#F59E0B',
              },
            },
          }}
        />
        <SSOProvider>
          <UserSync />
          <ToastProvider>
            <OnboardingProvider>
              <SubscriptionProvider>
              <Routes>
              {/* Dashboard & Onboarding Routes - ALL PROTECTED */}
              <Route path="/" element={<HomeLandingPage />} />
              <Route path="/dashboard" element={<ProtectedRoute><BlockAgentGuard><RequireOnboardingGuard><Dashboard /></RequireOnboardingGuard></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><BlockAgentGuard><ProfilePage /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/my-vault" element={<ProtectedRoute><BlockAgentGuard><MyVaultPage /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/account-settings" element={<ProtectedRoute><BlockAgentGuard><AccountSettings /></BlockAgentGuard></ProtectedRoute>} />

              {/* Pricing, Billing, Referrals Routes */}
              <Route path="/pricing" element={<ProtectedRoute><BlockAgentGuard><PricingPage /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/billing" element={<ProtectedRoute><BlockAgentGuard><BillingPage /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/referrals" element={<ProtectedRoute><BlockAgentGuard><ReferralsPage /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/referral-request" element={<ReferralRequestPage />} />
              <Route path="/payment-callback" element={<ProtectedRoute><BlockAgentGuard><PaymentCallbackPage /></BlockAgentGuard></ProtectedRoute>} />

              <Route path="/onboarding">
                <Route path="step-1" element={<ProtectedRoute><OnboardingGuard><OnboardingOne /></OnboardingGuard></ProtectedRoute>} />
                <Route path="step-2" element={<ProtectedRoute><OnboardingGuard><OnboardingTwo /></OnboardingGuard></ProtectedRoute>} />
                <Route path="step-3" element={<ProtectedRoute><OnboardingGuard><OnboardingThree /></OnboardingGuard></ProtectedRoute>} />
                <Route path="step-4" element={<ProtectedRoute><OnboardingGuard><OnboardingFour /></OnboardingGuard></ProtectedRoute>} />
                <Route path="success" element={<ProtectedRoute><OnboardingSuccess /></ProtectedRoute>} />
              </Route>

              {/* Feature Pages - PROTECTED */}
              <Route path="/jobs" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><JobPage /></ScopedProtectedRoute>} />
              <Route path="/jobs/:id" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><JobDetailsPage /></ScopedProtectedRoute>} />
              <Route path="/my-jobs" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><MyJobs /></ScopedProtectedRoute>} />
              <Route path="/companies" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><Companies /></ScopedProtectedRoute>} />
              <Route path="/companies/:id" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><CompanyDetails /></ScopedProtectedRoute>} />
              <Route path="/companies/:id/add-salary" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><AddSalary /></ScopedProtectedRoute>} />
              <Route path="/companies/:id/add-benefits" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><AddBenefits /></ScopedProtectedRoute>} />

              
              {/* Public tools */}
              <Route path="/salary-calculator" element={<SalaryCalculatorPage />} />
              <Route path="/career-hub" element={<ScopedProtectedRoute requiredScopes={['jobs.read']}><CareerHub /></ScopedProtectedRoute>} />

              {/* Resources — public (no auth required to browse, auth needed for like/comment) */}
              <Route path="/resources-landing" element={<BlockAgentGuard><ResourcesLandingPage /></BlockAgentGuard>} />
              <Route path="/resources" element={<Navigate to="/resources/articles" replace />} />
              <Route path="/resources/blog" element={<BlockAgentGuard><BlogLandingPage /></BlockAgentGuard>} />
              <Route path="/resources/articles" element={<BlockAgentGuard><BlogLandingPage mode="public" /></BlockAgentGuard>} />
              <Route path="/resources/articles/:slug" element={<BlockAgentGuard><ArticleDetailPage /></BlockAgentGuard>} />
              <Route path="/resources/authors/:authorId" element={<BlockAgentGuard><AuthorPublicPage /></BlockAgentGuard>} />
              <Route path="/resources/rankings" element={<BlockAgentGuard><RankingListPage /></BlockAgentGuard>} />
              <Route path="/resources/rankings/:slug" element={<BlockAgentGuard><RankingDetailPage /></BlockAgentGuard>} />
              <Route path="/resources/interviews" element={<BlockAgentGuard><InterviewListPage /></BlockAgentGuard>} />
              <Route path="/resources/interviews/:slug" element={<BlockAgentGuard><InterviewDetailPage /></BlockAgentGuard>} />

              {/* Resources — Author (protected, role_id 5) */}
              <Route path="/author/resources/dashboard" element={<ProtectedRoute><AuthorGuard><AuthorDashboard /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/posts" element={<ProtectedRoute><AuthorGuard><ContentLibrary /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/posts/new" element={<ProtectedRoute><AuthorGuard><CreatePost /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/posts/edit/:postId" element={<ProtectedRoute><AuthorGuard><EditPost /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/articles" element={<ProtectedRoute><AuthorGuard><AuthorArticlesPage /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/rankings" element={<ProtectedRoute><AuthorGuard><AuthorRankingsPage /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/rankings/new" element={<ProtectedRoute><AuthorGuard><RankingBuilder /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/rankings/edit/:postId" element={<ProtectedRoute><AuthorGuard><RankingBuilder /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/interviews" element={<ProtectedRoute><AuthorGuard><AuthorInterviewsPage /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/interviews/new" element={<ProtectedRoute><AuthorGuard><InterviewBuilder /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/interviews/edit/:postId" element={<ProtectedRoute><AuthorGuard><InterviewBuilder /></AuthorGuard></ProtectedRoute>} />
              <Route path="/author/resources/profile" element={<ProtectedRoute><AuthorGuard><AuthorProfile /></AuthorGuard></ProtectedRoute>} />
              
              {/* Admin Routes — Protected with AdminGuard */}
              <Route path="/admin/dashboard" element={<ProtectedRoute><AdminGuard><AdminDashboard /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/consultations/:id" element={<ProtectedRoute><AdminGuard><AdminConsultationRedirect /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute><AdminGuard><UserManagement /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/events/create" element={<ProtectedRoute><AdminGuard><EventEditorPage mode="create" /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/events/:id/edit" element={<ProtectedRoute><AdminGuard><EventEditorPage mode="edit" /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/users/:consultantId" element={<ProtectedRoute><AdminGuard><AdminConsultantDetails /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/users/:consultantId/services" element={<ProtectedRoute><AdminGuard><AdminServiceEnrolled /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/services/details/:id" element={<ProtectedRoute><AdminGuard><ActiveService /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/services/add" element={<ProtectedRoute><AdminGuard><AddService /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/services/edit/:id" element={<ProtectedRoute><AdminGuard><AddService /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/approvals" element={<ProtectedRoute><AdminGuard><Approvals /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/referral-requests" element={<ProtectedRoute><AdminGuard><AdminReferralRequests /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/approvals/articles/:id" element={<ProtectedRoute><AdminGuard><ArticleReviewDetailPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/self-marketing" element={<ProtectedRoute><AdminGuard><AdminSelfMarketing /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/self-marketing/agents/:agentId" element={<ProtectedRoute><AdminGuard><AdminSelfMarketingAgentDetails /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/self-marketing/agents/:agentId/users/:userId" element={<ProtectedRoute><AdminGuard><AdminSelfMarketingUserTracking /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/campaigns" element={<ProtectedRoute><AdminGuard><Campaigns /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/campaigns/create" element={<ProtectedRoute><AdminGuard><CreateCampaign /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/campaigns/:id" element={<ProtectedRoute><AdminGuard><CampaignDetail /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/finance" element={<ProtectedRoute><AdminGuard><Finance /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/finance/consultant/:userId" element={<ProtectedRoute><AdminGuard><ConsultantFinancialHistory /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/meetings" element={<ProtectedRoute><AdminGuard><AdminMeetings /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/careers" element={<ProtectedRoute><AdminGuard><AdminCareers /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/careers/:jobId/applications" element={<ProtectedRoute><AdminGuard><AdminJobApplicationsPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data" element={<ProtectedRoute><AdminGuard><MasterDataIndex /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/degrees" element={<ProtectedRoute><AdminGuard><DegreesPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/fields-of-study" element={<ProtectedRoute><AdminGuard><FieldsOfStudyPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/industries" element={<ProtectedRoute><AdminGuard><IndustriesPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/job-roles" element={<ProtectedRoute><AdminGuard><JobRolesPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/skills" element={<ProtectedRoute><AdminGuard><SkillsPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/master-data/countries" element={<ProtectedRoute><AdminGuard><CountriesPage /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/subscriptions" element={<ProtectedRoute><AdminGuard><SubscriptionManagement /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/subscriptions/edit/:id" element={<ProtectedRoute><AdminGuard><EditSubscriptionPlan /></AdminGuard></ProtectedRoute>} />
              <Route path="/admin/jobs-dashboard" element={<ProtectedRoute><AdminGuard><JobDashboard /></AdminGuard></ProtectedRoute>} />

              {/* Consultant Routes — Protected with ConsultantGuard (APPROVED role only) */}
              <Route path="/consultant/consultations" element={<ProtectedRoute><ConsultantGuard><Navigate to="/consultant/profile/calendar" replace /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/consultations/:id" element={<ProtectedRoute><ConsultantGuard><Navigate to="/consultant/profile/calendar" replace /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/dashboard" element={<ProtectedRoute><ConsultantGuard><ConsultantDashboard /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/expertise" element={<ProtectedRoute><ConsultantGuard><ConsultantExpertise /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/expertise/:id" element={<ProtectedRoute><ConsultantGuard><ConsultantServiceDetails /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/expertise/enroll" element={<ProtectedRoute><ConsultantGuard><ConsultantServiceEnrollment /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/expertise/enroll/:id" element={<ProtectedRoute><ConsultantGuard><ConsultantServiceEnrollStep /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/expertise/request-pending" element={<ProtectedRoute><ConsultantGuard><ConsultantServiceRequestPending /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/earnings" element={<ProtectedRoute><ConsultantGuard><ConsultantEarnings /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/availability" element={<ProtectedRoute><ConsultantGuard><ConsultantAvailabilityPage /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/settings" element={<ProtectedRoute><ConsultantGuard><ConsultantSettings /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/calendar" element={<ProtectedRoute><ConsultantGuard><ConsultantCalendar /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/scheduled" element={<ProtectedRoute><ConsultantGuard><ConsultantScheduledDetails /></ConsultantGuard></ProtectedRoute>} />
              <Route path="/consultant/profile/feedback" element={<ProtectedRoute><ConsultantGuard><ConsultantFeedback /></ConsultantGuard></ProtectedRoute>} />

              {/* Recruiter Routes */}
              <Route path="/recruiter/dashboard" element={<ProtectedRoute><RecruiterDashboard /></ProtectedRoute>} />

              {/* Self-Marketing Routes */}
              <Route path="/self-marketing" element={<SelfMarketingLanding />} />
              <Route path="/self-marketing/checkout" element={<ProtectedRoute><RequireOnboardingGuard><SelfMarketingCheckout /></RequireOnboardingGuard></ProtectedRoute>} />
              <Route path="/self-marketing/success" element={<ProtectedRoute><RequireOnboardingGuard><SelfMarketingSuccess /></RequireOnboardingGuard></ProtectedRoute>} />
              <Route path="/self-marketing/dashboard" element={<ProtectedRoute><RequireOnboardingGuard><SelfMarketingDashboard /></RequireOnboardingGuard></ProtectedRoute>} />
              <Route path="/self-marketing/management" element={<ProtectedRoute><RequireOnboardingGuard><SelfMarketingManagement /></RequireOnboardingGuard></ProtectedRoute>} />

              {/* Agent Routes — protected with AgentGuard */}
              <Route path="/agent" element={<ProtectedRoute><AgentGuard><AgentLayout /></AgentGuard></ProtectedRoute>}>
                <Route path="dashboard" element={<AgentDashboard />} />
                <Route path="users/:userId" element={<AgentUserView />} />
              </Route>

              {SHOW_SUCCESS_STORIES && <Route path="/success-stories" element={<ProtectedRoute><SuccessStories /></ProtectedRoute>} />}
              
              <Route path="/resume-builder" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><ResumeBuilder /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/ai-resume-builder" element={<AiResumeBuilderLandingPage />} />
              
              <Route path="/resume-builder/templates" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><TemplateSelection /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/resume-builder/editor/:id" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><ResumeEditor /></ScopedProtectedRoute>} />
              <Route path="/resume-builder/success/:id" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><ResumeSuccess /></ScopedProtectedRoute>} />
              <Route path="/resume-builder/directory" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><ResumeDirectory /></ScopedProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/input" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><JobInputForm /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/select-template" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><TemplateSelection /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/progress" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><OptimizationProgress /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/review" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><AIResumeReview /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/resume-builder/job-optimizer/success/:id" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><JobOptimizerSuccess /></ScopedProtectedRoute>} />
              <Route path="/ats-check" element={<ScopedProtectedRoute requiredScopes={['ats.read']}><AgentManagedGuard><AtsLandingPage /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/ats-score-checker" element={<AgentManagedGuard><AtsScoreCheckerLandingPage /></AgentManagedGuard>} />
              <Route path="/ats-check/analyze" element={<ScopedProtectedRoute requiredScopes={['ats.read']}><AgentManagedGuard><AtsAnalyzePage /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/ats-check/generating" element={<ScopedProtectedRoute requiredScopes={['ats.read']}><AgentManagedGuard><AtsGeneratingPage /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/ats-check/report/:resumeId" element={<ScopedProtectedRoute requiredScopes={['ats.read']}><AtsReportPage /></ScopedProtectedRoute>} />

              {/* ATS Optimize Routes — new isolated flow, does NOT touch ATS scanning or job-optimizer */}
              <Route path="/ats-optimize/processing/:resumeId" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><AtsOptimizeProcessing /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/ats-optimize/review/:optimizedResumeId" element={<ScopedProtectedRoute requiredScopes={['resume.read', 'resume.write']}><AgentManagedGuard><AtsOptimizeReview /></AgentManagedGuard></ScopedProtectedRoute>} />
              {/* Consultation Browse Pages - PUBLIC (no login required to view) */}
              <Route path="/consultations" element={<Navigate to="/consultation" replace />} />
              <Route path="/consultation" element={<BlockAgentGuard><ConsultantList /></BlockAgentGuard>} />
              <Route path="/consultation-booking" element={<BlockAgentGuard><ConsultantList /></BlockAgentGuard>} />
              <Route path="/consultation/home" element={<BlockAgentGuard><ConsultantList /></BlockAgentGuard>} />
              <Route path="/consultation/services" element={<BlockAgentGuard><ConsultationServices /></BlockAgentGuard>} />
              <Route path="/consultation/service/:id" element={<BlockAgentGuard><ConsultationServiceDetail /></BlockAgentGuard>} />
              <Route path="/consultation/profile/:id" element={<BlockAgentGuard><ConsultationProfileDetails /></BlockAgentGuard>} />
              
              {/* Consultation Booking & Payment Pages - PROTECTED (login required) */}
              <Route path="/consultations/:id" element={<ProtectedRoute><BlockAgentGuard><ConsultationSessionLegacyRedirect /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/payment-success" element={<ProtectedRoute><BlockAgentGuard><ConsultationPaymentCallback /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/success" element={<ProtectedRoute><BlockAgentGuard><ConsultationSuccess /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/feedback/:id" element={<ProtectedRoute><BlockAgentGuard><ConsultationFeedback /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/thank-you" element={<ProtectedRoute><BlockAgentGuard><ConsultationThankYou /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/session/:id" element={<ProtectedRoute><BlockAgentGuard><SessionDetails /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/session/:id/cancelled" element={<ProtectedRoute><BlockAgentGuard><CancellationSuccess /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/session/:id/invoice" element={<ProtectedRoute><BlockAgentGuard><ConsultationInvoiceRedirect /></BlockAgentGuard></ProtectedRoute>} />

              <Route path="/events/my" element={<ProtectedRoute><EventsLandingPage mode="my" /></ProtectedRoute>} />
              <Route path="/events/payment-callback" element={<ProtectedRoute><EventPaymentCallbackPage /></ProtectedRoute>} />
              <Route path="/events/success" element={<ProtectedRoute><EventBookingSuccessPage /></ProtectedRoute>} />

              {/* Legacy consultation URLs kept as aliases to avoid broken links */}
              <Route path="/consultation/:id" element={<BlockAgentGuard><ConsultationProfileDetails /></BlockAgentGuard>} />
              <Route path="/consultation/booked-successfully" element={<ProtectedRoute><BlockAgentGuard><ConsultationSuccess /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/review/:id" element={<ProtectedRoute><BlockAgentGuard><ConsultationFeedback /></BlockAgentGuard></ProtectedRoute>} />
              <Route path="/consultation/review/success" element={<ProtectedRoute><BlockAgentGuard><ConsultationThankYou /></BlockAgentGuard></ProtectedRoute>} />

              {/* Cover Letter Routes */}
              <Route path="/cover-letters" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><AgentManagedGuard><AIGeneratedCoverLetter /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/cover-letters/list" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><MyCoverLetters /></ScopedProtectedRoute>} />
              <Route path="/cover-letters/templates" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><AgentManagedGuard><CoverLetterTemplateSelection /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/cover-letters/resumes" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><AgentManagedGuard><ResumeSelection /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/cover-letters/job-details" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><AgentManagedGuard><JobDetailsForm /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/cover-letters/generating" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><AgentManagedGuard><GenerationProgress /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/cover-letters/editor/:id" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><CoverLetterEditor /></ScopedProtectedRoute>} />
              <Route path="/cover-letters/success/:id" element={<ScopedProtectedRoute requiredScopes={['coverletter.read', 'coverletter.write']}><CoverLetterSuccess /></ScopedProtectedRoute>} />

              {/* Job Match Routes */}
              <Route path="/ai-job-match" element={<JobMatchLandingPage />} />
              <Route path="/job-match" element={<Navigate to="/ai-job-match" replace />} />
              <Route path="/jobmatch" element={<ScopedProtectedRoute requiredScopes={['job-match.read', 'job-match.write']}><AgentManagedGuard><JobMatchLanding /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/job-match/home" element={<Navigate to="/jobmatch" replace />} />
              <Route path="/job-match/analyze" element={<ScopedProtectedRoute requiredScopes={['job-match.read', 'job-match.write']}><AgentManagedGuard><JobMatchAnalyzer /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/job-match/processing" element={<ScopedProtectedRoute requiredScopes={['job-match.read', 'job-match.write']}><AgentManagedGuard><JobMatchProcessing /></AgentManagedGuard></ScopedProtectedRoute>} />
              <Route path="/job-match/results/:id" element={<ScopedProtectedRoute requiredScopes={['job-match.read', 'job-match.write']}><JobMatchResults /></ScopedProtectedRoute>} />
              <Route path="/job-match/history" element={<ScopedProtectedRoute requiredScopes={['job-match.read', 'job-match.write']}><JobMatchHistory /></ScopedProtectedRoute>} />

              {/* Public Marketing/Auth Routes */}
              <Route path="/features" element={<HomeLandingPage />} />
              <Route path="/about-us" element={<AboutUsLandingPage />} />
              <Route path="/about" element={<Navigate to="/about-us" replace />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyLandingPage />} />
              <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
              <Route path="/faq-questions" element={<FaqQuestionsLandingPage />} />
              <Route path="/faq" element={<Navigate to="/faq-questions" replace />} />
              <Route path="/careers" element={<CareersLandingPage />} />
              <Route path="/careers/:jobId/apply" element={<JobApplicationPage />} />
              <Route path="/careers/:jobId" element={<CareersJobDetailsPage />} />
              <Route path="/career" element={<Navigate to="/careers" replace />} />
              <Route path="/contact" element={<ContactLandingPage />} />
              <Route path="/events" element={<EventsLandingPage mode="discover" />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/events-landing" element={<EventsLandingPage />} />
              <Route path="/evenst" element={<Navigate to="/events" replace />} />
              <Route path="/referral" element={<ReferralLandingPage />} />
              <Route path="/refferal" element={<ReferralLandingPage />} />
              <Route path="/referrals-landing" element={<ReferralLandingPage />} />
              <Route path="/consultation-landing" element={<ConsultationLandingPage />} />
              <Route path="/blog" element={<BlogLandingPage />} />
              <Route path="/sso-callback" element={<SSOCallback />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Signup />} />
              <Route path="/profile/register" element={<ConsultantSignup />} />
              <Route path="/profile/register/verify" element={<ConsultantVerifyEmail />} />
              <Route path="/profile/info" element={<ConsultantInfo />} />
              <Route path="/pending-verification" element={<ProtectedRoute><PendingVerification /></ProtectedRoute>} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />

              {/* Error Pages - No authentication required */}
              <Route path="/error/404" element={<NotFoundPage />} />
              <Route path="/error/403" element={<ForbiddenPage />} />
              <Route path="/error/500" element={<ServerErrorPage />} />
              <Route path="/error/407" element={<NetworkErrorPage />} />
            </Routes>
            </SubscriptionProvider>
          </OnboardingProvider>
        </ToastProvider>

      </SSOProvider>
    </BrowserRouter>
    </ErrorBoundary>
  )
}

