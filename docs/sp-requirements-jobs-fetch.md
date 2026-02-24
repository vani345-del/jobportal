# Stored Procedure Requirements for Jobs Fetching

## Overview
We need a stored procedure to fetch jobs from the `api.raw_jobs` table with filtering, sorting, and pagination capabilities using cursor-based result sets.

## Stored Procedure Call Format

The procedure follows the client's standard CALL pattern with cursor-based results:

```sql
CALL api.get_jobs(
    p_total_count_op     => 0,
    p_status_id_op       => NULL,
    p_status_remarks_op  => NULL,
    p_client_id          => 0::smallint,
    p_search_string      => '',
    p_sort_column        => 'post_date',
    p_sort_order         => 'DESC',
    p_page_no            => 1,
    p_page_size          => 20,
    p_job_roles          => NULL,
    p_job_types          => NULL,
    p_job_levels         => NULL,
    p_work_modes         => NULL,
    p_locations          => NULL,
    p_experience_min     => NULL,
    p_experience_max     => NULL,
    p_salary_min         => NULL,
    p_salary_max         => NULL,
    p_skills             => NULL,
    p_companies          => NULL,
    p_industries         => NULL,
    p_posted_within_days => NULL,
    p_result_io          => 'p_result_io'
);
FETCH ALL FROM p_result_io;
```

## Parameter Specification

| Parameter Name | Data Type | Direction | Required | Default Value | Description | Example Value |
|----------------|-----------|-----------|----------|---------------|-------------|---------------|
| `p_total_count_op` | INTEGER | OUT | Yes | 0 | Total count of jobs matching filters (ignoring pagination) | 359 |
| `p_status_id_op` | INTEGER | OUT | Yes | NULL | Status code of the operation (0=success, non-zero=error) | 0 |
| `p_status_remarks_op` | TEXT | OUT | Yes | NULL | Status message or error description | 'Success' |
| `p_client_id` | SMALLINT | IN | Yes | 0 | Client identifier for multi-tenant support | 0 |
| `p_search_string` | TEXT | IN | No | '' | Search keyword for job title (case-insensitive) | 'Product Designer' |
| `p_sort_column` | TEXT | IN | No | 'post_date' | Column to sort by: 'post_date', 'salary_max', 'experience_years', 'job_title' | 'post_date' |
| `p_sort_order` | TEXT | IN | No | 'DESC' | Sort direction: 'ASC' or 'DESC' | 'DESC' |
| `p_page_no` | INTEGER | IN | Yes | 1 | Page number (1-based indexing) | 1 |
| `p_page_size` | INTEGER | IN | Yes | 20 | Number of jobs per page | 20 |
| `p_job_roles` | TEXT[] | IN | No | NULL | Array of job roles/titles to filter by | ARRAY['Product Designer', 'UX Designer'] |
| `p_job_types` | TEXT[] | IN | No | NULL | Array of job types | ARRAY['Full-Time', 'Contract'] |
| `p_job_levels` | TEXT[] | IN | No | NULL | Array of job levels | ARRAY['Senior Level', 'Mid Level'] |
| `p_work_modes` | TEXT[] | IN | No | NULL | Array of work modes | ARRAY['Remote', 'Hybrid'] |
| `p_locations` | TEXT[] | IN | No | NULL | Array of locations (city, state, or country) | ARRAY['San Francisco', 'California'] |
| `p_experience_min` | INTEGER | IN | No | NULL | Minimum years of experience | 3 |
| `p_experience_max` | INTEGER | IN | No | NULL | Maximum years of experience | 10 |
| `p_salary_min` | NUMERIC | IN | No | NULL | Minimum salary (checks overlap with job salary range) | 100000 |
| `p_salary_max` | NUMERIC | IN | No | NULL | Maximum salary (checks overlap with job salary range) | 200000 |
| `p_skills` | TEXT[] | IN | No | NULL | Array of required skills (array overlap matching) | ARRAY['Figma', 'Sketch'] |
| `p_companies` | INTEGER[] | IN | No | NULL | Array of company IDs | ARRAY[45, 67, 89] |
| `p_industries` | TEXT[] | IN | No | NULL | Array of industries | ARRAY['Technology', 'Finance'] |
| `p_posted_within_days` | INTEGER | IN | No | NULL | Filter jobs posted within X days | 30 |
| `p_result_io` | REFCURSOR | INOUT | Yes | 'p_result_io' | Cursor name for result set | 'p_result_io' |

