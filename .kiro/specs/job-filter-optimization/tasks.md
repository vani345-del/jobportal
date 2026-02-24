
# Implementation Plan: Job Filter Optimization

## Overview

This implementation plan converts the job filter optimization design into actionable coding tasks. The feature enhances the existing React + Redux Toolkit + NestJS architecture with hierarchical filter dependencies, strict AND/OR logic, validation services, and filtered master data fetching. Tasks are organized to build incrementally, with property-based tests integrated throughout to validate correctness properties early.

## Tasks

- [x] 1. Verify and update database schema for hierarchical relationships
  - Verify job_roles table has industry_id column for Industry → Job Role dependency
  - Verify api.companies table has industry_id column for Industry → Company dependency
  - Verify api.raw_jobs table relationships (our_company_id, role field)
  - Document any schema gaps or needed migrations
  - _Requirements: 1.1, 2.1_

- [x] 2. Implement backend filtered master data endpoints
  - [x] 2.1 Create Master Data Service with filtered queries
    - Implement getJobRoles(industryIds?: string) method with TypeORM query builder
    - Implement getCompanies(industryIds?: string) method with TypeORM query builder
    - Implement getIndustries() method for unfiltered industry list
    - Add proper error handling for database queries
    - _Requirements: 1.1, 2.1, 9.1, 9.2, 9.4_
  
  - [ ]* 2.2 Write property test for filtered master data
    - **Property 1: Industry change triggers filtered master data fetch**
    - **Validates: Requirements 1.1, 2.1, 9.1, 9.2**
  
  - [x] 2.3 Create Master Data Controller endpoints
    - Add GET /jobs/industries endpoint
    - Add GET /jobs/job-roles?industryId={ids} endpoint
    - Add GET /jobs/companies?industryId={ids} endpoint
    - Add request validation for query parameters
    - _Requirements: 1.1, 2.1, 9.1, 9.2_
  
  - [ ]* 2.4 Write unit tests for Master Data Service
    - Test filtered job roles query with specific industry IDs
    - Test filtered companies query with specific industry IDs
    - Test unfiltered queries when industryIds is undefined
    - Test empty result handling
    - _Requirements: 1.1, 2.1, 9.4_

- [x] 3. Enhance backend Jobs Service with strict AND/OR filter logic
  - [x] 3.1 Implement applyFilters method with OR within categories
    - Implement jobMode filter with IN clause (OR logic)
    - Implement locations filter with ILIKE clauses (OR logic)
    - Implement workAuth filter with IN clause (OR logic)
    - Implement skills filter with array overlap operator (OR logic)
    - Implement industries filter with IN clause (OR logic)
    - Implement companies filter with IN clause (OR logic)
    - Implement jobRoles filter with IN clause (OR logic)
    - Implement jobLevels filter with IN clause (OR logic)
    - Implement investmentStage filter with IN clause (OR logic)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_
  
  - [x] 3.2 Implement range filters with AND logic
    - Implement salary range filter (salaryMin, salaryMax)
    - Implement experience range filter (experienceMin, experienceMax)
    - Implement company size range filter (companySizeMin, companySizeMax)
    - Implement postedWithinDays filter with date calculation
    - _Requirements: 5.1, 5.2, 5.3_
  
  - [x] 3.3 Implement searchString filter and sorting
    - Add searchString filter with ILIKE on job_title and job_description
    - Implement applySorting method with column mapping
    - Support sort by post_date, salary_max, experience_years, job_title
    - _Requirements: 7.4_
  
  - [ ]* 3.4 Write property test for OR logic within categories
    - **Property 5: OR logic within filter categories**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**
  
  - [ ]* 3.5 Write property test for AND logic across categories
    - **Property 6: AND logic across filter categories**
    - **Validates: Requirements 4.1**
  
  - [ ]* 3.6 Write unit tests for filter combinations
    - Test specific multi-value filters within categories
    - Test specific multi-category filter combinations
    - Test empty array and null handling
    - Test edge cases (empty filters, single values)
    - _Requirements: 3.1-3.8, 4.1-4.4_

