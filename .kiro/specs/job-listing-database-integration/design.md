# Design Document: Job Listing Database Integration

## Overview

This feature integrates the `api.get_jobs()` stored procedure into the job listing page, enabling comprehensive job searching with filtering, sorting, and pagination. The implementation connects the existing frontend job listing UI with the database through a new backend API endpoint.

### Architecture Goals

- Seamless integration with existing NestJS backend and React/Redux frontend
- Efficient data fetching using PostgreSQL stored procedures with cursor-based results
- Comprehensive filtering capabilities across 13 different criteria
- Real-time location autocomplete using Geolocation API
- Maintainable separation between UI, API, and database layers

### Key Components

1. **Frontend Filter Form**: Modal UI component with 13 filter controls
2. **Frontend Job Listing Page**: Main page displaying filtered job results
3. **Backend API Endpoint**: NestJS controller and service for job search
4. **Database Stored Procedure**: PostgreSQL procedure `api.get_jobs()` for data retrieval
5. **Geolocation Integration**: External API for location autocomplete

## Architecture

### System Architecture

```mermaid
graph TB
    subgraph Frontend
        A[JobPage Component] --> B[FiltersForm Component]
        A --> C[Redux Store - jobsSlice]
        B --> D[Geolocation API Client]
    end
    
    subgraph Backend
        E[JobsController] --> F[JobsService]
        F --> G[Database Connection Pool]
    end
    
    subgraph Database
        G --> H[api.get_jobs Stored Procedure]
        H --> I[api.raw_jobs Table]
        H --> J[api.company Table]
        H --> K[md.skills Table]
        H --> L[md.industry Table]
        H --> M[job_roles Table]
    end
    
    subgraph External
        N[Geolocation API]
    end
    
    C -->|HTTP Request| E
    D -->|HTTP Request| N
    
    style A fill:#e1f5ff
    style B fill:#e1f5ff
    style E fill:#fff4e1
    style F fill:#fff4e1
    style H fill:#e8f5e9
```

### Data Flow

1. **Initial Page Load**:
   - JobPage component mounts
   - Dispatches `fetchRecentJobs` action
   - Backend calls `api.get_jobs()` with no filters
   - Results displayed in UI

2. **Filter Application**:
   - User opens FiltersForm modal
   - Form fetches skills, industries, and job roles data
   - User selects filter criteria
   - On submit, filter state updates in Redux
   - JobPage detects state change and triggers new API call
   - Backend calls `api.get_jobs()` with filter parameters
   - Filtered results displayed in UI

3. **Location Autocomplete**:
   - User types in location field
   - Input debounced (300ms)
   - Geolocation API called with input text
   - Suggestions displayed in dropdown
   - User selects location from suggestions

### Technology Stack

- **Frontend**: React 18, TypeScript, Redux Toolkit, TailwindCSS
- **Backend**: NestJS, TypeScript, TypeORM
- **Database**: PostgreSQL 14+
- **External APIs**: Geolocation API (e.g., Geoapify)

## Components and Interfaces

### Frontend Components

#### 1. FiltersForm Component

**Location**: `frontend/src/components/jobs/FiltersForm.tsx`

**Props Interface**:
```typescript
interface FiltersFormProps {
  open: boolean;
  onClose: () => void;
  onSave: (filters: JobFilters) => void;
}
```

**State Interface**:
```typescript
interface JobFilters {
  jobMode: string[];           // ['Remote', 'Hybrid', 'Full Time', 'Contract']
  locations: string[];         // ['New York, NY', 'San Francisco, CA']
  salaryMin: number | null;
  salaryMax: number | null;
  workAuth: string[];          // ['H1B', 'US Citizen', 'Green Card']
  skills: number[];            // Skill IDs from md.skills
  industries: number[];        // Industry IDs from md.industry
  jobRoles: number[];          // Role IDs from job_roles
  jobLevels: string[];         // ['Entry Level', 'Mid Level', 'Senior Level']
  experienceMin: number | null;
  experienceMax: number | null;
  companySizeMin: number | null;
  companySizeMax: number | null;
  postedWithinDays: number | null;  // 0, 1, 7, 14, 21, 30
}
```

**Key Methods**:
- `fetchSkills()`: Loads skills from backend
- `fetchIndustries()`: Loads industries from backend
- `fetchJobRoles()`: Loads job roles from backend
- `handleLocationInput(text)`: Debounced location autocomplete
- `handleSubmit()`: Validates and saves filters