## Cursor Result Structure

The cursor returns a result set with the following columns. Each row represents a job with its associated company information:

### Job Columns (from api.raw_jobs)
- `id` (INTEGER) - Primary key
- `api_job_id` (TEXT) - External API job identifier
- `job_link` (TEXT) - URL to job posting
- `api_company_id` (TEXT) - External API company identifier
- `job_title` (TEXT) - Job title
- `job_description` (TEXT) - Full job description
- `easy_apply` (BOOLEAN) - Whether easy apply is available
- `job_apply_grad` (TEXT) - Required graduation level
- `job_benefits` (TEXT) - Job benefits description
- `our_company_id` (INTEGER) - Foreign key to api.company
- `job_domain` (TEXT) - Job domain/category
- `job_sub_domain` (TEXT) - Job sub-category
- `education_qualification` (TEXT) - Required education
- `experience_years` (INTEGER) - Required years of experience
- `industry` (TEXT) - Industry classification
- `post_date` (TIMESTAMP) - Job posting date
- `last_date` (TIMESTAMP) - Application deadline
- `role` (TEXT) - Job role
- `job_level` (TEXT) - Job level (Entry, Mid, Senior)
- `city` (TEXT) - Job location city
- `state` (TEXT) - Job location state
- `country` (TEXT) - Job location country
- `salary_max` (NUMERIC) - Maximum salary
- `salary_min` (NUMERIC) - Minimum salary
- `salary_type` (TEXT) - Salary type (yearly, hourly)
- `salary_currency` (TEXT) - Currency symbol
- `security_clearance` (TEXT) - Required security clearance
- `shift_schedule` (TEXT) - Work shift schedule
- `sponsorship` (TEXT) - Visa sponsorship availability
- `requirements` (TEXT) - Job requirements
- `responsibilities` (TEXT) - Job responsibilities
- `skills` (TEXT[]) - Required skills array
- `travel_requirement` (TEXT) - Travel requirement percentage
- `job_work_mode` (TEXT) - Work mode (Remote, Onsite, Hybrid)
- `status` (BOOLEAN) - Active status
- `updated_on` (TIMESTAMP) - Last update timestamp
- `created_on` (TIMESTAMP) - Creation timestamp
- `technical` (BOOLEAN) - Whether job is technical
- `job_category_id` (INTEGER) - Job category identifier
- `work_authorization` (TEXT) - Required work authorization

### Company Columns (from api.company)
- `company_id` (INTEGER) - Company primary key
- `company_api_company_id` (TEXT) - External API company identifier
- `company_size` (TEXT) - Company size range
- `company_name` (TEXT) - Company name
- `company_featured` (BOOLEAN) - Whether company is featured
- `company_industry` (TEXT) - Company industry
- `about_company` (TEXT) - Company description
- `website` (TEXT) - Company website URL
- `career_page` (TEXT) - Company career page URL
- `logo_url` (TEXT) - Company logo URL
- `company_type` (TEXT) - Company type (Public, Private, etc.)
- `company_created_on` (TIMESTAMP) - Company record creation date
- `company_updated_on` (TIMESTAMP) - Company record update date

### Output Parameters
After executing the procedure, the output parameters will contain:
- `p_total_count_op` - Total number of jobs matching filters (for pagination)
- `p_status_id_op` - 0 for success, non-zero for error
- `p_status_remarks_op` - Success message or error description

## Database Tables Involved

1. **api.raw_jobs** - Main jobs table
2. **api.company** - Company information (joined via `our_company_id`)

## SQL Logic Requirements

### 1. Pagination Calculation
Convert page-based pagination to OFFSET/LIMIT:
```sql
v_offset := (p_page_no - 1) * p_page_size;
v_limit := p_page_size;
```

### 2. JOIN
- Always LEFT JOIN with company table on `raw_jobs.our_company_id = company.id`

