# "Not Specified" Fields Explanation in Job Cards

## Overview
When you see "Not specified" or "Not disclosed" on job cards in the /jobs page, it means the database doesn't have that particular piece of information for that job. Let me explain exactly what fields show this and why.

---

## Fields That Show "Not Specified" or "Not Disclosed"

### 1. **Salary** → Shows "Not disclosed"

**Where You See It:**
- On the job card, in the salary section

**What's Happening:**
- The job card tries to display salary information
- It looks for two fields in the database: `salary_min` and `salary_max`
- If BOTH fields are empty (null or undefined), it shows **"Not disclosed"**

**Database Fields Checked:**
- `salary_min` - Minimum salary for the job
- `salary_max` - Maximum salary for the job
- `salary_currency` - Currency type (USD, INR, etc.)

**Why It Shows "Not disclosed":**
- The company didn't provide salary information when posting the job
- The job scraping service couldn't extract salary from the job posting
- The job listing on the original website doesn't include salary
- Some companies intentionally hide salary until interview stage

**Example Scenarios:**

**Case 1: Complete Salary Data**
- Database has: `salary_min = 80000`, `salary_max = 120000`, `salary_currency = USD`
- Job card shows: **"$80,000 - $120,000/yr"**

**Case 2: Only Minimum Salary**
- Database has: `salary_min = 80000`, `salary_max = null`, `salary_currency = USD`
- Job card shows: **"$80,000+/yr"**

**Case 3: No Salary Data**
- Database has: `salary_min = null`, `salary_max = null`
- Job card shows: **"Not disclosed"**

---

### 2. **Experience** → Shows "Not specified"

**Where You See It:**
- On the job card, in the experience badge (blue badge with graduation cap icon)

**What's Happening:**
- The job card tries to display experience requirements
- It looks for the `experience` field (which could be a string like "3 yrs" or "5-7 years")
- If the field is empty or not a string, it shows **"Not specified"**

**Database Fields Checked:**
- `experience` - Formatted experience text (e.g., "3 yrs", "5-7 years")
- `experience_years` - Numeric experience value (e.g., 3, 5, 7)

**Why It Shows "Not specified":**
- The job posting didn't mention experience requirements
- The scraper couldn't extract experience information
- The job is open to all experience levels
- The field was not populated when the job was imported

**Example Scenarios:**

**Case 1: Experience Specified**
- Database has: `experience = "5 yrs"` or `experience_years = 5`
- Job card shows: **"5 yrs"** (in blue badge)

**Case 2: Experience Range**
- Database has: `experience = "3-5 years"`
- Job card shows: **"3-5 years"** (in blue badge)

**Case 3: No Experience Data**
- Database has: `experience = null` or `experience = undefined`
- Job card shows: **"Not specified"** (in blue badge)

---

### 3. **Location** → Shows "Remote" (default fallback)

**Where You See It:**
- On the job card, in the location section (with map pin icon)

**What's Happening:**
- The job card tries to display job location
- It looks for location-related fields
- If ALL location fields are empty, it shows **"Remote"** as default

**Database Fields Checked:**
- `location` - Combined location string (e.g., "San Francisco, CA")
- `city` - City name
- `state` - State name
- `country` - Country name

**Why It Shows "Remote":**
- All location fields are null or empty
- The system assumes the job might be remote
- This is a default fallback value, not necessarily accurate

**Example Scenarios:**

**Case 1: Full Location**
- Database has: `city = "San Francisco"`, `state = "California"`, `country = "USA"`
- Job card shows: **"San Francisco, California, USA"**

**Case 2: Partial Location**
- Database has: `city = null`, `state = "California"`, `country = null`
- Job card shows: **"California"**

**Case 3: No Location Data**
- Database has: `city = null`, `state = null`, `country = null`, `location = null`
- Job card shows: **"Remote"** (default fallback)

---

## Where This Data Comes From

### Data Source Flow:

**1. Job Posting Websites**
- Jobs are originally posted on company websites, job boards, LinkedIn, Indeed, etc.
- Each website has different data formats and completeness

**2. Job Scraping/Import**
- Your system uses services (like Apify) to scrape jobs from various sources
- The scraper tries to extract all fields: title, company, salary, location, experience, etc.
- Not all fields are always available on the source website

**3. Database Storage**
- Scraped jobs are stored in the `api.jobs` table
- Each field has a column: `job_title`, `salary_min`, `salary_max`, `experience_years`, `city`, `state`, etc.
- If the scraper couldn't find data, the column is set to NULL

**4. Stored Procedure Query**
- When you search for jobs, the stored procedure `api.get_jobs` runs
- It returns all job data including NULL fields
- The backend receives rows with some NULL values