#### 2. JobPage Component

**Location**: `frontend/src/pages/job-seeker/jobs/JobPage.tsx`

**Redux Integration**:
```typescript
// Selectors
const jobs = useSelector((state: RootState) => state.jobs.jobs);
const filters = useSelector((state: RootState) => state.jobs.filters);
const pagination = useSelector((state: RootState) => state.jobs.pagination);
const sortOptions = useSelector((state: RootState) => state.jobs.sortOptions);

// Actions
dispatch(setFilters(newFilters));
dispatch(setPage(pageNumber));
dispatch(setSortOptions({ column, order }));
dispatch(fetchJobs());
```

### Backend Components

#### 1. JobsController

**Location**: `backend/src/schedulingjobs/jobs/controllers/jobs.controller.ts`

**New Endpoint**:
```typescript
@Get('search')
async searchJobs(
  @Query() query: SearchJobsDto,
  @Req() request: Request
): Promise<SearchJobsResponse> {
  const userId = request.user?.id;
  return this.jobsService.searchJobs(query, userId);
}
```

#### 2. JobsService

**Location**: `backend/src/schedulingjobs/jobs/services/jobs.service.ts`

**New Method**:
```typescript
async searchJobs(
  filters: SearchJobsDto,
  userId: number
): Promise<SearchJobsResponse> {
  // Call stored procedure
  // Parse cursor results
  // Transform data
  // Return structured response
}
```

#### 3. DTOs

**SearchJobsDto** (`backend/src/schedulingjobs/jobs/dto/search-jobs.dto.ts`):
```typescript
export class SearchJobsDto {
  @IsOptional()
  @IsString()
  searchString?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  jobMode?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locations?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  salaryMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  salaryMax?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  workAuth?: string[];

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  skills?: number[];

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  industries?: number[];

  @IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  jobRoles?: number[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  jobLevels?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  experienceMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  experienceMax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  companySizeMin?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  companySizeMax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  postedWithinDays?: number;

  @IsOptional()
  @IsString()
  @IsIn(['post_date', 'salary_max', 'experience_years', 'job_title'])
  sortColumn?: string = 'post_date';

  @IsOptional()
  @IsString()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: string = 'DESC';

  @IsOptional()
  @IsNumber()
  @Min(1)
  pageNo?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}
```

**SearchJobsResponse**:
```typescript
export interface SearchJobsResponse {
  success: boolean;
  jobs: JobWithCompany[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  status: {
    code: number;
    message: string;
  };
}

export interface JobWithCompany {
  // Job fields
  id: number;
  apiJobId: string;
  jobLink: string;
  jobTitle: string;
  jobDescription: string;
  experienceYears: number;
  postDate: Date;
  city: string;
  state: string;
  country: string;
  salaryMin: number;
  salaryMax: number;
  salaryCurrency: string;
  skills: string[];
  jobWorkMode: string;
  jobLevel: string;
  // ... other job fields
  
  // Nested company object
  company: {
    id: number;
    companyName: string;
    logoUrl: string;
    companySize: string;
    companyIndustry: string;
    website: string;
    // ... other company fields
  };
}
```

### Database Interface

#### Stored Procedure Call

**CRITICAL**: The parameter order MUST match the client's stored procedure specification exactly.

