# Requirements Document

## Introduction

This feature integrates the database stored procedure `api.get_jobs()` into the job listing page to enable comprehensive job searching with filtering, sorting, and pagination capabilities. The implementation is divided into two phases:

**Phase 1:** Set up the filter options UI components on the frontend, allowing users to select filter criteria without connecting to the database procedure yet.

**Phase 2:** Connect the database procedure to fetch filtered data based on the UI selections from Phase 1.

## Glossary

- **Job_Listing_Page**: The frontend component (jobpage.tsx) that displays job listings to users
- **Filter_Form**: The modal/form UI that opens when the Edit_Filter_Button is clicked, containing all filter input controls
- **Edit_Filter_Button**: The button that opens the Filter_Form for users to configure search criteria
- **Filter_State**: The frontend state management that stores user-selected filter criteria
- **Database_Procedure**: The stored procedure `api.get_jobs()` that retrieves job data from the database
- **API_Layer**: The backend service layer that invokes the Database_Procedure and returns results to the frontend
- **Filter_Parameters**: The set of optional search criteria including job mode, locations, salary range, work authorization, skills, industries, job roles, job levels, experience level, company size, and posted within days
- **Pagination_Parameters**: The page number and page size parameters that control result set pagination
- **Sort_Parameters**: The sort column and sort order parameters that control result ordering
- **Result_Cursor**: The output parameter (p_result_io) that contains the job listing results from the Database_Procedure
- **Skills_Table**: The database table `md.skills` that contains available skills with IDs
- **Industry_Table**: The database table `md.industry` that contains available industries with IDs
- **Job_Roles_Data**: The data source containing available job roles with IDs
- **Geolocation_API**: The external API service that provides location recommendations based on user input

## Requirements

### Requirement 1: Database Procedure Integration

**User Story:** As a developer, I want to integrate the api.get_jobs() stored procedure, so that the job listing page can retrieve jobs directly from the database with native filtering and pagination support.

#### Acceptance Criteria

1. THE API_Layer SHALL invoke the Database_Procedure with all required and optional parameters
2. WHEN the Database_Procedure returns results via Result_Cursor, THE API_Layer SHALL parse the cursor data into a structured response format
3. THE API_Layer SHALL pass the user_id parameter to the Database_Procedure for personalized results
4. WHEN the Database_Procedure execution fails, THE API_Layer SHALL return a descriptive error message to the Job_Listing_Page

### Requirement 2: Filter Form UI

**User Story:** As a job seeker, I want to access a comprehensive filter form, so that I can specify my job search criteria through an intuitive interface.

#### Acceptance Criteria

1. THE Job_Listing_Page SHALL display an Edit_Filter_Button
2. WHEN a user clicks the Edit_Filter_Button, THE Job_Listing_Page SHALL open the Filter_Form as a modal or dedicated form view
3. THE Filter_Form SHALL contain a Job Mode dropdown with options: Remote, Full Time, Hybrid, Contract
4. THE Filter_Form SHALL contain a Location field with text input
5. THE Filter_Form SHALL contain Salary Min and Salary Max numeric input fields
6. THE Filter_Form SHALL contain a Work Authorization field
7. THE Filter_Form SHALL contain a Skills dropdown that displays skill names
8. THE Filter_Form SHALL contain an Industry dropdown that displays industry names
9. THE Filter_Form SHALL contain a Job Roles dropdown that displays role names
10. THE Filter_Form SHALL contain Job Levels as checkbox controls
11. THE Filter_Form SHALL contain an Experience Level selector
12. THE Filter_Form SHALL contain a Company Size control as a slider or bar
13. THE Filter_Form SHALL contain a Posted Within dropdown with options: Today, Yesterday, 1 week, 2 weeks, 3 weeks, 1 month
14. THE Filter_Form SHALL contain a submit button to apply filters
15. THE Filter_Form SHALL contain a cancel or close button to dismiss the form without applying changes

### Requirement 3: Location Field with Geolocation Integration

**User Story:** As a job seeker, I want automatic location recommendations as I type, so that I can quickly select valid locations without typing full addresses.

#### Acceptance Criteria

1. WHEN a user types in the Location field, THE Filter_Form SHALL call the Geolocation_API with the input text
2. WHEN the Geolocation_API returns location suggestions, THE Filter_Form SHALL display them as a dropdown list below the Location field
3. WHEN a user selects a location from the suggestions, THE Filter_Form SHALL populate the Location field with the selected value
4. THE Filter_Form SHALL debounce Location field input to avoid excessive API calls
5. IF the Geolocation_API fails to respond, THEN THE Filter_Form SHALL allow manual location entry without suggestions

### Requirement 4: Skills Dropdown Data Integration

**User Story:** As a job seeker, I want to select skills from a predefined list, so that my filter criteria match the available job data.

#### Acceptance Criteria

