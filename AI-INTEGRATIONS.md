# CareerPanda — AI Integrations Reference

All AI features use **OpenAI** via the `openai` npm package.
Configured by env vars: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` (default: `gpt-4`).

---

## 1. Resume Section Improver

**Backend file:** `backend/src/resume-builder/services/ai-summary.service.ts`
**Triggered by:** User clicking "Improve with AI" on a specific resume section

### Sub-features & Prompts

#### 1a. Improve Professional Summary
**Input to AI:**
- Current summary text (whatever the user typed)
- Optional user instruction (e.g. "make it more senior-sounding")

**System prompt:**
> "You are a professional resume writer specializing in creating compelling professional summaries. Return ONLY the improved summary text, no additional formatting or explanations."

**User prompt structure:**
```
Improve this resume professional summary to make it more compelling, concise, and impactful.

Current summary:
{summary}

Requirements:
- Keep it professional and achievement-focused
- Use strong action verbs and quantifiable achievements where possible
- Make it concise (3-5 sentences, 80-120 words)
- Highlight key skills and value proposition
- Maintain the original tone and career level
- Remove any clichés or generic phrases
- Make it ATS-friendly
{optional: Additional user instruction}

Return ONLY the improved summary text, nothing else.
```

**Output:** Plain text — improved summary paragraph
**Tokens:** max 500 | **Temperature:** 0.7 | **Timeout:** 60s

---

#### 1b. Improve Work Experience Description
**Input to AI:**
- Current experience description
- Job role title (optional)
- Company name (optional)
- Optional user instruction

**System prompt:**
> "You are a top-tier professional resume writer specializing in creating compelling bullet points for work experience. Return ONLY the improved bullet points, no additional formatting or explanations."

**User prompt structure:**
```
Improve this work experience description to make it more compelling, concise, and impactful for ATS software.

Context:
Role: {role}
Company: {company}