```typescript
// In JobsService
async callGetJobsProcedure(params: SearchJobsDto, userId: number) {
  const query = `
    CALL api.get_jobs(
      p_total_count_op     => $1,
      p_status_id_op       => $2,
      p_status_remarks_op  => $3,
      p_user_id            => $4,
      p_client_id          => $5,
      p_search_string      => $6,
      p_sort_column        => $7,
      p_sort_order         => $8,
      p_page_no            => $9,
      p_page_size          => $10,
      p_work_modes         => $11,
      p_locations          => $12,
      p_salary_min         => $13,
      p_salary_max         => $14,
      p_work_auth          => $15,
      p_skills             => $16,
      p_industries         => $17,
      p_experience_min     => $18,
      p_experience_max     => $19,
      p_company_size_min   => $20,
      p_company_size_max   => $21,
      p_job_roles          => $22,
      p_job_levels         => $23,
      p_companies          => $24,
      p_posted_within_days => $25,
      p_investment_stage   => $26,
      p_job_mode           => $27,
      p_responsive         => $28,
      p_job_category       => $29,
      p_result_io          => $30
    );
    FETCH ALL FROM p_result_io;
  `;
  
  const values = [
    0,                                // $1  - p_total_count_op (OUT)
    null,                             // $2  - p_status_id_op (OUT)
    null,                             // $3  - p_status_remarks_op (OUT)
    userId,                           // $4  - p_user_id
    0,                                // $5  - p_client_id
    params.searchString || '',        // $6  - p_search_string
    params.sortColumn || 'post_date', // $7  - p_sort_column
    params.sortOrder || 'DESC',       // $8  - p_sort_order
    params.pageNo || 1,               // $9  - p_page_no
    params.pageSize || 20,            // $10 - p_page_size
    params.jobMode || null,           // $11 - p_work_modes (maps to jobMode filter)
    params.locations || null,         // $12 - p_locations
    params.salaryMin || null,         // $13 - p_salary_min
    params.salaryMax || null,         // $14 - p_salary_max
    params.workAuth || null,          // $15 - p_work_auth
    params.skills || null,            // $16 - p_skills
    params.industries || null,        // $17 - p_industries
    params.experienceMin || null,     // $18 - p_experience_min
    params.experienceMax || null,     // $19 - p_experience_max
    params.companySizeMin || null,    // $20 - p_company_size_min
    params.companySizeMax || null,    // $21 - p_company_size_max
    params.jobRoles || null,          // $22 - p_job_roles
    params.jobLevels || null,         // $23 - p_job_levels
    null,                             // $24 - p_companies (excluded from filters)
    params.postedWithinDays || null,  // $25 - p_posted_within_days
    null,                             // $26 - p_investment_stage (excluded from filters)
    params.jobMode || null,           // $27 - p_job_mode (also maps to jobMode filter)
    null,                             // $28 - p_responsive (excluded from filters)
    null,                             // $29 - p_job_category (excluded from filters)
    'p_result_io'                     // $30 - p_result_io (cursor name)
  ];
  
  return this.dataSource.query(query, values);
}
```

**Parameter Mapping Notes**:
- `p_user_id` is at position 4 (BEFORE p_client_id)
- `p_client_id` is at position 5
- `p_work_modes` (position 11) and `p_job_mode` (position 27) both map to the frontend `jobMode` filter
- `p_work_auth` (position 15) maps to the frontend `workAuth` filter
- `p_company_size_min` and `p_company_size_max` (positions 20-21) map to frontend `companySizeMin` and `companySizeMax`
- `p_companies`, `p_investment_stage`, `p_responsive`, and `p_job_category` are excluded (set to NULL)
- Total of 30 parameters including the cursor name

### External API Integration

#### Geolocation API

**Service**: `frontend/src/services/geolocation.service.ts`

```typescript
export class GeolocationService {
  private apiKey: string;
  private baseUrl: string = 'https://api.geoapify.com/v1/geocode/autocomplete';
  
  async getLocationSuggestions(text: string): Promise<LocationSuggestion[]> {
    const response = await fetch(
      `${this.baseUrl}?text=${encodeURIComponent(text)}&apiKey=${this.apiKey}&limit=5`
    );
    const data = await response.json();
    return data.features.map(feature => ({
      formatted: feature.properties.formatted,
      city: feature.properties.city,
      state: feature.properties.state,
      country: feature.properties.country
    }));
  }
}
```

## Data Models

### Frontend Redux State

```typescript
// jobsSlice.ts
interface JobsState {
  jobs: Job[];
  filters: JobFilters;
  sortOptions: {
    column: string;
    order: 'ASC' | 'DESC';
  };
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}
```

### Database Schema

#### api.raw_jobs Table
- Primary table containing job listings
- Key fields: id, job_title, job_description, skills[], experience_years, salary_min, salary_max, job_work_mode, job_level, city, state, country, post_date, our_company_id

#### api.company Table
- Company information joined with jobs
- Key fields: id, company_name, logo_url, company_size, company_industry, website

#### md.skills Table
- Master data for skills
- Fields: id, skill_name

#### md.industry Table
- Master data for industries
- Fields: id, industry_name

#### job_roles Table
- Master data for job roles
- Fields: id, role_name

### Data Transformation

