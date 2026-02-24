# Design Document: Job Filter Optimization

## Overview

This design optimizes the existing job filtering system to enforce hierarchical dependencies between filters, implement strict AND/OR logic, improve validation, and handle edge cases. The system maintains the current Redux Toolkit + NestJS architecture while adding dependency management, validation services, and filtered master data fetching.

The core enhancement introduces a Filter Dependency Manager on the frontend that automatically cascades filter resets when hierarchical relationships change (Industry → Job Role, Industry → Company). The backend extends the existing `/jobs/search` endpoint to support filtered master data queries and implements strict boolean logic (OR within categories, AND across categories).

Key architectural principles:
- Preserve existing Redux patterns (setFilters, fetchJobs thunks)
- Maintain cache mechanism with filter/sort/pagination keys
- Add validation layer before API submission
- Implement filtered master data endpoints
- Handle empty and large result sets gracefully

## Architecture

### System Components

```mermaid
graph TB
    subgraph "Frontend - React + Redux"
        UI[Filter UI Components]
        FDM[Filter Dependency Manager]
        FVS[Filter Validation Service]
        RS[Redux Store - jobsSlice]
        AC[API Client]
    end
    
    subgraph "Backend - NestJS"
        JC[Jobs Controller]
        JS[Jobs Service]
        MDS[Master Data Service]
        DB[(PostgreSQL)]
    end
    
    UI -->|User Actions| FDM
    FDM -->|Cascade Resets| RS
    RS -->|Validate| FVS
    FVS -->|Dispatch| AC
    AC -->|GET /jobs/search| JC
    AC -->|GET /jobs/industries| MDS
    AC -->|GET /jobs/job-roles?industryId| MDS
    AC -->|GET /jobs/companies?industryId| MDS
    JC -->|Process Filters| JS
    JS -->|Query| DB
    MDS -->|Query| DB
```

### Data Flow

1. **Filter Selection Flow**
   - User selects filter value in UI
   - Filter Dependency Manager checks for hierarchical impacts
   - If Industry filter changes: cascade reset Job Roles and Companies
   - Update Redux state via setFilters action
   - Fetch filtered master data for dependent dropdowns

2. **Search Execution Flow**
   - User triggers search
   - Filter Validation Service validates all constraints
   - If valid: dispatch fetchJobs thunk with current filters
   - Backend applies OR logic within categories, AND across categories
   - Return paginated results with metadata

3. **Master Data Flow**
   - On Industry selection: fetch filtered Job Roles and Companies
   - On Industry clear: fetch unfiltered master data
   - Cache filtered results to minimize API calls

### Technology Stack

- **Frontend**: React 18, Redux Toolkit, TypeScript, Axios
- **Backend**: NestJS, TypeORM, PostgreSQL
- **State Management**: Redux Toolkit with createAsyncThunk
- **Validation**: class-validator (backend), custom validation service (frontend)
- **Caching**: In-memory Map with TTL (frontend), query result caching (backend)

## Components and Interfaces

### Frontend Components

#### 1. Filter Dependency Manager

**Purpose**: Manages hierarchical relationships and cascading resets

**Interface**:
```typescript
class FilterDependencyManager {
  /**
   * Handles industry filter changes and cascades dependent resets
   * @param newIndustries - Selected industry IDs
   * @param currentFilters - Current filter state
   * @returns Updated filters with cascaded resets
   */
  handleIndustryChange(
    newIndustries: number[],
    currentFilters: JobFilters
  ): JobFilters;

  /**
   * Validates job role IDs belong to selected industries
   * @param jobRoleIds - Job role IDs to validate
   * @param industryIds - Selected industry IDs
   * @param jobRolesData - Master job roles data
   * @returns Array of valid job role IDs
   */
  validateJobRoles(
    jobRoleIds: number[],
    industryIds: number[],
    jobRolesData: JobRole[]
  ): number[];

  /**
   * Validates company IDs belong to selected industries
   * @param companyIds - Company IDs to validate
   * @param industryIds - Selected industry IDs
   * @param companiesData - Master companies data
   * @returns Array of valid company IDs
   */
  validateCompanies(
    companyIds: number[],
    industryIds: number[],
    companiesData: CompanyMaster[]
  ): number[];
}
```

