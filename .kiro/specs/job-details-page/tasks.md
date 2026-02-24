# Implementation Plan: Job Details Page

## Overview

This implementation plan breaks down the Job Details Page feature into discrete, sequential coding tasks. The feature adds comprehensive job viewing capabilities to the Career Panda application, including detailed job information display, similar jobs recommendations, cover letter generation integration, and bookmark functionality.

The implementation follows a bottom-up approach: backend API endpoints first, then Redux state management, followed by React components, and finally integration and testing. Each task builds on previous work to ensure no orphaned code.

## Tasks

- [x] 1. Set up backend database entity and migration for job reports
  - Create JobReport entity at `backend/src/schedulingjobs/jobs/entities/job-report.entity.ts`
  - Define TypeORM entity with fields: id, job_id, user_id, reason, details, created_at, status
  - Create database migration for api.job_reports table with indexes
  - Register entity in jobs.module.ts
  - _Requirements: 10.4_

- [ ] 2. Implement backend API endpoints for job details
  - [x] 2.1 Implement GET /api/jobs/:id endpoint
    - Add getJobById method in jobs.controller.ts
    - Implement service method to query raw_jobs with company relation
    - Add input validation for job ID parameter
    - Handle 404 for non-existent jobs and 400 for invalid IDs
    - Return complete job data with all required fields
    - _Requirements: 2.2, 2.3, 2.4, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_
  
  - [ ]* 2.2 Write property test for API response completeness
    - **Property 7: API Response Completeness**
    - **Validates: Requirements 2.3, 2.4, 15.3, 15.4**
  
  - [ ]* 2.3 Write unit tests for GET /api/jobs/:id endpoint
    - Test successful job retrieval with valid ID
    - Test 404 response for non-existent job
    - Test 400 response for invalid ID format
    - Test database error handling
    - _Requirements: 2.5, 15.5, 15.6_

- [ ] 3. Implement similar jobs API endpoint
  - [x] 3.1 Implement GET /api/jobs/:id/similar endpoint
    - Add getSimilarJobs method in jobs.controller.ts
    - Implement service method with query builder for matching criteria
    - Support query parameters: limit (default 6, max 20) and criteria
    - Match jobs by title (ILIKE), skills (array overlap), or company ID
    - Exclude source job from results
    - Order by relevance and created_on date
    - _Requirements: 11.2, 11.3, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_
  
  - [ ]* 3.2 Write property test for similar jobs matching criteria
    - **Property 34: Similar Jobs Matching Criteria**
    - **Validates: Requirements 11.3, 16.3**
  
  - [ ]* 3.3 Write property test for similar jobs exclusion
    - **Property 36: Similar Jobs Exclusion**
    - **Validates: Requirements 11.5, 16.6**
  
  - [ ]* 3.4 Write unit tests for similar jobs endpoint
    - Test similar jobs by title match
    - Test similar jobs by skills overlap (minimum 3)
    - Test similar jobs by company match
    - Test limit parameter enforcement
    - Test empty results handling
    - _Requirements: 11.4, 11.6, 16.2, 16.7_

- [ ] 4. Implement job report API endpoint
  - [x] 4.1 Implement POST /api/jobs/:id/report endpoint
    - Add reportJob method in jobs.controller.ts
    - Create ReportJobDto with validation
    - Implement service method to insert report record
    - Support reasons: spam, fraudulent, unavailable, repost
    - Return success confirmation
    - _Requirements: 10.2, 10.4, 10.5_
  
  - [ ]* 4.2 Write unit tests for report endpoint
    - Test successful report submission
    - Test validation of reason field
    - Test optional details field
    - Test error handling
    - _Requirements: 10.4_

- [ ] 5. Implement recommended jobs API endpoint
  - [x] 5.1 Implement GET /api/jobs/recommended endpoint
    - Add getRecommendedJobs method in jobs.controller.ts
    - Implement service method to fetch recent/trending jobs
    - Support limit parameter (default 5)
    - Return jobs with complete data including company
    - _Requirements: 12.2, 12.3_
  
  - [ ]* 5.2 Write unit tests for recommended jobs endpoint
    - Test limit parameter
    - Test response structure
    - Test empty results handling
    - _Requirements: 12.2_

- [ ] 6. Checkpoint - Ensure backend tests pass
  - Run all backend unit tests and property tests
  - Verify API endpoints return correct responses
  - Test database queries with sample data
  - Ask the user if questions arise