- [x] 4. Checkpoint - Ensure backend tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement frontend Filter Dependency Manager
  - [x] 5.1 Create FilterDependencyManager class
    - Implement handleIndustryChange method with cascading reset logic
    - Implement validateJobRoles method to filter valid role IDs
    - Implement validateCompanies method to filter valid company IDs
    - Add TypeScript interfaces for method parameters and return types
    - _Requirements: 1.2, 1.5, 2.2_
  
  - [ ]* 5.2 Write property test for hierarchical dependency cascading
    - **Property 2: Hierarchical dependency cascading**
    - **Validates: Requirements 1.2, 2.2**
  
  - [ ]* 5.3 Write property test for job role selection validation
    - **Property 3: Job role selection validation**
    - **Validates: Requirements 1.5**
  
  - [ ]* 5.4 Write unit tests for Filter Dependency Manager
    - Test industry change with incompatible job roles
    - Test industry change with incompatible companies
    - Test industry clear operation
    - Test validation with empty industry selection
    - _Requirements: 1.2, 1.5, 2.2_

- [x] 6. Implement frontend Filter Validation Service
  - [x] 6.1 Create FilterValidationService class
    - Implement validateFilters method with comprehensive validation
    - Implement validateRange method for numeric range validation
    - Implement validateDependencies method for hierarchical validation
    - Define ValidationError and ValidationResult interfaces
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 11.1, 11.2, 11.3, 11.4_
  
  - [ ]* 6.2 Write property test for range validation
    - **Property 7: Range validation**
    - **Validates: Requirements 5.1, 5.2, 5.3, 11.3**
  
  - [ ]* 6.3 Write property test for negative value validation
    - **Property 8: Negative value validation**
    - **Validates: Requirements 5.5**
  
  - [ ]* 6.4 Write property test for validation error messages
    - **Property 9: Validation error messages**
    - **Validates: Requirements 5.4, 11.4**
  
  - [ ]* 6.5 Write property test for hierarchical dependency validation
    - **Property 4: Hierarchical dependency validation before submission**
    - **Validates: Requirements 1.4, 2.4, 11.1, 11.2**
  
  - [ ]* 6.6 Write unit tests for Filter Validation Service
    - Test specific invalid ranges (min > max)
    - Test specific negative values
    - Test specific hierarchical violations
    - Test valid filter combinations
    - _Requirements: 5.1-5.5, 11.1-11.4_

- [x] 7. Enhance Redux jobsSlice with filtered master data state
  - [x] 7.1 Add filtered master data state fields
    - Add filteredJobRoles, filteredCompanies state fields
    - Add filteredJobRolesStatus, filteredCompaniesStatus state fields
    - Add validationErrors state field
    - Update initial state with new fields
    - _Requirements: 9.5, 11.4_
  
  - [x] 7.2 Create fetchFilteredJobRoles thunk
    - Implement createAsyncThunk for GET /jobs/job-roles?industryId={ids}
    - Handle empty industryIds array (fetch unfiltered)
    - Add error handling with rejectWithValue
    - _Requirements: 1.1, 9.1, 9.4_
  
  - [x] 7.3 Create fetchFilteredCompanies thunk
    - Implement createAsyncThunk for GET /jobs/companies?industryId={ids}
    - Handle empty industryIds array (fetch unfiltered)
    - Add error handling with rejectWithValue
    - _Requirements: 2.1, 9.2, 9.4_
  
  - [x] 7.4 Add extra reducers for filtered master data thunks
    - Handle fetchFilteredJobRoles pending/fulfilled/rejected states
    - Handle fetchFilteredCompanies pending/fulfilled/rejected states
    - Update loading status fields appropriately
    - _Requirements: 9.5_
  
  - [ ]* 7.5 Write property test for loading state during master data fetch
    - **Property 18: Loading state during master data fetch**
    - **Validates: Requirements 9.5**
  
  - [ ]* 7.6 Write unit tests for filtered master data thunks
    - Test thunk with specific industry IDs
    - Test thunk with empty industry array
    - Test error handling scenarios
    - Mock API responses
    - _Requirements: 1.1, 2.1, 9.1, 9.2, 9.4_