### 3. WHERE Conditions
- Only return jobs where `status = true`
- Apply all filter parameters with AND logic
- For array parameters (job_types, skills, etc.), use ANY or array overlap operators
- For search, use ILIKE on job_title: `job_title ILIKE '%' || p_search_string || '%'`
- For date filters, use `post_date >= NOW() - INTERVAL 'X days'`

### 4. Specific Filter Logic

**Array Filters (job_types, job_levels, work_modes, job_roles, industries):**
```sql
AND (p_job_types IS NULL OR cardinality(p_job_types) = 0 OR job_type = ANY(p_job_types))
```

**Skills Filter (array overlap):**
```sql
AND (p_skills IS NULL OR cardinality(p_skills) = 0 OR skills && p_skills)
```

**Location Filter (check city, state, OR country):**
```sql
AND (p_locations IS NULL OR cardinality(p_locations) = 0 OR 
     city = ANY(p_locations) OR 
     state = ANY(p_locations) OR 
     country = ANY(p_locations))
```

**Experience Range:**
```sql
AND (p_experience_min IS NULL OR experience_years >= p_experience_min)
AND (p_experience_max IS NULL OR experience_years <= p_experience_max)
```

**Salary Range (overlap check):**
```sql
AND (p_salary_min IS NULL OR salary_max >= p_salary_min)
AND (p_salary_max IS NULL OR salary_min <= p_salary_max)
```

**Company IDs:**
```sql
AND (p_companies IS NULL OR cardinality(p_companies) = 0 OR our_company_id = ANY(p_companies))
```

**Posted Within Days:**
```sql
AND (p_posted_within_days IS NULL OR post_date >= NOW() - (p_posted_within_days || ' days')::INTERVAL)
```

### 5. ORDER BY
Apply sorting based on p_sort_column and p_sort_order with dynamic SQL or CASE statement

### 6. LIMIT/OFFSET
Apply pagination using calculated v_limit and v_offset from p_page_no and p_page_size

### 7. Total Count
Calculate total count before applying LIMIT/OFFSET and set p_total_count_op

### 8. Cursor Management
Open cursor with the result set and assign to p_result_io

### 9. Status Output
Set output parameters:
- `p_status_id_op := 0` (success)
- `p_status_remarks_op := 'Success'`
- On error: Set appropriate error code and message

### 10. Performance Considerations
Add appropriate indexes on frequently filtered columns:
- `CREATE INDEX idx_raw_jobs_status ON api.raw_jobs(status)`
- `CREATE INDEX idx_raw_jobs_post_date ON api.raw_jobs(post_date DESC)`
- `CREATE INDEX idx_raw_jobs_job_title ON api.raw_jobs(job_title)`
- `CREATE INDEX idx_raw_jobs_job_level ON api.raw_jobs(job_level)`
- `CREATE INDEX idx_raw_jobs_job_work_mode ON api.raw_jobs(job_work_mode)`
- `CREATE INDEX idx_raw_jobs_our_company_id ON api.raw_jobs(our_company_id)`
- `CREATE INDEX idx_raw_jobs_skills ON api.raw_jobs USING GIN(skills)`

## Example API Call from Frontend

```typescript
// Frontend will call the stored procedure through an API endpoint
POST /api/jobs/search
{
  "page_no": 1,
  "page_size": 20,
  "search_string": "Product Designer",
  "job_types": ["Full-Time", "Contract"],
  "work_modes": ["Remote", "Hybrid"],
  "experience_min": 3,
  "experience_max": 10,
  "salary_min": 100000,
  "salary_max": 200000,
  "skills": ["Figma", "Sketch"],
  "posted_within_days": 30,
  "sort_column": "post_date",
  "sort_order": "DESC"
}
```

## Notes for Database Developer

1. **NULL Handling**: All text array parameters should handle NULL/empty arrays (no filtering applied)
2. **Skills Filtering**: Use array overlap operator (`&&`) for skills matching
3. **Location Filtering**: Should check city, state, OR country fields
4. **Salary Filtering**: Should check if job salary range overlaps with requested range
5. **Empty Results**: Return empty cursor if no jobs found, not NULL
6. **Cursor Management**: Ensure cursor is properly opened and assigned to p_result_io
7. **Performance**: Consider using CTEs for better query organization and performance
8. **Case Sensitivity**: Use ILIKE for case-insensitive search on job_title
9. **Total Count**: Calculate total count before applying LIMIT/OFFSET for accurate pagination
10. **Output Parameters**: Always set p_status_id_op, p_status_remarks_op, and p_total_count_op
11. **Error Handling**: Use exception handling to catch errors and set appropriate status codes
12. **Page Numbering**: p_page_no is 1-based (first page = 1, not 0)
13. **Column Aliasing**: Prefix company columns with "company_" to avoid naming conflicts in result set

