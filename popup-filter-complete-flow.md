# Complete Popup Filter Flow Explanation

## Overview
This document explains the COMPLETE process of how the popup filter modal works in your job search application - from opening the popup to sending all filters to the stored procedure in the database.

---

## 1. OPENING THE POPUP FILTER

### What Happens When User Clicks "Edit Filters" Button?

**Step 1: Button Click**
- User sees an "Edit Filters" button on the jobs page
- When clicked, a modal/popup window opens on top of the page
- The popup shows a comprehensive filter form with multiple sections

**Step 2: Loading Current Filter State**
- The popup reads the currently active filters from the application's memory (Redux store)
- If you previously selected "Remote" work mode, it will show as selected
- If you filtered by salary range, those values will be pre-filled
- This ensures you see what filters are already active

**Step 3: Fetching Master Data**
- The popup needs dropdown options for various filters
- It fetches lists from the database:
  - All available skills
  - All available industries
  - Companies (fetched dynamically based on industry selection)
  - Job roles (fetched dynamically based on industry/company selection)

---

## 2. THE POPUP FILTER SECTIONS

The popup is divided into several sections. Let me explain each one:

### Section A: Basic Job Criteria

**1. Job Mode (Work Mode)**
- **What it shows**: A dropdown with options: Remote, Hybrid, Onsite
- **How it works**: You select one option from the dropdown
- **What it stores**: The selected text value (e.g., "Remote")
- **Example**: You select "Remote" → stored as "Remote"

**2. Location**
- **What it shows**: Three input fields - City, State, County
- **How it works**: 
  - You type in any of the fields
  - After 2 characters, it shows location suggestions from a geolocation service
  - You can click a suggestion to autofill all three fields
  - You can also manually type without selecting suggestions
- **What it stores**: All three values combined with commas
- **Example**: 
  - You type "San Francisco" in City
  - Type "California" in State
  - Result stored as: "San Francisco, California"

### Section B: Compensation & Sponsorship

**3. Salary Range**
- **What it shows**: Two number input fields (Min and Max) and a currency dropdown
- **How it works**:
  - You enter minimum salary (e.g., 80000)
  - You enter maximum salary (e.g., 150000)
  - The form validates that min is not greater than max
  - You select currency (USD, INR, EUR, etc.)
- **What it stores**: Three separate values
- **Example**:
  - Min: 80000
  - Max: 150000
  - Currency: USD

**4. H1B Visa Sponsorship**
- **What it shows**: A checkbox with label "H1B Visa sponsorship"
- **How it works**: Click to check/uncheck
- **What it stores**: True or False, converted to "H1B" text if checked
- **Example**: Checked → stored as ["H1B"] in work authorization filter

### Section C: Areas of Interest

**5. Skills**
- **What it shows**: A searchable dropdown with all skills in the database
- **How it works**:
  - You click the input field
  - A dropdown appears showing all skills
  - You type to filter the list
  - You click a skill to select it
  - Selected skills appear as chips below the input
  - You can remove skills by clicking the X on each chip
- **What it stores**: 
  - Array of skill IDs (numbers)
  - Array of skill names (text)
- **Example**: 
  - You select "JavaScript" (ID: 5) and "React" (ID: 12)
  - Stored as IDs: [5, 12]
  - Stored as names: ["JavaScript", "React"]

**6. Industries**
- **What it shows**: A searchable dropdown with all industries
- **How it works**: Same as skills
- **What it stores**: Array of industry IDs
- **Special behavior**: When you select/deselect an industry, it RESETS companies and job roles because they depend on industry
- **Example**: Select "Technology" (ID: 3) → stored as [3]

**7. Companies**
- **What it shows**: A searchable dropdown with companies
- **How it works**: 
  - DISABLED until you select at least one industry
  - Once industry is selected, it shows only companies in that industry
  - You search and select companies
- **What it stores**: Array of company IDs
- **Special behavior**: When you select companies, it refetches job roles filtered by those companies
- **Example**: Select "Google" (ID: 100) → stored as [100]

**8. Job Roles**
- **What it shows**: A searchable dropdown with job roles
- **How it works**:
  - DISABLED until you select at least one industry
  - Shows roles filtered by selected industries and companies
  - If companies are selected, shows only roles available in those companies
- **What it stores**: Array of role IDs and role names
- **Example**: Select "Frontend Developer" (ID: 25) → stored as IDs: [25], names: ["Frontend Developer"]

### Section D: Job Types & Experience