- [ ] 7. Extend Redux jobs slice with new state and thunks
  - [x] 7.1 Add new state properties to JobsState interface
    - Add selectedJob: RawJob | null
    - Add similarJobs: RawJob[]
    - Add recommendedJobs: RawJob[]
    - Add selectedJobStatus: 'idle' | 'loading' | 'succeeded' | 'failed'
    - Add similarJobsStatus: 'idle' | 'loading' | 'succeeded' | 'failed'
    - _Requirements: 17.1, 17.2, 17.3, 17.4_
  
  - [x] 7.2 Implement fetchJobById async thunk
    - Create async thunk that calls GET /api/jobs/:id
    - Handle network errors with user-friendly messages
    - Handle 404 errors with "Job not found" message
    - Return job data on success or reject with error message
    - _Requirements: 2.1, 2.2, 2.7_
  
  - [x] 7.3 Implement fetchSimilarJobs async thunk
    - Create async thunk that calls GET /api/jobs/:id/similar
    - Accept jobId and optional limit parameter
    - Return array of similar jobs on success
    - _Requirements: 11.2_
  
  - [x] 7.4 Implement fetchRecommendedJobs async thunk
    - Create async thunk that calls GET /api/jobs/recommended
    - Accept optional limit parameter (default 5)
    - Return array of recommended jobs
    - _Requirements: 12.2_
  
  - [x] 7.5 Implement reportJob async thunk
    - Create async thunk that calls POST /api/jobs/:id/report
    - Accept jobId, reason, and optional details
    - Return success confirmation
    - _Requirements: 10.4_
  
  - [x] 7.6 Add reducers for new thunks
    - Add extraReducers cases for fetchJobById (pending, fulfilled, rejected)
    - Add extraReducers cases for fetchSimilarJobs (pending, fulfilled, rejected)
    - Add extraReducers cases for fetchRecommendedJobs (fulfilled)
    - Update selectedJobStatus and similarJobsStatus appropriately
    - Update selectedJob and similarJobs state on success
    - _Requirements: 17.5, 17.6, 17.7_
  
  - [x] 7.7 Add clearSelectedJob and clearSimilarJobs actions
    - Create clearSelectedJob reducer to reset selectedJob to null
    - Create clearSimilarJobs reducer to reset similarJobs to empty array
    - Reset status to 'idle' when clearing
    - _Requirements: 17.8_
  
  - [x] 7.8 Add selectors for new state properties
    - Create selectSelectedJob selector
    - Create selectSimilarJobs selector
    - Create selectRecommendedJobs selector
    - Create selectJobDetailsLoading selector
    - Create selectSimilarJobsLoading selector
    - _Requirements: 17.3, 17.4_
  
  - [ ]* 7.9 Write property test for Redux state machine
    - **Property 49: Redux State Machine**
    - **Validates: Requirements 17.5, 17.6, 17.7**
  
  - [ ]* 7.10 Write unit tests for Redux slice
    - Test fetchJobById pending updates status to loading
    - Test fetchJobById fulfilled updates selectedJob and status
    - Test fetchJobById rejected updates error and status
    - Test fetchSimilarJobs state updates
    - Test clearSelectedJob action
    - _Requirements: 17.3, 17.5, 17.6, 17.7, 17.8_

- [ ] 8. Create shared components for job details
  - [x] 8.1 Create JobMatchKeywords component
    - Create component at `frontend/src/components/job-seeker/jobs/JobMatchKeywords.tsx`
    - Accept skills array and maxDisplay prop (default 15)
    - Render skills as rounded tag components with blue theme
    - Hide section if skills array is empty
    - Use responsive wrapping for tags
    - _Requirements: 5.1, 5.2, 5.3, 5.5_
  
  - [ ]* 8.2 Write property test for keywords truncation
    - **Property 22: Keywords Truncation**
    - **Validates: Requirements 5.3**
  
  - [ ]* 8.3 Write unit tests for JobMatchKeywords
    - Test rendering with 10 skills
    - Test truncation at 15 skills
    - Test empty skills array hides section
    - Test tag styling and wrapping
    - _Requirements: 5.2, 5.3, 5.5_

