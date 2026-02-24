# Requirements Document

## Introduction

This specification defines requirements for optimizing the existing job filtering system. The system currently uses React + Redux Toolkit on the frontend and NestJS with TypeORM on the backend, with filters stored in Redux state and processed through the `/jobs/search` API endpoint. The optimization focuses on enforcing hierarchical dependencies between filters, implementing strict AND/OR logic, improving filter consistency, handling edge cases, and maintaining the existing Redux architecture pattern.

## Glossary

- **Filter_System**: The job filtering subsystem that manages user-selected filter criteria and applies them to job search queries
- **Redux_Store**: The Redux Toolkit state management system that maintains JobFilters state
- **Job_Search_API**: The backend `/jobs/search` endpoint that processes filter parameters and returns matching jobs
- **Industry_Filter**: A filter component that restricts jobs by industry category (stored as industry IDs)
- **Job_Role_Filter**: A filter component that restricts jobs by job role (stored as job role IDs)
- **Company_Filter**: A filter component that restricts jobs by company (stored as company IDs)
- **Filter_Category**: A logical grouping of filter values (e.g., skills, jobMode, industries, jobRoles)
- **Hierarchical_Dependency**: A relationship where one filter's valid options depend on another filter's selected values
- **Master_Data_Service**: Backend services that provide dropdown options for industries, job roles, and companies
- **Filter_Validation_Service**: A service that validates filter combinations before API submission
- **Empty_Result_Set**: A search result containing zero jobs matching the applied filters
- **Filter_Reset_Handler**: A component that manages cascading filter resets when dependencies change

## Requirements

### Requirement 1: Enforce Industry-to-Job-Role Hierarchical Dependency

**User Story:** As a job seeker, I want the system to only show me job roles that belong to my selected industries, so that I don't create invalid filter combinations.

#### Acceptance Criteria

1. WHEN Industry_Filter selection changes, THE Filter_System SHALL fetch job roles filtered by the selected industry IDs
2. WHEN Industry_Filter selection changes AND Job_Role_Filter contains roles not belonging to selected industries, THE Filter_Reset_Handler SHALL remove incompatible job role IDs from Job_Role_Filter
3. WHEN Industry_Filter is cleared (empty array), THE Master_Data_Service SHALL return all available job roles without industry restriction
4. THE Filter_System SHALL prevent submission of filter combinations where job role IDs do not belong to any selected industry ID
5. WHEN a user selects a job role, THE Filter_System SHALL verify the role belongs to at least one selected industry before adding it to Job_Role_Filter

### Requirement 2: Enforce Industry-to-Company Hierarchical Dependency

**User Story:** As a job seeker, I want the system to only show me companies that belong to my selected industries, so that my search results are relevant.

#### Acceptance Criteria

1. WHEN Industry_Filter selection changes, THE Filter_System SHALL fetch companies filtered by the selected industry IDs
2. WHEN Industry_Filter selection changes AND Company_Filter contains companies not belonging to selected industries, THE Filter_Reset_Handler SHALL remove incompatible company IDs from Company_Filter
3. WHEN Industry_Filter is cleared (empty array), THE Master_Data_Service SHALL return all available companies without industry restriction
4. THE Filter_System SHALL prevent submission of filter combinations where company IDs do not belong to any selected industry ID

### Requirement 3: Implement OR Logic Within Filter Categories

**User Story:** As a job seeker, I want to select multiple values within the same filter category and see jobs matching any of those values, so that I can broaden my search within a category.

#### Acceptance Criteria

1. WHEN multiple values are selected in jobMode filter, THE Job_Search_API SHALL return jobs matching any of the selected job modes
2. WHEN multiple values are selected in locations filter, THE Job_Search_API SHALL return jobs matching any of the selected locations
3. WHEN multiple values are selected in workAuth filter, THE Job_Search_API SHALL return jobs matching any of the selected work authorization types
4. WHEN multiple IDs are selected in skills filter, THE Job_Search_API SHALL return jobs matching any of the selected skill IDs
5. WHEN multiple IDs are selected in industries filter, THE Job_Search_API SHALL return jobs matching any of the selected industry IDs
6. WHEN multiple IDs are selected in jobRoles filter, THE Job_Search_API SHALL return jobs matching any of the selected job role IDs
7. WHEN multiple values are selected in jobLevels filter, THE Job_Search_API SHALL return jobs matching any of the selected job levels
8. WHEN multiple values are selected in investmentStage filter, THE Job_Search_API SHALL return jobs matching any of the selected investment stages

### Requirement 4: Implement AND Logic Across Filter Categories

**User Story:** As a job seeker, I want to apply filters from different categories simultaneously and see only jobs matching all categories, so that I can narrow my search precisely.

#### Acceptance Criteria

1. WHEN filters from multiple categories are applied, THE Job_Search_API SHALL return only jobs that satisfy at least one value from each non-empty filter category
2. WHEN a filter category is empty or null, THE Job_Search_API SHALL apply no restriction for that category
3. THE Job_Search_API SHALL treat empty arrays as no restriction for array-based filters
4. THE Job_Search_API SHALL treat null values as no restriction for numeric and string filters

### Requirement 5: Validate Numeric Range Filters

**User Story:** As a job seeker, I want the system to prevent me from entering invalid salary and experience ranges, so that I don't submit nonsensical queries.

#### Acceptance Criteria