**Cursor Result → API Response**:
```typescript
function transformCursorToResponse(cursorRows: any[]): JobWithCompany[] {
  return cursorRows.map(row => ({
    id: row.id,
    apiJobId: row.api_job_id,
    jobLink: row.job_link,
    jobTitle: row.job_title,
    jobDescription: row.job_description,
    experienceYears: row.experience_years,
    postDate: row.post_date,
    city: row.city,
    state: row.state,
    country: row.country,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    salaryCurrency: row.salary_currency,
    skills: row.skills,
    jobWorkMode: row.job_work_mode,
    jobLevel: row.job_level,
    company: {
      id: row.company_id,
      companyName: row.company_name,
      logoUrl: row.logo_url,
      companySize: row.company_size,
      companyIndustry: row.company_industry,
      website: row.website
    }
  }));
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After analyzing all acceptance criteria, I identified several areas where properties can be consolidated to avoid redundancy:

1. **UI Structure Properties (2.1-2.15)**: These are all specific examples of form structure that should be tested as individual unit tests, not properties.

2. **Data Fetching Properties (4.1, 5.1, 6.1)**: These are specific examples of initial data loading, not properties.

3. **Multi-select Support (4.4, 5.4, 6.4)**: These are specific UI functionality examples, not properties.

4. **Posted Within Mapping (7.1-7.6)**: These are specific mapping examples that should be tested individually, not as properties.

5. **API Parameter Acceptance (9.1-9.14)**: These are specific interface examples, not properties. The important property is that all parameters are correctly forwarded.

6. **Excluded Parameters (15.1-15.6)**: These are specific examples, not properties.

The following properties represent the unique, testable behaviors that provide comprehensive validation:

### Property 1: API Parameter Forwarding

*For any* set of filter parameters provided by the frontend, the API layer should pass all non-null parameters to the database procedure and pass NULL for any parameters not provided.

**Validates: Requirements 1.1, 9.15, 9.16**

### Property 2: Cursor Data Parsing

*For any* cursor result returned by the database procedure, the API layer should parse it into a structured response with all job fields and nested company objects properly mapped.

**Validates: Requirements 1.2**

### Property 3: User ID Inclusion

*For any* API call to search jobs, the user_id parameter should be included in the database procedure call.

**Validates: Requirements 1.3**

### Property 4: Location API Debouncing

*For any* sequence of rapid location input changes within 300ms, only the final input value should trigger a geolocation API call.

**Validates: Requirements 3.4, 14.3**

### Property 5: Location Suggestion Display

*For any* set of location suggestions returned by the geolocation API, they should be displayed in a dropdown below the location field.

**Validates: Requirements 3.2**

### Property 6: Location Selection Population

*For any* location selected from the suggestions dropdown, the location field should be populated with that selected value.

**Validates: Requirements 3.3**

### Property 7: Skill ID Mapping

*For any* skill name selected in the filter form, the corresponding skill ID from the skills table should be stored in the filter state.

**Validates: Requirements 4.3, 4.5**

### Property 8: Skill Name Display

*For any* set of skills fetched from the database, their names should be displayed in the skills dropdown.

**Validates: Requirements 4.2**

### Property 9: Industry ID Mapping

*For any* industry name selected in the filter form, the corresponding industry ID from the industry table should be stored in the filter state.

**Validates: Requirements 5.3, 5.5**

### Property 10: Industry Name Display

*For any* set of industries fetched from the database, their names should be displayed in the industry dropdown.

**Validates: Requirements 5.2**

### Property 11: Job Role ID Mapping

*For any* job role name selected in the filter form, the corresponding role ID from the job roles table should be stored in the filter state.

**Validates: Requirements 6.3, 6.5**

### Property 12: Job Role Name Display

*For any* set of job roles fetched from the database, their names should be displayed in the job roles dropdown.

**Validates: Requirements 6.2**

### Property 13: Posted Within Days Mapping

*For any* "posted within" selection, the filter state should contain the corresponding numeric days value (Today→0, Yesterday→1, 1 week→7, 2 weeks→14, 3 weeks→21, 1 month→30).

**Validates: Requirements 7.7**

### Property 14: Filter State Update on Submit

*For any* set of filter values in the form, submitting the form should update the filter state with all those values.

**Validates: Requirements 8.3**

### Property 15: API Call on Filter Change

*For any* change to the filter state, a new API call should be triggered with the updated filter parameters.

**Validates: Requirements 8.4, 12.2**

### Property 16: Filter State Preservation

*For any* existing filter state, reopening the filter form should display those previously selected values.

**Validates: Requirements 8.6**

### Property 17: Sort Column Validation

*For any* sort_column value provided to the API, it should be validated against the allowed column names (post_date, salary_max, experience_years, job_title) before invoking the database procedure.

**Validates: Requirements 10.3**

### Property 18: Sort Parameter Passing

*For any* sort option selected by the user, both sort_column and sort_order parameters should be passed to the API layer.

**Validates: Requirements 10.1, 10.2**

### Property 19: Pagination Parameter Passing

*For any* pagination state (page number and page size), these parameters should be passed to the API layer.

**Validates: Requirements 11.1, 11.3**

### Property 20: Page Navigation Triggers Fetch

*For any* page navigation action, the page_no parameter should be updated and a new API call should be triggered.

**Validates: Requirements 11.2**

### Property 21: Pagination Metadata Response

*For any* successful database response, the API should return pagination metadata including total count, current page, and total pages.

**Validates: Requirements 11.4**

### Property 22: API Call on Sort Change

*For any* change to sort parameters, a new API call should be triggered with the updated sort parameters.

**Validates: Requirements 12.3**

### Property 23: API Call on Pagination Change

*For any* change to pagination parameters, a new API call should be triggered with the updated pagination parameters.

**Validates: Requirements 12.4**

### Property 24: Error Message Display

*For any* error response from the API, an appropriate error message should be displayed to the user.

**Validates: Requirements 12.6**

### Property 25: Job Listings Rendering

*For any* successful API response with job data, the job listings should be rendered in the UI.

**Validates: Requirements 12.7**

### Property 26: Numeric Parameter Validation

*For any* numeric parameter (salary range, experience range, page_no, page_size), the API should validate that it contains a valid numeric value.

**Validates: Requirements 13.1**

### Property 27: Array Parameter Validation

*For any* array parameter, the API should validate that it contains a valid array structure.

**Validates: Requirements 13.2**

### Property 28: Invalid Parameter Error Response

*For any* invalid parameter value, the API should return a validation error with details about the invalid value.

**Validates: Requirements 13.4**

### Property 29: Input Sanitization

*For any* input parameter, the API should sanitize it to prevent SQL injection attacks.

**Validates: Requirements 13.6**

### Property 30: Search Result Caching

*For any* identical search request made within 30 seconds, the cached result should be returned instead of making a new API call.

**Validates: Requirements 14.4**

### Property 31: System Parameters Inclusion

*For any* API call to the database procedure, the required system parameters (p_user_id, p_client_id, p_status_id_op, p_status_remarks_op, p_total_count_op) should be included with appropriate values.

**Validates: Requirements 15.7**

## Error Handling

### Frontend Error Handling

#### 1. API Request Errors

**Scenario**: Backend API is unreachable or returns 5xx error

**Handling**:
- Display user-friendly error message: "Unable to load jobs. Please try again."
- Log error details to console for debugging
- Maintain previous job listings if available
- Provide retry button

**Implementation**:
```typescript
try {
  const response = await dispatch(fetchJobs(filters));
  if (response.error) {
    showToast('Unable to load jobs. Please try again.', 'error');
  }
} catch (error) {
  console.error('Job fetch error:', error);
  showToast('Network error. Please check your connection.', 'error');
}
```

#### 2. Validation Errors

**Scenario**: User provides invalid filter values (e.g., salary_min > salary_max)

**Handling**:
- Validate on frontend before API call
- Display inline validation messages
- Prevent form submission until valid

**Implementation**:
```typescript
function validateFilters(filters: JobFilters): ValidationResult {
  const errors: string[] = [];
  
  if (filters.salaryMin && filters.salaryMax && filters.salaryMin > filters.salaryMax) {
    errors.push('Minimum salary cannot exceed maximum salary');
  }
  
  if (filters.experienceMin && filters.experienceMax && filters.experienceMin > filters.experienceMax) {
    errors.push('Minimum experience cannot exceed maximum experience');
  }
  
  return { valid: errors.length === 0, errors };
}
```

#### 3. Geolocation API Errors

**Scenario**: Geolocation API fails or times out

**Handling**:
- Allow manual location entry
- Display message: "Location suggestions unavailable"
- Don't block filter form submission

**Implementation**:
```typescript
async function fetchLocationSuggestions(text: string) {
  try {
    const suggestions = await geolocationService.getSuggestions(text);
    setLocationSuggestions(suggestions);
  } catch (error) {
    console.warn('Geolocation API error:', error);
    setLocationSuggestions([]);
    // User can still type manually
  }
}
```

#### 4. Empty Results

**Scenario**: No jobs match the filter criteria

**Handling**:
- Display friendly message: "No jobs found matching your criteria"
- Suggest removing some filters
- Show "Clear Filters" button

### Backend Error Handling

#### 1. Database Connection Errors

**Scenario**: Database is unreachable or connection pool exhausted

**Handling**:
- Return 503 Service Unavailable
- Log error with full stack trace
- Include retry-after header

**Implementation**:
```typescript
try {
  const result = await this.callGetJobsProcedure(params, userId);
  return result;
} catch (error) {
  this.logger.error('Database connection error', error.stack);
  throw new HttpException(
    {
      success: false,
      message: 'Service temporarily unavailable. Please try again.',
      statusCode: 503
    },
    HttpStatus.SERVICE_UNAVAILABLE
  );
}
```

#### 2. Stored Procedure Errors

**Scenario**: Stored procedure returns error status

**Handling**:
- Parse p_status_id_op and p_status_remarks_op
- Return 400 Bad Request for validation errors
- Return 500 Internal Server Error for database errors
- Log full error details

**Implementation**:
```typescript
if (result.status_id !== 0) {
  this.logger.error(`Stored procedure error: ${result.status_remarks}`);
  
  const statusCode = result.status_id < 100 
    ? HttpStatus.BAD_REQUEST 
    : HttpStatus.INTERNAL_SERVER_ERROR;
    
  throw new HttpException(
    {
      success: false,
      message: result.status_remarks || 'Database error occurred',
      statusCode
    },
    statusCode
  );
}
```

#### 3. Parameter Validation Errors

**Scenario**: Invalid parameters provided by frontend

**Handling**:
- Use class-validator decorators in DTO
- Return 400 Bad Request with validation details
- Include field-specific error messages

**Implementation**:
```typescript
// Automatic validation via NestJS ValidationPipe
// Returns structured error response:
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "salaryMin",
      "message": "salaryMin must be a positive number"
    }
  ],
  "statusCode": 400
}
```

#### 4. SQL Injection Prevention

**Scenario**: Malicious input in filter parameters

**Handling**:
- Use parameterized queries exclusively
- Never concatenate user input into SQL
- Sanitize array inputs
- Validate sort_column against whitelist

**Implementation**:
```typescript
const ALLOWED_SORT_COLUMNS = ['post_date', 'salary_max', 'experience_years', 'job_title'];