- [ ] 9. Create JobDetailsHeader component
  - [x] 9.1 Implement JobDetailsHeader component
    - Create component at `frontend/src/components/job-seeker/jobs/JobDetailsHeader.tsx`
    - Accept job, onApply, onCoverLetter, onBookmark, isBookmarked props
    - Display company logo (80x80px) with fallback to initial
    - Display job title as h1 heading
    - Display company name as clickable link
    - Display location badge with icon
    - Display posting date in relative time format
    - Render Apply Now button (green background, opens job_link in new tab)
    - Render Cover Letter button (green border)
    - Render Bookmark button with filled/unfilled state
    - Disable Apply button if job_link is null
    - Use responsive layout (stacked on mobile, side-by-side on desktop)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 23.1_
  
  - [ ]* 9.2 Write property tests for header display
    - **Property 13: Company Logo Fallback**
    - **Property 17: Relative Time Formatting**
    - **Property 19: Apply Button Disabled State**
    - **Validates: Requirements 3.6, 3.5, 4.7**
  
  - [ ]* 9.3 Write unit tests for JobDetailsHeader
    - Test company logo display with valid URL
    - Test company logo fallback with null URL
    - Test Apply Now button opens job_link in new tab
    - Test Apply Now button disabled when job_link is null
    - Test Cover Letter button click handler
    - Test Bookmark button toggle states
    - Test responsive layout changes
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.2, 4.7_

- [ ] 10. Create JobDetailsContent component
  - [x] 10.1 Implement JobDetailsContent component
    - Create component at `frontend/src/components/job-seeker/jobs/JobDetailsContent.tsx`
    - Accept job prop
    - Render Job Description section with full text
    - Implement "Read More" expansion for descriptions > 1000 chars
    - Render Key Responsibilities section as bullet list (max 10 items)
    - Render Skills Required section using tag components
    - Render Additional Details section in grid layout (2x2 on desktop, stacked on mobile)
    - Display experience, education, industry, and salary with icons
    - Format salary as "$XXk - $YYk" or "Not disclosed"
    - Preserve paragraph breaks in description
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_
  
  - [ ]* 10.2 Write property tests for content display
    - **Property 25: Job Description Display**
    - **Property 27: Description Truncation**
    - **Property 31: Salary Formatting**
    - **Property 32: Salary Fallback**
    - **Validates: Requirements 6.1, 6.4, 9.5, 9.6**
  
  - [ ]* 10.3 Write unit tests for JobDetailsContent
    - Test job description rendering
    - Test "Read More" button appears for long descriptions
    - Test description expansion on button click
    - Test responsibilities parsing and display
    - Test skills rendering without truncation
    - Test additional details grid layout
    - Test salary formatting with valid values
    - Test salary fallback with null values
    - _Requirements: 6.1, 6.4, 6.5, 7.3, 8.2, 8.4, 8.5, 9.5, 9.6_

- [ ] 11. Create SimilarJobsSection component
  - [x] 11.1 Implement SimilarJobsSection component
    - Create component at `frontend/src/components/job-seeker/jobs/SimilarJobsSection.tsx`
    - Accept jobs, loading, currentJobId props
    - Render grid layout (3 columns desktop, 2 tablet, 1 mobile)
    - Use existing JobCard component for each similar job
    - Display loading skeleton while fetching
    - Display "No similar jobs found" when jobs array is empty
    - Exclude current job from display
    - Handle click navigation to similar job details
    - _Requirements: 11.1, 11.4, 11.5, 11.6_
  
  - [ ]* 11.2 Write property test for similar jobs display
    - **Property 35: Similar Jobs Limit**
    - **Validates: Requirements 11.4**
  
  - [ ]* 11.3 Write unit tests for SimilarJobsSection
    - Test grid layout rendering
    - Test JobCard component usage
    - Test loading skeleton display
    - Test empty state message
    - Test current job exclusion
    - Test navigation on card click
    - _Requirements: 11.4, 11.5, 11.6_

- [ ] 12. Create FreshCareerPicksWidget component
  - [x] 12.1 Implement FreshCareerPicksWidget component
    - Create component at `frontend/src/components/job-seeker/jobs/FreshCareerPicksWidget.tsx`
    - Accept jobs and onJobClick props
    - Render compact card design for each job (max 5)
    - Display job title, company name, location, and salary
    - Handle click to navigate to job details
    - Hide component on viewports < 1024px using Tailwind responsive classes
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_
  
  - [ ]* 12.2 Write property test for sidebar visibility
    - **Property 42: Sidebar Responsive Hiding**
    - **Validates: Requirements 12.5, 13.3**
  
  - [ ]* 12.3 Write unit tests for FreshCareerPicksWidget
    - Test rendering 5 recommended jobs
    - Test compact card display with all fields
    - Test click navigation
    - Test responsive hiding on mobile
    - _Requirements: 12.2, 12.3, 12.4, 12.5_

