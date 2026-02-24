# Similar Jobs Feature - Job Details Page

## Overview
The Similar Jobs section appears at the bottom of the Job Details Page and shows up to 5 related jobs based on matching criteria.

## Matching Logic

Similar jobs are found using 3 criteria (OR logic - any match qualifies):

### 1. Title Match
- Matches jobs with similar job titles
- Uses case-insensitive partial matching (ILIKE)
- Example: "Product Designer" matches "Senior Product Designer", "Product Design Lead", etc.

### 2. Skills Match  
- Matches jobs that have overlapping skills
- Uses PostgreSQL array overlap operator (`&&`)
- Requires at least 1 common skill
- Example: Job with skills ["Figma", "Sketch"] matches jobs with ["Figma", "Adobe XD"]

### 3. Company Match
- Matches other jobs from the same company
- Direct company ID match
- Example: All other jobs from "TechCorp Inc"

## SQL Query Structure

```sql
SELECT * FROM api.raw_jobs job
LEFT JOIN api.company company ON job.our_company_id = company.id
WHERE job.id != :currentJobId
AND job.status = true
AND (
  job.job_title ILIKE '%:searchTitle%'     -- Title match
  OR job.our_company_id = :companyId       -- Company match  
  OR job.skills && :skillsArray            -- Skills overlap
)
ORDER BY job.created_on DESC
LIMIT 5;
```

## API Endpoint

**GET** `/api/jobs/:id/similar`

**Query Parameters:**
- `limit` (optional, default: 6, max: 20) - Number of similar jobs to return
- `criteria` (optional, default: 'title,skills,company') - Comma-separated matching criteria

**Example:**
```
GET /api/jobs/123/similar?limit=5&criteria=title,skills
```

**Response:**
```json
{
  "success": true,
  "count": 5,
  "jobs": [
    {
      "id": 124,
      "job_title": "Senior Product Designer",
      "skills": ["Figma", "Sketch", "Prototyping"],
      "company": {
        "id": 45,
        "company_name": "TechCorp Inc",
        "logo_url": "https://..."
      }
    }
  ]
}
```

## Frontend Implementation

**Location:** `frontend/src/pages/job-seeker/jobs/JobDetailsPage.tsx`

**Redux Action:** `fetchSimilarJobs({ jobId, limit: 5 })`

**Conditional Rendering:**
```tsx
{similarJobs && similarJobs.length > 0 && (
  <SimilarJobsSection
    jobs={similarJobs}
    loading={similarJobsLoading}
    currentJobId={selectedJob.id}
  />
)}
```

The section only shows if:
1. `similarJobs` array exists
2. `similarJobs.length > 0` (has at least 1 job)

## Why Similar Jobs Might Not Show

### 1. No Matching Jobs in Database
- Database doesn't have jobs with similar titles
- No jobs from the same company
- No jobs with overlapping skills

**Solution:** Add more jobs to the database with varied titles, companies, and skills

### 2. Current Job Has No Skills
- If `job.skills` is NULL or empty array
- Skills matching criterion won't work
- Only title and company matching will work

**Solution:** Ensure jobs have skills populated in the database

### 3. Current Job Has Unique Title
- Job title doesn't partially match any other job titles
- Example: "Quantum Computing Specialist" might not match anything

**Solution:** Use broader title matching or add more jobs with similar titles

### 4. Only One Company in Database
- If all jobs are from the same company
- And you're viewing a job from that company
- Company matching won't help (excludes current job)

**Solution:** Add jobs from multiple companies

### 5. All Jobs Have Status = false
- Similar jobs query only returns jobs where `status = true`
- Inactive jobs are excluded

**Solution:** Ensure jobs have `status = true` in database

## Debugging Steps

### 1. Check if API is being called
Open browser DevTools → Network tab → Look for:
```
GET /api/jobs/123/similar?limit=5
```

### 2. Check API response
Look at the response body:
```json
{
  "success": true,
  "count": 0,
  "jobs": []
}
```

### 3. Check current job data
In Redux DevTools or console:
```javascript
console.log('Current Job:', selectedJob);
console.log('Job Title:', selectedJob.job_title);
console.log('Skills:', selectedJob.skills);
console.log('Company ID:', selectedJob.our_company_id);
```

### 4. Check database
Run SQL query to see potential matches:
```sql
-- Check total active jobs
SELECT COUNT(*) FROM api.raw_jobs WHERE status = true;

-- Check jobs with similar title
SELECT id, job_title FROM api.raw_jobs 
WHERE job_title ILIKE '%Product Designer%' 
AND status = true 
AND id != 123;

-- Check jobs with overlapping skills
SELECT id, job_title, skills FROM api.raw_jobs 
WHERE skills && ARRAY['Figma', 'Sketch'] 
AND status = true 
AND id != 123;

-- Check jobs from same company
SELECT id, job_title FROM api.raw_jobs 
WHERE our_company_id = 45 
AND status = true 
AND id != 123;
```

## Improving Similar Jobs Results

### Option 1: Relax Matching Criteria
Modify the service to use broader matching:
- Use trigram similarity for fuzzy title matching
- Reduce minimum skill overlap requirement
- Include jobs from related industries

### Option 2: Add Fallback Logic
If no similar jobs found, show:
- Recent jobs from the same industry
- Jobs with similar experience requirements
- Jobs in the same location

### Option 3: Use Stored Procedure
When your client creates the stored procedure for job fetching, request a similar one for similar jobs with more sophisticated matching logic.

## Current Behavior

**If similar jobs found:** Shows "Similar Jobs" section with up to 5 job cards

**If no similar jobs found:** Section is hidden (conditional rendering returns null)

**Loading state:** Shows loading skeleton while fetching

## Recommended Next Steps

1. **Check your database** - Ensure you have multiple jobs with:
   - Varied but related job titles
   - Skills arrays populated
   - Multiple companies
   - Status = true

2. **Test with sample data** - Add test jobs that should match:
   ```sql
   -- If viewing "Product Designer" job
   -- Add these test jobs:
   INSERT INTO api.raw_jobs (job_title, skills, our_company_id, status)
   VALUES 
   ('Senior Product Designer', ARRAY['Figma', 'Sketch'], 45, true),
   ('UX Designer', ARRAY['Figma', 'Adobe XD'], 46, true),
   ('Product Design Lead', ARRAY['Sketch', 'Prototyping'], 45, true);
   ```

3. **Monitor API calls** - Use browser DevTools to verify the API is being called and check the response

4. **Consider stored procedure** - Ask your client to create a similar jobs stored procedure with more advanced matching logic