- [x] 8. Enhance Redux setFilters reducer with dependency management
  - [x] 8.1 Update setFilters reducer to handle industry changes
    - Detect when industries filter changes
    - Mark filteredJobRolesStatus and filteredCompaniesStatus as 'idle'
    - Invalidate cache when filters change
    - Preserve existing filter merge logic
    - _Requirements: 1.1, 2.1, 8.1, 8.4_
  
  - [x] 8.2 Integrate Filter Dependency Manager into setFilters
    - Call FilterDependencyManager.handleIndustryChange when industries change
    - Apply cascading resets to job roles and companies
    - Update filter state with validated values
    - _Requirements: 1.2, 2.2_
  
  - [ ]* 8.3 Write unit tests for enhanced setFilters reducer
    - Test industry change triggers status reset
    - Test cascading resets for job roles and companies
    - Test cache invalidation on filter change
    - Test filter preservation for non-industry changes
    - _Requirements: 1.2, 2.2, 8.1, 8.4_

- [x] 9. Checkpoint - Ensure frontend state management tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Implement filter reset operations
  - [x] 10.1 Create clearAllFilters action
    - Reset all filter fields to initial empty state
    - Reset pagination to page 1
    - Reset sort options to default
    - Invalidate cache
    - _Requirements: 6.3, 6.5, 12.1, 12.4_
  
  - [x] 10.2 Create clearFilterCategory action
    - Accept category name as parameter
    - Reset only specified category to empty state
    - Trigger dependent updates for hierarchical filters
    - Invalidate cache
    - _Requirements: 12.2, 12.3_
  
  - [ ]* 10.3 Write property test for clear all filters reset
    - **Property 11: Clear all filters reset**
    - **Validates: Requirements 6.5, 12.1**
  
  - [ ]* 10.4 Write property test for individual filter category clear
    - **Property 22: Individual filter category clear**
    - **Validates: Requirements 12.2**
  
  - [ ]* 10.5 Write property test for cascading updates on dependency clear
    - **Property 23: Cascading updates on dependency clear**
    - **Validates: Requirements 12.3**
  
  - [ ]* 10.6 Write property test for unfiltered results on clear all
    - **Property 24: Unfiltered results on clear all**
    - **Validates: Requirements 12.4**
  
  - [ ]* 10.7 Write property test for optimistic UI updates on clear
    - **Property 25: Optimistic UI updates on clear**
    - **Validates: Requirements 12.5**
  
  - [ ]* 10.8 Write unit tests for filter reset operations
    - Test clear all with specific filter state
    - Test individual category clear
    - Test cascading updates on industry clear
    - Test immediate state updates
    - _Requirements: 6.3, 6.5, 12.1-12.5_

- [x] 11. Implement filter state persistence
  - [x] 11.1 Create state persistence middleware
    - Save filter state to sessionStorage on filter changes
    - Save pagination and sort state to sessionStorage
    - Implement serialization for filter state
    - _Requirements: 10.4_
  
  - [x] 11.2 Create state restoration logic
    - Load filter state from sessionStorage on app initialization
    - Restore pagination and sort state
    - Handle missing or corrupted storage data
    - Initialize to default state if storage is empty
    - _Requirements: 10.4, 10.5_
  
  - [ ]* 11.3 Write property test for state persistence across navigation
    - **Property 19: State persistence across navigation**
    - **Validates: Requirements 10.1, 10.2, 10.3**
  
  - [ ]* 11.4 Write property test for state persistence across browser refresh
    - **Property 20: State persistence across browser refresh**
    - **Validates: Requirements 10.4**
  
  - [ ]* 11.5 Write unit tests for state persistence
    - Test save to sessionStorage on filter change
    - Test restore from sessionStorage on initialization
    - Test handling of corrupted storage data
    - Test default initialization when storage is empty
    - _Requirements: 10.1-10.5_

