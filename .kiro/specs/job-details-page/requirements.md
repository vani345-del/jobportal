# Requirements Document

## Introduction

The Job Details Page feature provides job seekers with comprehensive information about individual job postings within the Career Panda application. This feature enables users to view detailed job information, assess job match quality, generate cover letters, apply to positions, and discover similar opportunities. The page integrates with the existing React + TypeScript frontend, Redux Toolkit state management, and NestJS backend API.

## Glossary

- **Job_Details_Page**: The React component that displays comprehensive information about a single job posting
- **Jobs_API**: The NestJS backend API service that provides job data from the PostgreSQL database
- **Redux_Jobs_Slice**: The Redux Toolkit slice managing job-related state and async operations
- **Job_Card**: The existing component displaying job summary information in list views
- **Router**: React Router v6 navigation system for client-side routing
- **Similar_Jobs_Engine**: Backend service that identifies related job postings based on criteria
- **Cover_Letter_Generator**: Feature that creates personalized cover letters for job applications
- **ATS_Score**: Applicant Tracking System compatibility score indicating job match quality
- **Fresh_Career_Picks**: Recommended jobs displayed in the sidebar based on user preferences
- **Raw_Jobs_Table**: PostgreSQL database table containing job posting data
- **Company_Table**: PostgreSQL database table containing company information
- **Job_Match_Keywords**: Skills and qualifications that match between user profile and job requirements

## Requirements

### Requirement 1: Job Details Page Navigation

**User Story:** As a job seeker, I want to navigate from a job listing to its detailed page, so that I can view comprehensive information about the position.

#### Acceptance Criteria

1. WHEN a user clicks on a Job_Card, THE Router SHALL navigate to /jobs/:id where :id is the job posting identifier
2. THE Job_Details_Page SHALL extract the job identifier from the URL parameters
3. WHEN the Job_Details_Page mounts, THE Redux_Jobs_Slice SHALL dispatch a fetch action for the specific job
4. IF the job identifier is invalid or missing, THEN THE Job_Details_Page SHALL display an error message and provide navigation back to the jobs list
5. THE Job_Details_Page SHALL display a loading state while job data is being fetched

### Requirement 2: Job Details Data Fetching

**User Story:** As a job seeker, I want the system to load complete job information, so that I can make informed application decisions.

#### Acceptance Criteria

1. THE Redux_Jobs_Slice SHALL provide a fetchJobById async thunk that accepts a job identifier
2. WHEN fetchJobById is dispatched, THE Jobs_API SHALL send a GET request to /api/jobs/:id
3. THE Jobs_API SHALL return job data including all fields from Raw_Jobs_Table joined with Company_Table data
4. THE Jobs_API SHALL return job description, responsibilities, required skills, experience level, education requirements, industry, salary range, and company information
5. IF the job does not exist, THEN THE Jobs_API SHALL return a 404 status with an error message
6. THE Redux_Jobs_Slice SHALL store the fetched job in the selectedJob state property
7. WHEN the API request fails, THE Redux_Jobs_Slice SHALL update the error state with a descriptive message

### Requirement 3: Job Header Display

**User Story:** As a job seeker, I want to see key job information prominently at the top of the page, so that I can quickly understand the position.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display the company logo with dimensions of 80x80 pixels
2. THE Job_Details_Page SHALL display the job title in a prominent heading style
3. THE Job_Details_Page SHALL display the company name as a clickable link
4. THE Job_Details_Page SHALL display the location with a location badge showing city, state, and country
5. THE Job_Details_Page SHALL display the posting date in relative time format (e.g., "2d ago")
6. IF the company logo is not available, THEN THE Job_Details_Page SHALL display a placeholder with the company initial

### Requirement 4: Job Action Buttons