**5. Backend Processing**
- Backend formats the data for the frontend
- Converts database column names to camelCase
- Example: `salary_min` → `salaryMin`
- NULL values remain as null or undefined

**6. Frontend Transformation (JobPage.tsx)**
- The JobPage receives job data from the backend
- It transforms each job into a format for JobCard
- Applies the `formatSalary()` function:
  - If both min and max are missing → returns "Not disclosed"
  - If only min exists → returns "$80,000+"
  - If both exist → returns "$80,000 - $120,000"

**7. JobCard Display**
- JobCard receives the transformed job object
- For salary: displays the formatted string or "Not disclosed"
- For experience: displays the value or "Not specified"
- For location: displays the location or "Remote" as fallback

---

## Why Some Jobs Have Complete Data and Others Don't

### Reason 1: Source Website Quality
- Some job boards (LinkedIn, Indeed) have structured data
- Company career pages may have inconsistent formats
- Smaller companies often omit optional fields

### Reason 2: Scraper Limitations
- Scrapers use patterns to extract data
- If a website changes its HTML structure, scraping may fail
- Some data is in images or PDFs (can't be scraped)

### Reason 3: Company Practices
- Some companies intentionally don't publish salary (negotiable)
- Experience requirements may be flexible (not specified)
- Remote jobs may not specify a location

### Reason 4: Data Quality Issues
- Old job postings may have incomplete data
- Jobs imported from multiple sources have different formats
- Some fields may have failed validation during import

---

## What Gets Fetched for Job Cards

### Complete List of Fields Fetched:

**From the Stored Procedure (`api.get_jobs`):**

1. **Job ID**: `job_id`, `raw_job_pk`, `api_job_id`
2. **Job Title**: `job_title`
3. **Company Info**: `company_id`, `company_name`, `logo_url`, `company_industry`
4. **Location**: `city`, `state`, `country`
5. **Dates**: `post_date`, `last_date`
6. **Salary**: `salary_min`, `salary_max`, `salary_currency`, `salary_type`
7. **Experience**: `experience_years`, `job_level`
8. **Work Mode**: `job_work_mode` (Remote/Hybrid/Onsite)
9. **Job Details**: `job_domain`, `education_qualification`, `shift_schedule`
10. **Skills**: `skills` (array of skill names)
11. **Status**: `status`, `viewed`, `saved`, `applied`
12. **Match Data**: `match_score`, `match_band`
13. **Links**: `job_link`, `optimized_resume_id`, `cover_letter_id`

**Transformation in JobPage:**

The raw database fields are transformed into JobCard format:
- `salary_min` + `salary_max` → Formatted as `"$80,000 - $120,000"` or `"Not disclosed"`
- `experience_years` → Formatted as `"5 yrs"` or `"Not specified"`
- `city` + `state` + `country` → Combined as `"San Francisco, California"` or `"Remote"`
- `job_work_mode` → Displayed as `"Remote"`, `"Hybrid"`, or `"Onsite"`
- `post_date` → Formatted as relative time `"2 days ago"`

---

## How to Identify Which Jobs Have Missing Data

### In the Database:

You can run a query to see which jobs are missing salary, experience, or location:

**Check Missing Salary:**
```
Jobs with missing salary:
SELECT job_title, company_name, city, state
FROM api.jobs
WHERE salary_min IS NULL AND salary_max IS NULL
```

**Check Missing Experience:**
```
Jobs with missing experience:
SELECT job_title, company_name, experience_years
FROM api.jobs
WHERE experience_years IS NULL
```

**Check Missing Location:**
```
Jobs with missing location:
SELECT job_title, company_name, city, state, country
FROM api.jobs
WHERE city IS NULL AND state IS NULL AND country IS NULL
```

### In the Application:

When you see "Not specified" or "Not disclosed":
- That specific job posting didn't include that information
- The data is NULL in the database for that job
- The frontend is showing a friendly fallback message

---

## Summary

**"Not specified"** appears when:
- ✅ The database field is NULL or empty
- ✅ The job posting didn't include that information
- ✅ The scraper couldn't extract that data
- ✅ The frontend displays a fallback message for missing data

**"Not disclosed"** appears specifically for:
- ✅ Salary information when both min and max are NULL
- ✅ Companies that don't publish salary ranges

**"Remote"** appears as fallback when:
- ✅ All location fields (city, state, country) are NULL
- ⚠️ This doesn't always mean the job is actually remote - it's just a default value

**The data flow is:**
```
Job Website → Scraper → Database (api.jobs table) → Stored Procedure (api.get_jobs) 
→ Backend (jobs.service.ts) → Frontend (JobPage.tsx) → JobCard Component 
→ User sees: Actual value OR "Not specified" OR "Not disclosed"
```

Every job card shows what data is available, and displays user-friendly fallback text for missing data.