**Implementation Location**: `frontend/src/services/filterDependencyManager.ts`

#### 2. Filter Validation Service

**Purpose**: Validates filter combinations before API submission

**Interface**:
```typescript
interface ValidationError {
  field: string;
  message: string;
}

interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

class FilterValidationService {
  /**
   * Validates all filter constraints
   * @param filters - Current filter state
   * @param masterData - Master data for dependency validation
   * @returns Validation result with errors
   */
  validateFilters(
    filters: JobFilters,
    masterData: {
      jobRoles: JobRole[];
      companies: CompanyMaster[];
    }
  ): ValidationResult;

  /**
   * Validates numeric range constraints
   * @param min - Minimum value
   * @param max - Maximum value
   * @param fieldName - Field name for error messages
   * @returns Validation error or null
   */
  validateRange(
    min: number | null,
    max: number | null,
    fieldName: string
  ): ValidationError | null;

  /**
   * Validates hierarchical dependencies
   * @param filters - Current filter state
   * @param masterData - Master data for validation
   * @returns Array of validation errors
   */
  validateDependencies(
    filters: JobFilters,
    masterData: { jobRoles: JobRole[]; companies: CompanyMaster[] }
  ): ValidationError[];
}
```

**Implementation Location**: `frontend/src/services/filterValidationService.ts`

#### 3. Enhanced Redux Thunks

**Filtered Master Data Thunks**:
```typescript
/**
 * Fetches job roles filtered by industry IDs
 */
export const fetchFilteredJobRoles = createAsyncThunk(
  'jobs/fetchFilteredJobRoles',
  async (industryIds: number[], { rejectWithValue }) => {
    try {
      const params = industryIds.length > 0 
        ? `?industryId=${industryIds.join(',')}` 
        : '';
      const response = await axios.get(`${API_URL}/jobs/job-roles${params}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

/**
 * Fetches companies filtered by industry IDs
 */