function validateSortColumn(column: string): string {
  if (!ALLOWED_SORT_COLUMNS.includes(column)) {
    throw new BadRequestException(`Invalid sort column: ${column}`);
  }
  return column;
}
```

### Database Error Handling

#### Stored Procedure Error Handling

```sql
CREATE OR REPLACE PROCEDURE api.get_jobs(...)
LANGUAGE plpgsql
AS $$
BEGIN
  -- Set default success status
  p_status_id_op := 0;
  p_status_remarks_op := 'Success';
  
  -- Main logic here
  
EXCEPTION
  WHEN OTHERS THEN
    p_status_id_op := 500;
    p_status_remarks_op := SQLERRM;
    p_total_count_op := 0;
    
    -- Log error
    RAISE WARNING 'Error in get_jobs: %', SQLERRM;
    
    -- Return empty cursor
    OPEN p_result_io FOR SELECT NULL WHERE FALSE;
END;
$$;
```

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, and error conditions
- **Property tests**: Verify universal properties across all inputs
- Both approaches are complementary and necessary

### Unit Testing

#### Frontend Unit Tests

**Framework**: Jest + React Testing Library

**Test Files**:
1. `FiltersForm.test.tsx`
   - Renders all 13 filter controls
   - Opens/closes modal correctly
   - Fetches skills/industries/roles on mount
   - Handles form submission
   - Handles form cancellation
   - Validates salary range
   - Validates experience range
   - Maps posted within selections to days

2. `JobPage.test.tsx`
   - Renders job listings
   - Displays loading state
   - Displays error state
   - Handles pagination
   - Handles sorting
   - Opens filter modal
   - Applies filters

3. `geolocation.service.test.ts`
   - Fetches location suggestions
   - Handles API errors gracefully
   - Debounces input correctly

**Example Unit Test**:
```typescript
describe('FiltersForm', () => {
  it('should map "Today" to 0 days', () => {
    render(<FiltersForm open={true} onClose={jest.fn()} onSave={jest.fn()} />);
    
    const postedWithinSelect = screen.getByLabelText('Posted Within');
    fireEvent.change(postedWithinSelect, { target: { value: 'Today' } });
    
    const submitButton = screen.getByText('Update');
    fireEvent.click(submitButton);
    
    expect(mockOnSave).toHaveBeenCalledWith(
      expect.objectContaining({ postedWithinDays: 0 })
    );
  });
  
  it('should display validation error when salary min > salary max', () => {
    render(<FiltersForm open={true} onClose={jest.fn()} onSave={jest.fn()} />);
    
    fireEvent.change(screen.getByLabelText('Minimum Salary'), { target: { value: '150000' } });
    fireEvent.change(screen.getByLabelText('Maximum Salary'), { target: { value: '100000' } });
    
    fireEvent.click(screen.getByText('Update'));
    
    expect(screen.getByText('Minimum salary cannot exceed maximum salary')).toBeInTheDocument();
  });
});
```

#### Backend Unit Tests

**Framework**: Jest + NestJS Testing

**Test Files**:
1. `jobs.controller.spec.ts`
   - Handles GET /jobs/search
   - Returns 400 for invalid parameters
   - Returns 503 for database errors
   - Includes user_id in requests

2. `jobs.service.spec.ts`
   - Calls stored procedure with correct parameters
   - Parses cursor results correctly
   - Transforms data to response format
   - Handles database errors
   - Validates sort column
   - Sanitizes inputs

**Example Unit Test**:
```typescript
describe('JobsService', () => {
  it('should pass NULL for excluded parameters', async () => {
    const mockDataSource = {
      query: jest.fn().mockResolvedValue([])
    };
    
    const service = new JobsService(mockDataSource as any);
    
    await service.searchJobs({
      pageNo: 1,
      pageSize: 20
    }, 123);
    
    const callArgs = mockDataSource.query.mock.calls[0][1];
    
    // Verify excluded parameters are NULL
    expect(callArgs[20]).toBeNull(); // p_companies
    expect(callArgs[23]).toBeNull(); // p_investment_stage
    expect(callArgs[24]).toBeNull(); // p_responsive
    expect(callArgs[25]).toBeNull(); // p_job_category
  });
  
  it('should validate sort column against whitelist', async () => {
    const service = new JobsService(mockDataSource);
    
    await expect(
      service.searchJobs({ sortColumn: 'DROP TABLE' }, 123)
    ).rejects.toThrow('Invalid sort column');
  });
});
```

### Property-Based Testing

**Framework**: 
- Frontend: fast-check
- Backend: fast-check

**Configuration**: Minimum 100 iterations per property test

#### Property Test Examples

**Property 1: API Parameter Forwarding**
```typescript
// Feature: job-listing-database-integration, Property 1: For any set of filter parameters provided by the frontend, the API layer should pass all non-null parameters to the database procedure and pass NULL for any parameters not provided.