- [ ] 13. Create ReportRepostModal component
  - [x] 13.1 Implement ReportRepostModal component
    - Create component at `frontend/src/components/job-seeker/jobs/ReportRepostModal.tsx`
    - Accept isOpen, onClose, jobId, jobTitle props
    - Render modal with reporting options (spam, fraudulent, unavailable, repost)
    - Implement form with radio buttons for reason selection
    - Add optional details textarea
    - Handle form submission by dispatching reportJob thunk
    - Display confirmation message on success
    - Close modal on success or cancel
    - Use Framer Motion for modal animations
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  
  - [ ]* 13.2 Write unit tests for ReportRepostModal
    - Test modal open/close behavior
    - Test form submission with each reason type
    - Test confirmation message display
    - Test cancel button closes modal
    - _Requirements: 10.2, 10.4, 10.5_

- [ ] 14. Create JobDetailsLoadingSkeleton component
  - [x] 14.1 Implement loading skeleton component
    - Create component at `frontend/src/components/job-seeker/jobs/JobDetailsLoadingSkeleton.tsx`
    - Match layout structure of complete JobDetailsPage
    - Use animated skeleton placeholders for all sections
    - Include header, keywords, content, and similar jobs skeletons
    - Use Framer Motion for pulsing animation
    - _Requirements: 14.1, 14.2_
  
  - [ ]* 14.2 Write unit tests for loading skeleton
    - Test skeleton structure matches page layout
    - Test animation rendering
    - _Requirements: 14.1, 14.2_

- [ ] 15. Checkpoint - Ensure component tests pass
  - Run all component unit tests and property tests
  - Verify components render correctly with sample data
  - Test responsive behavior at different breakpoints
  - Ask the user if questions arise

- [ ] 16. Implement main JobDetailsPage component
  - [x] 16.1 Create JobDetailsPage component
    - Create component at `frontend/src/pages/job-seeker/jobs/JobDetailsPage.tsx`
    - Extract job ID from URL params using useParams
    - Validate job ID (numeric, positive) and redirect if invalid
    - Dispatch fetchJobById on mount and when ID changes
    - Dispatch fetchSimilarJobs after selectedJob loads
    - Dispatch fetchRecommendedJobs on mount
    - Use selectors to access selectedJob, similarJobs, recommendedJobs, and loading states
    - Render JobDetailsLoadingSkeleton while loading
    - Render error display with retry button on failure
    - Render main content with all child components when loaded
    - Implement two-column layout (8/12 content, 4/12 sidebar) on desktop
    - Stack layout on mobile/tablet
    - Handle Apply Now button click (open job_link in new tab)
    - Handle Cover Letter button click (open cover letter generator)
    - Handle Bookmark button click (dispatch bookmark action)
    - Track bookmark state from Redux or localStorage
    - Use Framer Motion for page transitions
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 4.2, 4.4, 11.2, 12.6, 13.1, 13.2, 14.1, 14.3, 14.4, 14.5_
  
  - [ ]* 16.2 Write property tests for JobDetailsPage
    - **Property 2: URL Parameter Extraction**
    - **Property 3: Invalid Job ID Handling**
    - **Property 5: Fetch on Mount**
    - **Property 12: Loading State Display**
    - **Validates: Requirements 1.2, 1.4, 1.3, 1.5**
  
  - [ ]* 16.3 Write unit tests for JobDetailsPage
    - Test job ID extraction from URL params
    - Test redirect on invalid job ID
    - Test fetchJobById dispatch on mount
    - Test loading skeleton display
    - Test error display with retry button
    - Test retry button dispatches fetchJobById again
    - Test main content rendering with valid job
    - Test responsive layout changes
    - Test Apply Now button behavior
    - Test Cover Letter button behavior
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 14.3, 14.4, 14.5_