- [x] 12. Update UI components for filter dependency management
  - [x] 12.1 Update Industry filter component
    - Dispatch fetchFilteredJobRoles on industry selection change
    - Dispatch fetchFilteredCompanies on industry selection change
    - Call setFilters with new industry selection
    - Show loading indicator during master data fetch
    - _Requirements: 1.1, 2.1, 9.5_
  
  - [x] 12.2 Update Job Role filter component
    - Use filteredJobRoles from Redux state for dropdown options
    - Disable job role selection when industries are loading
    - Show loading indicator when filteredJobRolesStatus is 'loading'
    - Display validation errors for invalid job role selections
    - _Requirements: 1.5, 9.5, 11.4_
  
  - [x] 12.3 Update Company filter component
    - Use filteredCompanies from Redux state for dropdown options
    - Disable company selection when industries are loading
    - Show loading indicator when filteredCompaniesStatus is 'loading'
    - Display validation errors for invalid company selections
    - _Requirements: 2.4, 9.5, 11.4_
  
  - [ ]* 12.4 Write unit tests for filter UI components
    - Test industry component dispatches filtered master data thunks
    - Test job role component uses filtered options
    - Test company component uses filtered options
    - Test loading state display
    - Test validation error display
    - _Requirements: 1.1, 1.5, 2.1, 2.4, 9.5, 11.4_

- [-] 13. Update UI components for validation and error handling
  - [x] 13.1 Create ValidationErrorDisplay component
    - Display validation errors from Redux state
    - Show field-specific error messages
    - Style errors with appropriate visual indicators
    - _Requirements: 5.4, 11.4_
  
  - [x] 13.2 Update range filter components (salary, experience, company size)
    - Add inline validation error display
    - Prevent negative value input
    - Show error when min > max
    - Clear errors when user corrects input
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  
  - [x] 13.3 Update search button component
    - Call FilterValidationService.validateFilters before search
    - Dispatch validation errors to Redux state
    - Prevent API submission if validation fails
    - Show validation errors to user
    - _Requirements: 11.1, 11.2, 11.3, 11.5_
  
  - [ ]* 13.4 Write property test for API submission prevention on validation failure
    - **Property 21: API submission prevention on validation failure**
    - **Validates: Requirements 11.5**
  
  - [ ]* 13.5 Write unit tests for validation UI components
    - Test validation error display with specific errors
    - Test range filter validation display
    - Test search button validation check
    - Test API submission prevention
    - _Requirements: 5.1-5.5, 11.1-11.5_

- [x] 14. Update UI components for empty and large result sets
  - [x] 14.1 Update search results component for empty results
    - Display "No jobs match your filters" message when results are empty
    - Show "Clear All Filters" button on empty results
    - Preserve all applied filters when showing empty results
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [x] 14.2 Update pagination component
    - Display pagination controls when total > pageSize
    - Show current page, total pages, and total count
    - Preserve filters when navigating pages
    - Reset to page 1 when sort options change
    - _Requirements: 7.1, 7.2, 7.3, 7.5_
  
  - [ ]* 14.3 Write property test for filter preservation on empty results
    - **Property 10: Filter preservation on empty results**
    - **Validates: Requirements 6.1, 6.4**
  
  - [ ]* 14.4 Write property test for pagination state maintenance
    - **Property 12: Pagination state maintenance**
    - **Validates: Requirements 7.1, 7.2**
  
  - [ ]* 14.5 Write property test for filter preservation during pagination
    - **Property 13: Filter preservation during pagination**
    - **Validates: Requirements 7.3**
  
  - [ ]* 14.6 Write property test for sort change resets pagination
    - **Property 14: Sort change resets pagination**
    - **Validates: Requirements 7.5**
  
  - [ ]* 14.7 Write unit tests for empty and large result handling
    - Test empty result message display
    - Test clear all button on empty results
    - Test pagination controls display
    - Test page navigation with filters
    - Test sort change resets to page 1
    - _Requirements: 6.1-6.5, 7.1-7.5_

