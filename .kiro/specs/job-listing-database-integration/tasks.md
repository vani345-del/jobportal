# Implementation Plan: Job Listing Database Integration

## Overview

This implementation plan integrates the `api.get_jobs()` stored procedure into the job listing page, enabling comprehensive job searching with 13 filter controls, sorting, pagination, and location autocomplete. The implementation follows a bottom-up approach: database layer → backend API → frontend components → integration.

## Tasks

- [x] 1. Set up backend DTOs and interfaces
  - Create `SearchJobsDto` with validation decorators for all 13 filter parameters
  - Create `SearchJobsResponse` interface with job and pagination structures
  - Create `JobWithCompany` interface for nested company data
  - Add validation for numeric ranges, array structures, and sort column whitelist
  - _Requirements: 9.1-9.16, 13.1-13.4_

- [ ]* 1.1 Write property test for parameter validation
  - **Property 26: Numeric Parameter Validation**
  - **Validates: Requirements 13.1**

- [ ]* 1.2 Write property test for array parameter validation
  - **Property 27: Array Parameter Validation**
  - **Validates: Requirements 13.2**

- [x] 2. Implement backend database integration
  - [x] 2.1 Create stored procedure call method in JobsService
    - Implement `callGetJobsProcedure()` with parameterized query
    - Map all 27 stored procedure parameters correctly
    - Pass NULL for excluded parameters (p_companies, p_investment_stage, p_responsive, p_job_category)
    - Include system parameters (p_user_id, p_client_id, p_status_id_op, p_status_remarks_op, p_total_count_op)
    - _Requirements: 1.1, 9.15, 9.16, 15.3-15.7_

  - [ ]* 2.2 Write property test for API parameter forwarding
    - **Property 1: API Parameter Forwarding**
    - **Validates: Requirements 1.1, 9.15, 9.16**

  - [ ]* 2.3 Write property test for system parameters inclusion
    - **Property 31: System Parameters Inclusion**
    - **Validates: Requirements 15.7**

  - [x] 2.4 Implement cursor result parsing and transformation
    - Parse cursor data from p_result_io
    - Transform database rows to JobWithCompany objects
    - Map snake_case database fields to camelCase TypeScript properties
    - Nest company data within job objects
    - _Requirements: 1.2_

  - [ ]* 2.5 Write property test for cursor data parsing
    - **Property 2: Cursor Data Parsing**
    - **Validates: Requirements 1.2**

  - [x] 2.6 Implement error handling for database operations
    - Handle connection errors with 503 response
    - Parse p_status_id_op and p_status_remarks_op for procedure errors
    - Log all errors with full stack traces
    - Return user-friendly error messages
    - _Requirements: 1.4, 13.5_

- [x] 3. Implement backend API endpoint
  - [x] 3.1 Create GET /jobs/search endpoint in JobsController
    - Extract query parameters using SearchJobsDto
    - Extract user_id from request object
    - Call JobsService.searchJobs() method
    - Return SearchJobsResponse with proper HTTP status codes
    - _Requirements: 1.3, 12.1_

  - [ ]* 3.2 Write property test for user ID inclusion
    - **Property 3: User ID Inclusion**
    - **Validates: Requirements 1.3**

  - [x] 3.3 Implement sort column validation
    - Validate sort_column against whitelist: ['post_date', 'salary_max', 'experience_years', 'job_title']
    - Return 400 Bad Request for invalid sort columns
    - Apply default sort (post_date DESC) when not specified
    - _Requirements: 10.3, 10.4_

  - [ ]* 3.4 Write property test for sort column validation
    - **Property 17: Sort Column Validation**
    - **Validates: Requirements 10.3**

  - [ ]* 3.5 Write property test for sort parameter passing
    - **Property 18: Sort Parameter Passing**
    - **Validates: Requirements 10.1, 10.2**

  - [x] 3.6 Implement input sanitization
    - Use parameterized queries exclusively (no string concatenation)
    - Sanitize array inputs before passing to database
    - Validate all numeric inputs are valid numbers
    - _Requirements: 13.6_

  - [ ]* 3.7 Write property test for input sanitization
    - **Property 29: Input Sanitization**
    - **Validates: Requirements 13.6**

  - [x] 3.8 Implement pagination metadata calculation
    - Calculate total pages from total count and page size
    - Return current page, page size, total count, and total pages
    - Apply default page size (20) when not specified
    - _Requirements: 11.4, 11.5_

  - [ ]* 3.9 Write property test for pagination metadata response
    - **Property 21: Pagination Metadata Response**
    - **Validates: Requirements 11.4**