**9. Job Types (Classifications)**
- **What it shows**: Checkboxes for job levels: Director, Entry, Executive, Lead, Manager, Mid, Senior
- **How it works**: Click checkboxes to select multiple
- **What it stores**: Array of selected level names
- **Example**: Check "Senior" and "Lead" → stored as ["Senior", "Lead"]

**10. Experience Level**
- **What it shows**: A dual-range slider from 0 to 50 years
- **How it works**:
  - Two slider handles - one for minimum, one for maximum
  - Drag handles to set range
  - Display shows "X - Y years"
- **What it stores**: Two numbers (min and max)
- **Example**: Set slider to 3-10 years → stored as min: 3, max: 10

### Section E: Company Details

**11. Company Size**
- **What it shows**: A dual-range slider from 1 to 1000+ employees
- **How it works**: Same as experience slider
- **What it stores**: Two numbers (min and max)
- **Example**: Set slider to 50-500 → stored as min: 50, max: 500

**12. Posted Within**
- **What it shows**: Dropdown with options: Today, Yesterday, 1 week, 2 weeks, 3 weeks, Anytime
- **How it works**: Select how recent the jobs should be
- **What it stores**: Converted to number of days
- **Example**: 
  - "1 week" → stored as 7 days
  - "Today" → stored as 0 days
  - "Anytime" → stored as undefined (no filter)

---

## 3. SAVING FILTERS (CLICKING "UPDATE" BUTTON)

### What Happens When You Click "Update"?

**Step 1: Validation**
- The form checks all your inputs for errors:
  - Is minimum salary greater than maximum? → Show error
  - Is minimum experience greater than maximum? → Show error
  - Is minimum company size greater than maximum? → Show error
- If any errors exist, the form STOPS and shows error messages
- You must fix errors before proceeding

**Step 2: Building the Filter Object**
- The form collects all filter values from the popup
- Creates a structured object containing all filters
- This object has specific properties for each filter type

**Step 3: Filter Object Structure**
Here's what gets created (explained in plain English):

**The filter object contains:**
- **jobMode**: The work mode you selected (if any)
- **locations**: Combined city, state, county (if any)
- **salaryMin**: Minimum salary number (if entered)
- **salaryMax**: Maximum salary number (if entered)
- **salaryCurrency**: Currency you selected (if not "All currencies")
- **workAuth**: Contains "H1B" if checkbox was checked
- **skills**: Array of skill IDs you selected
- **skillNames**: Array of skill names (for the database)
- **industries**: Array of industry IDs you selected
- **companies**: Array of company IDs you selected
- **jobRoles**: Array of job role IDs you selected
- **jobRoleLabels**: Array of job role names (for display)
- **jobLevels**: Array of job level classifications you checked
- **classifications**: Same as jobLevels (another name)
- **experienceMin**: Minimum experience years
- **experienceMax**: Maximum experience years
- **companySizeMin**: Minimum company size
- **companySizeMax**: Maximum company size
- **postedWithinDays**: Number of days for recency filter
- **searchString**: Any text search from the main page (preserved)

**Step 4: Closing the Popup**
- The filter object is sent back to the main jobs page
- The popup closes
- The main page receives the filters

---

## 4. APPLYING FILTERS ON THE MAIN PAGE

### What Happens After Popup Closes?

**Step 1: Receiving Filters**
- The main jobs page receives the filter object from the popup
- It stores these filters in application memory (Redux store)
- The "Edit Filters" button may show a badge indicating active filters

**Step 2: Updating the UI**
- The page shows visual indicators of active filters:
  - Selected job roles appear as chips below the filter section
  - Selected locations appear as chips
  - Selected job levels appear as chips
  - Work mode buttons show as "active" (highlighted)

**Step 3: Preparing API Call**
- The application prepares to call the backend API
- It needs to transform the filter object into query parameters
- Some filters need special formatting

---

## 5. SENDING FILTERS TO THE BACKEND

### Filter Transformation Process

**Step 1: Converting Arrays to Strings**
- Some filters are arrays but need to be sent as strings
- **jobMode**: Array like ["Remote"] → converted to string "Remote"
- **locations**: Array like ["San Francisco, California"] → converted to string with | separator
- **skills**: Array of IDs → kept as array or converted to comma-separated string