## Stored Procedure Signature

```sql
CREATE OR REPLACE PROCEDURE api.get_jobs(
    INOUT p_total_count_op INTEGER DEFAULT 0,
    INOUT p_status_id_op INTEGER DEFAULT NULL,
    INOUT p_status_remarks_op TEXT DEFAULT NULL,
    IN p_client_id SMALLINT DEFAULT 0,
    IN p_search_string TEXT DEFAULT '',
    IN p_sort_column TEXT DEFAULT 'post_date',
    IN p_sort_order TEXT DEFAULT 'DESC',
    IN p_page_no INTEGER DEFAULT 1,
    IN p_page_size INTEGER DEFAULT 20,
    IN p_job_roles TEXT[] DEFAULT NULL,
    IN p_job_types TEXT[] DEFAULT NULL,
    IN p_job_levels TEXT[] DEFAULT NULL,
    IN p_work_modes TEXT[] DEFAULT NULL,
    IN p_locations TEXT[] DEFAULT NULL,
    IN p_experience_min INTEGER DEFAULT NULL,
    IN p_experience_max INTEGER DEFAULT NULL,
    IN p_salary_min NUMERIC DEFAULT NULL,
    IN p_salary_max NUMERIC DEFAULT NULL,
    IN p_skills TEXT[] DEFAULT NULL,
    IN p_companies INTEGER[] DEFAULT NULL,
    IN p_industries TEXT[] DEFAULT NULL,
    IN p_posted_within_days INTEGER DEFAULT NULL,
    INOUT p_result_io REFCURSOR DEFAULT 'p_result_io'
)
LANGUAGE plpgsql
AS $$
-- Implementation here
$$;
```

## Example Usage

### Basic Job Fetch (First Page)
```sql
CALL api.get_jobs(
    p_total_count_op     => 0,
    p_status_id_op       => NULL,
    p_status_remarks_op  => NULL,
    p_client_id          => 0::smallint,
    p_search_string      => '',
    p_sort_column        => 'post_date',
    p_sort_order         => 'DESC',
    p_page_no            => 1,
    p_page_size          => 20,
    p_result_io          => 'p_result_io'
);
FETCH ALL FROM p_result_io;
```

### Filtered Job Search
```sql
CALL api.get_jobs(
    p_total_count_op     => 0,
    p_status_id_op       => NULL,
    p_status_remarks_op  => NULL,
    p_client_id          => 0::smallint,
    p_search_string      => 'Product Designer',
    p_sort_column        => 'post_date',
    p_sort_order         => 'DESC',
    p_page_no            => 1,
    p_page_size          => 20,
    p_job_types          => ARRAY['Full-Time', 'Contract'],
    p_work_modes         => ARRAY['Remote', 'Hybrid'],
    p_experience_min     => 3,
    p_experience_max     => 10,
    p_salary_min         => 100000,
    p_salary_max         => 200000,
    p_skills             => ARRAY['Figma', 'Sketch', 'User Research'],
    p_locations          => ARRAY['San Francisco', 'California', 'United States'],
    p_posted_within_days => 30,
    p_result_io          => 'p_result_io'
);
FETCH ALL FROM p_result_io;
```

## Expected Return Format

The cursor returns a tabular result set with all job and company columns. The frontend/middleware layer will transform this into the following JSON structure:

```json
{
  "jobs": [
    {
      "id": 123,
      "job_title": "Senior Product Designer",
      ...all other job fields...,
      "company": {
        "id": 45,
        "company_name": "TechCorp Inc",
        ...all other company fields...
      }
    }
  ],
  "count": 359,
  "status": {
    "code": 0,
    "message": "Success"
  }
}
```

**Note**: The stored procedure returns a cursor with flat columns. The JSON transformation with nested company object is handled by the application layer, not the stored procedure itself.