- [x] 4. Checkpoint - Backend API complete
  - Test backend endpoint manually with Postman or curl
  - Verify all filter parameters are accepted and forwarded correctly
  - Verify error handling returns appropriate status codes
  - Ensure all tests pass, ask the user if questions arise

- [x] 5. Create backend endpoints for master data
  - [x] 5.1 Create GET /skills endpoint
    - Fetch all skills from md.skills table
    - Return array of {id, skill_name} objects
    - _Requirements: 4.1_

  - [x] 5.2 Create GET /industries endpoint
    - Fetch all industries from md.industry table
    - Return array of {id, industry_name} objects
    - _Requirements: 5.1_

  - [x] 5.3 Create GET /job-roles endpoint
    - Fetch all job roles from job_roles table
    - Return array of {id, role_name} objects
    - _Requirements: 6.1_

- [x] 6. Implement frontend Redux state management
  - [x] 6.1 Create or update jobsSlice with filter state
    - Add JobFilters interface with all 13 filter fields
    - Add filters, sortOptions, and pagination to state
    - Create setFilters, setSortOptions, and setPage actions
    - _Requirements: 8.3_

  - [x] 6.2 Create fetchJobs async thunk
    - Call GET /jobs/search with filters, sort, and pagination parameters
    - Handle loading, success, and error states
    - Update jobs array and pagination metadata on success
    - _Requirements: 12.1, 12.5_

  - [x] 6.3 Create fetchSkills, fetchIndustries, fetchJobRoles async thunks
    - Call respective master data endpoints
    - Store results in Redux state for dropdown population
    - _Requirements: 4.1, 5.1, 6.1_

  - [ ]* 6.4 Write property test for filter state update on submit
    - **Property 14: Filter State Update on Submit**
    - **Validates: Requirements 8.3**