**Step 2: Building the API Request**
- Creates an HTTP GET request to the backend
- Adds all filter values as query parameters in the URL
- Example URL structure:
  ```
  /api/jobs/search?
    page=1&
    pageSize=20&
    jobMode=Remote&
    locations=San Francisco, California&
    salaryMin=80000&
    salaryMax=150000&
    industries=3&
    companies=100&
    jobRoles=25&
    skillNames=JavaScript,React&
    experienceMin=3&
    experienceMax=10
  ```

**Step 3: Adding Authentication**
- Adds your user token to the request headers
- This identifies you and ensures you see personalized results (saved jobs, etc.)

**Step 4: Sending the Request**
- The browser sends the HTTP request to the backend server
- Shows a loading indicator on the page
- Waits for the response

---

## 6. BACKEND RECEIVES THE FILTERS

### What Happens on the Backend?

**Step 1: Request Reception**
- The backend controller receives the HTTP request
- It reads all query parameters from the URL
- Extracts each filter value

**Step 2: Converting Back to Arrays**
- Some filters that were converted to strings need to become arrays again
- **jobMode**: String "Remote" → converted back to array ["Remote"]
- **locations**: String with | separator → split into array
- **skills**: Comma-separated string → split into array

**Step 3: Validation**
- Backend validates all filter values:
  - Are IDs valid numbers?
  - Are salary values positive numbers?
  - Are experience ranges logical?
- Invalid values are rejected or set to null

**Step 4: Preparing for Stored Procedure**
- Backend creates a parameters object
- This object will be sent to the database stored procedure
- Each parameter has a specific position and type

---

## 7. MAPPING FILTERS TO STORED PROCEDURE PARAMETERS

### How Each Filter Becomes a Database Parameter

Here's the mapping of every filter to its stored procedure parameter:

**Parameter Position 1-5: System Parameters**
- Position 1: Total count output (set by database)
- Position 2: Status ID output (set by database)
- Position 3: Status remarks output (set by database)
- Position 4: Your user ID
- Position 5: Client ID (usually 0)

**Parameter Position 6: Search String**
- What: Any text you typed in the main search bar
- Example: "developer" or "engineer"
- Database parameter: `p_search_string`
- Type: Text

**Parameter Position 7: Sort Column**
- What: Which column to sort by
- Example: "post_date", "salary_max", "experience_years"
- Database parameter: `p_sort_column`
- Type: Text
- Default: "post_date"

**Parameter Position 8: Sort Order**
- What: Sort direction
- Example: "DESC" (newest first) or "ASC" (oldest first)
- Database parameter: `p_sort_order`
- Type: Text
- Default: "DESC"

**Parameter Position 9: Page Number**
- What: Which page of results
- Example: 1, 2, 3...
- Database parameter: `p_page_no`
- Type: Integer
- Default: 1

**Parameter Position 10: Page Size**
- What: How many results per page
- Example: 20 (show 20 jobs per page)
- Database parameter: `p_page_size`
- Type: Integer
- Default: 20

**Parameter Position 11: Work Modes (Job Mode)**
- What: Your work mode selection from popup
- Example: ["Remote"] or ["Remote", "Hybrid"]
- Database parameter: `p_work_modes`
- Type: PostgreSQL text array
- If empty: null (no filter)

**Parameter Position 12: Locations**
- What: Your location selection from popup
- Example: ["San Francisco, California"]
- Database parameter: `p_locations`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 13: Classifications**
- What: Your job level checkboxes from popup
- Example: ["Senior", "Lead"]
- Database parameter: `p_classifications`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 14: Salary Minimum**
- What: Your minimum salary from popup
- Example: 80000
- Database parameter: `p_salary_min`
- Type: Numeric
- If empty: null

**Parameter Position 15: Salary Maximum**
- What: Your maximum salary from popup
- Example: 150000
- Database parameter: `p_salary_max`
- Type: Numeric
- If empty: null

**Parameter Position 16: Work Authorization**
- What: Your H1B checkbox from popup
- Example: ["H1B"] if checked
- Database parameter: `p_work_auth`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 17: Skills**
- What: Your selected skill names from popup
- Example: ["JavaScript", "React"]
- Database parameter: `p_skills`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 18: Industries**
- What: Your selected industry IDs from popup
- Example: [3, 5] for Technology and Healthcare
- Database parameter: `p_industries`
- Type: PostgreSQL integer array
- If empty: null

**Parameter Position 19: Experience Minimum**
- What: Your minimum experience slider from popup
- Example: 3 (years)
- Database parameter: `p_experience_min`
- Type: Integer
- If empty: null

