# Design Document: Job Details Page

## Overview

The Job Details Page feature provides a comprehensive view of individual job postings within the Career Panda application. This feature enables job seekers to view detailed job information, assess their match quality through ATS scoring, generate cover letters, apply to positions, bookmark jobs, and discover similar opportunities.

### Key Objectives

- Display complete job information in an accessible, visually appealing layout
- Enable job seekers to take action (apply, generate cover letter, bookmark)
- Provide contextual recommendations through similar jobs and fresh career picks
- Maintain responsive design across mobile, tablet, and desktop devices
- Integrate seamlessly with existing Redux state management and routing
- Ensure accessibility compliance for users with disabilities
- Optimize performance for fast page loads and smooth interactions

### Technical Context

- **Frontend**: React 19 with TypeScript, Redux Toolkit for state management
- **Styling**: Tailwind CSS with custom design system matching Figma specifications
- **Routing**: React Router v6 for client-side navigation
- **Backend**: NestJS API with PostgreSQL database
- **Animation**: Framer Motion for smooth transitions and loading states
- **HTTP Client**: Axios for API communication

### Design Principles

1. **Consistency**: Follow existing component patterns and design system
2. **Performance**: Lazy loading, caching, and optimized rendering
3. **Accessibility**: WCAG 2.1 AA compliance with semantic HTML and ARIA labels
4. **Responsiveness**: Mobile-first design with breakpoints at 640px, 768px, 1024px
5. **User Experience**: Clear visual hierarchy, intuitive interactions, helpful feedback

## Architecture

### High-Level Component Structure

```
JobDetailsPage (Page Component)
├── DashboardNavbar (Shared Layout)
├── Main Content Area
│   ├── JobDetailsHeader
│   │   ├── Company Logo
│   │   ├── Job Title & Metadata
│   │   ├── Action Buttons (Apply, Cover Letter, Bookmark)
│   │   └── ATS Score Card
│   ├── JobMatchKeywords
│   ├── JobDetailsContent
│   │   ├── Job Description Section
│   │   ├── Key Responsibilities Section
│   │   ├── Skills Required Section
│   │   └── Additional Details Section
│   ├── ReportRepostButton
│   └── SimilarJobsSection
└── Sidebar (Desktop Only)
    └── FreshCareerPicksWidget
```

### Data Flow Architecture

```
User Navigation → React Router
                    ↓
            JobDetailsPage Component
                    ↓
            Extract :id from URL params
                    ↓
            Dispatch fetchJobById(id)
                    ↓
            Redux Jobs Slice
                    ↓
            Axios GET /api/jobs/:id
                    ↓
            NestJS Jobs Controller
                    ↓
            Jobs Service → Database Query
                    ↓
            Return Job + Company Data
                    ↓
            Update Redux State (selectedJob)
                    ↓
            Component Re-renders with Data
```

### State Management Flow

The feature uses Redux Toolkit for centralized state management:

1. **Async Thunks**: Handle API calls with loading/error states
2. **Slice Reducers**: Update state based on action results
3. **Selectors**: Components access state via useSelector hooks
4. **Actions**: Components dispatch actions via useDispatch hook

### Integration Points

- **Existing JobCard Component**: Reused for similar jobs display
- **Sidebar Widgets**: Reused from jobs listing page
- **Redux Jobs Slice**: Extended with new thunks and state properties
- **Backend Jobs API**: New endpoints added to existing controller
- **React Router**: New route added to existing configuration
- **Cover Letter Generator**: Integration via modal or navigation
- **Bookmark System**: Integration with user preferences (future)

## Components and Interfaces

### 1. JobDetailsPage (Main Page Component)

**Location**: `frontend/src/pages/job-seeker/jobs/JobDetailsPage.tsx`

**Responsibilities**:
- Extract job ID from URL parameters
- Dispatch Redux actions to fetch job data and similar jobs
- Manage loading, error, and success states
- Coordinate child components
- Handle responsive layout switching

**Props**: None (uses URL params and Redux state)

**State Dependencies**:
- `selectedJob` from Redux jobs slice
- `similarJobs` from Redux jobs slice
- `status` and `error` from Redux jobs slice

**Key Hooks**:
- `useParams()` - Extract job ID from URL
- `useSelector()` - Access Redux state
- `useDispatch()` - Dispatch Redux actions
- `useEffect()` - Fetch data on mount and ID change
- `useNavigate()` - Handle navigation for errors

### 2. JobDetailsHeader Component

**Location**: `frontend/src/components/job-seeker/jobs/JobDetailsHeader.tsx`

**Responsibilities**:
- Display company logo with fallback
- Show job title, company name, location, posting date
- Render action buttons (Apply Now, Cover Letter, Bookmark)
- Display ATS score card with circular progress

**Props**:
```typescript
interface JobDetailsHeaderProps {
  job: RawJob;
  onApply: () => void;
  onCoverLetter: () => void;
  onBookmark: () => void;
  isBookmarked: boolean;
}
```