- [x] 7. Implement FiltersForm component
  - [x] 7.1 Create FiltersForm component structure
    - Create modal/dialog component with open/close props
    - Add form with 13 filter input controls
    - Add submit and cancel buttons
    - Use local state for form values before submission
    - _Requirements: 2.1-2.15_

  - [x] 7.2 Implement Job Mode dropdown
    - Multi-select dropdown with options: Remote, Full Time, Hybrid, Contract
    - Store selected values as string array
    - _Requirements: 2.3_

  - [x] 7.3 Implement Location field with autocomplete
    - Text input field with debounced onChange (300ms)
    - Call Geolocation API on input change
    - Display suggestions dropdown below field
    - Populate field on suggestion selection
    - Allow manual entry if API fails
    - _Requirements: 2.4, 3.1-3.5_

  - [ ]* 7.4 Write property test for location API debouncing
    - **Property 4: Location API Debouncing**
    - **Validates: Requirements 3.4, 14.3**

  - [ ]* 7.5 Write property test for location suggestion display
    - **Property 5: Location Suggestion Display**
    - **Validates: Requirements 3.2**

  - [ ]* 7.6 Write property test for location selection population
    - **Property 6: Location Selection Population**
    - **Validates: Requirements 3.3**

  - [x] 7.7 Implement Salary Min and Salary Max fields
    - Numeric input fields
    - Validate min <= max before submission
    - Display inline validation error if invalid
    - _Requirements: 2.5_

  - [x] 7.8 Implement Work Authorization field
    - Multi-select dropdown or checkbox group
    - Store selected values as string array
    - _Requirements: 2.6_

  - [x] 7.9 Implement Skills dropdown
    - Multi-select dropdown
    - Fetch skills from Redux state on mount
    - Display skill names, store skill IDs
    - _Requirements: 2.7, 4.2-4.5_

  - [ ]* 7.10 Write property test for skill ID mapping
    - **Property 7: Skill ID Mapping**
    - **Validates: Requirements 4.3, 4.5**

  - [ ]* 7.11 Write property test for skill name display
    - **Property 8: Skill Name Display**
    - **Validates: Requirements 4.2**

  - [x] 7.12 Implement Industry dropdown
    - Multi-select dropdown
    - Fetch industries from Redux state on mount
    - Display industry names, store industry IDs
    - _Requirements: 2.8, 5.2-5.5_

  - [ ]* 7.13 Write property test for industry ID mapping
    - **Property 9: Industry ID Mapping**
    - **Validates: Requirements 5.3, 5.5**

  - [ ]* 7.14 Write property test for industry name display
    - **Property 10: Industry Name Display**
    - **Validates: Requirements 5.2**

  - [x] 7.15 Implement Job Roles dropdown
    - Multi-select dropdown
    - Fetch job roles from Redux state on mount
    - Display role names, store role IDs
    - _Requirements: 2.9, 6.2-6.5_

  - [ ]* 7.16 Write property test for job role ID mapping
    - **Property 11: Job Role ID Mapping**
    - **Validates: Requirements 6.3, 6.5**

  - [ ]* 7.17 Write property test for job role name display
    - **Property 12: Job Role Name Display**
    - **Validates: Requirements 6.2**

  - [x] 7.18 Implement Job Levels checkboxes
    - Checkbox group with multiple selection
    - Store selected values as string array
    - _Requirements: 2.10_

  - [x] 7.19 Implement Experience Level selector
    - Range selector or min/max numeric inputs
    - Validate min <= max before submission
    - _Requirements: 2.11_

  - [x] 7.20 Implement Company Size control
    - Slider or range bar with min/max values
    - Store as numeric min and max values
    - _Requirements: 2.12_

  - [x] 7.21 Implement Posted Within dropdown
    - Single-select dropdown with options: Today, Yesterday, 1 week, 2 weeks, 3 weeks, 1 month
    - Map selections to days: Today→0, Yesterday→1, 1 week→7, 2 weeks→14, 3 weeks→21, 1 month→30
    - Store numeric days value in state
    - _Requirements: 2.13, 7.1-7.7_

  - [ ]* 7.22 Write property test for posted within days mapping
    - **Property 13: Posted Within Days Mapping**
    - **Validates: Requirements 7.7**

  - [x] 7.23 Implement form submission handler
    - Validate all fields (salary range, experience range)
    - Call onSave prop with JobFilters object
    - Close modal on successful submission
    - _Requirements: 2.14, 8.2, 8.3_

  - [x] 7.24 Implement form cancellation handler
    - Discard unsaved changes
    - Call onClose prop
    - _Requirements: 2.15, 8.5_

  - [x] 7.25 Implement filter state preservation
    - Load current filter values from Redux when opening
    - Pre-populate all form fields with existing values
    - _Requirements: 8.6_

  - [ ]* 7.26 Write property test for filter state preservation
    - **Property 16: Filter State Preservation**
    - **Validates: Requirements 8.6**