**Parameter Position 20: Experience Maximum**
- What: Your maximum experience slider from popup
- Example: 10 (years)
- Database parameter: `p_experience_max`
- Type: Integer
- If empty: null

**Parameter Position 21: Company Size Minimum**
- What: Your minimum company size slider from popup
- Example: 50 (employees)
- Database parameter: `p_company_size_min`
- Type: Integer
- If empty: null

**Parameter Position 22: Company Size Maximum**
- What: Your maximum company size slider from popup
- Example: 500 (employees)
- Database parameter: `p_company_size_max`
- Type: Integer
- If empty: null

**Parameter Position 23: Job Roles**
- What: Your selected job role IDs from popup
- Example: [25, 30] for Frontend Developer and Backend Developer
- Database parameter: `p_job_roles`
- Type: PostgreSQL integer array
- If empty: null

**Parameter Position 24: Job Levels**
- What: Your job type checkboxes from popup (duplicate of classifications)
- Example: ["Senior", "Lead"]
- Database parameter: `p_job_levels`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 25: Companies**
- What: Your selected company IDs from popup
- Example: [100, 200] for Google and Microsoft
- Database parameter: `p_companies`
- Type: PostgreSQL integer array
- If empty: null

**Parameter Position 26: Posted Within Days**
- What: Your "Posted Within" selection converted to days
- Example: 7 (for "1 week")
- Database parameter: `p_posted_within_days`
- Type: Integer
- If empty: null (shows all jobs regardless of age)

**Parameter Position 27: Investment Stage**
- What: For startup filtering (not in your popup currently)
- Example: ["Series A", "Series B"]
- Database parameter: `p_investment_stage`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 28: Employment Type**
- What: Full-time, Part-time, Contract, etc.
- Example: ["Full-time"]
- Database parameter: `p_job_mode`
- Type: PostgreSQL text array
- If empty: null

**Parameter Position 29: Responsive**
- What: Whether to include only responsive jobs
- Example: true or false
- Database parameter: `p_responsive`
- Type: Boolean
- If empty: null

**Parameter Position 30: Job Category**
- What: Category IDs for job classification
- Example: [1, 2]
- Database parameter: `p_job_category`
- Type: PostgreSQL integer array
- If empty: null

**Parameter Position 31: Result Cursor**
- What: Special parameter for database to return results
- Value: "p_result_io"
- Database parameter: `p_result_io`
- Type: PostgreSQL refcursor (cursor name)

---

## 8. STORED PROCEDURE EXECUTION

### What Happens in the Database?

**Step 1: Stored Procedure Called**
- The backend sends a CALL statement to PostgreSQL
- All 31 parameters are passed in exact order
- Database receives the parameters

**Step 2: Parameter Processing**
- The stored procedure reads each parameter
- Assigns them to internal variables
- Null values mean "don't filter by this"

**Step 3: Building the SQL Query**
- The stored procedure builds a complex SQL SELECT statement
- For each non-null parameter, it adds a WHERE condition
- Example logic:

**For Work Mode (p_work_modes = ["Remote"]):**
- Adds condition: `WHERE job_work_mode = ANY(['Remote'])`
- This means: "Only show jobs where the work mode column equals 'Remote'"