1. WHEN the Filter_Form opens, THE Filter_Form SHALL fetch available skills from the Skills_Table
2. THE Filter_Form SHALL display skill names in the Skills dropdown
3. WHEN a user selects skills, THE Filter_Form SHALL store the corresponding skill IDs from the Skills_Table
4. THE Filter_Form SHALL support multi-select for skills
5. WHEN the Filter_Form is submitted, THE Filter_State SHALL contain an array of selected skill IDs

### Requirement 5: Industry Dropdown Data Integration

**User Story:** As a job seeker, I want to select industries from a predefined list, so that I can filter jobs by relevant industry sectors.

#### Acceptance Criteria

1. WHEN the Filter_Form opens, THE Filter_Form SHALL fetch available industries from the Industry_Table
2. THE Filter_Form SHALL display industry names in the Industry dropdown
3. WHEN a user selects industries, THE Filter_Form SHALL store the corresponding industry IDs from the Industry_Table
4. THE Filter_Form SHALL support multi-select for industries
5. WHEN the Filter_Form is submitted, THE Filter_State SHALL contain an array of selected industry IDs

### Requirement 6: Job Roles Dropdown Data Integration

**User Story:** As a job seeker, I want to select job roles from a predefined list, so that I can filter jobs by specific role types.

#### Acceptance Criteria

1. WHEN the Filter_Form opens, THE Filter_Form SHALL fetch available job roles from the Job_Roles_Data
2. THE Filter_Form SHALL display role names in the Job Roles dropdown
3. WHEN a user selects job roles, THE Filter_Form SHALL store the corresponding role IDs from the Job_Roles_Data
4. THE Filter_Form SHALL support multi-select for job roles
5. WHEN the Filter_Form is submitted, THE Filter_State SHALL contain an array of selected role IDs

### Requirement 7: Posted Within Mapping

**User Story:** As a job seeker, I want to filter jobs by how recently they were posted, so that I can focus on current opportunities.

#### Acceptance Criteria

1. THE Filter_Form SHALL map "Today" selection to 0 days for the posted_within_days parameter
2. THE Filter_Form SHALL map "Yesterday" selection to 1 day for the posted_within_days parameter
3. THE Filter_Form SHALL map "1 week" selection to 7 days for the posted_within_days parameter
4. THE Filter_Form SHALL map "2 weeks" selection to 14 days for the posted_within_days parameter
5. THE Filter_Form SHALL map "3 weeks" selection to 21 days for the posted_within_days parameter
6. THE Filter_Form SHALL map "1 month" selection to 30 days for the posted_within_days parameter
7. WHEN the Filter_Form is submitted, THE Filter_State SHALL contain the numeric days value for posted_within_days

### Requirement 8: Filter Form Submission Flow

**User Story:** As a job seeker, I want my filter selections to be applied to the job listing results, so that I see only jobs matching my criteria.

#### Acceptance Criteria

1. WHEN the Job_Listing_Page initially loads, THE Job_Listing_Page SHALL display job listings with no filters applied
2. WHEN a user submits the Filter_Form, THE Job_Listing_Page SHALL close the Filter_Form
3. WHEN a user submits the Filter_Form, THE Job_Listing_Page SHALL update the Filter_State with all selected filter values
4. WHEN the Filter_State is updated, THE Job_Listing_Page SHALL trigger an API call to the API_Layer with the Filter_Parameters
5. WHEN a user cancels or closes the Filter_Form, THE Job_Listing_Page SHALL discard any unsaved filter changes
6. THE Job_Listing_Page SHALL preserve the current Filter_State when the Edit_Filter_Button is clicked again

### Requirement 9: Backend Filter Parameter Support

**User Story:** As a developer, I want the API layer to support all filter parameters from the stored procedure, so that the frontend can pass comprehensive search criteria.

#### Acceptance Criteria

1. THE API_Layer SHALL accept p_job_mode as a text array parameter
2. THE API_Layer SHALL accept p_locations as a text array parameter
3. THE API_Layer SHALL accept p_salary_min as a numeric parameter
4. THE API_Layer SHALL accept p_salary_max as a numeric parameter
5. THE API_Layer SHALL accept p_work_auth as a text array parameter
6. THE API_Layer SHALL accept p_skills as a text array parameter containing skill IDs
7. THE API_Layer SHALL accept p_industries as an integer array parameter containing industry IDs
8. THE API_Layer SHALL accept p_job_roles as an integer array parameter containing role IDs
9. THE API_Layer SHALL accept p_job_levels as a text array parameter
10. THE API_Layer SHALL accept p_experience_min as a smallint parameter
11. THE API_Layer SHALL accept p_experience_max as a smallint parameter
12. THE API_Layer SHALL accept p_company_size_min as an integer parameter
13. THE API_Layer SHALL accept p_company_size_max as an integer parameter
14. THE API_Layer SHALL accept p_posted_within_days as an integer parameter
15. THE API_Layer SHALL pass all accepted filter parameters to the Database_Procedure
16. WHERE a filter parameter is not provided by the frontend, THE API_Layer SHALL pass NULL to the Database_Procedure for that parameter