- [x] 8. Implement JobPage component integration
  - [x] 8.1 Add Edit Filter button to JobPage
    - Button opens FiltersForm modal
    - _Requirements: 2.1, 2.2_

  - [x] 8.2 Connect JobPage to Redux state
    - Select jobs, filters, pagination, sortOptions from state
    - Dispatch fetchJobs on component mount
    - _Requirements: 8.1, 12.1_

  - [x] 8.3 Implement filter change handler
    - Update Redux filters state when FiltersForm submits
    - Trigger fetchJobs with new filters
    - Reset to page 1 when filters change
    - _Requirements: 8.4, 12.2_

  - [ ]* 8.4 Write property test for API call on filter change
    - **Property 15: API Call on Filter Change**
    - **Validates: Requirements 8.4, 12.2**

  - [x] 8.5 Implement sort change handler
    - Update Redux sortOptions state when sort changes
    - Trigger fetchJobs with new sort parameters
    - _Requirements: 10.1, 10.2, 12.3_

  - [ ]* 8.6 Write property test for API call on sort change
    - **Property 22: API Call on Sort Change**
    - **Validates: Requirements 12.3**

  - [x] 8.7 Implement pagination change handler
    - Update Redux pagination state when page changes
    - Trigger fetchJobs with new page number
    - _Requirements: 11.1, 11.2, 12.4_

  - [ ]* 8.8 Write property test for pagination parameter passing
    - **Property 19: Pagination Parameter Passing**
    - **Validates: Requirements 11.1, 11.3**

  - [ ]* 8.9 Write property test for page navigation triggers fetch
    - **Property 20: Page Navigation Triggers Fetch**
    - **Validates: Requirements 11.2**

  - [ ]* 8.10 Write property test for API call on pagination change
    - **Property 23: API Call on Pagination Change**
    - **Validates: Requirements 12.4**

  - [x] 8.11 Implement loading state display
    - Show loading spinner while fetchJobs is pending
    - Disable filter/sort/pagination controls during loading
    - _Requirements: 12.5_

  - [x] 8.12 Implement error state display
    - Display user-friendly error message when fetchJobs fails
    - Provide retry button
    - _Requirements: 12.6_

  - [ ]* 8.13 Write property test for error message display
    - **Property 24: Error Message Display**
    - **Validates: Requirements 12.6**

  - [x] 8.14 Implement job listings rendering
    - Render job cards from jobs array in Redux state
    - Display nested company information
    - Handle empty results with "No jobs found" message
    - _Requirements: 12.7_

  - [ ]* 8.15 Write property test for job listings rendering
    - **Property 25: Job Listings Rendering**
    - **Validates: Requirements 12.7**

- [x] 9. Implement Geolocation API service
  - Create GeolocationService class with getSuggestions method
  - Integrate with Geoapify or similar API
  - Handle API errors gracefully (return empty array)
  - Add API key configuration
  - _Requirements: 3.1, 3.5_

- [x] 10. Implement frontend caching for search results
  - Add caching layer to fetchJobs thunk
  - Cache results for 30 seconds based on filter/sort/pagination hash
  - Return cached results if available and not expired
  - _Requirements: 14.4_

- [ ]* 10.1 Write property test for search result caching
  - **Property 30: Search Result Caching**
  - **Validates: Requirements 14.4**

- [x] 11. Checkpoint - Frontend integration complete
  - Test complete user flow: open filters → select criteria → submit → view results
  - Test pagination, sorting, and filter changes
  - Test location autocomplete
  - Verify loading and error states display correctly
  - Ensure all tests pass, ask the user if questions arise

- [ ] 12. Add unit tests for edge cases
  - [ ]* 12.1 Test salary validation (min > max)
  - [ ]* 12.2 Test experience validation (min > max)
  - [ ]* 12.3 Test empty filter submission
  - [ ]* 12.4 Test geolocation API timeout
  - [ ]* 12.5 Test invalid sort column rejection
  - [ ]* 12.6 Test SQL injection prevention
  - [ ]* 12.7 Test database connection error handling
  - [ ]* 12.8 Test stored procedure error handling
  - [ ]* 12.9 Test empty results display
  - [ ]* 12.10 Test pagination boundary conditions

- [ ] 13. Final integration and polish
  - [ ] 13.1 Verify all 13 filter controls work correctly
    - Test each filter individually
    - Test combinations of filters
    - Verify filter state persists when reopening form

  - [ ] 13.2 Verify performance requirements
    - Test API response time < 2 seconds
    - Test with large result sets (1000+ jobs)
    - Verify debouncing reduces API calls

  - [ ] 13.3 Add connection pooling configuration
    - Configure database connection pool in backend
    - Set appropriate pool size and timeout values
    - _Requirements: 14.2_

  - [ ] 13.4 Final checkpoint
    - Run all unit tests and property tests
    - Test complete user journey end-to-end
    - Verify error handling for all failure scenarios
    - Ensure all tests pass, ask the user if questions arise

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests validate universal correctness properties across all inputs
- Unit tests validate specific examples, edge cases, and error conditions
- Checkpoints ensure incremental validation at key milestones
- Implementation follows bottom-up approach: database → backend → frontend → integration
- All code uses TypeScript for type safety
- Backend uses NestJS framework with TypeORM for database access
- Frontend uses React with Redux Toolkit for state management