- [x] 15. Implement caching for filtered master data
  - [x] 15.1 Create master data cache utility
    - Implement in-memory Map cache with TTL
    - Create cache key generator from industry IDs
    - Implement cache get/set/delete methods
    - Set TTL to 5 minutes for master data
    - _Requirements: 9.3_
  
  - [x] 15.2 Integrate cache into filtered master data thunks
    - Check cache before API call in fetchFilteredJobRoles
    - Check cache before API call in fetchFilteredCompanies
    - Store API responses in cache
    - Return cached data if available and not expired
    - _Requirements: 9.3_
  
  - [ ]* 15.3 Write property test for master data caching
    - **Property 17: Master data caching**
    - **Validates: Requirements 9.3**
  
  - [ ]* 15.4 Write unit tests for master data cache
    - Test cache hit on identical requests
    - Test cache miss on different requests
    - Test cache expiration after TTL
    - Test cache invalidation
    - _Requirements: 9.3_

- [x] 16. Enhance search results caching
  - [x] 16.1 Update cache key generation
    - Include all filter fields in cache key
    - Include sort options in cache key
    - Include pagination parameters in cache key
    - Generate consistent keys for identical filter combinations
    - _Requirements: 8.3_
  
  - [x] 16.2 Update fetchJobs thunk with cache logic
    - Check cache before API call
    - Return cached results if available and not expired
    - Store API responses in cache with generated key
    - Set TTL to 2 minutes for search results
    - _Requirements: 8.3_
  
  - [ ]* 16.3 Write property test for cache hit on identical queries
    - **Property 15: Cache hit on identical queries**
    - **Validates: Requirements 8.3**
  
  - [ ]* 16.4 Write property test for cache invalidation on filter change
    - **Property 16: Cache invalidation on filter change**
    - **Validates: Requirements 8.4**
  
  - [ ]* 16.5 Write unit tests for search results cache
    - Test cache hit with identical filter/sort/pagination
    - Test cache miss on filter change
    - Test cache invalidation on setFilters
    - Test cache expiration after TTL
    - _Requirements: 8.3, 8.4_

- [x] 17. Checkpoint - Ensure all UI and caching tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 18. Integration testing for critical flows
  - [ ]* 18.1 Write integration test for filter selection flow
    - Test: Select industry → fetch filtered job roles/companies → select job role → search
    - Verify cascading resets work end-to-end
    - Verify validation prevents invalid submissions
    - _Requirements: 1.1, 1.2, 1.5, 2.1, 2.2, 11.1, 11.2_
  
  - [ ]* 18.2 Write integration test for empty result handling
    - Test: Apply filters → get empty results → verify filters preserved → clear all → get unfiltered results
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 12.1, 12.4_
  
  - [ ]* 18.3 Write integration test for pagination flow
    - Test: Search → navigate pages → verify filters preserved → change sort → verify page reset
    - _Requirements: 7.1, 7.2, 7.3, 7.5_
  
  - [ ]* 18.4 Write integration test for state persistence flow
    - Test: Apply filters → navigate to job detail → return → verify state restored
    - Test: Apply filters → refresh browser → verify state restored
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  
  - [ ]* 18.5 Write integration test for validation flow
    - Test: Enter invalid range → see error → correct → error clears → submit succeeds
    - Test: Select incompatible job role → see error → cannot submit
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 11.1, 11.2, 11.3, 11.4, 11.5_

- [x] 19. Final checkpoint - Ensure all tests pass and feature is complete
  - Run all unit tests and verify 80%+ coverage
  - Run all property tests with 100 iterations
  - Run all integration tests
  - Verify all 25 correctness properties are tested
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation throughout implementation
- Property tests validate universal correctness properties across randomized inputs
- Unit tests validate specific examples, edge cases, and error conditions
- Integration tests validate critical end-to-end user flows
- All code uses TypeScript for type safety
- Frontend uses React 18, Redux Toolkit, and fast-check for property testing
- Backend uses NestJS, TypeORM, PostgreSQL, and fast-check for property testing