**For Salary Range (p_salary_min = 80000, p_salary_max = 150000):**
- Adds conditions: 
  - `AND salary_max >= 80000` (job's max salary must be at least your minimum)
  - `AND salary_min <= 150000` (job's min salary must be at most your maximum)

**For Skills (p_skills = ["JavaScript", "React"]):**
- Adds condition: `AND skills && ['JavaScript', 'React']`
- This means: "Show jobs that require at least one of these skills"

**For Experience (p_experience_min = 3, p_experience_max = 10):**
- Adds conditions:
  - `AND experience_years >= 3`
  - `AND experience_years <= 10`

**For Industries (p_industries = [3]):**
- Adds condition: `AND industry_id = ANY([3])`
- This means: "Only show jobs in industry ID 3"

**For Companies (p_companies = [100]):**
- Adds condition: `AND company_id = ANY([100])`
- This means: "Only show jobs from company ID 100"

**For Job Roles (p_job_roles = [25]):**
- Adds condition: `AND job_role_id = ANY([25])`
- This means: "Only show jobs with role ID 25"

**For Posted Within (p_posted_within_days = 7):**
- Adds condition: `AND post_date >= CURRENT_DATE - INTERVAL '7 days'`
- This means: "Only show jobs posted in the last 7 days"

**For Locations (p_locations = ["San Francisco, California"]):**
- Adds condition: `AND (city = ANY(['San Francisco']) OR state = ANY(['California']))`
- This means: "Show jobs in San Francisco or California"

**Step 4: Executing the Query**
- The stored procedure runs the complete SQL query
- Database searches through all jobs
- Applies all filters simultaneously (AND logic)
- Filters are cumulative - a job must match ALL filters to appear in results

**Step 5: Sorting Results**
- Based on p_sort_column and p_sort_order
- Example: Sort by post_date DESC (newest first)

**Step 6: Pagination**
- Based on p_page_no and p_page_size
- Example: Page 1, Size 20 means "show first 20 results"
- Page 2 would show results 21-40

**Step 7: Counting Total**
- Database counts how many jobs matched all filters
- This total is returned separately (used for showing "Showing 1-20 of 500 results")

**Step 8: Returning Results**
- Database returns:
  - Array of job data rows (up to page size)
  - Total count of matching jobs
  - Status ID (success indicator)
  - Status remarks (success message or error)

---

## 9. BACKEND PROCESSES RESULTS

### What the Backend Does With Database Results

**Step 1: Receiving Cursor Data**
- Backend fetches all rows from the database cursor
- Converts database column names to application format
- Example: `job_work_mode` → `jobWorkMode`

**Step 2: Enriching Job Data**
- Adds missing company logos by looking them up in a separate query
- Adds information about whether you've saved or applied to each job
- Adds your optimized resume ID and cover letter ID for each job (if you created them)

**Step 3: Formatting Response**
- Creates a JSON response object containing:
  - **jobs**: Array of job objects
  - **total**: Total count of matching jobs
  - **page**: Current page number
  - **pageSize**: Number of jobs per page
  - **totalPages**: Total number of pages
  - **statusId**: Success indicator
  - **statusRemarks**: Success message

**Step 4: Sending Response**
- Backend sends the JSON response back to the frontend
- HTTP status code 200 (success)

---

## 10. FRONTEND DISPLAYS RESULTS

### What Happens When Results Arrive

**Step 1: Receiving Response**
- The frontend receives the JSON response
- Stores the job list in application memory (Redux store)
- Stores pagination information

**Step 2: Hiding Loading Indicator**
- Removes the loading spinner or skeleton screens
- Prepares to show results

**Step 3: Rendering Job Cards**
- For each job in the results array:
  - Creates a job card component
  - Shows job title, company name, logo
  - Shows location, salary, experience
  - Shows work mode (Remote/Hybrid/Onsite)
  - Shows skills as tags
  - Shows match score if available
  - Shows "Saved" badge if you bookmarked it
  - Shows "Applied" badge if you applied

**Step 4: Showing Filter Summary**
- At the top of the page, shows which filters are active
- Example: "Remote | Senior, Lead | 3-10 years experience"
- Shows the result count: "Showing 1-20 of 150 results"

**Step 5: Enabling Pagination**
- Shows page numbers at the bottom
- "Previous" and "Next" buttons
- Clicking a page number re-runs the search with the same filters but different page number

---

## 11. COMPLETE FILTER FLOW SUMMARY

### The Journey of Your Filter Selections

**1. User Action: Open Popup**
- Click "Edit Filters" button
- Popup opens with current filters pre-filled

**2. User Action: Select Filters**
- Choose "Remote" from work mode dropdown
- Type "San Francisco" in location
- Move experience slider to 3-10 years
- Select "JavaScript" skill
- Select "Technology" industry
- Select "Google" company
- Check "Senior" job level checkbox
- Set salary range 80k-150k
- Select "1 week" for posted within

**3. User Action: Save Filters**
- Click "Update" button
- Popup validates inputs
- Creates filter object with all selections
- Popup closes

**4. Frontend Processing**
- Stores filters in Redux
- Shows filters as chips on main page
- Converts filter object to API parameters
- Sends HTTP GET request to backend

**5. Backend Reception**
- Receives API request with query parameters
- Converts strings back to arrays
- Validates all parameters
- Prepares stored procedure call

**6. Backend to Database**
- Builds CALL statement with 31 parameters
- Position 11: ["Remote"]
- Position 12: ["San Francisco, California"]
- Position 14: 80000
- Position 15: 150000
- Position 17: ["JavaScript"]
- Position 18: [3] (Technology industry ID)
- Position 19: 3 (min experience)
- Position 20: 10 (max experience)
- Position 23: [role IDs for Google]
- Position 24: ["Senior"]
- Position 25: [100] (Google company ID)
- Position 26: 7 (1 week = 7 days)
- Executes CALL to stored procedure

**7. Database Processing**
- Stored procedure receives all 31 parameters
- Builds WHERE conditions:
  - `job_work_mode = 'Remote'`
  - `(city = 'San Francisco' OR state = 'California')`
  - `salary_max >= 80000 AND salary_min <= 150000`
  - `skills && ['JavaScript']`
  - `industry_id = 3`
  - `company_id = 100`
  - `experience_years >= 3 AND experience_years <= 10`
  - `job_levels && ['Senior']`
  - `post_date >= CURRENT_DATE - 7 days`
- Executes SELECT query with all conditions
- Sorts by post date descending
- Applies pagination (page 1, 20 results)
- Returns matching jobs and total count

**8. Backend Processes Results**
- Receives job rows from cursor
- Enriches with logos, saved status, etc.
- Formats as JSON
- Sends response to frontend

**9. Frontend Displays**
- Receives job list
- Shows "Showing 1-20 of 45 results"
- Renders 20 job cards
- All jobs match your filters:
  - Remote only
  - In San Francisco or California
  - Salary range 80k-150k
  - Require JavaScript
  - In Technology industry
  - At Google
  - 3-10 years experience
  - Senior level
  - Posted within last week

**10. User Can Interact**
- Scroll through results
- Click job cards to see details
- Save jobs
- Apply to jobs
- Change page (loads next 20 results with same filters)
- Edit filters again (opens popup with current selections)
- Clear filters (removes all, shows all jobs)

---

## 12. FILTER DEPENDENCIES AND CASCADING

### How Some Filters Affect Others

**Industry → Companies → Job Roles Chain**

1. **When you select an Industry:**
   - Companies dropdown becomes enabled
   - Backend fetches only companies in that industry
   - Example: Select "Technology" → Shows only tech companies

2. **When you select Companies:**
   - Job Roles dropdown updates
   - Backend fetches only roles available in selected companies
   - Example: Select "Google" → Shows only roles that Google has job postings for

3. **When you deselect an Industry:**
   - All selected companies are cleared (because they're no longer valid)
   - All selected job roles are cleared (because they depend on companies)
   - You must re-select companies and roles

**This cascading ensures data consistency:**
- You can't select a company from an industry you haven't chosen
- You can't select a job role that doesn't exist in your selected companies
- The options you see are always relevant to your previous selections

---

## 13. SPECIAL FILTER BEHAVIORS

### Understanding Edge Cases

**Empty Filters (No Selection)**
- If a filter is not selected, it's sent as `null` to the database
- The stored procedure ignores null parameters
- Example: If you don't select work mode, ALL work modes are shown

**Multiple Selections (OR Logic)**
- When you select multiple items in the same filter, they use OR logic
- Example: Select "Remote" AND "Hybrid" → shows jobs that are EITHER remote OR hybrid
- Example: Select "JavaScript" AND "React" → shows jobs requiring EITHER skill

**Cross-Filter (AND Logic)**
- Different filters use AND logic with each other
- Example: "Remote" work mode AND "Senior" level → job must be BOTH remote AND senior level
- All filters must match for a job to appear

**Range Filters (Between Logic)**
- Salary, experience, company size use range matching
- Example: Salary 80k-150k
  - Shows jobs where the salary range overlaps with your range
  - Job salary 60k-100k → SHOWN (because 100k is within your range)
  - Job salary 200k-250k → HIDDEN (because it's completely outside your range)

**Date Filters (Relative)**
- "Posted Within" uses relative dates
- Example: "1 week" means 7 days from TODAY
- Tomorrow, it will still mean 7 days from that day
- Always shows recent jobs relative to current date

---

## CONCLUSION

This is the complete journey of every filter from the popup modal to the database and back:

1. **Popup opens** → Loads current filters and master data
2. **You select filters** → Form stores your selections
3. **You click Update** → Form validates and builds filter object
4. **Frontend receives** → Stores filters and sends to backend
5. **Backend receives** → Validates and prepares database call
6. **Database receives** → Builds SQL query with WHERE conditions
7. **Database executes** → Filters all jobs based on your criteria
8. **Database returns** → Sends matching jobs back
9. **Backend processes** → Enriches data and formats response
10. **Frontend displays** → Shows filtered job cards

Every filter you select in the popup becomes a parameter in the stored procedure, and each parameter adds a condition to filter the jobs. The result is a personalized job list that matches ALL your criteria!