export const fetchFilteredCompanies = createAsyncThunk(
  'jobs/fetchFilteredCompanies',
  async (industryIds: number[], { rejectWithValue }) => {
    try {
      const params = industryIds.length > 0 
        ? `?industryId=${industryIds.join(',')}` 
        : '';
      const response = await axios.get(`${API_URL}/jobs/companies${params}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);
```

**Enhanced setFilters Reducer**:
```typescript
setFilters: (state, action: PayloadAction<Partial<JobFilters>>) => {
  const newFilters = { ...state.filters, ...action.payload };
  
  // If industries changed, trigger dependency validation
  if (action.payload.industries !== undefined) {
    // Mark dependent data as stale
    state.jobRolesStatus = 'idle';
    state.companiesStatus = 'idle';
  }
  
  state.filters = newFilters;
  
  // Invalidate cache when filters change
  const currentCacheKey = generateCacheKey(
    state.filters,
    state.sortOptions,
    state.pagination
  );
  searchCache.delete(currentCacheKey);
}
```

### Backend Components

#### 1. Enhanced Jobs Service

**Purpose**: Implements filtered search with strict AND/OR logic

**Key Methods**:
```typescript
class JobsService {
  /**
   * Searches jobs with comprehensive filtering
   * Applies OR logic within categories, AND across categories
   */
  async searchJobs(
    query: SearchJobsDto,
    userId: number
  ): Promise<SearchJobsResponse> {
    // Build query with TypeORM QueryBuilder
    const qb = this.rawJobRepository
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.company', 'company');

    // Apply filters with OR within category, AND across categories
    this.applyFilters(qb, query);
    this.applySorting(qb, query);
    
    // Execute with pagination
    const [jobs, total] = await qb
      .skip((query.pageNo - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount();

    return {
      success: true,
      jobs: this.transformJobs(jobs),
      pagination: {
        page: query.pageNo,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize)
      },
      status: { code: 200, message: 'Success' }
    };
  }

  /**
   * Applies filter logic to query builder
   * OR within categories, AND across categories
   */
  private applyFilters(
    qb: SelectQueryBuilder<RawJob>,
    query: SearchJobsDto
  ): void {
    // Job Mode filter (OR within category)
    if (query.jobMode?.length > 0) {
      qb.andWhere('job.job_work_mode IN (:...jobModes)', {
        jobModes: query.jobMode
      });
    }

    // Locations filter (OR within category)
    if (query.locations?.length > 0) {
      const locationConditions = query.locations.map((_, idx) => 
        `(job.city ILIKE :loc${idx} OR job.state ILIKE :loc${idx})`
      ).join(' OR ');
      
      const locationParams = query.locations.reduce((acc, loc, idx) => {
        acc[`loc${idx}`] = `%${loc}%`;
        return acc;
      }, {});
      
      qb.andWhere(`(${locationConditions})`, locationParams);
    }

    // Salary range filter (AND across min/max)
    if (query.salaryMin !== undefined) {
      qb.andWhere('job.salary_max >= :salaryMin', {
        salaryMin: query.salaryMin
      });
    }
    if (query.salaryMax !== undefined) {
      qb.andWhere('job.salary_min <= :salaryMax', {
        salaryMax: query.salaryMax
      });
    }

    // Work Authorization filter (OR within category)
    if (query.workAuth?.length > 0) {
      qb.andWhere('job.work_authorization IN (:...workAuth)', {
        workAuth: query.workAuth
      });
    }

    // Skills filter (OR within category)
    if (query.skills?.length > 0) {
      qb.andWhere('job.skills && :skills', {
        skills: query.skills.map(String)
      });
    }

    // Industries filter (OR within category)
    if (query.industries?.length > 0) {
      qb.andWhere('company.industry_id IN (:...industries)', {
        industries: query.industries
      });
    }

    // Companies filter (OR within category)
    if (query.companies?.length > 0) {
      qb.andWhere('job.our_company_id IN (:...companies)', {
        companies: query.companies
      });
    }

    // Job Roles filter (OR within category)
    if (query.jobRoles?.length > 0) {
      qb.andWhere('job.role IN (:...jobRoles)', {
        jobRoles: query.jobRoles.map(String)
      });
    }

    // Job Levels filter (OR within category)
    if (query.jobLevels?.length > 0) {
      qb.andWhere('job.job_level IN (:...jobLevels)', {
        jobLevels: query.jobLevels
      });
    }

    // Experience range filter
    if (query.experienceMin !== undefined) {
      qb.andWhere('job.experience_years >= :expMin', {
        expMin: query.experienceMin
      });
    }
    if (query.experienceMax !== undefined) {
      qb.andWhere('job.experience_years <= :expMax', {
        expMax: query.experienceMax
      });
    }

    // Company size range filter
    if (query.companySizeMin !== undefined) {
      qb.andWhere('company.company_size >= :sizeMin', {
        sizeMin: query.companySizeMin
      });
    }
    if (query.companySizeMax !== undefined) {
      qb.andWhere('company.company_size <= :sizeMax', {
        sizeMax: query.companySizeMax
      });
    }

    // Posted within days filter
    if (query.postedWithinDays !== undefined) {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - query.postedWithinDays);
      qb.andWhere('job.post_date >= :cutoffDate', { cutoffDate });
    }

    // Investment stage filter (OR within category)
    if (query.investmentStage?.length > 0) {
      qb.andWhere('company.company_type IN (:...investmentStage)', {
        investmentStage: query.investmentStage
      });
    }

    // Search string filter
    if (query.searchString) {
      qb.andWhere(
        '(job.job_title ILIKE :search OR job.job_description ILIKE :search)',
        { search: `%${query.searchString}%` }
      );
    }
  }

  /**
   * Applies sorting to query builder
   */
  private applySorting(
    qb: SelectQueryBuilder<RawJob>,
    query: SearchJobsDto
  ): void {
    const columnMap = {
      post_date: 'job.post_date',
      salary_max: 'job.salary_max',
      experience_years: 'job.experience_years',
      job_title: 'job.job_title'
    };

    const column = columnMap[query.sortColumn] || 'job.post_date';
    qb.orderBy(column, query.sortOrder as 'ASC' | 'DESC');
  }
}
```

#### 2. Master Data Service

**Purpose**: Provides filtered master data for dropdowns

**Interface**:
```typescript
class MasterDataService {
  /**
   * Gets job roles, optionally filtered by industry IDs
   * @param industryIds - Comma-separated industry IDs or undefined
   * @returns Array of job roles
   */
  async getJobRoles(industryIds?: string): Promise<JobRole[]> {
    const qb = this.jobRoleRepository.createQueryBuilder('jr');
    
    if (industryIds) {
      const ids = industryIds.split(',').map(Number);
      qb.where('jr.industry_id IN (:...ids)', { ids });
    }
    
    return qb.orderBy('jr.role_name', 'ASC').getMany();
  }

  /**
   * Gets companies, optionally filtered by industry IDs
   * @param industryIds - Comma-separated industry IDs or undefined
   * @returns Array of companies
   */
  async getCompanies(industryIds?: string): Promise<CompanyMaster[]> {
    const qb = this.companyRepository.createQueryBuilder('c');
    
    if (industryIds) {
      const ids = industryIds.split(',').map(Number);
      qb.where('c.industry_id IN (:...ids)', { ids });
    }
    
    return qb
      .select(['c.id', 'c.company_name'])
      .orderBy('c.company_name', 'ASC')
      .getMany();
  }

  /**
   * Gets all industries
   * @returns Array of industries
   */
  async getIndustries(): Promise<Industry[]> {
    return this.industryRepository.find({
      order: { industry_name: 'ASC' }
    });
  }
}
```

**Implementation Location**: `backend/src/schedulingjobs/jobs/services/master-data.service.ts`

## Data Models

### Frontend State Models

**JobFilters** (existing, no changes):
```typescript
export interface JobFilters {
  jobMode: string[];           // ['Remote', 'Hybrid', 'Full Time', 'Contract']
  locations: string[];         // ['New York, NY', 'San Francisco, CA']
  salaryMin: number | null;
  salaryMax: number | null;
  workAuth: string[];          // ['H1B', 'US Citizen', 'Green Card']
  skills: number[];            // Skill IDs from md.skills
  industries: number[];        // Industry IDs from md.industry
  companies: number[];         // Company IDs from api.companies
  jobRoles: number[];          // Role IDs from job_roles
  jobLevels: string[];         // ['Entry Level', 'Mid Level', 'Senior Level']
  experienceMin: number | null;
  experienceMax: number | null;
  companySizeMin: number | null;
  companySizeMax: number | null;
  postedWithinDays: number | null;
  searchString: string;
  salaryCurrency: string;
  investmentStage: string[];
  remoteCulture: boolean;
  responsiveness: boolean;
}
```

**Enhanced JobsState** (additions to existing):
```typescript
interface JobsState {
  // ... existing fields ...
  
  // New fields for filtered master data
  filteredJobRoles: JobRole[];
  filteredCompanies: CompanyMaster[];
  filteredJobRolesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  filteredCompaniesStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  
  // Validation state
  validationErrors: ValidationError[];
}
```

### Backend Data Models

**SearchJobsDto** (existing, no changes needed):
- Already supports all 13 filter fields
- Includes pagination and sorting parameters
- Uses class-validator decorators for basic validation

**Database Schema Relationships**:
```
api.raw_jobs
├── our_company_id → api.companies.id
├── industry_id → md.industry.id
└── role → job_roles (string match, needs normalization)

api.companies
└── industry_id → md.industry.id

job_roles (assumed structure)
├── id (primary key)
├── role_name
└── industry_id → md.industry.id
```

**Note**: The `job_roles` table structure needs verification. If it doesn't have an `industry_id` column, we'll need to create a mapping table or use a different approach for the Industry → Job Role dependency.

### Filter Logic Specification

**OR Logic Within Categories**:
- Multiple values in same category = match ANY value
- Example: `jobMode: ['Remote', 'Hybrid']` → jobs with Remote OR Hybrid
- SQL: `WHERE job_work_mode IN ('Remote', 'Hybrid')`

**AND Logic Across Categories**:
- Multiple categories = match ALL categories
- Example: `jobMode: ['Remote'] AND industries: [1, 2]` → jobs that are Remote AND in industry 1 or 2
- SQL: `WHERE job_work_mode IN ('Remote') AND industry_id IN (1, 2)`

**Empty/Null Handling**:
- Empty array `[]` = no restriction for that category
- `null` value = no restriction for that field
- Only non-empty/non-null filters are applied

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Industry change triggers filtered master data fetch

*For any* change to the Industry_Filter selection, the Filter_System should fetch both job roles and companies filtered by the new set of selected industry IDs, and all returned job roles and companies should belong to at least one of the selected industries.

**Validates: Requirements 1.1, 2.1, 9.1, 9.2**

### Property 2: Hierarchical dependency cascading

*For any* change to Industry_Filter selection, if the current Job_Role_Filter or Company_Filter contains IDs that do not belong to any of the newly selected industries, those incompatible IDs should be automatically removed from their respective filters.

**Validates: Requirements 1.2, 2.2**

### Property 3: Job role selection validation

*For any* job role selection attempt, the role should only be added to Job_Role_Filter if it belongs to at least one currently selected industry (or if no industries are selected).

**Validates: Requirements 1.5**

### Property 4: Hierarchical dependency validation before submission

*For any* filter combination at submission time, all job role IDs in Job_Role_Filter must belong to at least one selected industry ID, and all company IDs in Company_Filter must belong to at least one selected industry ID (unless industries filter is empty).

**Validates: Requirements 1.4, 2.4, 11.1, 11.2**

### Property 5: OR logic within filter categories

*For any* filter category with multiple selected values (jobMode, locations, workAuth, skills, industries, companies, jobRoles, jobLevels, investmentStage), all returned jobs should match at least one of the selected values within that category.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

### Property 6: AND logic across filter categories

*For any* combination of filters across multiple categories where each category has at least one selected value, all returned jobs must satisfy at least one value from each non-empty filter category.

**Validates: Requirements 4.1**

### Property 7: Range validation

*For any* numeric range filter (salary, experience, companySize), if the minimum value is greater than the maximum value, the Filter_Validation_Service should reject the filter combination and return a validation error identifying the invalid range.

**Validates: Requirements 5.1, 5.2, 5.3, 11.3**

### Property 8: Negative value validation

*For any* numeric range filter field (salaryMin, salaryMax, experienceMin, experienceMax, companySizeMin, companySizeMax), if a negative value is provided, the Filter_Validation_Service should reject the filter combination.

**Validates: Requirements 5.5**

### Property 9: Validation error messages

*For any* validation failure, the Filter_Validation_Service should return specific error messages indicating which field or range is invalid.

**Validates: Requirements 5.4, 11.4**

### Property 10: Filter preservation on empty results

*For any* filter combination that returns an empty result set, the Filter_System should preserve all applied filters without modification.

**Validates: Requirements 6.1, 6.4**

### Property 11: Clear all filters reset

*For any* filter state, when the "Clear All Filters" action is triggered, all filter fields should be reset to their initial empty state (empty arrays for array fields, null for numeric fields, empty string for string fields).

**Validates: Requirements 6.5, 12.1**

### Property 12: Pagination state maintenance

*For any* search result with total count greater than page size, the Redux_Store should maintain current page number, page size, total count, and total pages in pagination state.

**Validates: Requirements 7.1, 7.2**

### Property 13: Filter preservation during pagination

*For any* filter state and page navigation, all applied filters should remain unchanged when navigating between pages.

**Validates: Requirements 7.3**

### Property 14: Sort change resets pagination

*For any* sort option change, the pagination should reset to page 1 and fetch results with the new sort order while preserving all filters.

**Validates: Requirements 7.5**

### Property 15: Cache hit on identical queries

*For any* search query with identical filter, sort, and pagination parameters executed within the cache TTL period, the second query should use cached results without triggering a new API call.

**Validates: Requirements 8.3**

### Property 16: Cache invalidation on filter change

*For any* filter change, the cached results for the previous filter combination should be invalidated.

**Validates: Requirements 8.4**

### Property 17: Master data caching

*For any* master data request (job roles or companies) with identical industry filter parameters executed within the cache TTL period, the second request should use cached results without triggering a new API call.

**Validates: Requirements 9.3**

### Property 18: Loading state during master data fetch

*For any* master data fetch operation, the Filter_System should set the appropriate loading status (filteredJobRolesStatus or filteredCompaniesStatus) to 'loading' during the fetch and update it to 'succeeded' or 'failed' upon completion.

**Validates: Requirements 9.5**

### Property 19: State persistence across navigation

*For any* filter state, pagination state, and sort options, when navigating to a job detail page and returning to search results, all state should be preserved exactly as it was before navigation.

**Validates: Requirements 10.1, 10.2, 10.3**

### Property 20: State persistence across browser refresh

*For any* filter state stored in session/local storage, after a browser refresh, the Filter_System should restore the previous filter state.

**Validates: Requirements 10.4**

### Property 21: API submission prevention on validation failure

*For any* filter state with validation errors, the Filter_System should prevent API submission until all validation errors are resolved.

**Validates: Requirements 11.5**

### Property 22: Individual filter category clear

*For any* filter category, when the individual clear action is triggered, only that category should be reset to its empty state while all other categories remain unchanged.

**Validates: Requirements 12.2**

### Property 23: Cascading updates on dependency clear

*For any* Industry_Filter clear operation, the Filter_Reset_Handler should trigger updates to fetch unfiltered job roles and companies.

**Validates: Requirements 12.3**

### Property 24: Unfiltered results on clear all

*For any* filter state, when all filters are cleared, the Filter_System should fetch job results with no filter restrictions, default sort order, and reset pagination.

**Validates: Requirements 12.4**

### Property 25: Optimistic UI updates on clear

*For any* filter clear operation (individual or all), the Redux state should update immediately without waiting for API response.

**Validates: Requirements 12.5**

## Error Handling

### Frontend Error Handling

**Validation Errors**:
- Display inline validation errors for range violations (min > max)
- Display inline validation errors for negative values
- Display validation errors for hierarchical dependency violations
- Prevent form submission when validation errors exist
- Clear validation errors when user corrects the invalid input

**API Errors**:
- Network failures: Display "Unable to connect to server" message with retry option
- 400 Bad Request: Display specific validation error from backend
- 401 Unauthorized: Redirect to login page
- 403 Forbidden: Display "Access denied" message
- 404 Not Found: Display "Resource not found" message
- 500 Internal Server Error: Display "Server error occurred" with retry option
- Timeout errors: Display "Request timed out" with retry option

**Master Data Fetch Errors**:
- If job roles fetch fails: Display error message, keep previous job roles data
- If companies fetch fails: Display error message, keep previous companies data
- If industries fetch fails: Display error message, disable filter functionality
- Provide retry mechanism for failed master data fetches

**State Management Errors**:
- If Redux state becomes corrupted: Reset to default state and log error
- If cache operations fail: Continue without caching, log warning
- If storage operations fail: Continue without persistence, log warning

### Backend Error Handling

**Input Validation Errors**:
- Return 400 Bad Request with specific field errors for invalid input
- Validate all numeric ranges before query execution
- Validate all ID arrays contain valid integers
- Validate pagination parameters (pageNo > 0, pageSize > 0)
- Validate sort parameters against allowed columns and orders

**Database Errors**:
- Query timeout: Return 504 Gateway Timeout with retry suggestion
- Connection errors: Return 503 Service Unavailable
- Constraint violations: Return 400 Bad Request with specific error
- Deadlock errors: Retry query up to 3 times, then return 500

**Business Logic Errors**:
- Invalid hierarchical dependencies: Return 400 with explanation
- Missing required master data: Return 404 with specific resource name
- Empty result sets: Return 200 with empty array and pagination metadata

**Performance Safeguards**:
- Query execution time limit: 30 seconds
- Maximum result set size: 10,000 records
- Maximum page size: 100 records
- If limits exceeded: Return 400 with explanation

### Error Recovery Strategies

**Graceful Degradation**:
- If filtered master data fails: Fall back to unfiltered master data
- If cache fails: Continue with direct API calls
- If persistence fails: Continue with in-memory state only

**Retry Logic**:
- Network errors: Exponential backoff (1s, 2s, 4s)
- Transient database errors: Immediate retry up to 3 attempts
- Timeout errors: User-initiated retry only

**User Feedback**:
- All errors display user-friendly messages
- Technical details logged to console for debugging
- Critical errors reported to error tracking service (e.g., Sentry)

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests to ensure comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, and error conditions
- **Property tests**: Verify universal properties across all inputs using randomized test data

Both testing approaches are complementary and necessary. Unit tests catch concrete bugs in specific scenarios, while property tests verify general correctness across a wide range of inputs.

### Property-Based Testing Configuration

**Library Selection**:
- **Frontend**: Use `fast-check` library for TypeScript/JavaScript property-based testing
- **Backend**: Use `fast-check` for NestJS services (TypeScript)

**Test Configuration**:
- Each property test must run minimum 100 iterations to ensure adequate randomization coverage
- Each property test must include a comment tag referencing the design document property
- Tag format: `// Feature: job-filter-optimization, Property {number}: {property_text}`

**Example Property Test Structure**:
```typescript
// Feature: job-filter-optimization, Property 5: OR logic within filter categories
it('should return jobs matching any selected value within a category', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.constantFrom('Remote', 'Hybrid', 'On-site', 'Contract'), { minLength: 1, maxLength: 4 }),
      async (jobModes) => {
        const filters = { jobMode: jobModes };
        const results = await searchJobs(filters);
        
        // All returned jobs should have a job mode matching at least one selected value
        results.jobs.forEach(job => {
          expect(jobModes).toContain(job.job_work_mode);
        });
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit Testing Strategy

**Frontend Unit Tests**:
- Filter Dependency Manager: Test cascading resets with specific industry/role/company combinations
- Filter Validation Service: Test specific invalid ranges and negative values
- Redux reducers: Test state updates for specific actions
- Redux thunks: Mock API calls and test state transitions
- UI components: Test rendering with specific filter states
- Edge cases: Empty arrays, null values, cleared storage

**Backend Unit Tests**:
- Jobs Service: Test specific filter combinations and expected SQL queries
- Master Data Service: Test filtered and unfiltered data fetching
- Query builder: Test SQL generation for specific filter inputs
- Validation: Test specific invalid inputs
- Error handling: Test specific error scenarios

**Integration Tests**:
- End-to-end filter flow: Select filters → validate → submit → receive results
- Master data dependency flow: Change industry → fetch filtered data → update dropdowns
- Pagination flow: Navigate pages → preserve filters → fetch correct page
- Cache flow: Execute query → cache result → execute same query → use cache

### Property-Based Testing Strategy

**Property Tests to Implement** (corresponding to Correctness Properties):

1. **Property 1**: Generate random industry selections, verify fetched job roles/companies belong to selected industries
2. **Property 2**: Generate random industry changes with existing job roles/companies, verify incompatible IDs are removed
3. **Property 3**: Generate random job role selections, verify only valid roles are added
4. **Property 4**: Generate random filter combinations, verify validation rejects invalid hierarchical dependencies
5. **Property 5**: Generate random multi-value filters within categories, verify all results match at least one value
6. **Property 6**: Generate random multi-category filters, verify all results satisfy all categories
7. **Property 7**: Generate random range filters with min > max, verify validation rejects them
8. **Property 8**: Generate random negative values, verify validation rejects them
9. **Property 9**: Generate random validation failures, verify specific error messages are returned
10. **Property 10**: Generate random filters that return empty results, verify filters are preserved
11. **Property 11**: Generate random filter states, verify clear all resets to empty state
12. **Property 12**: Generate random search results with count > page size, verify pagination state is correct
13. **Property 13**: Generate random filter states and page changes, verify filters are preserved
14. **Property 14**: Generate random sort changes, verify page resets to 1
15. **Property 15**: Generate random identical queries, verify second uses cache
16. **Property 16**: Generate random filter changes, verify cache is invalidated
17. **Property 17**: Generate random identical master data requests, verify second uses cache
18. **Property 18**: Generate random master data fetches, verify loading state transitions
19. **Property 19**: Generate random navigation sequences, verify state persistence
20. **Property 20**: Generate random filter states, verify persistence across refresh
21. **Property 21**: Generate random invalid filter states, verify API is not called
22. **Property 22**: Generate random filter states and category clears, verify only target category is reset
23. **Property 23**: Generate random industry clears, verify unfiltered master data is fetched
24. **Property 24**: Generate random filter states and clear all, verify unfiltered results are fetched
25. **Property 25**: Generate random clear operations, verify state updates immediately

### Test Data Generators

**Frontend Generators** (using fast-check):
```typescript
// Generate random filter states
const filterArbitrary = fc.record({
  jobMode: fc.array(fc.constantFrom('Remote', 'Hybrid', 'On-site', 'Contract')),
  locations: fc.array(fc.string()),
  salaryMin: fc.option(fc.nat()),
  salaryMax: fc.option(fc.nat()),
  workAuth: fc.array(fc.constantFrom('H1B', 'US Citizen', 'Green Card', 'OPT')),
  skills: fc.array(fc.integer({ min: 1, max: 1000 })),
  industries: fc.array(fc.integer({ min: 1, max: 50 })),
  companies: fc.array(fc.integer({ min: 1, max: 5000 })),
  jobRoles: fc.array(fc.integer({ min: 1, max: 200 })),
  jobLevels: fc.array(fc.constantFrom('Entry Level', 'Mid Level', 'Senior Level', 'Lead', 'Executive')),
  experienceMin: fc.option(fc.nat({ max: 30 })),
  experienceMax: fc.option(fc.nat({ max: 30 })),
  companySizeMin: fc.option(fc.nat()),
  companySizeMax: fc.option(fc.nat()),
  postedWithinDays: fc.option(fc.integer({ min: 1, max: 365 })),
  searchString: fc.string(),
  salaryCurrency: fc.constantFrom('USD', 'EUR', 'GBP'),
  investmentStage: fc.array(fc.constantFrom('Seed', 'Series A', 'Series B', 'Series C', 'Public')),
  remoteCulture: fc.boolean(),
  responsiveness: fc.boolean()
});

// Generate invalid range filters
const invalidRangeArbitrary = fc.record({
  min: fc.integer({ min: 100, max: 1000 }),
  max: fc.integer({ min: 1, max: 99 })
});

// Generate job roles with industry associations
const jobRoleArbitrary = fc.record({
  id: fc.integer({ min: 1, max: 200 }),
  role_name: fc.string(),
  industry_id: fc.integer({ min: 1, max: 50 })
});

// Generate companies with industry associations
const companyArbitrary = fc.record({
  id: fc.integer({ min: 1, max: 5000 }),
  company_name: fc.string(),
  industry_id: fc.integer({ min: 1, max: 50 })
});
```

**Backend Generators**:
```typescript
// Generate random job records
const jobArbitrary = fc.record({
  id: fc.integer({ min: 1, max: 100000 }),
  job_title: fc.string(),
  job_work_mode: fc.constantFrom('Remote', 'Hybrid', 'On-site', 'Contract'),
  city: fc.string(),
  state: fc.string(),
  salary_min: fc.integer({ min: 30000, max: 200000 }),
  salary_max: fc.integer({ min: 50000, max: 500000 }),
  work_authorization: fc.constantFrom('H1B', 'US Citizen', 'Green Card', 'OPT'),
  skills: fc.array(fc.integer({ min: 1, max: 1000 })),
  our_company_id: fc.integer({ min: 1, max: 5000 }),
  role: fc.integer({ min: 1, max: 200 }),
  job_level: fc.constantFrom('Entry Level', 'Mid Level', 'Senior Level', 'Lead', 'Executive'),
  experience_years: fc.integer({ min: 0, max: 30 }),
  post_date: fc.date()
});
```

### Coverage Goals

- **Unit test coverage**: Minimum 80% line coverage for all services and components
- **Property test coverage**: All 25 correctness properties must have corresponding property tests
- **Integration test coverage**: All critical user flows (filter selection, search, pagination, navigation)
- **Edge case coverage**: Empty arrays, null values, boundary conditions, error states

### Continuous Integration

- Run all tests on every pull request
- Fail build if any test fails or coverage drops below threshold
- Run property tests with increased iterations (500+) in nightly builds
- Monitor test execution time and optimize slow tests