- [ ] 17. Update JobCard component for navigation
  - [x] 17.1 Add click navigation to JobCard component
    - Modify `frontend/src/components/job-seeker/jobs/JobCard.tsx`
    - Add onClick handler that navigates to `/job-seeker/jobs/${job.id}`
    - Add cursor-pointer class for visual feedback
    - Add keyboard accessibility (onKeyPress for Enter/Space)
    - Add role="button" and tabIndex={0} for accessibility
    - _Requirements: 1.1_
  
  - [ ]* 17.2 Write property test for job card navigation
    - **Property 1: Job Card Navigation**
    - **Validates: Requirements 1.1**
  
  - [ ]* 17.3 Write unit tests for JobCard navigation
    - Test click navigates to correct URL
    - Test keyboard navigation (Enter key)
    - Test keyboard navigation (Space key)
    - _Requirements: 1.1_

- [ ] 18. Configure routing for job details page
  - [x] 18.1 Add route to App.tsx
    - Modify `frontend/src/App.tsx`
    - Import JobDetailsPage with React.lazy for code splitting
    - Add route path="/job-seeker/jobs/:id" under job-seeker protected route group
    - Wrap in Suspense with loading fallback
    - Verify existing routes are not affected
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6_
  
  - [ ]* 18.2 Write property test for route preservation
    - **Property 4: Route Preservation**
    - **Validates: Requirements 19.4**
  
  - [ ]* 18.3 Write integration tests for routing
    - Test navigation to /job-seeker/jobs/:id renders JobDetailsPage
    - Test lazy loading with Suspense fallback
    - Test existing routes still work
    - _Requirements: 19.1, 19.2, 19.4, 19.5, 19.6_

- [ ] 19. Implement accessibility features
  - [ ] 19.1 Add semantic HTML and ARIA labels
    - Ensure JobDetailsPage uses semantic elements (main, header, section, article)
    - Add aria-labelledby to sections referencing heading IDs
    - Add aria-label to icon-only buttons
    - Add aria-hidden="true" to decorative icons
    - Add aria-busy="true" to loading states
    - Add aria-live="polite" region for dynamic content updates
    - _Requirements: 20.1, 20.2, 20.5, 20.7_
  
  - [ ] 19.2 Implement keyboard navigation and focus management
    - Ensure all interactive elements are keyboard accessible
    - Add custom focus ring styles with visible focus indicators
    - Implement focus trap in ReportRepostModal
    - Return focus to trigger button when modal closes
    - Support Escape key to close modal
    - _Requirements: 20.3, 20.4_
  
  - [ ] 19.3 Verify color contrast ratios
    - Audit all text colors against backgrounds
    - Ensure minimum 4.5:1 contrast ratio for normal text
    - Ensure minimum 3:1 contrast ratio for large text
    - Update colors if needed to meet WCAG AA standards
    - _Requirements: 20.6_
  
  - [ ]* 19.4 Write property tests for accessibility
    - **Property 52: Semantic HTML Structure**
    - **Property 53: Image Alt Text**
    - **Property 54: Keyboard Accessibility**
    - **Property 55: Icon Button ARIA Labels**
    - **Validates: Requirements 20.1, 20.2, 20.3, 20.5**
  
  - [ ]* 19.5 Write unit tests for accessibility features
    - Test semantic HTML elements present
    - Test all images have alt text
    - Test all interactive elements are keyboard accessible
    - Test icon buttons have aria-labels
    - Test modal focus management
    - Test aria-live announcements
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.7_

- [ ] 20. Implement bookmark functionality
  - [ ] 20.1 Add bookmark state management
    - Add bookmarkedJobs array to Redux state or use localStorage
    - Create toggleBookmark action/thunk
    - Implement bookmark persistence across sessions
    - _Requirements: 23.2, 23.4, 23.6_
  
  - [ ] 20.2 Integrate bookmark functionality in JobDetailsPage
    - Connect bookmark button to toggleBookmark action
    - Update button visual state based on bookmark status
    - Display toast notification on bookmark/unbookmark
    - _Requirements: 23.1, 23.3, 23.5_
  
  - [ ]* 20.3 Write property tests for bookmark functionality
    - **Property 57: Bookmark Action**
    - **Property 58: Bookmark Visual State**
    - **Property 59: Unbookmark Action**
    - **Property 61: Bookmark Persistence**
    - **Validates: Requirements 23.2, 23.3, 23.4, 23.6**
  
  - [ ]* 20.4 Write unit tests for bookmark functionality
    - Test bookmark button click saves job
    - Test bookmark button shows filled state when bookmarked
    - Test unbookmark button click removes job
    - Test toast notification displays
    - Test bookmark persistence after refresh
    - _Requirements: 23.2, 23.3, 23.4, 23.5, 23.6_