import fc from 'fast-check';

describe('Property: API Parameter Forwarding', () => {
  it('should forward all non-null parameters to database', () => {
    fc.assert(
      fc.property(
        fc.record({
          jobMode: fc.option(fc.array(fc.constantFrom('Remote', 'Hybrid', 'Full Time', 'Contract'))),
          locations: fc.option(fc.array(fc.string())),
          salaryMin: fc.option(fc.nat()),
          salaryMax: fc.option(fc.nat()),
          skills: fc.option(fc.array(fc.nat())),
          industries: fc.option(fc.array(fc.nat())),
          pageNo: fc.integer({ min: 1, max: 100 }),
          pageSize: fc.integer({ min: 1, max: 100 })
        }),
        async (filters) => {
          const mockQuery = jest.fn().mockResolvedValue([]);
          const service = new JobsService({ query: mockQuery } as any);
          
          await service.searchJobs(filters, 123);
          
          const callArgs = mockQuery.mock.calls[0][1];
          
          // Verify non-null parameters are passed
          if (filters.jobMode) {
            expect(callArgs[11]).toEqual(filters.jobMode);
          } else {
            expect(callArgs[11]).toBeNull();
          }
          
          if (filters.salaryMin) {
            expect(callArgs[17]).toEqual(filters.salaryMin);
          } else {
            expect(callArgs[17]).toBeNull();
          }
          
          // Verify excluded parameters are always NULL
          expect(callArgs[20]).toBeNull(); // p_companies
          expect(callArgs[23]).toBeNull(); // p_investment_stage
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 13: Posted Within Days Mapping**
```typescript
// Feature: job-listing-database-integration, Property 13: For any "posted within" selection, the filter state should contain the corresponding numeric days value

describe('Property: Posted Within Days Mapping', () => {
  it('should map all posted within selections to correct days', () => {
    const mappings = [
      ['Today', 0],
      ['Yesterday', 1],
      ['1 week', 7],
      ['2 weeks', 14],
      ['3 weeks', 21],
      ['1 month', 30]
    ];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...mappings),
        ([selection, expectedDays]) => {
          const result = mapPostedWithinToDays(selection);
          expect(result).toBe(expectedDays);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 17: Sort Column Validation**
```typescript
// Feature: job-listing-database-integration, Property 17: For any sort_column value provided to the API, it should be validated against the allowed column names

describe('Property: Sort Column Validation', () => {
  it('should accept valid sort columns and reject invalid ones', () => {
    const validColumns = ['post_date', 'salary_max', 'experience_years', 'job_title'];
    
    fc.assert(
      fc.property(
        fc.string(),
        (sortColumn) => {
          const service = new JobsService(mockDataSource);
          
          if (validColumns.includes(sortColumn)) {
            // Should not throw
            expect(() => service.validateSortColumn(sortColumn)).not.toThrow();
          } else {
            // Should throw
            expect(() => service.validateSortColumn(sortColumn)).toThrow('Invalid sort column');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 29: Input Sanitization**
```typescript
// Feature: job-listing-database-integration, Property 29: For any input parameter, the API should sanitize it to prevent SQL injection attacks

describe('Property: Input Sanitization', () => {
  it('should prevent SQL injection in all string parameters', () => {
    const sqlInjectionPatterns = [
      "'; DROP TABLE users; --",
      "1' OR '1'='1",
      "admin'--",
      "' UNION SELECT * FROM users--"
    ];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...sqlInjectionPatterns),
        fc.record({
          searchString: fc.option(fc.string()),
          locations: fc.option(fc.array(fc.string()))
        }),
        async (injection, filters) => {
          const mockQuery = jest.fn().mockResolvedValue([]);
          const service = new JobsService({ query: mockQuery } as any);
          
          // Inject malicious string
          const maliciousFilters = {
            ...filters,
            searchString: injection
          };
          
          await service.searchJobs(maliciousFilters, 123);
          
          // Verify parameterized query is used (not string concatenation)
          const query = mockQuery.mock.calls[0][0];
          expect(query).toContain('$6'); // Parameter placeholder
          expect(query).not.toContain(injection); // Injection not in query string
          
          // Verify injection is passed as parameter value
          const params = mockQuery.mock.calls[0][1];
          expect(params[5]).toBe(injection); // Safely parameterized
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Integration Testing

**Test Scenarios**:
1. End-to-end filter application flow
2. Pagination with filters applied
3. Sorting with filters applied
4. Location autocomplete integration
5. Skills/industries/roles data loading

**Example Integration Test**:
```typescript
describe('Job Search Integration', () => {
  it('should filter, sort, and paginate jobs correctly', async () => {
    // Setup: Seed database with test jobs
    await seedTestJobs(100);
    
    // Apply filters
    const filters = {
      jobMode: ['Remote'],
      salaryMin: 100000,
      skills: [1, 2, 3],
      pageNo: 1,
      pageSize: 20,
      sortColumn: 'salary_max',
      sortOrder: 'DESC'
    };
    
    const response = await request(app.getHttpServer())
      .get('/jobs/search')
      .query(filters)
      .expect(200);
    
    // Verify response structure
    expect(response.body.success).toBe(true);
    expect(response.body.jobs).toHaveLength(20);
    expect(response.body.pagination.total).toBeGreaterThan(0);
    
    // Verify filtering
    response.body.jobs.forEach(job => {
      expect(job.jobWorkMode).toBe('Remote');
      expect(job.salaryMax).toBeGreaterThanOrEqual(100000);
      expect(job.skills.some(s => [1, 2, 3].includes(s))).toBe(true);
    });
    
    // Verify sorting
    for (let i = 0; i < response.body.jobs.length - 1; i++) {
      expect(response.body.jobs[i].salaryMax).toBeGreaterThanOrEqual(
        response.body.jobs[i + 1].salaryMax
      );
    }
  });
});
```

### Performance Testing

**Metrics to Monitor**:
- API response time < 2 seconds for filtered queries
- Database query execution time < 1 second
- Frontend render time < 500ms for 20 jobs
- Geolocation API response time < 500ms

**Load Testing**:
- Simulate 100 concurrent users
- Test with 10,000+ jobs in database
- Verify connection pool doesn't exhaust
- Monitor memory usage