Current description:
{description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list (• or -)
- Do NOT include any introductory or concluding paragraphs
- Use strong action verbs (e.g., spearheaded, orchestrated) at the start of each bullet
- Include quantifiable achievements and metrics where possible
- Try to output 3 to 6 distinct, well-crafted bullet points
{optional: Additional user instruction}

Return ONLY the improved bullet points separated by newlines, nothing else.
```

**Output:** Plain text — 3 to 6 bullet points, each starting with `•` or `-`
**Tokens:** max 600 | **Temperature:** 0.7 | **Timeout:** 60s

---

#### 1c. Improve Project Description
**Input to AI:**
- Current project description
- Project name (optional)
- Optional user instruction

**System prompt:**
> "You are a top-tier professional resume writer specializing in creating compelling bullet points for project descriptions. Return ONLY the improved bullet points, no additional formatting or explanations."

**User prompt structure:**
```
Improve this project description to make it more compelling, concise, and impactful for a resume.

Project Name: {projectName}

Current description:
{description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list (• or -)
- Highlight the technologies used, your role, and the impact
- Use strong action verbs at the start of each bullet
- Include quantifiable results and metrics where possible
- Try to output 3 to 5 distinct, well-crafted bullet points
{optional: Additional user instruction}

Return ONLY the improved bullet points separated by newlines, nothing else.
```

**Output:** Plain text — 3 to 5 bullet points
**Tokens:** max 600 | **Temperature:** 0.7 | **Timeout:** 60s

---

#### 1d. Improve Education Description
**Input to AI:**
- Current education description
- Degree (optional)
- Institution name (optional)
- Optional user instruction

**System prompt:**
> "You are a professional resume writer specializing in creating compelling education section descriptions. Return ONLY the improved text, no additional formatting or explanations."

**Output:** Plain text — improved education description
**Tokens:** max 400 | **Temperature:** 0.7 | **Timeout:** 60s

---

**Where result is saved:** Returned directly to the frontend. User reviews and saves manually to the resume in `cp.resumes`.

---

---

## 2. Resume AI Optimizer (Optimize for a Job)

**Backend file:** `backend/src/resume-builder/services/ai-optimizer.service.ts`
**Triggered by:** User clicking "Optimize Resume" for a specific job listing

### Input to AI

Full structured resume content:
```
personal_info:
  - first_name, last_name, email, phone, location, linkedin_url, website_url

headline (current job title / resume title)
about (professional summary)
parsed_text (raw text if resume was uploaded as PDF/DOCX)

experiences[]:
  - company_name, job_title, start_date, end_date, is_current, description

educations[]:
  - school_name, degree, field_of_study, start_date, end_date, description

skills[]: ["React", "Node.js", ...]

projects[]:
  - title, description, project_url

certifications[]:
  - name, issuer, credential_id, credential_url

publications[]:
  - title, journal, url, abstract

+ jobTitle     (the target job being applied for)
+ jobDescription  (the full job description text)
+ templateHtml    (the selected resume template's HTML code)
```

### System Prompt
```
You are an expert ATS resume optimizer. Given a candidate's resume data (both structured fields
and raw parsed text when available) and a target job description, optimize the resume content
for ATS keyword matching while staying strictly truthful to the candidate's actual experience.

PARSING RULES (when extracting from parsed_text):
- Extract ONLY sections that exist in the parsed_text
- Do NOT generate or assume missing information
- Do NOT add experiences, projects, skills, or certifications that are not in the source data

OPTIMIZATION RULES (what you CAN do):
- Fix grammar mistakes and typos
- Improve sentence clarity and readability
- Convert informal text into professional resume bullet points
- Enhance wording using keywords from the job description
- Rephrase bullet points to emphasize skills that align with the target job
- Add quantified metrics where the original text implies them

STRICT RESTRICTIONS (what you MUST NOT do):
- Do NOT add new experiences, projects, or skills that don't exist in the source resume
- Do NOT modify factual data (dates, numbers, company names, job titles, degree names)
- Do NOT hallucinate or fabricate missing details
- Do NOT invent achievements, metrics, or responsibilities not in the source data
```

### Output (JSON)
```json
{
  "headline": "Target Job Title (2-5 words max, no pipes or slashes)",
  "about": "3-4 sentence professional summary with keywords from job description",
  "personal_info": {
    "first_name": "...", "last_name": "...", "email": "...",
    "phone": "...", "location": "...", "linkedin_url": "...", "website_url": "..."
  },
  "experiences": [
    {
      "company": "exact company name",
      "role": "exact job title",
      "start_date": "YYYY-MM-DD",
      "end_date": "YYYY-MM-DD or empty if current",
      "is_current": false,
      "description": "• improved bullet points (minimum 3), one per line"
    }
  ],
  "educations": [ { "institution", "degree", "field_of_study", "start_date", "end_date", "description" } ],
  "skills": ["skill1", "skill2", ...],
  "projects": [ { "name", "description", "url" } ],
  "certifications": [ { "name", "issuer", "credential_id", "credential_url" } ],
  "publications": [ { "title", "journal", "url", "abstract" } ]
}
```

**Where result is saved:** A **brand new resume record** is created in `cp.resumes`, linked to the job (`job_id` column). The original resume is NOT modified.

**Tokens:** up to 16384 (gpt-5-nano) or max_tokens based on model
**Timeout:** 60s | **Retries:** 3 (2s → 4s → 8s exponential backoff)
**Template HTML cache:** 1 hour (in-memory Map)

---

---

## 3. ATS Scanner

**Backend file:** `backend/src/resume-builder/services/ats-scanner.service.ts`
**Triggered by:** User clicking "Run ATS Scan" on a resume

### Input to AI

Plain text built from the resume (NOT structured JSON):
```
Headline: {headline}
Summary: {about}

Experience:
- {role} at {company}
  {description}

Education:
- {degree} at {school}

Skills: skill1, skill2, skill3, ...
```
- If the resume was uploaded (PDF/DOCX), `parsed_text` is used directly instead (capped at **6000 characters**)
- AI does NOT receive the job description — this is a general resume quality scan

### System Prompt
```
You are an expert ATS (Applicant Tracking System) resume evaluator.
You NEVER rewrite or edit the resume. You only ANALYZE it.

Score the resume 0-100 across these 10 categories and weights:
1. Resume Structure           → 20%  (contact info, summary, skills, work exp, education)
2. Formatting & ATS Compat    → 15%  (no tables, standard headings, clear hierarchy)
3. Content Quality            → 15%  (concise, professional tone, no long paragraphs)
4. Grammar & Spelling         → 10%  (no typos, proper punctuation)
5. Work Experience Quality    → 15%  (job title, company, dates, bullet points)
6. Achievements & Metrics     → 10%  (quantifiable results, numbers, percentages)
7. Skills Section             →  5%  (dedicated section with technical/soft skills)
8. Readability                →  5%  (scannable in 6-8 seconds)
9. Action Verbs               →  3%  (bullet points start with strong action verbs)
10. Buzzword Detection        →  2%  (avoid vague terms like "hardworking", "team player")

Return ONLY valid JSON with no markdown.
```

### Output (JSON)
```json
{
  "overall_score": 0-100,
  "issues_count": number,
  "summary": "short overall assessment text",
  "category_scores": {
    "resume_structure": 0-20,
    "formatting_compatibility": 0-15,
    "content_quality": 0-15,
    "grammar_spelling": 0-10,
    "work_experience": 0-15,
    "achievements_metrics": 0-10,
    "skills_section": 0-5,
    "readability": 0-5,
    "action_verbs": 0-3,
    "buzzwords": 0-2
  },
  "must_have_sections": {
    "contact_details": true/false,
    "professional_summary": true/false,
    "education": true/false,
    "skills": true/false,
    "work_experience": true/false
  },
  "grammar_readability": {
    "spelling_issues": [ { "label", "explanation", "suggestion", "severity": "low|medium|high" } ],
    "grammar_issues": [ ... ],
    "passive_voice": [ ... ],
    "bullet_point_issues": [ ... ],
    "readability_issues": [ ... ]
  },
  "recruiter_check": {
    "phone_present": true/false,
    "email_present": true/false,
    "linkedin_valid": true/false,
    "address_present": true/false,
    "headline_present": true/false,
    "notes": ["string", ...]
  },
  "important_content": {
    "headline_feedback": "string",
    "summary_feedback": "string",
    "experience_feedback": "string"
  },
  "buzzwords": {
    "detected": ["hardworking", "team player", ...],
    "explanation": "string"
  },
  "personal_pronouns": {
    "detected": ["I", "my", ...],
    "explanation": "string"
  },
  "best_practices": {
    "experience_order_ok": true/false,
    "keyword_balance": "string",
    "ats_readability": "string"
  }
}
```

**Where result is saved:** `overall_score` → `cp.resumes.ats_score` column. Full JSON → `cp.resumes.ats_report` column. Timestamp → `cp.resumes.ats_last_scanned_on`.
The resume's `updated_on` timestamp is intentionally NOT changed (uses raw SQL UPDATE to avoid ORM touching it).

**Timeout:** 90s | **No retries** (analysis is expensive, failure returns error to user)

---

---

## 4. Job Match Analyzer

**Backend file:** `backend/src/job-match/services/job-match-ai.service.ts`
**Triggered by:** User viewing a job and requesting a match analysis against their resume

### Input to AI
```
resumeText  — plain text of the resume (max 4000 characters)
jobTitle    — e.g. "Senior Frontend Engineer"
jobDescription — full job posting text (max 3000 characters)
```

### System Prompt
```
You are an expert resume and job description analyzer.
Analyze the resume against the job description and return ONLY a valid JSON object.
No markdown formatting, no extra text.
```

### User Prompt Structure
```
Analyze the following resume against the job description for the role: {jobTitle}

RESUME TEXT:
{resumeText — max 4000 chars}

JOB DESCRIPTION:
{jobDescription — max 3000 chars}

Return a JSON object with EXACTLY this structure:
{
  "overallMatchScore": integer 0-100,
  "skillMatchScore": integer 0-100,
  "experienceMatchScore": integer 0-100,
  "keywordMatchScore": integer 0-100,
  "matchQualityLabel": "Excellent Fit | Good Fit | Average Fit | Needs Improvement",
  "matchedSkills": [ skills found in both resume and JD ],
  "missingSkills": [ skills required by JD but missing from resume ],
  "optimizationAdvice": [ 3-5 actionable strings ],
  "skillInventoryAnalysis": {
    "matched": [...],
    "missing": [...],
    "wellCovered": boolean
  }
}

Scoring guidelines:
- overallMatchScore: weighted average (skills 40%, experience 35%, keywords 25%)
- matchQualityLabel: Excellent Fit (80+), Good Fit (65-79), Average Fit (50-64), Needs Improvement (<50)
```

### Output (JSON)
```json
{
  "overallMatchScore": 78,
  "skillMatchScore": 85,
  "experienceMatchScore": 72,
  "keywordMatchScore": 76,
  "matchQualityLabel": "Good Fit",
  "matchedSkills": ["React", "TypeScript", "Node.js", "PostgreSQL"],
  "missingSkills": ["Docker", "Kubernetes", "AWS"],
  "optimizationAdvice": [
    "Add Docker and Kubernetes to your skills section",
    "Mention AWS experience in your summary",
    "Quantify team size in your leadership experience"
  ],
  "skillInventoryAnalysis": {
    "matched": ["React", "TypeScript", ...],
    "missing": ["Docker", ...],
    "wellCovered": false
  }
}
```

**Where result is saved:** `cp.job_match_results` table.
**Fallback:** If AI fails/times out, returns a hardcoded 65-score "Good Fit" result with generic advice so the UI never breaks.

**Tokens:** max 2000 | **Temperature:** 0.3 | **Timeout:** 45s | **Retries:** 2 (1s → 2s backoff)

---

---

## 5. Cover Letter Generator

**Backend file:** `backend/src/cover-letters/services/ai-orchestrator.service.ts`
**Triggered by:** User clicking "Generate Cover Letter" for a job

### Input to AI

Two paths depending on resume type:

**Path A — Uploaded resume (PDF/DOCX):**
```
jobTitle       — e.g. "Product Manager"
companyName    — e.g. "Google"
jobDescription — full job description (max 2000 chars)
resumeText     — parsed_text from the uploaded file (max 3000 chars)
```

**Path B — Builder resume:**
```
jobTitle       — e.g. "Product Manager"
companyName    — e.g. "Google"
jobDescription — full job description (max 2000 chars)
resume:
  headline     — resume title / current position
  about        — professional summary
  experiences  — top 3 only: job_title, company_name, description (max 200 chars)
  skills[]     — list of skill names
  educations[] — degree, field_of_study, institution
```

### System Prompt
```
You are a professional cover letter writer.
Return ONLY a valid JSON object with no markdown formatting.
```

### User Prompt Structure
```
Write a cover letter for {jobTitle} at {companyName}.

RESUME:
{resumeText or structured resume data}

JOB DESCRIPTION:
{jobDescription — max 2000 chars}

Return ONLY a valid JSON object (no markdown, no code blocks) with these keys:
- opening_paragraph  (3-4 sentences, express interest in the role)
- body_paragraph_1   (3-4 sentences, relevant experience and skills)
- body_paragraph_2   (3-4 sentences, achievements and value you bring)
- closing_paragraph  (2-3 sentences, call to action)

Be specific and professional. Do NOT use placeholders like [Name].
```

### Output (JSON)
```json
{
  "opening_paragraph": "I am writing to express my strong interest in the Product Manager position at Google...",
  "body_paragraph_1": "Throughout my career I have developed expertise in...",
  "body_paragraph_2": "At my previous role I led a team that increased conversion by 40%...",
  "closing_paragraph": "I would welcome the opportunity to discuss how my background aligns with your team's goals..."
}
```

**Where result is saved:** The 4 paragraphs are injected into the selected HTML cover letter template. The rendered HTML + paragraph text saved as a new row in `cp.cover_letters`.
**Fallback:** If AI fails, generic pre-written paragraphs are used so the cover letter is always created.

**Tokens:** max 4000 (or 16384 for gpt-5-nano) | **Temperature:** 0.7 | **Timeout:** 90s | **Retries:** 2 (1s → 2s backoff)

---

---

## Quick Reference Summary

| # | Feature | Backend File | What Goes In | What Comes Out | Saved To |
|---|---|---|---|---|---|
| 1a | Improve Summary | `ai-summary.service.ts` | Summary text + instruction | Improved summary text | User saves manually |
| 1b | Improve Experience | `ai-summary.service.ts` | Description + role + company | 3-6 bullet points | User saves manually |
| 1c | Improve Project | `ai-summary.service.ts` | Description + project name | 3-5 bullet points | User saves manually |
| 1d | Improve Education | `ai-summary.service.ts` | Description + degree + school | Improved description | User saves manually |
| 2 | Resume Optimizer | `ai-optimizer.service.ts` | Full resume + job title + JD + template HTML | Full optimized resume JSON | New row in `cp.resumes` |
| 3 | ATS Scanner | `ats-scanner.service.ts` | Plain text resume (max 6000 chars) | Score 0-100 + full issue report JSON | `cp.resumes.ats_score` + `ats_report` |
| 4 | Job Match | `job-match-ai.service.ts` | Resume text + job title + JD | Match scores + matched/missing skills | `cp.job_match_results` |
| 5 | Cover Letter | `ai-orchestrator.service.ts` | Resume data + job title + company + JD | 4 paragraphs JSON | New row in `cp.cover_letters` |

---

## Environment Variables

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | API key for OpenAI |
| `OPENAI_MODEL` | Model to use (e.g. `gpt-4`, `gpt-5-nano`) |
| `OPENAI_BASE_URL` | Optional: custom base URL (e.g. Azure OpenAI endpoint) |