- [ ] 21. Implement analytics tracking
  - [ ] 21.1 Add analytics event tracking
    - Create analytics utility or use existing analytics service
    - Track page view event on JobDetailsPage mount
    - Track Apply Now button clicks
    - Track Cover Letter button clicks
    - Track Similar Job clicks
    - Track Report submission events
    - Track time spent on page (on unmount)
    - Include user ID, job ID, timestamp, and action type in events
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7_
  
  - [ ]* 21.2 Write property tests for analytics
    - **Property 62: Page View Tracking**
    - **Property 63: Action Event Tracking**
    - **Property 64: Analytics Event Structure**
    - **Validates: Requirements 24.1, 24.2, 24.3, 24.4, 24.5, 24.7**
  
  - [ ]* 21.3 Write unit tests for analytics tracking
    - Test page view event fires on mount
    - Test Apply Now click event
    - Test Cover Letter click event
    - Test Similar Job click event
    - Test Report submission event
    - Test event structure includes required fields
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.7_

- [ ] 22. Implement performance optimizations
  - [ ] 22.1 Add memoization and code splitting
    - Wrap child components with React.memo where appropriate
    - Use useMemo for expensive computations (salary formatting, date formatting)
    - Use useCallback for event handlers passed to child components
    - Verify lazy loading of JobDetailsPage and ReportRepostModal
    - _Requirements: 21.2, 21.3_
  
  - [ ] 22.2 Implement image optimization and caching
    - Add loading="lazy" to images below the fold
    - Add decoding="async" to all images
    - Implement Redux state caching to avoid refetching on navigation back
    - Prefetch similar jobs while main content renders
    - _Requirements: 21.4, 21.5, 21.6_
  
  - [ ]* 22.3 Write performance tests
    - Test First Contentful Paint < 1.5s (simulated 3G)
    - Test component re-render counts with React DevTools Profiler
    - Test Redux state caching prevents duplicate API calls
    - _Requirements: 21.1, 21.2, 21.5_

- [ ] 23. Checkpoint - Ensure all feature tests pass
  - Run all unit tests (frontend and backend)
  - Run all property-based tests
  - Verify test coverage meets 80% threshold
  - Test feature manually in development environment
  - Ask the user if questions arise

- [ ] 24. Write integration tests for complete user flows
  - [ ] 24.1 Write integration test for job viewing flow
    - Test navigation from jobs list to job details
    - Test job data loads and displays correctly
    - Test similar jobs section loads
    - Test sidebar recommendations load
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 11.2, 12.2_
  
  - [ ] 24.2 Write integration test for job application flow
    - Test Apply Now button opens job link in new tab
    - Test Cover Letter button opens cover letter generator
    - Test analytics events fire correctly
    - _Requirements: 4.2, 4.4, 24.2, 24.3_
  
  - [ ] 24.3 Write integration test for bookmark flow
    - Test bookmark button saves job
    - Test bookmark persists across page refresh
    - Test unbookmark removes job
    - _Requirements: 23.2, 23.4, 23.6_
  
  - [ ] 24.4 Write integration test for report flow
    - Test Report/Repost button opens modal
    - Test report submission succeeds
    - Test confirmation message displays
    - _Requirements: 10.2, 10.4, 10.5_

- [ ] 25. Write end-to-end tests for critical paths
  - [ ]* 25.1 Write E2E test for complete job viewing journey
    - Test user navigates from jobs list to job details
    - Test all sections render correctly
    - Test responsive behavior on mobile and desktop
    - Test navigation to similar job
    - _Requirements: 1.1, 13.1, 13.2, 13.3_
  
  - [ ]* 25.2 Write E2E test for job application journey
    - Test user views job details
    - Test user clicks Apply Now
    - Test new tab opens with job link
    - _Requirements: 4.2_

- [ ] 26. Final checkpoint and documentation
  - Run full test suite (unit, property, integration, E2E)
  - Verify all 24 requirements are met
  - Test feature in staging environment
  - Verify accessibility with screen reader
  - Check performance metrics meet targets
  - Ensure all tests pass, ask the user if questions arise

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation and provide opportunities for feedback
- Property tests validate universal correctness properties across all inputs
- Unit tests validate specific examples, edge cases, and error conditions
- Integration and E2E tests validate complete user journeys
- Implementation uses TypeScript, React 19, Redux Toolkit, Tailwind CSS, and NestJS
- All components follow existing Career Panda design system and patterns