**Styling**:
- Responsive grid layout (stacks on mobile)
- Company logo: 80x80px with rounded corners
- Action buttons: Green theme (#059669)
- ATS card: Light green background (#DCFCE7)

### 3. JobMatchKeywords Component

**Location**: `frontend/src/components/job-seeker/jobs/JobMatchKeywords.tsx`

**Responsibilities**:
- Display up to 15 matching skills as tags
- Handle empty state (hide section if no skills)
- Provide consistent tag styling

**Props**:
```typescript
interface JobMatchKeywordsProps {
  skills: string[];
  maxDisplay?: number; // default 15
}
```

**Styling**:
- Tag style: Rounded pills with padding
- Colors: Blue theme for skill tags
- Responsive: Wrap on smaller screens

### 4. JobDetailsContent Component

**Location**: `frontend/src/components/job-seeker/jobs/JobDetailsContent.tsx`

**Responsibilities**:
- Render job description with "Read More" expansion
- Display key responsibilities as bullet list
- Show required skills as tags
- Present additional details in grid layout

**Props**:
```typescript
interface JobDetailsContentProps {
  job: RawJob;
}
```

**Sub-sections**:
- Job Description (expandable if > 1000 chars)
- Key Responsibilities (parsed from description or field)
- Skills Required (tag display)
- Additional Details (experience, education, industry, salary)

### 5. SimilarJobsSection Component

**Location**: `frontend/src/components/job-seeker/jobs/SimilarJobsSection.tsx`

**Responsibilities**:
- Display up to 6 similar jobs using JobCard component
- Handle loading and empty states
- Enable navigation to similar job details

**Props**:
```typescript
interface SimilarJobsSectionProps {
  jobs: RawJob[];
  loading: boolean;
  currentJobId: number;
}
```

**Layout**:
- Grid: 1 column mobile, 2 columns tablet, 3 columns desktop
- Uses existing JobCard component
- Excludes current job from display

### 6. FreshCareerPicksWidget Component

**Location**: `frontend/src/components/job-seeker/jobs/FreshCareerPicksWidget.tsx`

**Responsibilities**:
- Display 5 recommended jobs in sidebar
- Show compact job information (title, company, location, salary)
- Enable click navigation to job details
- Hide on mobile/tablet viewports

**Props**:
```typescript
interface FreshCareerPicksWidgetProps {
  jobs: RawJob[];
  onJobClick: (jobId: number) => void;
}
```

**Styling**:
- Compact card design
- Sidebar width: Fixed on desktop
- Hidden below 1024px viewport width

### 7. ReportRepostModal Component

**Location**: `frontend/src/components/job-seeker/jobs/ReportRepostModal.tsx`

**Responsibilities**:
- Display modal with reporting options
- Handle form submission
- Show confirmation message
- Close on success or cancel

**Props**:
```typescript
interface ReportRepostModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: number;
  jobTitle: string;
}
```

**Options**:
- Report as spam
- Report as fraudulent
- Job no longer available
- Request repost

## Data Models

### Frontend Type Definitions

```typescript
// Extended from existing RawJob type
interface RawJob {
  id: number;
  api_job_id: string;
  job_link: string;
  job_title: string;
  job_description: string;
  easy_apply: boolean;
  our_company_id: number;
  job_domain: string;
  job_sub_domain: string;
  education_qualification: string;
  experience_years: number;
  industry: string;
  post_date: Date;
  last_date: Date;
  role: string;
  job_level: string;
  city: string;
  state: string;
  country: string;
  salary_max: number;
  salary_min: number;
  salary_type: string;
  salary_currency: string;
  security_clearance: string;
  shift_schedule: string;
  sponsorship: string;
  requirements: string;
  responsibilities: string;
  skills: string[];
  travel_requirement: string;
  job_work_mode: string;
  status: boolean;
  updated_on: Date;
  created_on: Date;
  technical: boolean;
  job_category_id: number;
  work_authorization: string;
  company: Company;
}

interface Company {
  id: number;
  company_name: string;
  logo_url: string;
  website: string;
  industry: string;
  company_size: string;
  founded_year: number;
  headquarters: string;
  description: string;
}

// Redux State Extension
interface JobsState {
  jobs: RawJob[];
  selectedJob: RawJob | null;  // New property
  similarJobs: RawJob[];        // New property
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  filters: {
    search: string;
    location: string;
    type: string[];
    experience: string[];
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

// API Response Types
interface JobDetailsResponse {
  success: boolean;
  job: RawJob;
}

interface SimilarJobsResponse {
  success: boolean;
  count: number;
  jobs: RawJob[];
}

interface ReportJobRequest {
  jobId: number;
  reason: 'spam' | 'fraudulent' | 'unavailable' | 'repost';
  details?: string;
}

interface ReportJobResponse {
  success: boolean;
  message: string;
}
```

### Backend Entity Models

The backend uses the existing `RawJob` and `Company` entities with TypeORM. No schema changes are required.

### Database Schema

**Existing Tables** (no modifications needed):

```sql
-- api.raw_jobs table (existing)
-- Contains all job posting data
-- Primary key: id
-- Foreign key: our_company_id → api.company.id

-- api.company table (existing)
-- Contains company information
-- Primary key: id
-- Relationship: One company has many jobs
```

**New Table** (for report functionality):

```sql
CREATE TABLE api.job_reports (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES api.raw_jobs(id),
  user_id INTEGER REFERENCES api.users(id),
  reason VARCHAR(50) NOT NULL,
  details TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(20) DEFAULT 'pending'
);

CREATE INDEX idx_job_reports_job_id ON api.job_reports(job_id);
CREATE INDEX idx_job_reports_created_at ON api.job_reports(created_at);
```

## API Endpoints

### 1. GET /api/jobs/:id

**Purpose**: Fetch detailed information for a specific job

**Request**:
```
GET /api/jobs/:id
Headers: None required (public endpoint)
```

**Response** (Success - 200):
```json
{
  "success": true,
  "job": {
    "id": 123,
    "job_title": "Senior Software Engineer",
    "job_description": "...",
    "company": {
      "id": 45,
      "company_name": "Tech Corp",
      "logo_url": "https://...",
      ...
    },
    "skills": ["JavaScript", "React", "Node.js"],
    "salary_min": 120000,
    "salary_max": 180000,
    ...
  }
}
```

**Response** (Not Found - 404):
```json
{
  "success": false,
  "message": "Job not found",
  "statusCode": 404
}
```

**Response** (Error - 500):
```json
{
  "success": false,
  "message": "Failed to fetch job details",
  "error": "Database connection error",
  "statusCode": 500
}
```

**Implementation**:
```typescript
@Get(':id')
async getJobById(@Param('id') id: string) {
  try {
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      throw new HttpException('Invalid job ID', HttpStatus.BAD_REQUEST);
    }
    
    const job = await this.jobsService.getJobById(jobId);
    
    if (!job) {
      throw new HttpException('Job not found', HttpStatus.NOT_FOUND);
    }
    
    return {
      success: true,
      job
    };
  } catch (error) {
    if (error instanceof HttpException) {
      throw error;
    }
    throw new HttpException(
      {
        success: false,
        message: 'Failed to fetch job details',
        error: error.message
      },
      HttpStatus.INTERNAL_SERVER_ERROR
    );
  }
}
```

**Service Method**:
```typescript
async getJobById(id: number): Promise<RawJob | null> {
  return this.jobRepository.findOne({
    where: { id, status: true },
    relations: ['company']
  });
}
```

### 2. GET /api/jobs/:id/similar

**Purpose**: Fetch similar jobs based on title, skills, or company

**Request**:
```
GET /api/jobs/:id/similar?limit=6&criteria=title,skills
Headers: None required
```

**Query Parameters**:
- `limit` (optional): Number of results (default: 6, max: 20)
- `criteria` (optional): Comma-separated list: title, skills, company (default: all)

**Response** (Success - 200):
```json
{
  "success": true,
  "count": 6,
  "jobs": [
    {
      "id": 124,
      "job_title": "Software Engineer",
      "company": { ... },
      ...
    },
    ...
  ]
}
```

**Implementation**:
```typescript
@Get(':id/similar')
async getSimilarJobs(
  @Param('id') id: string,
  @Query('limit') limit?: string,
  @Query('criteria') criteria?: string
) {
  try {
    const jobId = parseInt(id, 10);
    const limitNum = limit ? Math.min(parseInt(limit, 10), 20) : 6;
    const criteriaArray = criteria ? criteria.split(',') : ['title', 'skills', 'company'];
    
    const jobs = await this.jobsService.getSimilarJobs(
      jobId,
      limitNum,
      criteriaArray
    );
    
    return {
      success: true,
      count: jobs.length,
      jobs
    };
  } catch (error) {
    throw new HttpException(
      {
        success: false,
        message: 'Failed to fetch similar jobs',
        error: error.message
      },
      HttpStatus.INTERNAL_SERVER_ERROR
    );
  }
}
```

**Service Method**:
```typescript
async getSimilarJobs(
  jobId: number,
  limit: number,
  criteria: string[]
): Promise<RawJob[]> {
  // Get the source job
  const sourceJob = await this.jobRepository.findOne({
    where: { id: jobId },
    relations: ['company']
  });
  
  if (!sourceJob) {
    return [];
  }
  
  const queryBuilder = this.jobRepository
    .createQueryBuilder('job')
    .leftJoinAndSelect('job.company', 'company')
    .where('job.id != :jobId', { jobId })
    .andWhere('job.status = :status', { status: true });
  
  // Build OR conditions based on criteria
  const orConditions: string[] = [];
  
  if (criteria.includes('title')) {
    orConditions.push('job.job_title ILIKE :title');
  }
  
  if (criteria.includes('company')) {
    orConditions.push('job.our_company_id = :companyId');
  }
  
  if (criteria.includes('skills') && sourceJob.skills?.length > 0) {
    orConditions.push('job.skills && :skills');
  }
  
  if (orConditions.length > 0) {
    queryBuilder.andWhere(`(${orConditions.join(' OR ')})`, {
      title: `%${sourceJob.job_title}%`,
      companyId: sourceJob.our_company_id,
      skills: sourceJob.skills
    });
  }
  
  return queryBuilder
    .orderBy('job.created_on', 'DESC')
    .take(limit)
    .getMany();
}
```

### 3. POST /api/jobs/:id/report

**Purpose**: Submit a report for a job posting

**Request**:
```
POST /api/jobs/:id/report
Headers: Authorization: Bearer <token> (if user authenticated)
Body: {
  "reason": "spam",
  "details": "This job posting appears to be fraudulent"
}
```

**Response** (Success - 201):
```json
{
  "success": true,
  "message": "Report submitted successfully"
}
```

**Implementation**:
```typescript
@Post(':id/report')
async reportJob(
  @Param('id') id: string,
  @Body() reportDto: ReportJobDto,
  @Req() request?: any
) {
  try {
    const jobId = parseInt(id, 10);
    const userId = request?.user?.id; // Optional if auth is implemented
    
    await this.jobsService.reportJob(jobId, reportDto.reason, reportDto.details, userId);
    
    return {
      success: true,
      message: 'Report submitted successfully'
    };
  } catch (error) {
    throw new HttpException(
      {
        success: false,
        message: 'Failed to submit report',
        error: error.message
      },
      HttpStatus.INTERNAL_SERVER_ERROR
    );
  }
}
```

### 4. GET /api/jobs/recommended

**Purpose**: Fetch recommended jobs for Fresh Career Picks sidebar

**Request**:
```
GET /api/jobs/recommended?limit=5
Headers: Authorization: Bearer <token> (optional for personalization)
```

**Response** (Success - 200):
```json
{
  "success": true,
  "count": 5,
  "jobs": [ ... ]
}
```

**Implementation**: Similar to existing `/api/jobs/recent` but with recommendation logic based on user preferences (if available) or trending jobs.


## Redux State Management

### Jobs Slice Extensions

**File**: `frontend/src/store/slices/jobsSlice.ts`

**New State Properties**:
```typescript
interface JobsState {
  // ... existing properties
  selectedJob: RawJob | null;
  similarJobs: RawJob[];
  recommendedJobs: RawJob[];
  selectedJobStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  similarJobsStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
}
```

**New Async Thunks**:

```typescript
// Fetch job by ID
export const fetchJobById = createAsyncThunk(
  'jobs/fetchById',
  async (jobId: number, { rejectWithValue }) => {
    try {
      const response = await axios.get(`${API_URL}/jobs/${jobId}`);
      return response.data.job;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return rejectWithValue('Job not found');
      }
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch job details'
      );
    }
  }
);

// Fetch similar jobs
export const fetchSimilarJobs = createAsyncThunk(
  'jobs/fetchSimilar',
  async ({ jobId, limit = 6 }: { jobId: number; limit?: number }, { rejectWithValue }) => {
    try {
      const response = await axios.get(`${API_URL}/jobs/${jobId}/similar`, {
        params: { limit }
      });
      return response.data.jobs;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch similar jobs'
      );
    }
  }
);

// Fetch recommended jobs
export const fetchRecommendedJobs = createAsyncThunk(
  'jobs/fetchRecommended',
  async (limit: number = 5, { rejectWithValue }) => {
    try {
      const response = await axios.get(`${API_URL}/jobs/recommended`, {
        params: { limit }
      });
      return response.data.jobs;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch recommended jobs'
      );
    }
  }
);

// Report job
export const reportJob = createAsyncThunk(
  'jobs/report',
  async (
    { jobId, reason, details }: { jobId: number; reason: string; details?: string },
    { rejectWithValue }
  ) => {
    try {
      const response = await axios.post(`${API_URL}/jobs/${jobId}/report`, {
        reason,
        details
      });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to submit report'
      );
    }
  }
);
```

**New Reducers**:

```typescript
const jobsSlice = createSlice({
  name: 'jobs',
  initialState,
  reducers: {
    // ... existing reducers
    clearSelectedJob: (state) => {
      state.selectedJob = null;
      state.selectedJobStatus = 'idle';
    },
    clearSimilarJobs: (state) => {
      state.similarJobs = [];
      state.similarJobsStatus = 'idle';
    }
  },
  extraReducers: (builder) => {
    // ... existing cases
    
    // fetchJobById cases
    builder.addCase(fetchJobById.pending, (state) => {
      state.selectedJobStatus = 'loading';
      state.error = null;
    });
    builder.addCase(fetchJobById.fulfilled, (state, action) => {
      state.selectedJobStatus = 'succeeded';
      state.selectedJob = action.payload;
    });
    builder.addCase(fetchJobById.rejected, (state, action) => {
      state.selectedJobStatus = 'failed';
      state.error = action.payload as string;
      state.selectedJob = null;
    });
    
    // fetchSimilarJobs cases
    builder.addCase(fetchSimilarJobs.pending, (state) => {
      state.similarJobsStatus = 'loading';
    });
    builder.addCase(fetchSimilarJobs.fulfilled, (state, action) => {
      state.similarJobsStatus = 'succeeded';
      state.similarJobs = action.payload;
    });
    builder.addCase(fetchSimilarJobs.rejected, (state, action) => {
      state.similarJobsStatus = 'failed';
      state.similarJobs = [];
    });
    
    // fetchRecommendedJobs cases
    builder.addCase(fetchRecommendedJobs.fulfilled, (state, action) => {
      state.recommendedJobs = action.payload;
    });
  }
});

export const { clearSelectedJob, clearSimilarJobs } = jobsSlice.actions;
```

### Selectors

```typescript
// Selector for selected job
export const selectSelectedJob = (state: RootState) => state.jobs.selectedJob;

// Selector for similar jobs
export const selectSimilarJobs = (state: RootState) => state.jobs.similarJobs;

// Selector for recommended jobs
export const selectRecommendedJobs = (state: RootState) => state.jobs.recommendedJobs;

// Selector for loading states
export const selectJobDetailsLoading = (state: RootState) => 
  state.jobs.selectedJobStatus === 'loading';

export const selectSimilarJobsLoading = (state: RootState) => 
  state.jobs.similarJobsStatus === 'loading';
```

## Routing Configuration

### Route Definition

**File**: `frontend/src/App.tsx`

```typescript
import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';

// Lazy load the JobDetailsPage
const JobDetailsPage = lazy(() => import('./pages/job-seeker/jobs/JobDetailsPage'));

function App() {
  return (
    <Routes>
      {/* ... existing routes */}
      
      {/* Job seeker routes */}
      <Route path="/job-seeker" element={<ProtectedRoute />}>
        <Route path="jobs" element={<JobPage />} />
        <Route 
          path="jobs/:id" 
          element={
            <Suspense fallback={<LoadingFallback />}>
              <JobDetailsPage />
            </Suspense>
          } 
        />
        {/* ... other job-seeker routes */}
      </Route>
    </Routes>
  );
}
```

### Navigation Integration

**From JobCard Component**:

```typescript
// Update JobCard to navigate on click
import { useNavigate } from 'react-router-dom';

export default function JobCard({ job }: JobCardProps) {
  const navigate = useNavigate();
  
  const handleCardClick = () => {
    navigate(`/job-seeker/jobs/${job.id}`);
  };
  
  return (
    <div 
      className="bg-white rounded-[1.5rem] ... cursor-pointer"
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyPress={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleCardClick();
        }
      }}
    >
      {/* ... existing content */}
    </div>
  );
}
```

### URL Parameter Handling

```typescript
// In JobDetailsPage component
import { useParams, useNavigate } from 'react-router-dom';

export default function JobDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  
  useEffect(() => {
    if (!id || isNaN(parseInt(id))) {
      navigate('/job-seeker/jobs', { replace: true });
      return;
    }
    
    const jobId = parseInt(id);
    dispatch(fetchJobById(jobId));
    dispatch(fetchSimilarJobs({ jobId, limit: 6 }));
  }, [id, dispatch, navigate]);
  
  // ... rest of component
}
```

## UI/UX Design Details

### Design System Tokens

**Colors**:
- Primary Green: `#059669`
- Light Green: `#DCFCE7`
- Dark Green: `#047857`
- Blue: `#3B82F6`
- Light Blue: `#DBEAFE`
- Gray Scale: `#111827`, `#6B7280`, `#F3F4F6`
- Background: `#F3F1E4`, `#FCFCFC`

**Typography**:
- Font Family: Inter, Plus Jakarta Sans
- Heading: `font-bold text-lg sm:text-xl`
- Body: `text-sm sm:text-base`
- Small: `text-xs`
- Label: `text-[10px] uppercase tracking-widest`

**Spacing**:
- Container Padding: `p-6` (24px)
- Section Gap: `space-y-6` (24px)
- Element Gap: `gap-4` (16px)
- Tight Gap: `gap-2` (8px)

**Border Radius**:
- Large Container: `rounded-[2rem]` (32px)
- Card: `rounded-[1.5rem]` (24px)
- Button: `rounded-xl` (12px)
- Tag: `rounded-full`

### Layout Specifications

**Desktop (≥1024px)**:
```
┌─────────────────────────────────────────────────────────┐
│ Navbar                                                   │
├──────────────────────────────────┬──────────────────────┤
│                                  │                      │
│  Job Details Content (8/12)      │  Sidebar (4/12)      │
│  ┌────────────────────────────┐  │  ┌────────────────┐  │
│  │ Header + ATS Card          │  │  │ Fresh Career   │  │
│  ├────────────────────────────┤  │  │ Picks          │  │
│  │ Job Match Keywords         │  │  │                │  │
│  ├────────────────────────────┤  │  │ (5 jobs)       │  │
│  │ Job Description            │  │  │                │  │
│  ├────────────────────────────┤  │  └────────────────┘  │
│  │ Key Responsibilities       │  │                      │
│  ├────────────────────────────┤  │                      │
│  │ Skills Required            │  │                      │
│  ├────────────────────────────┤  │                      │
│  │ Additional Details         │  │                      │
│  ├────────────────────────────┤  │                      │
│  │ Report/Repost              │  │                      │
│  ├────────────────────────────┤  │                      │
│  │ Similar Jobs (3 cols)      │  │                      │
│  └────────────────────────────┘  │                      │
│                                  │                      │
└──────────────────────────────────┴──────────────────────┘
```

**Mobile (<768px)**:
```
┌─────────────────────┐
│ Navbar              │
├─────────────────────┤
│ Header              │
│ (stacked)           │
├─────────────────────┤
│ ATS Card            │
│ (full width)        │
├─────────────────────┤
│ Job Match Keywords  │
├─────────────────────┤
│ Job Description     │
├─────────────────────┤
│ Key Responsibilities│
├─────────────────────┤
│ Skills Required     │
├─────────────────────┤
│ Additional Details  │
│ (stacked)           │
├─────────────────────┤
│ Report/Repost       │
├─────────────────────┤
│ Similar Jobs        │
│ (1 column)          │
└─────────────────────┘
```

### Component-Specific Design

**Job Header**:
- Company logo: 80x80px, rounded, with shadow
- Job title: Bold, 20-24px font size
- Company name: Clickable link, medium weight
- Location badge: Icon + text, gray background
- Posting date: Green badge, "Xd ago" format
- Action buttons: Side by side on desktop, stacked on mobile

**ATS Score Card**:
- Background: Light green (#DCFCE7)
- Circular progress: SVG with green stroke
- Score: Large bold number in center
- Match label: "Good Match" or "Fair Match" based on score
- H1B sponsor indicator: Small text with checkmark icon

**Job Match Keywords**:
- Tags: Blue background, rounded pills
- Max 15 tags displayed
- Wrap to multiple rows
- Consistent spacing between tags

**Job Description**:
- White background card
- Readable line height (1.6)
- "Read More" button if text exceeds 1000 characters
- Smooth expansion animation

**Key Responsibilities**:
- Bullet list with custom markers
- Indented properly
- Max 10 items displayed
- Parse from structured field or extract from description

**Skills Required**:
- Similar tag style to Job Match Keywords
- Different color scheme (gray or blue)
- Display all skills without truncation

**Additional Details Grid**:
- 2x2 grid on desktop
- Stacked on mobile
- Each item: Icon + label + value
- Icons: Briefcase, GraduationCap, Building2, Wallet

**Similar Jobs Section**:
- Grid layout: 3 columns desktop, 2 tablet, 1 mobile
- Uses existing JobCard component
- "No similar jobs" message if empty
- Loading skeleton during fetch

### Animation and Transitions

**Page Load**:
```typescript
// Framer Motion variants
const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 }
};

const pageTransition = {
  type: 'tween',
  ease: 'easeInOut',
  duration: 0.3
};
```

**Loading Skeleton**:
```typescript
const skeletonVariants = {
  initial: { opacity: 0.6 },
  animate: { opacity: 1 },
};

const skeletonTransition = {
  repeat: Infinity,
  repeatType: 'reverse',
  duration: 1
};
```

**Button Hover**:
- Scale: 1.02
- Transition: 200ms ease
- Shadow increase

**Card Hover**:
- Shadow: Increase elevation
- Border: Subtle color change
- Transition: 300ms ease

### Accessibility Features

**Semantic HTML**:
```html
<main role="main">
  <article aria-labelledby="job-title">
    <header>
      <h1 id="job-title">Senior Software Engineer</h1>
    </header>
    <section aria-labelledby="description-heading">
      <h2 id="description-heading">Job Description</h2>
      ...
    </section>
  </article>
</main>
```

**ARIA Labels**:
- Buttons: `aria-label="Apply to this job"`
- Icons: `aria-hidden="true"` with text labels
- Loading states: `aria-busy="true"`
- Live regions: `aria-live="polite"` for dynamic content

**Keyboard Navigation**:
- All interactive elements: `tabIndex={0}`
- Focus visible: Custom focus ring styles
- Escape key: Close modals
- Enter/Space: Activate buttons

**Screen Reader Support**:
- Skip links: "Skip to main content"
- Descriptive link text: "View similar job: Software Engineer at Google"
- Status announcements: "Job details loaded successfully"

**Color Contrast**:
- Text on white: #111827 (contrast ratio 16:1)
- Text on green: White (contrast ratio 4.5:1)
- Links: Underlined or clearly distinguished

## File Structure and Organization

### New Files to Create

```
frontend/src/
├── pages/job-seeker/jobs/
│   └── JobDetailsPage.tsx                    # Main page component
├── components/job-seeker/jobs/
│   ├── JobDetailsHeader.tsx                  # Header with logo, title, actions
│   ├── JobDetailsContent.tsx                 # Main content sections
│   ├── JobMatchKeywords.tsx                  # Skills matching display
│   ├── SimilarJobsSection.tsx                # Similar jobs grid
│   ├── FreshCareerPicksWidget.tsx            # Sidebar recommendations
│   ├── ReportRepostModal.tsx                 # Report/repost modal
│   └── JobDetailsLoadingSkeleton.tsx         # Loading state component
└── store/slices/
    └── jobsSlice.ts                          # Extended with new thunks

backend/src/schedulingjobs/jobs/
├── controllers/
│   └── jobs.controller.ts                    # Extended with new endpoints
├── services/
│   └── jobs.service.ts                       # Extended with new methods
└── entities/
    └── job-report.entity.ts                  # New entity for reports
```

### Modified Files

```
frontend/src/
├── App.tsx                                   # Add new route
├── components/job-seeker/jobs/
│   └── JobCard.tsx                           # Add navigation on click
└── config/
    └── api.ts                                # Add new API endpoints

backend/src/
└── schedulingjobs/jobs/
    └── jobs.module.ts                        # Register new entity
```

### Component Size Guidelines

- **JobDetailsPage**: ~300 lines (main orchestration)
- **JobDetailsHeader**: ~150 lines (header + actions)
- **JobDetailsContent**: ~250 lines (multiple sections)
- **JobMatchKeywords**: ~50 lines (simple tag display)
- **SimilarJobsSection**: ~100 lines (grid + loading)
- **FreshCareerPicksWidget**: ~100 lines (compact cards)
- **ReportRepostModal**: ~150 lines (form + submission)

If any component exceeds these guidelines, split into sub-components.

## Performance Optimization

### Code Splitting

```typescript
// Lazy load the page component
const JobDetailsPage = lazy(() => import('./pages/job-seeker/jobs/JobDetailsPage'));

// Lazy load heavy components
const ReportRepostModal = lazy(() => import('./components/job-seeker/jobs/ReportRepostModal'));
```

### Memoization

```typescript
// Memoize child components
const JobDetailsHeader = React.memo(JobDetailsHeaderComponent);
const JobMatchKeywords = React.memo(JobMatchKeywordsComponent);

// Memoize expensive computations
const formattedSalary = useMemo(() => {
  return formatSalary(job.salary_min, job.salary_max, job.salary_currency);
}, [job.salary_min, job.salary_max, job.salary_currency]);

// Memoize callbacks
const handleApply = useCallback(() => {
  window.open(job.job_link, '_blank');
}, [job.job_link]);
```

### Image Optimization

```typescript
// Lazy load images
<img 
  src={company.logo_url} 
  alt={company.company_name}
  loading="lazy"
  decoding="async"
/>

// Provide fallback for missing images
const logoSrc = company.logo_url || '/placeholder-logo.png';
```

### Data Caching

```typescript
// Cache job details in Redux
// Avoid refetching if already in state
useEffect(() => {
  if (selectedJob?.id === parseInt(id)) {
    // Already have this job, no need to fetch
    return;
  }
  
  dispatch(fetchJobById(parseInt(id)));
}, [id, selectedJob, dispatch]);
```

### Prefetching

```typescript
// Prefetch similar jobs while main content renders
useEffect(() => {
  if (selectedJob) {
    // Start fetching similar jobs immediately
    dispatch(fetchSimilarJobs({ jobId: selectedJob.id, limit: 6 }));
  }
}, [selectedJob, dispatch]);
```

### Bundle Size Optimization

- Use tree-shaking for unused Lucide icons
- Import only needed Framer Motion features
- Lazy load modal components
- Code split by route

### Database Query Optimization

```typescript
// Use indexed columns in WHERE clauses
// Add indexes on frequently queried columns
CREATE INDEX idx_raw_jobs_status ON api.raw_jobs(status);
CREATE INDEX idx_raw_jobs_company ON api.raw_jobs(our_company_id);
CREATE INDEX idx_raw_jobs_created ON api.raw_jobs(created_on DESC);

// Use EXPLAIN ANALYZE to optimize queries
// Limit joined data to necessary fields
// Use pagination for large result sets
```

### API Response Time Targets

- GET /api/jobs/:id - Target: <200ms (95th percentile)
- GET /api/jobs/:id/similar - Target: <300ms (95th percentile)
- POST /api/jobs/:id/report - Target: <150ms (95th percentile)

### Frontend Performance Targets

- First Contentful Paint: <1.5s on 3G
- Time to Interactive: <3s on 3G
- Lighthouse Performance Score: ≥85
- Cumulative Layout Shift: <0.1


## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property Reflection

After analyzing all acceptance criteria, I identified several areas of redundancy:

1. **API Response Structure**: Requirements 2.3, 2.4, 15.3, and 15.4 all test that API responses contain required fields. These can be combined into a single comprehensive property.

2. **State Management**: Requirements 2.6, 17.3 test the same behavior (updating selectedJob on successful fetch). These are redundant.

3. **Error Handling**: Requirements 2.5 and 15.5 both test 404 responses for non-existent jobs. These can be combined.

4. **Similar Jobs Exclusion**: Requirements 11.5 and 16.6 both test that the current job is excluded from similar jobs. These are redundant.

5. **Sidebar Visibility**: Requirements 12.5 and 13.3 both test that the sidebar is hidden on mobile viewports. These are redundant.

6. **Status Updates**: Requirements 17.5, 17.6, 17.7 test Redux status updates for pending/fulfilled/rejected states. These can be combined into a single state machine property.

7. **Analytics Tracking**: Requirements 24.1-24.7 all test analytics tracking. These can be consolidated into fewer properties about event structure and triggering.

### Navigation and Routing Properties

### Property 1: Job Card Navigation

*For any* job card with a valid job ID, clicking the card should navigate to the URL path `/job-seeker/jobs/:id` where `:id` matches the job's identifier.

**Validates: Requirements 1.1**

### Property 2: URL Parameter Extraction

*For any* valid URL containing a job ID parameter, the JobDetailsPage component should correctly extract and parse the job identifier.

**Validates: Requirements 1.2**

### Property 3: Invalid Job ID Handling

*For any* invalid or missing job identifier (non-numeric, negative, or absent), the JobDetailsPage should display an error message and provide navigation back to the jobs list.

**Validates: Requirements 1.4**

### Property 4: Route Preservation

*For any* existing route in the application, adding the job details route should not break navigation to that route.

**Validates: Requirements 19.4**

### Data Fetching Properties

### Property 5: Fetch on Mount

*For any* valid job ID, when the JobDetailsPage mounts with that ID, the Redux jobs slice should dispatch a fetchJobById action with that ID.

**Validates: Requirements 1.3**

### Property 6: API Request Format

*For any* job ID, when fetchJobById is dispatched, the system should send a GET request to `/api/jobs/:id` with the correct ID in the URL.

**Validates: Requirements 2.2**

### Property 7: API Response Completeness

*For any* valid job ID, the API response should include all required fields: id, job_title, job_description, company data (name, logo_url), location (city, state, country), salary (min, max, currency), skills array, job_link, experience_years, education_qualification, industry, job_level, job_work_mode, and post_date.

**Validates: Requirements 2.3, 2.4, 15.3, 15.4**

### Property 8: State Update on Success

*For any* successful job fetch, the Redux selectedJob state property should be updated with the fetched job data.

**Validates: Requirements 2.6, 17.3**

### Property 9: Error State on Failure

*For any* failed API request, the Redux jobs slice should update the error state with a descriptive error message and set the status to 'failed'.

**Validates: Requirements 2.7, 17.7**

### Property 10: 404 Handling

*For any* non-existent job ID, the API should return HTTP 404 status with an error message, and the JobDetailsPage should display "Job not found" with a link to return to the jobs list.

**Validates: Requirements 2.5, 14.5, 15.5**

### Property 11: Database Error Handling

*For any* database error during job fetch, the API should return HTTP 500 with an appropriate error message.

**Validates: Requirements 15.6**

### UI Rendering Properties

### Property 12: Loading State Display

*For any* job fetch in progress (status === 'loading'), the JobDetailsPage should display a loading skeleton with placeholder content.

**Validates: Requirements 1.5, 14.1**

### Property 13: Company Logo Fallback

*For any* job where the company logo URL is null or undefined, the JobDetailsPage should display a placeholder with the company's first initial.

**Validates: Requirements 3.6**

### Property 14: Job Title Display

*For any* job with a job_title field, the JobDetailsPage should render the title in a prominent heading element (h1).

**Validates: Requirements 3.2**

### Property 15: Company Name Link

*For any* job with company data, the JobDetailsPage should render the company name as a clickable link element.

**Validates: Requirements 3.3**

### Property 16: Location Formatting

*For any* job with location data (city, state, country), the JobDetailsPage should display the location formatted as "City, State, Country" with non-null values joined by commas.

**Validates: Requirements 3.4**

### Property 17: Relative Time Formatting

*For any* job with a post_date, the JobDetailsPage should display the posting date in relative time format (e.g., "2d ago", "1w ago").

**Validates: Requirements 3.5**

### Property 18: Apply Button Behavior

*For any* job with a valid job_link, clicking the "Apply Now" button should open the job_link URL in a new browser tab.

**Validates: Requirements 4.2**

### Property 19: Apply Button Disabled State

*For any* job where job_link is null or undefined, the "Apply Now" button should be disabled with visual indication.

**Validates: Requirements 4.7**

### Property 20: Cover Letter Context Passing

*For any* job, clicking the "Cover Letter" button should pass job context including job_title, company name, job_description, and skills array to the Cover Letter Generator.

**Validates: Requirements 4.4, 22.1, 22.2**

### Skills and Keywords Properties

### Property 21: Skills Tag Rendering

*For any* job with a non-empty skills array, each skill should be rendered as a tag component in the Skills Required section.

**Validates: Requirements 5.2, 8.2**

### Property 22: Keywords Truncation

*For any* job with more than 15 skills, the Job Match Keywords section should display only the first 15 skills.

**Validates: Requirements 5.3**

### Property 23: Skills Display Without Truncation

*For any* job with a skills array, the Skills Required section should display all skills without truncation (number of rendered tags equals skills array length).

**Validates: Requirements 8.4**

### Property 24: Empty Skills Handling

*For any* job where the skills array is empty or null, the Job Match Keywords section should be hidden, and the Skills Required section should display "No specific skills listed".

**Validates: Requirements 5.5, 8.5**

### Content Display Properties

### Property 25: Job Description Display

*For any* job with a job_description field, the JobDetailsPage should render the complete description text in the Job Description section.

**Validates: Requirements 6.1**

### Property 26: Description Formatting Preservation

*For any* job description containing newline characters or paragraph breaks, the JobDetailsPage should preserve the formatting in the rendered output.

**Validates: Requirements 6.2**

### Property 27: Description Truncation

*For any* job description exceeding 1000 characters, the JobDetailsPage should initially display only the first 500 characters with a "Read More" button.

**Validates: Requirements 6.4**

### Property 28: Description Expansion

*For any* truncated job description, clicking the "Read More" button should expand the view to show the complete description text.

**Validates: Requirements 6.5**

### Property 29: Responsibilities Rendering

*For any* job with responsibilities data, each responsibility should be rendered as a list item element.

**Validates: Requirements 7.3**

### Property 30: Responsibilities Truncation

*For any* job with more than 10 responsibilities, the Key Responsibilities section should display only the first 10 items.

**Validates: Requirements 7.4**

### Property 31: Salary Formatting

*For any* job with salary_min and salary_max values, the Additional Details section should display the salary formatted as "$XXk - $YYk" (rounded to thousands).

**Validates: Requirements 9.5**

### Property 32: Salary Fallback

*For any* job where both salary_min and salary_max are null or undefined, the Additional Details section should display "Not disclosed" for salary.

**Validates: Requirements 9.6**

### Similar Jobs Properties

### Property 33: Similar Jobs Fetch

*For any* valid job ID, when the JobDetailsPage loads, the system should dispatch a fetchSimilarJobs action with that job ID.

**Validates: Requirements 11.2**

### Property 34: Similar Jobs Matching Criteria

*For any* job, the similar jobs results should include only jobs that match at least one of: same job_title (case-insensitive partial match), overlapping skills (minimum 3 common skills), or same company ID.

**Validates: Requirements 11.3, 16.3**

### Property 35: Similar Jobs Limit

*For any* similar jobs query, the results should contain no more than 6 jobs (or the specified limit parameter, max 20).

**Validates: Requirements 11.4, 16.2**

### Property 36: Similar Jobs Exclusion

*For any* job ID, the similar jobs results should not include a job with that same ID.

**Validates: Requirements 11.5, 16.6**

### Property 37: Similar Jobs Empty State

*For any* job where no similar jobs are found, the Similar Jobs section should display "No similar jobs found".

**Validates: Requirements 11.6, 16.7**

### Property 38: Similar Jobs Response Structure

*For any* similar jobs API request, the response should include success status (boolean), count (number), and jobs array.

**Validates: Requirements 16.5**

### Sidebar and Responsive Properties

### Property 39: Recommended Jobs Limit

*For any* recommended jobs query, the Fresh Career Picks sidebar should display no more than 5 jobs.

**Validates: Requirements 12.2**

### Property 40: Recommended Job Display

*For any* recommended job in the sidebar, the rendered element should include job title, company name, location, and salary information.

**Validates: Requirements 12.3**

### Property 41: Recommended Job Navigation

*For any* recommended job in the sidebar, clicking the job should navigate to `/job-seeker/jobs/:id` where `:id` is that job's identifier.

**Validates: Requirements 12.4**

### Property 42: Sidebar Responsive Hiding

*For any* viewport width less than 1024 pixels, the Fresh Career Picks sidebar should not be visible in the DOM or should have display:none styling.

**Validates: Requirements 12.5, 13.3**

### Property 43: Mobile Touch Targets

*For any* interactive element (button, link) on mobile viewports (<768px), the element should have minimum dimensions of 44x44 pixels for touch accessibility.

**Validates: Requirements 13.5**

### Error Handling and Retry Properties

### Property 44: Error Message Display

*For any* failed job fetch (status === 'failed'), the JobDetailsPage should display an error message with a retry button.

**Validates: Requirements 14.3**

### Property 45: Retry Action Dispatch

*For any* error state with a retry button, clicking the retry button should re-dispatch the fetchJobById action with the same job ID.

**Validates: Requirements 14.4**

### Report Functionality Properties

### Property 46: Report Modal Opening

*For any* job details page, clicking the "Report/Repost" button should open a modal with reporting options.

**Validates: Requirements 10.2**

### Property 47: Report Submission

*For any* report submission with a job ID and reason, the API should create a record in the job_reports table with the job ID, reason, and optional details.

**Validates: Requirements 10.4**

### Property 48: Report Confirmation

*For any* successful report submission, the JobDetailsPage should display a confirmation message.

**Validates: Requirements 10.5**

### Redux State Management Properties

### Property 49: Redux State Machine

*For any* async thunk (fetchJobById, fetchSimilarJobs), the Redux state should transition through the correct status sequence: 'idle' → 'loading' (on pending) → 'succeeded' (on fulfilled) OR 'failed' (on rejected).

**Validates: Requirements 17.5, 17.6, 17.7**

### Property 50: Clear Selected Job

*For any* Redux state with a selectedJob value, dispatching the clearSelectedJob action should reset selectedJob to null and status to 'idle'.

**Validates: Requirements 17.8**

### Property 51: Navigation Cache Behavior

*For any* job that has been previously fetched and is still in Redux state, navigating back to that job's details page should not trigger a new API request.

**Validates: Requirements 21.5**

### Accessibility Properties

### Property 52: Semantic HTML Structure

*For any* rendered JobDetailsPage, the DOM should include semantic HTML elements: main, header, section, and article elements with appropriate hierarchy.

**Validates: Requirements 20.1**

### Property 53: Image Alt Text

*For any* image element (including company logos) in the JobDetailsPage, the element should have a non-empty alt attribute.

**Validates: Requirements 20.2**

### Property 54: Keyboard Accessibility

*For any* interactive element (button, link, card) in the JobDetailsPage, the element should be keyboard accessible (tabIndex >= 0 or naturally focusable).

**Validates: Requirements 20.3**

### Property 55: Icon Button ARIA Labels

*For any* button containing only an icon (no visible text), the button should have an aria-label attribute describing its action.

**Validates: Requirements 20.5**

### Property 56: Dynamic Content Announcements

*For any* dynamic content change (loading complete, error occurred, data updated), the change should be announced to screen readers via an element with aria-live="polite" or aria-live="assertive".

**Validates: Requirements 20.7**

### Bookmark Properties

### Property 57: Bookmark Action

*For any* job, clicking the bookmark button should trigger a bookmark save action with the job ID.

**Validates: Requirements 23.2**

### Property 58: Bookmark Visual State

*For any* job that is already bookmarked, the bookmark button should display a filled/active visual state.

**Validates: Requirements 23.3**

### Property 59: Unbookmark Action

*For any* bookmarked job, clicking the filled bookmark button should trigger an unbookmark action to remove the job from bookmarks.

**Validates: Requirements 23.4**

### Property 60: Bookmark Notification

*For any* bookmark or unbookmark action, the system should display a toast notification confirming the action.

**Validates: Requirements 23.5**

### Property 61: Bookmark Persistence

*For any* bookmarked job, the bookmark state should persist after page refresh (stored in localStorage or backend).

**Validates: Requirements 23.6**

### Analytics Properties

### Property 62: Page View Tracking

*For any* JobDetailsPage load, the system should track a page view event containing the job identifier.

**Validates: Requirements 24.1**

### Property 63: Action Event Tracking

*For any* user action (Apply Now click, Cover Letter click, Similar Job click, Report submission), the system should track an event with the action type and job identifier.

**Validates: Requirements 24.2, 24.3, 24.4, 24.5**

### Property 64: Analytics Event Structure

*For any* tracked event, the event data should include user identifier (if available), job identifier, timestamp, and action type.

**Validates: Requirements 24.7**


## Error Handling

### Frontend Error Handling

**Network Errors**:
```typescript
// In Redux async thunks
try {
  const response = await axios.get(`${API_URL}/jobs/${jobId}`);
  return response.data.job;
} catch (error: any) {
  if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
    return rejectWithValue('Network connection failed. Please check your internet connection.');
  }
  if (error.response?.status === 404) {
    return rejectWithValue('Job not found');
  }
  if (error.response?.status === 500) {
    return rejectWithValue('Server error. Please try again later.');
  }
  return rejectWithValue(error.response?.data?.message || 'Failed to fetch job details');
}
```

**Invalid Job ID Handling**:
```typescript
// In JobDetailsPage component
useEffect(() => {
  const jobId = parseInt(id);
  
  if (!id || isNaN(jobId) || jobId <= 0) {
    // Invalid ID - redirect to jobs list
    navigate('/job-seeker/jobs', { 
      replace: true,
      state: { error: 'Invalid job identifier' }
    });
    return;
  }
  
  dispatch(fetchJobById(jobId));
}, [id, dispatch, navigate]);
```

**Component Error Boundaries**:
```typescript
// Wrap JobDetailsPage in error boundary
class JobDetailsErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error, errorInfo) {
    console.error('JobDetailsPage error:', error, errorInfo);
    // Log to error tracking service (e.g., Sentry)
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <div className="error-container">
          <h2>Something went wrong</h2>
          <p>We're sorry, but we couldn't load this job.</p>
          <button onClick={() => window.location.href = '/job-seeker/jobs'}>
            Return to Jobs List
          </button>
        </div>
      );
    }
    
    return this.props.children;
  }
}
```

**Missing Data Handling**:
```typescript
// Graceful degradation for missing fields
const displaySalary = job.salary_min && job.salary_max
  ? `$${Math.round(job.salary_min/1000)}k - $${Math.round(job.salary_max/1000)}k`
  : 'Not disclosed';

const displayLocation = [job.city, job.state, job.country]
  .filter(Boolean)
  .join(', ') || 'Location not specified';

const displaySkills = job.skills?.length > 0
  ? job.skills
  : [];
```

**Retry Mechanism**:
```typescript
// Retry with exponential backoff
const [retryCount, setRetryCount] = useState(0);
const maxRetries = 3;

const handleRetry = () => {
  if (retryCount < maxRetries) {
    setRetryCount(prev => prev + 1);
    const delay = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
    
    setTimeout(() => {
      dispatch(fetchJobById(parseInt(id)));
    }, delay);
  } else {
    // Max retries reached
    toast.error('Unable to load job. Please try again later.');
  }
};
```

### Backend Error Handling

**Input Validation**:
```typescript
@Get(':id')
async getJobById(@Param('id') id: string) {
  // Validate ID format
  const jobId = parseInt(id, 10);
  if (isNaN(jobId) || jobId <= 0) {
    throw new HttpException(
      {
        success: false,
        message: 'Invalid job ID format',
        statusCode: 400
      },
      HttpStatus.BAD_REQUEST
    );
  }
  
  // ... rest of implementation
}
```

**Database Error Handling**:
```typescript
async getJobById(id: number): Promise<RawJob | null> {
  try {
    const job = await this.jobRepository.findOne({
      where: { id, status: true },
      relations: ['company']
    });
    
    return job;
  } catch (error) {
    this.logger.error(`Database error fetching job ${id}:`, error);
    throw new HttpException(
      {
        success: false,
        message: 'Database error occurred',
        statusCode: 500
      },
      HttpStatus.INTERNAL_SERVER_ERROR
    );
  }
}
```

**Not Found Handling**:
```typescript
const job = await this.jobsService.getJobById(jobId);

if (!job) {
  throw new HttpException(
    {
      success: false,
      message: 'Job not found',
      statusCode: 404
    },
    HttpStatus.NOT_FOUND
  );
}
```

**Rate Limiting**:
```typescript
// Apply rate limiting to prevent abuse
@UseGuards(ThrottlerGuard)
@Throttle(10, 60) // 10 requests per 60 seconds
@Get(':id')
async getJobById(@Param('id') id: string) {
  // ... implementation
}
```

**Logging and Monitoring**:
```typescript
// Log all errors for monitoring
this.logger.error(`Failed to fetch job ${jobId}`, {
  error: error.message,
  stack: error.stack,
  timestamp: new Date().toISOString(),
  userId: request?.user?.id
});

// Send to monitoring service (e.g., DataDog, New Relic)
this.monitoringService.trackError('job_fetch_failed', {
  jobId,
  errorType: error.name,
  statusCode: error.response?.status
});
```

### Error Messages

**User-Friendly Error Messages**:
- Network Error: "Unable to connect. Please check your internet connection and try again."
- 404 Not Found: "This job posting is no longer available. It may have been filled or removed."
- 500 Server Error: "We're experiencing technical difficulties. Please try again in a few moments."
- Invalid ID: "Invalid job link. Please return to the jobs list and try again."
- Timeout: "Request timed out. Please check your connection and try again."

**Error Message Display**:
```typescript
// Error state component
function ErrorDisplay({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto mt-20 p-8 bg-red-50 rounded-2xl border border-red-100"
    >
      <div className="text-center">
        <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to Load Job</h2>
        <p className="text-gray-600 mb-6">{error}</p>
        <div className="flex gap-3 justify-center">
          <button
            onClick={onRetry}
            className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors"
          >
            Try Again
          </button>
          <Link
            to="/job-seeker/jobs"
            className="px-6 py-2 bg-white text-gray-700 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            Back to Jobs
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
```

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests for comprehensive coverage:

- **Unit Tests**: Verify specific examples, edge cases, error conditions, and integration points
- **Property Tests**: Verify universal properties across all inputs using randomized test data

Together, these approaches ensure both concrete correctness (unit tests) and general correctness (property tests).

### Property-Based Testing

**Library Selection**: 
- **Frontend**: `fast-check` (JavaScript/TypeScript property-based testing library)
- **Backend**: `fast-check` for NestJS services

**Configuration**:
```typescript
// Each property test should run minimum 100 iterations
import fc from 'fast-check';

fc.assert(
  fc.property(
    // ... arbitraries
    (input) => {
      // ... test logic
    }
  ),
  { numRuns: 100 } // Minimum 100 iterations
);
```

**Test Tagging**:
Each property test must include a comment referencing the design document property:

```typescript
/**
 * Feature: job-details-page, Property 1: Job Card Navigation
 * 
 * For any job card with a valid job ID, clicking the card should navigate 
 * to the URL path /job-seeker/jobs/:id where :id matches the job's identifier.
 */
test('job card navigation property', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 100000 }), // Generate random job IDs
      (jobId) => {
        // Test implementation
      }
    ),
    { numRuns: 100 }
  );
});
```

### Property Test Examples

**Property 7: API Response Completeness**
```typescript
/**
 * Feature: job-details-page, Property 7: API Response Completeness
 * 
 * For any valid job ID, the API response should include all required fields.
 */
describe('API Response Completeness Property', () => {
  it('should return all required fields for any valid job', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000 }), // Random job ID
        async (jobId) => {
          // Create test job in database
          const testJob = await createTestJob(jobId);
          
          // Fetch via API
          const response = await request(app.getHttpServer())
            .get(`/api/jobs/${jobId}`)
            .expect(200);
          
          // Verify all required fields exist
          expect(response.body.success).toBe(true);
          expect(response.body.job).toHaveProperty('id');
          expect(response.body.job).toHaveProperty('job_title');
          expect(response.body.job).toHaveProperty('job_description');
          expect(response.body.job).toHaveProperty('company');
          expect(response.body.job.company).toHaveProperty('company_name');
          expect(response.body.job.company).toHaveProperty('logo_url');
          expect(response.body.job).toHaveProperty('city');
          expect(response.body.job).toHaveProperty('state');
          expect(response.body.job).toHaveProperty('country');
          expect(response.body.job).toHaveProperty('salary_min');
          expect(response.body.job).toHaveProperty('salary_max');
          expect(response.body.job).toHaveProperty('skills');
          expect(response.body.job).toHaveProperty('job_link');
          expect(response.body.job).toHaveProperty('experience_years');
          expect(response.body.job).toHaveProperty('education_qualification');
          expect(response.body.job).toHaveProperty('industry');
          expect(response.body.job).toHaveProperty('job_level');
          expect(response.body.job).toHaveProperty('job_work_mode');
          expect(response.body.job).toHaveProperty('post_date');
          
          // Cleanup
          await deleteTestJob(jobId);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 22: Keywords Truncation**
```typescript
/**
 * Feature: job-details-page, Property 22: Keywords Truncation
 * 
 * For any job with more than 15 skills, the Job Match Keywords section 
 * should display only the first 15 skills.
 */
describe('Keywords Truncation Property', () => {
  it('should display maximum 15 keywords for any job with more skills', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 16, maxLength: 50 }), // Generate 16-50 skills
        (skills) => {
          const job = { ...mockJob, skills };
          
          render(<JobMatchKeywords skills={job.skills} />);
          
          const renderedTags = screen.getAllByRole('listitem');
          expect(renderedTags).toHaveLength(15);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 34: Similar Jobs Matching Criteria**
```typescript
/**
 * Feature: job-details-page, Property 34: Similar Jobs Matching Criteria
 * 
 * For any job, the similar jobs results should include only jobs that match 
 * at least one of: same job_title, overlapping skills (minimum 3), or same company.
 */
describe('Similar Jobs Matching Criteria Property', () => {
  it('should return only jobs matching at least one criterion', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          jobTitle: fc.string({ minLength: 5, maxLength: 50 }),
          skills: fc.array(fc.string(), { minLength: 5, maxLength: 20 }),
          companyId: fc.integer({ min: 1, max: 100 })
        }),
        async (sourceJob) => {
          // Create source job
          const job = await createTestJob(sourceJob);
          
          // Fetch similar jobs
          const response = await request(app.getHttpServer())
            .get(`/api/jobs/${job.id}/similar`)
            .expect(200);
          
          // Verify each similar job matches at least one criterion
          for (const similarJob of response.body.jobs) {
            const titleMatch = similarJob.job_title.toLowerCase().includes(
              sourceJob.jobTitle.toLowerCase()
            );
            const skillsMatch = similarJob.skills.filter(
              s => sourceJob.skills.includes(s)
            ).length >= 3;
            const companyMatch = similarJob.our_company_id === sourceJob.companyId;
            
            expect(titleMatch || skillsMatch || companyMatch).toBe(true);
          }
          
          // Cleanup
          await deleteTestJob(job.id);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Unit Testing Strategy

**Component Tests** (React Testing Library + Jest):
```typescript
describe('JobDetailsPage', () => {
  // Specific example tests
  it('should display Google job with correct information', () => {
    const googleJob = {
      id: 1,
      job_title: 'Senior Software Engineer',
      company: { company_name: 'Google', logo_url: 'google.png' },
      // ... other fields
    };
    
    render(<JobDetailsPage />, {
      preloadedState: { jobs: { selectedJob: googleJob } }
    });
    
    expect(screen.getByText('Senior Software Engineer')).toBeInTheDocument();
    expect(screen.getByText('Google')).toBeInTheDocument();
  });
  
  // Edge case tests
  it('should handle job with no skills gracefully', () => {
    const jobWithoutSkills = { ...mockJob, skills: [] };
    
    render(<JobDetailsPage />, {
      preloadedState: { jobs: { selectedJob: jobWithoutSkills } }
    });
    
    expect(screen.queryByText('Job Match Keywords')).not.toBeInTheDocument();
    expect(screen.getByText('No specific skills listed')).toBeInTheDocument();
  });
  
  // Error condition tests
  it('should display error message when job fetch fails', () => {
    render(<JobDetailsPage />, {
      preloadedState: { 
        jobs: { 
          selectedJob: null, 
          status: 'failed', 
          error: 'Network error' 
        } 
      }
    });
    
    expect(screen.getByText(/Unable to Load Job/i)).toBeInTheDocument();
    expect(screen.getByText(/Network error/i)).toBeInTheDocument();
  });
  
  // Integration tests
  it('should navigate to similar job when clicked', async () => {
    const user = userEvent.setup();
    const navigate = jest.fn();
    jest.mock('react-router-dom', () => ({
      ...jest.requireActual('react-router-dom'),
      useNavigate: () => navigate
    }));
    
    render(<SimilarJobsSection jobs={mockSimilarJobs} />);
    
    const firstJobCard = screen.getAllByRole('button')[0];
    await user.click(firstJobCard);
    
    expect(navigate).toHaveBeenCalledWith('/job-seeker/jobs/2');
  });
});
```

**Redux Tests** (Jest):
```typescript
describe('jobsSlice', () => {
  // State transition tests
  it('should update status to loading when fetchJobById is pending', () => {
    const state = jobsReducer(
      initialState,
      fetchJobById.pending('', 1)
    );
    
    expect(state.selectedJobStatus).toBe('loading');
  });
  
  it('should update selectedJob when fetchJobById succeeds', () => {
    const mockJob = { id: 1, job_title: 'Engineer' };
    const state = jobsReducer(
      initialState,
      fetchJobById.fulfilled(mockJob, '', 1)
    );
    
    expect(state.selectedJob).toEqual(mockJob);
    expect(state.selectedJobStatus).toBe('succeeded');
  });
  
  // Error handling tests
  it('should set error message when fetchJobById fails', () => {
    const state = jobsReducer(
      initialState,
      fetchJobById.rejected(new Error('Network error'), '', 1)
    );
    
    expect(state.selectedJobStatus).toBe('failed');
    expect(state.error).toBe('Network error');
  });
});
```

**API Tests** (Supertest + Jest):
```typescript
describe('Jobs API', () => {
  // Success cases
  it('should return job details for valid ID', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/jobs/1')
      .expect(200);
    
    expect(response.body.success).toBe(true);
    expect(response.body.job).toHaveProperty('id', 1);
  });
  
  // Error cases
  it('should return 404 for non-existent job', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/jobs/999999')
      .expect(404);
    
    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain('not found');
  });
  
  it('should return 400 for invalid job ID format', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/jobs/invalid')
      .expect(400);
    
    expect(response.body.message).toContain('Invalid');
  });
  
  // Performance tests
  it('should respond within 200ms for 95% of requests', async () => {
    const times: number[] = [];
    
    for (let i = 0; i < 100; i++) {
      const start = Date.now();
      await request(app.getHttpServer()).get('/api/jobs/1');
      times.push(Date.now() - start);
    }
    
    times.sort((a, b) => a - b);
    const p95 = times[94]; // 95th percentile
    
    expect(p95).toBeLessThan(200);
  });
});
```

### Test Coverage Goals

- **Unit Test Coverage**: Minimum 80% code coverage
- **Property Test Coverage**: All 64 correctness properties implemented
- **Integration Test Coverage**: All API endpoints and Redux flows
- **E2E Test Coverage**: Critical user journeys (view job, apply, bookmark)

### Test Organization

```
frontend/
├── src/
│   ├── pages/job-seeker/jobs/
│   │   ├── JobDetailsPage.tsx
│   │   └── __tests__/
│   │       ├── JobDetailsPage.test.tsx
│   │       └── JobDetailsPage.properties.test.tsx
│   ├── components/job-seeker/jobs/
│   │   ├── JobDetailsHeader.tsx
│   │   └── __tests__/
│   │       ├── JobDetailsHeader.test.tsx
│   │       └── JobDetailsHeader.properties.test.tsx
│   └── store/slices/
│       ├── jobsSlice.ts
│       └── __tests__/
│           ├── jobsSlice.test.ts
│           └── jobsSlice.properties.test.ts

backend/
├── src/schedulingjobs/jobs/
│   ├── controllers/
│   │   ├── jobs.controller.ts
│   │   └── __tests__/
│   │       ├── jobs.controller.spec.ts
│   │       └── jobs.controller.properties.spec.ts
│   └── services/
│       ├── jobs.service.ts
│       └── __tests__/
│           ├── jobs.service.spec.ts
│           └── jobs.service.properties.spec.ts
```

### Continuous Integration

- Run all tests on every pull request
- Block merges if tests fail or coverage drops below threshold
- Run property tests with increased iterations (1000) in CI
- Generate coverage reports and track trends
- Run E2E tests on staging environment before production deployment