**User Story:** As a job seeker, I want to apply to jobs and generate cover letters, so that I can pursue opportunities efficiently.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display an "Apply Now" button in the header section
2. WHEN a user clicks "Apply Now", THE Job_Details_Page SHALL open the job_link URL in a new browser tab
3. THE Job_Details_Page SHALL display a "Cover Letter" button in the header section
4. WHEN a user clicks "Cover Letter", THE Cover_Letter_Generator SHALL open with the current job context
5. THE "Apply Now" button SHALL be styled with green background color (#059669) and white text
6. THE "Cover Letter" button SHALL be styled with green border and green text
7. IF the job_link is not available, THEN THE "Apply Now" button SHALL be disabled with visual indication

### Requirement 5: Job Match Keywords Display

**User Story:** As a job seeker, I want to see which skills and qualifications match the job, so that I can understand my fit for the position.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Job Match Keywords" section below the header
2. THE Job_Details_Page SHALL render each keyword from the skills array as a tag component
3. THE Job_Details_Page SHALL display up to 15 keywords in the section
4. THE Job_Details_Page SHALL style keyword tags with rounded corners, padding, and appropriate colors
5. IF no skills data is available, THEN THE Job_Details_Page SHALL hide the Job Match Keywords section

### Requirement 6: Job Description Display

**User Story:** As a job seeker, I want to read the complete job description, so that I can understand the role and responsibilities.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Job Description" section with the full job_description text
2. THE Job_Details_Page SHALL preserve paragraph breaks and formatting from the job_description field
3. THE Job_Details_Page SHALL render the description text with readable typography and line spacing
4. IF the job_description exceeds 1000 characters, THEN THE Job_Details_Page SHALL initially show 500 characters with a "Read More" button
5. WHEN a user clicks "Read More", THE Job_Details_Page SHALL expand to show the complete description

### Requirement 7: Key Responsibilities Display

**User Story:** As a job seeker, I want to see the main responsibilities listed clearly, so that I can evaluate if the role matches my career goals.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Key Responsibilities" section with bullet points
2. THE Job_Details_Page SHALL parse responsibilities from the job_description or responsibilities field
3. THE Job_Details_Page SHALL render each responsibility as a list item with appropriate styling
4. THE Job_Details_Page SHALL display up to 10 key responsibilities
5. IF responsibilities data is not structured, THEN THE Job_Details_Page SHALL extract bullet points from the description text

### Requirement 8: Skills Required Display

**User Story:** As a job seeker, I want to see all required skills clearly listed, so that I can assess my qualifications.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Skills Required" section below Key Responsibilities
2. THE Job_Details_Page SHALL render each skill from the skills array as a tag component
3. THE Job_Details_Page SHALL use consistent tag styling with the Job Match Keywords section
4. THE Job_Details_Page SHALL display all skills without truncation
5. IF no skills are specified, THEN THE Job_Details_Page SHALL display "No specific skills listed"

### Requirement 9: Additional Job Details Display

**User Story:** As a job seeker, I want to see experience, education, industry, and salary information, so that I can determine if I meet the requirements.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display an "Additional Details" section with a grid layout
2. THE Job_Details_Page SHALL display experience requirements from the experience_years or job_level field
3. THE Job_Details_Page SHALL display education requirements from the education_required field
4. THE Job_Details_Page SHALL display industry information from the industry field
5. THE Job_Details_Page SHALL display salary range formatted as "$XXk - $YYk" using salary_min and salary_max
6. IF salary information is not available, THEN THE Job_Details_Page SHALL display "Not disclosed"
7. THE Job_Details_Page SHALL use icon components for each detail type (briefcase, graduation cap, building, wallet)

### Requirement 10: Report and Repost Functionality

**User Story:** As a job seeker, I want to report problematic job postings or request reposts, so that I can help maintain job listing quality.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Report/Repost" button at the bottom of the job details
2. WHEN a user clicks "Report/Repost", THE Job_Details_Page SHALL open a modal with reporting options
3. THE modal SHALL provide options for "Report as spam", "Report as fraudulent", "Job no longer available", and "Request repost"
4. WHEN a user submits a report, THE Jobs_API SHALL record the report with the job identifier and reason
5. THE Job_Details_Page SHALL display a confirmation message after successful report submission

### Requirement 11: Similar Jobs Display

**User Story:** As a job seeker, I want to see similar job postings, so that I can explore related opportunities.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Similar Jobs" section below the main job details
2. WHEN the Job_Details_Page loads, THE Redux_Jobs_Slice SHALL fetch similar jobs based on the current job
3. THE Similar_Jobs_Engine SHALL identify jobs matching at least one of: same job_title, overlapping skills (minimum 3), or same company
4. THE Job_Details_Page SHALL display up to 6 similar jobs using the Job_Card component
5. THE Job_Details_Page SHALL exclude the current job from the similar jobs list
6. IF no similar jobs are found, THEN THE Job_Details_Page SHALL display "No similar jobs found"

### Requirement 12: Fresh Career Picks Sidebar

**User Story:** As a job seeker, I want to see recommended jobs in the sidebar, so that I can discover opportunities matching my preferences.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a "Fresh Career Picks" sidebar on the right side for desktop viewports
2. THE Fresh_Career_Picks SHALL display up to 5 recommended jobs based on user preferences
3. THE Job_Details_Page SHALL render each recommended job with job title, company name, location, and salary
4. WHEN a user clicks a recommended job, THE Router SHALL navigate to that job's details page
5. WHERE the viewport width is less than 1024 pixels, THE Job_Details_Page SHALL hide the sidebar
6. THE Fresh_Career_Picks SHALL refresh when the main job changes

### Requirement 13: Responsive Design Implementation

**User Story:** As a job seeker, I want the job details page to work well on all devices, so that I can browse jobs on mobile, tablet, or desktop.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL use responsive layout breakpoints at 640px, 768px, and 1024px
2. WHILE the viewport width is less than 768px, THE Job_Details_Page SHALL stack all sections vertically
3. WHILE the viewport width is less than 768px, THE Job_Details_Page SHALL hide the Fresh Career Picks sidebar
4. THE Job_Details_Page SHALL use Tailwind CSS responsive utilities for layout adjustments
5. THE Job_Details_Page SHALL ensure all interactive elements have minimum touch target size of 44x44 pixels on mobile
6. THE Job_Details_Page SHALL maintain readable text sizes across all viewport sizes

### Requirement 14: Loading and Error States

**User Story:** As a job seeker, I want clear feedback when data is loading or errors occur, so that I understand the system status.

#### Acceptance Criteria

1. WHILE job data is being fetched, THE Job_Details_Page SHALL display a loading skeleton with placeholder content
2. THE loading skeleton SHALL match the layout structure of the complete page
3. IF the job fetch fails, THEN THE Job_Details_Page SHALL display an error message with retry option
4. WHEN a user clicks retry, THE Redux_Jobs_Slice SHALL re-dispatch the fetchJobById action
5. IF the job is not found (404), THEN THE Job_Details_Page SHALL display "Job not found" with a link to return to jobs list
6. THE Job_Details_Page SHALL use Framer Motion for smooth transitions between loading, error, and loaded states

### Requirement 15: Backend API Endpoint Implementation

**User Story:** As a developer, I want a backend API endpoint for fetching individual job details, so that the frontend can retrieve complete job information.

#### Acceptance Criteria

1. THE Jobs_API SHALL implement a GET endpoint at /api/jobs/:id
2. WHEN the endpoint receives a request, THE Jobs_API SHALL query Raw_Jobs_Table joined with Company_Table
3. THE Jobs_API SHALL return a JSON response with success status, job data, and company data
4. THE Jobs_API SHALL include all fields: id, job_title, job_description, company info, location, salary, skills, job_link, experience_years, education_required, industry, job_level, job_work_mode, post_date
5. IF the job identifier does not exist, THEN THE Jobs_API SHALL return HTTP 404 with error message
6. THE Jobs_API SHALL handle database errors and return HTTP 500 with appropriate error message
7. THE Jobs_API SHALL complete the request within 200 milliseconds for 95% of requests

### Requirement 16: Similar Jobs API Endpoint

**User Story:** As a developer, I want a backend API endpoint for fetching similar jobs, so that users can discover related opportunities.

#### Acceptance Criteria

1. THE Jobs_API SHALL implement a GET endpoint at /api/jobs/:id/similar
2. THE Similar_Jobs_Engine SHALL accept optional query parameters: limit (default 6) and criteria (title, skills, company)
3. THE Similar_Jobs_Engine SHALL query jobs matching the specified criteria
4. THE Similar_Jobs_Engine SHALL rank results by relevance score calculated from matching criteria
5. THE Jobs_API SHALL return a JSON response with success status, count, and jobs array
6. THE Similar_Jobs_Engine SHALL exclude the source job from results
7. IF no similar jobs are found, THEN THE Jobs_API SHALL return an empty jobs array with success status

### Requirement 17: Redux State Management Integration

**User Story:** As a developer, I want Redux state properly managing job details, so that the application state remains consistent.

#### Acceptance Criteria

1. THE Redux_Jobs_Slice SHALL add a fetchJobById async thunk accepting jobId parameter
2. THE Redux_Jobs_Slice SHALL add a fetchSimilarJobs async thunk accepting jobId and limit parameters
3. THE Redux_Jobs_Slice SHALL update the selectedJob state property when fetchJobById succeeds
4. THE Redux_Jobs_Slice SHALL add a similarJobs array property to the state
5. THE Redux_Jobs_Slice SHALL update status to 'loading' when async thunks are pending
6. THE Redux_Jobs_Slice SHALL update status to 'succeeded' when async thunks fulfill
7. THE Redux_Jobs_Slice SHALL update status to 'failed' and set error message when async thunks reject
8. THE Redux_Jobs_Slice SHALL provide a clearSelectedJob action to reset selectedJob to null

### Requirement 18: Component File Structure

**User Story:** As a developer, I want organized component files following project conventions, so that the codebase remains maintainable.

#### Acceptance Criteria

1. THE Job_Details_Page component file SHALL be created at frontend/src/pages/job-seeker/jobs/JobDetailsPage.tsx
2. THE project SHALL create a JobDetailsHeader component at frontend/src/components/job-seeker/jobs/JobDetailsHeader.tsx
3. THE project SHALL create a JobDetailsContent component at frontend/src/components/job-seeker/jobs/JobDetailsContent.tsx
4. THE project SHALL create a JobMatchKeywords component at frontend/src/components/job-seeker/jobs/JobMatchKeywords.tsx
5. THE project SHALL create a SimilarJobsSection component at frontend/src/components/job-seeker/jobs/SimilarJobsSection.tsx
6. WHERE components exceed 300 lines, THE project SHALL split them into smaller sub-components
7. THE project SHALL follow existing naming conventions and file organization patterns

### Requirement 19: Routing Configuration

**User Story:** As a developer, I want proper routing configuration for the job details page, so that navigation works correctly.

#### Acceptance Criteria

1. THE Router configuration in App.tsx SHALL add a route for path="/jobs/:id"
2. THE route SHALL render the Job_Details_Page component
3. THE route SHALL be nested under the job-seeker protected route group
4. THE Router SHALL preserve existing routes and not break navigation
5. THE Job_Details_Page SHALL be lazy-loaded using React.lazy for code splitting
6. THE Router SHALL display a loading fallback while the Job_Details_Page component loads

### Requirement 20: Accessibility Compliance

**User Story:** As a job seeker with disabilities, I want the job details page to be accessible, so that I can use assistive technologies effectively.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL use semantic HTML elements (header, main, section, article)
2. THE Job_Details_Page SHALL provide alt text for all images including company logos
3. THE Job_Details_Page SHALL ensure all interactive elements are keyboard accessible
4. THE Job_Details_Page SHALL maintain focus management when modals open and close
5. THE Job_Details_Page SHALL use ARIA labels for icon-only buttons
6. THE Job_Details_Page SHALL maintain color contrast ratio of at least 4.5:1 for text
7. THE Job_Details_Page SHALL announce dynamic content changes to screen readers using ARIA live regions

### Requirement 21: Performance Optimization

**User Story:** As a job seeker, I want the job details page to load quickly, so that I can browse jobs efficiently.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL achieve First Contentful Paint within 1.5 seconds on 3G networks
2. THE Job_Details_Page SHALL use React.memo for child components that receive stable props
3. THE Job_Details_Page SHALL implement virtualization for similar jobs list if count exceeds 20
4. THE Job_Details_Page SHALL prefetch similar jobs data while the main job details are rendering
5. THE Job_Details_Page SHALL cache job details in Redux state to avoid refetching on navigation back
6. THE Job_Details_Page SHALL lazy-load images below the fold using loading="lazy" attribute
7. THE Job_Details_Page SHALL achieve Lighthouse performance score of at least 85

### Requirement 22: Cover Letter Integration

**User Story:** As a job seeker, I want to generate cover letters from the job details page, so that I can create personalized applications.

#### Acceptance Criteria

1. WHEN a user clicks the "Cover Letter" button, THE Job_Details_Page SHALL pass job context to Cover_Letter_Generator
2. THE job context SHALL include job_title, company name, job_description, and required skills
3. THE Cover_Letter_Generator SHALL open in a modal or navigate to a dedicated page
4. THE Cover_Letter_Generator SHALL pre-populate fields with job information
5. WHEN the cover letter is generated, THE system SHALL allow download as PDF or DOCX
6. THE Job_Details_Page SHALL track cover letter generation events for analytics

### Requirement 23: Bookmark Functionality

**User Story:** As a job seeker, I want to bookmark jobs from the details page, so that I can save interesting positions for later.

#### Acceptance Criteria

1. THE Job_Details_Page SHALL display a bookmark button in the header section
2. WHEN a user clicks the bookmark button, THE system SHALL save the job to the user's bookmarks
3. THE bookmark button SHALL display filled state when the job is already bookmarked
4. WHEN a user clicks a filled bookmark button, THE system SHALL remove the job from bookmarks
5. THE Job_Details_Page SHALL display a toast notification confirming bookmark actions
6. THE bookmark state SHALL persist across page refreshes and sessions

### Requirement 24: Analytics and Tracking

**User Story:** As a product manager, I want to track user interactions on job details pages, so that I can understand user behavior and improve the feature.

#### Acceptance Criteria

1. WHEN a Job_Details_Page loads, THE system SHALL track a page view event with job identifier
2. WHEN a user clicks "Apply Now", THE system SHALL track an application click event
3. WHEN a user clicks "Cover Letter", THE system SHALL track a cover letter generation event
4. WHEN a user clicks a similar job, THE system SHALL track a similar job click event
5. WHEN a user reports a job, THE system SHALL track a report submission event
6. THE system SHALL track time spent on each job details page
7. THE tracking events SHALL include user identifier, job identifier, timestamp, and action type