### Requirement 10: Sorting

**User Story:** As a job seeker, I want to sort job listings by different criteria, so that I can view jobs in my preferred order.

#### Acceptance Criteria

1. WHEN a user selects a sort option, THE Job_Listing_Page SHALL pass the sort_column parameter to the API_Layer
2. WHEN a user selects a sort option, THE Job_Listing_Page SHALL pass the sort_order parameter (ascending or descending) to the API_Layer
3. THE API_Layer SHALL validate that sort_column contains an allowed column name before invoking the Database_Procedure
4. WHERE no sort option is specified, THE API_Layer SHALL use a default sort_column and sort_order

### Requirement 11: Pagination

**User Story:** As a job seeker, I want to navigate through job listings page by page, so that I can browse large result sets efficiently.

#### Acceptance Criteria

1. THE Job_Listing_Page SHALL provide page_no and page_size as Pagination_Parameters to the API_Layer
2. WHEN a user navigates to a different page, THE Job_Listing_Page SHALL update the page_no parameter and fetch new results
3. THE API_Layer SHALL pass Pagination_Parameters to the Database_Procedure
4. THE API_Layer SHALL return pagination metadata including total count, current page, and total pages to the Job_Listing_Page
5. WHERE page_size is not specified, THE API_Layer SHALL use a default page size value

### Requirement 12: Frontend Integration

**User Story:** As a developer, I want the Job_Listing_Page to seamlessly integrate with the new API endpoint, so that users experience no disruption in functionality.

#### Acceptance Criteria

1. THE Job_Listing_Page SHALL call the API_Layer endpoint when loading job listings
2. WHEN Filter_Parameters change, THE Job_Listing_Page SHALL trigger a new API call with updated parameters
3. WHEN Sort_Parameters change, THE Job_Listing_Page SHALL trigger a new API call with updated parameters
4. WHEN Pagination_Parameters change, THE Job_Listing_Page SHALL trigger a new API call with updated parameters
5. WHILE waiting for API_Layer response, THE Job_Listing_Page SHALL display a loading indicator
6. WHEN the API_Layer returns an error, THE Job_Listing_Page SHALL display an appropriate error message to the user
7. WHEN the API_Layer returns results, THE Job_Listing_Page SHALL render the job listings

### Requirement 13: Parameter Validation and Error Handling

**User Story:** As a developer, I want robust parameter validation and error handling, so that invalid inputs are caught early and users receive helpful feedback.

#### Acceptance Criteria

1. THE API_Layer SHALL validate that numeric parameters (salary range, experience range, page_no, page_size) contain valid numeric values
2. THE API_Layer SHALL validate that array parameters contain valid array structures
3. IF a required parameter is missing, THEN THE API_Layer SHALL return a validation error with details about the missing parameter
4. IF a parameter contains an invalid value, THEN THE API_Layer SHALL return a validation error with details about the invalid value
5. WHEN the Database_Procedure returns an error, THE API_Layer SHALL log the error details and return a user-friendly error message
6. THE API_Layer SHALL sanitize all input parameters to prevent SQL injection attacks

### Requirement 14: Performance and Optimization

**User Story:** As a job seeker, I want job listings to load quickly, so that I can efficiently search for opportunities.

#### Acceptance Criteria

1. WHEN the Database_Procedure is invoked with Filter_Parameters, THE API_Layer SHALL receive results within 2 seconds under normal load
2. THE API_Layer SHALL implement connection pooling for database connections
3. THE Job_Listing_Page SHALL debounce search_string input to reduce unnecessary API calls
4. THE Job_Listing_Page SHALL cache recent search results for 30 seconds to improve perceived performance

### Requirement 15: Excluded Filter Parameters

**User Story:** As a developer, I want to understand which stored procedure parameters are not exposed in the UI, so that the implementation correctly handles all parameters.

#### Acceptance Criteria

1. THE Filter_Form SHALL NOT include Investment Stage as a filter option
2. THE Filter_Form SHALL NOT include Responsive as a filter option
3. THE API_Layer SHALL pass NULL for p_investment_stage when calling the Database_Procedure
4. THE API_Layer SHALL pass NULL for p_responsive when calling the Database_Procedure
5. THE API_Layer SHALL pass NULL for p_companies when calling the Database_Procedure
6. THE API_Layer SHALL pass NULL for p_job_category when calling the Database_Procedure
7. THE API_Layer SHALL pass required system parameters (p_user_id, p_client_id, p_status_id_op, p_status_remarks_op, p_total_count_op) with appropriate default or system-provided values