1. WHEN salaryMin is greater than salaryMax, THE Filter_Validation_Service SHALL reject the filter combination before API submission
2. WHEN experienceMin is greater than experienceMax, THE Filter_Validation_Service SHALL reject the filter combination before API submission
3. WHEN companySizeMin is greater than companySizeMax, THE Filter_Validation_Service SHALL reject the filter combination before API submission
4. IF a range validation fails, THEN THE Filter_System SHALL display an error message indicating which range is invalid
5. THE Filter_System SHALL prevent negative values for salaryMin, salaryMax, experienceMin, experienceMax, companySizeMin, and companySizeMax

### Requirement 6: Handle Empty Result Sets

**User Story:** As a job seeker, I want clear feedback when my filters produce no results, so that I understand why I'm not seeing jobs and can adjust my search.

#### Acceptance Criteria

1. WHEN Job_Search_API returns an Empty_Result_Set, THE Filter_System SHALL display the empty result without modifying applied filters
2. WHEN Job_Search_API returns an Empty_Result_Set, THE Filter_System SHALL display a message indicating no jobs match the current filters
3. THE Filter_System SHALL provide a "Clear All Filters" action when displaying an Empty_Result_Set
4. THE Filter_System SHALL NOT automatically relax or remove any filters when an Empty_Result_Set is returned
5. WHEN "Clear All Filters" action is triggered, THE Filter_System SHALL reset all filters to their initial empty state

### Requirement 7: Handle Large Result Sets with Pagination

**User Story:** As a job seeker, I want to navigate through large result sets efficiently, so that I can browse all matching jobs without performance issues.

#### Acceptance Criteria

1. WHEN Job_Search_API returns more jobs than the page size, THE Filter_System SHALL display pagination controls
2. THE Redux_Store SHALL maintain current page number, page size, total count, and total pages in pagination state
3. WHEN a user navigates to a different page, THE Filter_System SHALL fetch jobs for that page while preserving all applied filters
4. THE Filter_System SHALL allow users to sort results by post_date, salary_max, experience_years, or job_title
5. WHEN sort options change, THE Filter_System SHALL reset to page 1 and fetch sorted results

### Requirement 8: Maintain Redux State Consistency

**User Story:** As a developer, I want filter state changes to follow the existing Redux pattern, so that the codebase remains consistent and maintainable.

#### Acceptance Criteria

1. THE Filter_System SHALL use the existing setFilters action to update filter state
2. THE Filter_System SHALL use the existing fetchJobs thunk to retrieve filtered job results
3. THE Redux_Store SHALL maintain the existing cache mechanism using filter, sort, and pagination parameters as cache keys
4. WHEN filters change, THE Filter_System SHALL invalidate cached results for the previous filter combination
5. THE Redux_Store SHALL preserve the existing state structure for filters, sortOptions, pagination, and master data

### Requirement 9: Fetch Filtered Master Data

**User Story:** As a job seeker, I want dropdown options to update based on my selected filters, so that I only see relevant choices.

#### Acceptance Criteria

1. WHEN Industry_Filter changes, THE Master_Data_Service SHALL fetch job roles filtered by selected industry IDs
2. WHEN Industry_Filter changes, THE Master_Data_Service SHALL fetch companies filtered by selected industry IDs
3. THE Master_Data_Service SHALL cache filtered master data results to minimize redundant API calls
4. WHEN Industry_Filter is empty, THE Master_Data_Service SHALL return unfiltered master data for job roles and companies
5. THE Filter_System SHALL display loading indicators while fetching filtered master data

### Requirement 10: Preserve Filter State During Navigation

**User Story:** As a job seeker, I want my filter selections to persist when I view job details and return to the search results, so that I don't lose my search context.

#### Acceptance Criteria

1. WHEN a user navigates to a job detail page, THE Redux_Store SHALL preserve all filter state
2. WHEN a user returns from a job detail page to search results, THE Filter_System SHALL restore the previous filter state
3. THE Filter_System SHALL restore the previous page number and sort options when returning to search results
4. THE Redux_Store SHALL maintain filter state across browser refresh using session storage or local storage
5. WHEN a user clears browser storage, THE Filter_System SHALL initialize filters to default empty state

### Requirement 11: Validate Filter Dependencies Before API Submission

**User Story:** As a developer, I want the system to validate all filter dependencies on the frontend, so that invalid filter combinations never reach the backend.

#### Acceptance Criteria

1. WHEN a user attempts to search, THE Filter_Validation_Service SHALL verify all job role IDs belong to selected industries
2. WHEN a user attempts to search, THE Filter_Validation_Service SHALL verify all company IDs belong to selected industries
3. WHEN a user attempts to search, THE Filter_Validation_Service SHALL verify all numeric ranges are valid
4. IF validation fails, THEN THE Filter_System SHALL display specific error messages for each validation failure
5. THE Filter_System SHALL prevent API submission until all validation errors are resolved

### Requirement 12: Support Filter Reset Operations

**User Story:** As a job seeker, I want to easily reset individual filters or all filters at once, so that I can quickly start a new search.

#### Acceptance Criteria

1. THE Filter_System SHALL provide a "Clear All Filters" action that resets all filters to empty state
2. THE Filter_System SHALL provide individual clear actions for each filter category
3. WHEN a filter category is cleared, THE Filter_Reset_Handler SHALL trigger dependent filter updates if hierarchical dependencies exist
4. WHEN all filters are cleared, THE Filter_System SHALL fetch unfiltered job results with default sort and pagination
5. THE Filter_System SHALL update the UI immediately when filters are cleared without waiting for API response
