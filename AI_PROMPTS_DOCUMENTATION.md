# AI Prompts Documentation - CareerPanda

This document provides comprehensive documentation of all AI prompts, rules, and configurations used throughout the CareerPanda application.

---

## Table of Contents

1. [Configuration & Setup](#configuration--setup)
2. [Resume ATS Scanner](#resume-ats-scanner)
3. [Resume ATS Optimizer](#resume-ats-optimizer)
4. [AI Summary Service](#ai-summary-service)
5. [AI Resume Optimizer (Job Tailoring)](#ai-resume-optimizer-job-tailoring)
6. [Cover Letter Generation](#cover-letter-generation)
7. [Prompt Engineering Best Practices](#prompt-engineering-best-practices)

---

## Configuration & Setup

### Environment Variables

```env
OPENAI_API_KEY=<your-api-key>
OPENAI_BASE_URL=<optional-custom-endpoint>
OPENAI_MODEL=gpt-4  # Default model
```

### Model Selection Logic

The application supports multiple OpenAI models with special handling for reasoning models:

**Reasoning Models** (temperature locked to 1.0):
- o1, o1-mini, o3, o3-mini, o4-mini (o-series)
- gpt-5, gpt-5-mini, gpt-5-nano (GPT-5 family)

**Standard Models** (configurable temperature):
- gpt-4, gpt-4-turbo
- gpt-3.5-turbo
- Any custom models

### API Configuration Parameters

```typescript
const apiParams = {
  model: this.model,
  messages: [...],
  max_completion_tokens: <limit>,
  temperature: <0-1>,  // Only for non-reasoning models
  timeout: 60000  // 60 second timeout
}
```

---

## Resume ATS Scanner

**Service**: `AtsScannerService`  
**File**: `backend/src/resume-builder/services/ats-scanner.service.ts`  
**Purpose**: Analyzes resumes for ATS (Applicant Tracking System) compatibility and generates a detailed scoring report

### API Configuration

```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 4096,
  temperature: 0  // Only for non-reasoning models
}
```

### System Prompt

```
You are a STRICT ATS (Applicant Tracking System) resume evaluator. You NEVER rewrite the resume. You ONLY analyze it honestly.

IMPORTANT: Your scores MUST reflect reality. A weak resume MUST score low. Do not give high scores out of politeness.

Generate an overall "Resume Index Score" 0–100, calculated EXACTLY from these 10 categories:
1. Resume Structure      → max 20
2. Formatting/ATS Compat → max 15
3. Content Quality       → max 15
4. Grammar & Spelling    → max 10
5. Work Experience       → max 15
6. Achievements/Metrics  → max 10
7. Skills Section        → max 5
8. Readability           → max 5
9. Action Verbs          → max 3
10. Buzzword Detection   → max 2
Total = 100
```

### Scoring Thresholds - Resume Structure (0-20)

- **20 points**: All 5 sections present (contact, summary, skills, experience, education)
- **16 points**: 4 sections present
- **12 points**: 3 sections present
- **8 points**: 2 sections present
- **4 points**: 1 section present
- **0 points**: No sections present

**Rule**: A section counts as present ONLY if it has actual content (not just a heading)

### Scoring Thresholds - Formatting Compatibility (0-15)

- **13-15 points**: Clean text, no tables/columns, standard section headings, good whitespace
- **10-12 points**: Mostly clean but minor formatting issues
- **5-9 points**: Some columns, special characters, or non-standard formatting
- **0-4 points**: Heavy tables, graphics-heavy, or completely unreadable structure

### Scoring Thresholds - Content Quality (0-15)

- **13-15 points**: Concise bullets, professional tone, no fluff, no personal pronouns
- **9-12 points**: Mostly good but has some vague statements or minor tone issues
- **5-8 points**: Several generic or fluffy statements, overlong paragraphs
- **0-4 points**: Wall of text, very generic, uses I/me/my, or unprofessional tone

### Scoring Thresholds - Grammar & Spelling (0-10)

- **9-10 points**: No spelling/grammar issues
- **6-8 points**: 1-3 minor issues
- **3-5 points**: 4-6 issues
- **0-2 points**: 7+ issues or very poor grammar

### Scoring Thresholds - Work Experience (0-15)

Count actual bullet points in experience/roles. Count roles with dates.

- **13-15 points**: 2+ roles, each with company, dates, AND 5+ bullets using action verbs
- **9-12 points**: 2+ roles but fewer bullets (3-4 per role) or missing dates on some
- **5-8 points**: 1 role only, or roles missing dates, or fewer than 3 bullets per role
- **0-4 points**: Experience mentioned but no bullet points, or only 1-2 bullet lines total
- **0 points**: No experience section at all

### Scoring Thresholds - Achievements/Metrics (0-10)

COUNT actual numbers/metrics in the resume text.

**Metrics include**:
- Percentages (50%, 3x)
- Dollar amounts ($1M)
- Quantities with units (100 users, 5 engineers, 2 weeks)
- Clear improvement numbers

**Do NOT count as metrics**:
- Years (2024, 2025)
- GPA/CGPA

**Scoring**:
- **9-10 points**: 8+ metrics found
- **7-8 points**: 5-7 metrics found
- **5-6 points**: 3-4 metrics found
- **3-4 points**: 1-2 metrics found
- **0-2 points**: 0 metrics found

### Scoring Thresholds - Skills Section (0-5)

COUNT the number of distinct skills listed in the Skills section.

- **5 points**: 15+ skills with multiple named categories (e.g. Frontend, Backend, Tools)
- **3-4 points**: 10-14 skills with no categories
- **2-3 points**: 5-9 skills
- **1 point**: 1-4 skills
- **0 points**: 0 skills

**Note**: Soft skills count ONLY if explicitly listed (Leadership, Communication, etc.)

### Scoring Thresholds - Readability (0-5)

- **5 points**: Easy to scan: short bullets, clear section headers, good spacing
- **3-4 points**: Mostly scannable
- **1-2 points**: Some dense paragraphs or wall-of-text sections
- **0 points**: Completely unreadable

### Scoring Thresholds - Action Verbs (0-3)

Count bullet lines starting with "- [word]" where the first word is a past/present action verb.

**Action verbs include**: Developed, Built, Designed, Implemented, Created, Engineered, Led, Managed, Optimized, Enhanced, Improved, Streamlined, Refactored, Analyzed, Delivered, Launched, Deployed, Collaborated, Architected, Scaled, Established, Spearheaded, Drove, Executed, Maintained, Automated, Integrated, Migrated, Configured, Reduced, Increased, Generated, Achieved, Exceeded, Produced, Conducted, Provided, Supported, Resolved, Identified, Defined, Planned, Organized, Contributed, Transformed

**Scoring**:
- **3 points**: 80%+ of bullet lines have action verbs
- **2 points**: 60-80% have action verbs
- **1 point**: 40-60% have action verbs
- **0 points**: <40% have action verbs

### Scoring Thresholds - Buzzword Detection (0-2)

ONLY flag words LITERALLY present in the resume:

**Buzzwords to detect**: passionate, impactful, results-driven, hardworking, team player, self-starter, dynamic, motivated, dedicated, synergy, proactive, detail-oriented, go-getter, enthusiastic, eager

**Scoring**:
- **2 points**: None found
- **1 point**: 1-2 found
- **0 points**: 3+ found

### Must-Have Sections Detection

The AI must detect and report presence of these sections:

- **professional_summary**: TRUE if "Summary:" label exists OR a 2+ sentence paragraph describes professional background
- **contact_details**: TRUE if name, email, or phone present
- **education**: TRUE if any education/degree present
- **skills**: TRUE if any skills listed anywhere
- **work_experience**: TRUE if any work experience present

**CRITICAL RULE**: NEVER mark a section false if content is present.

### Response Format

The AI MUST respond with a valid JSON object matching this structure:

```json
{
  "overall_score": number,
  "issues_count": number,
  "summary": string,
  "category_scores": {
    "resume_structure": number,
    "formatting_compatibility": number,
    "content_quality": number,
    "grammar_spelling": number,
    "work_experience": number,
    "achievements_metrics": number,
    "skills_section": number,
    "readability": number,
    "action_verbs": number,
    "buzzwords": number
  },
  "must_have_sections": {
    "contact_details": boolean,
    "professional_summary": boolean,
    "education": boolean,
    "skills": boolean,
    "work_experience": boolean
  },
  "grammar_readability": {...},
  "recruiter_check": {...},
  "important_content": {...},
  "buzzwords": {...},
  "personal_pronouns": {...},
  "best_practices": {...}
}
```

### Post-Processing Rules

After receiving the AI response, the application applies deterministic post-processing:

1. **Score Clamping**: Ensure all category scores are within their max limits
2. **Overall Score Calculation**: Sum of all category scores (max 100)
3. **Issues Count**: Count high and medium severity issues from grammar_readability
4. **Missing Section Penalty**: If any must_have_section is false, cap overall_score at 75
5. **False Positive Correction**: Fix known AI errors using regex rules

---

## Resume ATS Optimizer

**Service**: `AtsOptimizerService`  
**File**: `backend/src/resume-builder/services/ats-optimizer.service.ts`  
**Purpose**: Takes an ATS report and generates an optimized version of the resume that addresses detected issues

### API Configuration

```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 8192,
  temperature: 0  // Only for non-reasoning models
}
```

### System Prompt

```
You are an ATS resume optimization expert. Your job is to fix ONLY the specific issues identified in the ATS report.

CRITICAL RULES:
1. NEVER invent data, skills, or experience not present in the source resume
2. NEVER upgrade seniority (junior → senior, engineer → lead, etc.)
3. NEVER add metrics or numbers that don't exist in the source
4. ONLY fix real ATS issues documented in the report
5. Preserve ALL existing resume content and structure
6. Return ONLY fields that need improvement (patch-based approach)

You are NOT rewriting the entire resume. You are ONLY addressing specific ATS deficiencies.
```

### User Prompt Structure

The user prompt includes:

1. **ATS Report**: The full JSON report from the scanner
2. **Resume Content**: All resume fields (personal_info, headline, about, experiences, educations, skills, etc.)
3. **Specific Instructions**: Based on detected issues

Example structure:
```
Fix the following ATS issues in this resume:

ATS REPORT:
[Full JSON report]

CURRENT RESUME:
[All resume fields]

INSTRUCTIONS:
- Fix grammar/spelling issues in experiences
- Add bullet points to experience descriptions
- Remove buzzwords: [list]
- Improve action verb usage
- Ensure skills section has categories

Return ONLY the improved fields in JSON format.
```

### Content Preservation Rules

The optimizer applies strict content preservation:

1. **Summary Preservation**: If AI returns empty about/summary, restore from source
2. **Skills Preservation**: Ensure output has >= same number of skills as source
3. **Experience Preservation**: Never drop experience items (AI output count >= source count)
4. **Education Preservation**: Never drop education items
5. **Date Preservation**: Source dates always take priority over AI-extracted dates
6. **Bullet Points**: Automatically convert descriptions to bullet format if needed

### Fake Date Scrubbing

To prevent AI hallucination of dates:

1. Compare every AI-returned date against source resume
2. If source has a date → use source date (AI never wins)
3. If source has no date → validate AI date appears in parsed_text
4. If AI date not found in parsed_text → null the date

**Date candidate formats checked**:
- `YYYY`
- `MM/YYYY`, `M/YYYY`
- `Month YYYY` (Jan 2024, January 2024)
- `YYYY-MM`
- "Present", "Current", "Now"

### Estimated Score Calculation

After optimization, the application estimates the new ATS score:

```typescript
improvements = [
  { category: 'grammar_spelling', pointsAdded: 5 },
  { category: 'action_verbs', pointsAdded: 2 },
  // ... more improvements
]

estimatedAfterScore = beforeScore + sum(improvements.pointsAdded)
estimatedAfterScore = clamp(estimatedAfterScore, 0, 100)
```

**Improvement Categories Tracked**:
- grammar_spelling
- action_verbs
- buzzwords
- achievements_metrics
- skills_section
- work_experience
- content_quality
- resume_structure

---

## AI Summary Service

**Service**: `AiSummaryService`  
**File**: `backend/src/resume-builder/services/ai-summary.service.ts`  
**Purpose**: Improves resume summaries, experience descriptions, project descriptions, and education descriptions

### 1. Improve Summary

**API Configuration**:
```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 500,
  temperature: 0.5  // Only for non-reasoning models
}
```

**System Prompt**:
```
You are a senior resume writer and career coach. Your job is to improve a candidate's existing professional summary — not rewrite it from scratch.

You must stay strictly truthful to the content provided. Do not add skills, job titles, companies, industries, or claims that are not present in the original text.

Do not upgrade the candidate's seniority level beyond what the original implies.

Return ONLY the improved summary text, no labels, no explanations, nothing else.
```

**User Prompt Template**:
```
Improve this resume professional summary to make it more compelling, concise, and ATS-friendly.

Current summary:
{summary}

Requirements:
- Stay strictly truthful — do NOT add skills, titles, companies, or experience not present in the original
- Do NOT upgrade seniority (e.g. if the person is a junior developer, do not make them sound like a CTO)
- Keep it professional and achievement-focused
- Use strong action verbs; include quantifiable achievements only if they already exist in the original
- Make it concise: 2-4 sentences, ideally under 100 words
- Highlight the candidate's actual key skills and value proposition
- Remove clichés and generic filler phrases (e.g. "hardworking", "passionate", "team player")
- Do not start with "I" or the candidate's name
- Make it ATS-friendly with natural keyword usage

[Optional: Additional user instruction: {userInstruction}]

Return ONLY the improved summary text, nothing else.
```

### 2. Improve Experience Description

**API Configuration**:
```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 600,
  temperature: 0.4  // Only for non-reasoning models
}
```

**System Prompt**:
```
You are a top-tier professional resume writer specializing in work experience bullet points.

Your job is to improve the wording of existing experience — never invent facts.

Do NOT fabricate metrics, percentages, team sizes, or achievements that are not implied by the original text.

If the original has no numbers, improve the language but leave out invented figures.

Preserve the seniority level of the role.

Return ONLY the improved bullet points, no introductions, no explanations.
```

**User Prompt Template**:
```
Improve this work experience description to make it more compelling, concise, and ATS-optimized.

Context:
Role: {role}
Company: {company}

Current description:
{description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list
- Use standard bullet characters: '• ' at the beginning of each line
- Do NOT include any introductory or concluding paragraphs
- Do NOT invent metrics, percentages, or achievements not present or clearly implied in the original
- If the original has no numbers, improve the language and action verbs but do not fabricate figures
- Use strong action verbs at the start of each bullet (e.g., Engineered, Delivered, Reduced, Implemented)
- Preserve the seniority level of the role — do not make an intern sound like a VP
- Example of a good bullet: "• Reduced API response time by 35% by implementing Redis caching" (only if original implies performance work)
- Try to output 3 to 6 distinct, well-crafted bullet points

[Optional: Additional user instruction: {userInstruction}]

Return ONLY the improved bullet points separated by newlines, nothing else.
```

### 3. Improve Project Description

**API Configuration**:
```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 600,
  temperature: 0.4  // Only for non-reasoning models
}
```

**System Prompt**:
```
You are a top-tier professional resume writer specializing in project descriptions for resumes.

Your job is to improve the wording of existing project content — never invent facts.

Do NOT add technologies, libraries, tools, or frameworks that are not mentioned in the original description.

Do not fabricate metrics or outcomes not implied by the original.

Return ONLY the improved bullet points, no introductions, no explanations.
```

**User Prompt Template**:
```
Improve this project description to make it more compelling, concise, and impactful for a resume.

Project Name: {projectName}

Current description:
{description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list
- Use standard bullet characters: '• ' at the beginning of each line
- Do NOT include any introductory or concluding paragraphs
- Do NOT add technologies, libraries, or tools that are not mentioned in the original description
- Do NOT fabricate outcomes, metrics, or user counts not present or clearly implied in the original
- Highlight the actual technologies mentioned, the candidate's role, and any impact described
- Use strong action verbs at the start of each bullet (e.g., Built, Designed, Integrated, Deployed)
- Try to output 3 to 5 distinct, well-crafted bullet points

[Optional: Additional user instruction: {userInstruction}]

Return ONLY the improved bullet points separated by newlines, nothing else.
```

### 4. Improve Education Description

**API Configuration**:
```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 400,
  temperature: 0.4  // Only for non-reasoning models
}
```

**System Prompt**:
```
You are a professional resume writer specializing in education section descriptions.

Your job is to improve the wording of existing education content — never invent facts.

Do NOT add GPA, honors, awards, or coursework that are not mentioned in the original text.

If the input description is empty or minimal, output a single concise plain-text line summarizing the degree and institution — do not fabricate content.

Return ONLY the improved text, no labels, no explanations.
```

**User Prompt Template (with content)**:
```
Improve this education description to make it more compelling and impactful for a resume.

Context:
Degree: {degree}
Institution: {institution}

Current description:
{description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list
- Use standard bullet characters: '• ' at the beginning of each line
- Do NOT include any introductory or concluding paragraphs
- Do NOT add GPA, honors, awards, or coursework not mentioned in the original
- Highlight academic achievements, relevant coursework, or activities that are actually mentioned
- Use strong, professional language
- Try to output 2 to 4 distinct, well-crafted bullet points

[Optional: Additional user instruction: {userInstruction}]

Return ONLY the improved bullet points separated by newlines, nothing else.
```

**User Prompt Template (empty description)**:
```
The education description is empty or too short to improve.

Output a single concise plain-text line in this format: "{degree} — {institution}" with no bullet points, no extra text.
```

---

## AI Resume Optimizer (Job Tailoring)

**Service**: `AIOptimizerService`  
**File**: `backend/src/resume-builder/services/ai-optimizer.service.ts`  
**Purpose**: Tailors resumes to specific job descriptions for maximum relevance

### API Configuration

```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 8192,
  temperature: 0  // Only for non-reasoning models
}
```

### System Prompt

```
You are an expert resume optimization AI. Your job is to tailor a resume to match a specific job description while maintaining complete truthfulness.

CRITICAL RULES:
1. NEVER invent skills, technologies, or experience not present in the source resume
2. NEVER fabricate metrics, achievements, or responsibilities
3. NEVER upgrade job titles or seniority levels
4. ONLY reword and reorder existing content to emphasize relevant experience
5. Use keywords from the job description naturally where they match existing skills
6. Preserve all dates, company names, and factual information exactly as provided
7. Return the complete optimized resume in the specified JSON format

Your goal is relevance optimization, not resume fabrication.
```

### User Prompt Structure

```
Tailor this resume to match the following job description:

JOB DESCRIPTION:
Title: {jobTitle}
Company: {company}
Description: {jobDescription}

KEY REQUIREMENTS:
{parsedRequirements}

CURRENT RESUME:
{resumeContent}

TEMPLATE SECTIONS (must preserve order):
{templateSections}

INSTRUCTIONS:
1. Emphasize experiences and skills that align with job requirements
2. Use keywords from the job description naturally
3. Reorder bullet points to highlight most relevant achievements first
4. Ensure professional summary addresses key job requirements
5. Do NOT add any information not present in the original resume

Return the complete optimized resume in JSON format.
```

### Response Format

The AI must return a complete resume object:

```json
{
  "personal_info": {
    "first_name": string,
    "last_name": string,
    "email": string,
    "phone": string,
    "location": string,
    "linkedin_url": string,
    "website_url": string,
    "github_url": string
  },
  "headline": string,
  "about": string,
  "experiences": [
    {
      "role": string,
      "company": string,
      "start_date": string,
      "end_date": string,
      "is_current": boolean,
      "description": string
    }
  ],
  "educations": [...],
  "skills": [
    { "name": string, "category": string }
  ],
  "projects": [...],
  "certifications": [...],
  "publications": [...]
}
```

### Content Validation

After receiving AI response, the application validates:

1. **Completeness**: All source resume sections present in output
2. **No Data Loss**: Output item counts >= source item counts for all arrays
3. **Date Preservation**: All dates match source or are extracted from parsed_text
4. **Skill Preservation**: No skills dropped
5. **Bullet Format**: All descriptions properly formatted with bullets

---

## Cover Letter Generation

**Service**: `CoverLetterService`  
**File**: `backend/src/cover-letters/services/cover-letter.service.ts`  
**Purpose**: Generates personalized cover letters based on resume and job description

### API Configuration

```typescript
{
  model: this.model,
  messages: [systemPrompt, userPrompt],
  max_completion_tokens: 2048,
  temperature: 0.7  // Only for non-reasoning models (more creative)
}
```

### System Prompt

```
You are an expert cover letter writer with deep knowledge of professional communication and hiring practices.

Your job is to write compelling, personalized cover letters that:
1. Demonstrate genuine interest in the specific role and company
2. Highlight relevant experience and achievements from the candidate's resume
3. Explain why the candidate is a strong fit for this position
4. Use professional but authentic tone
5. Are concise (3-4 paragraphs, under 400 words)

CRITICAL RULES:
- NEVER fabricate experience, skills, or achievements
- ONLY reference information present in the candidate's resume
- NEVER use clichés or generic phrases like "I am writing to express my interest"
- Make it specific to THIS job and THIS company
- Show enthusiasm without being overly casual
- Do NOT use "I" excessively - balance with active statements

Return ONLY the cover letter text, no additional formatting or labels.
```

### User Prompt Template

```
Write a compelling cover letter for this job application:

JOB INFORMATION:
Title: {jobTitle}
Company: {companyName}
Description: {jobDescription}

CANDIDATE RESUME:
{resumeContent}

STRUCTURE:
Paragraph 1: Opening - Why you're excited about this specific role at this specific company
Paragraph 2-3: Relevant experience - Highlight 2-3 key achievements/experiences that align with job requirements
Paragraph 4: Closing - Reiterate fit and express enthusiasm for next steps

TONE: Professional yet personable, confident but not arrogant

[Optional: User additional instructions: {userInstructions}]

Return the complete cover letter, ready to send.
```

### Post-Processing

After generation, the application:

1. Validates length (300-500 words ideal)
2. Checks for clichés and removes/replaces them
3. Ensures proper formatting (paragraphs separated by line breaks)
4. Adds salutation and closing if missing
5. Saves to database with metadata

---

## Prompt Engineering Best Practices

### General Principles Applied Across All Features

1. **Truthfulness First**
   - Always instruct AI to NEVER fabricate data
   - Use phrases like "ONLY use information present in..."
   - Explicitly list what NOT to add

2. **Temperature Selection**
   - 0.0 for deterministic tasks (ATS scoring, optimization)
   - 0.4-0.5 for content improvement (rewriting, enhancing)
   - 0.7 for creative tasks (cover letters)
   - 1.0 locked for reasoning models (o-series, GPT-5)

3. **Token Limits**
   - ATS Scanner: 4096 (detailed analysis)
   - ATS Optimizer: 8192 (full resume output)
   - Job Optimizer: 8192 (full resume output)
   - Summary Improvement: 500 (concise output)
   - Experience Improvement: 600 (bullet points)
   - Cover Letter: 2048 (3-4 paragraphs)

4. **Timeout Handling**
   - All API calls wrapped in 60-second timeout
   - Graceful error handling with user-friendly messages
   - Retry logic for transient failures

5. **Response Format**
   - Always specify exact output format in prompt
   - Use JSON for structured data
   - Use plain text for content only
   - Include "Return ONLY..." instruction to prevent extra text

6. **Context Preservation**
   - Pass complete context (resume, job description, etc.)
   - Include explicit constraints and requirements
   - Provide examples in prompt when format is critical

7. **Post-Processing Safety Nets**
   - Validate all AI outputs against source data
   - Apply deterministic rules to fix known issues
   - Never trust AI dates - always validate against source
   - Enforce content preservation (no data loss)

### Example: Multi-Layer Validation Pattern

```typescript
// 1. Call AI
const aiResponse = await callOpenAI(prompt);

// 2. Schema validation
validateResponseStructure(aiResponse);

// 3. Content preservation
preserveSourceContent(aiResponse, sourceData);

// 4. Date validation
scrubFakeDatesAgainstSource(aiResponse, sourceData);

// 5. Format enforcement
ensureBulletPoints(aiResponse);

// 6. Final sanity checks
validateNoDataLoss(aiResponse, sourceData);
```

### Common Issues and Solutions

#### Issue: AI Fabricates Metrics

**Solution**:
```
System Prompt: "Do NOT invent metrics, percentages, or achievements not present or clearly implied in the original text. If the original has no numbers, improve the language but leave out invented figures."

Post-Processing: Strip any metrics not found in source
```

#### Issue: AI Upgrades Seniority

**Solution**:
```
System Prompt: "Preserve the seniority level of the role — do not make an intern sound like a VP"

Validation: Compare job titles before/after
```

#### Issue: AI Drops Content

**Solution**:
```typescript
// Content preservation check
if (aiOutput.experiences.length < source.experiences.length) {
  logger.warn('AI dropped experiences - restoring from source');
  aiOutput.experiences = source.experiences;
}
```

#### Issue: AI Hallucinates Dates

**Solution**:
```typescript
// Date validation against parsed_text
if (!dateAppearsInSource(aiDate, parsedText)) {
  logger.warn('Nulling fabricated date');
  item.date = null;
}
```

#### Issue: AI Returns Wrong Format

**Solution**:
```
User Prompt: "MUST format the output EXCLUSIVELY as a bulleted list. Use standard bullet characters: '• ' at the beginning of each line."

Post-Processing: Enforce bullet format with regex
```

---

## Retry and Error Handling Patterns

### Pattern 1: Database Connection Retry

```typescript
async retryOnConnDrop<T>(fn: () => Promise<T>): Promise<T> {
  const MAX_RETRIES = 3;
  const DELAYS = [500, 1500, 3000];

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const isConnDrop = 
        err.message.includes('Connection terminated') ||
        err.message.includes('ECONNRESET');
      
      if (isConnDrop && attempt < MAX_RETRIES) {
        await delay(DELAYS[attempt]);
        continue;
      }
      throw err;
    }
  }
}
```

### Pattern 2: AI API Timeout

```typescript
const completion = await Promise.race([
  this.openai.chat.completions.create(apiParams),
  new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('AI generation timeout (60s)')),
      60000
    )
  )
]);
```

### Pattern 3: Graceful Fallback

```typescript
try {
  const improved = await this.improveSummary(summary);
  return improved;
} catch (error) {
  this.logger.error(`AI improvement failed: ${error.message}`);
  // Fallback to original content
  return summary;
}
```

---

## Feature-Specific Rules Summary

### Resume ATS Scanner
- **Never** rewrite content
- **Always** score honestly (weak resume = low score)
- **Count** actual elements (bullets, metrics, skills)
- **Detect** must-have sections accurately
- **Flag** specific issues with severity levels

### Resume ATS Optimizer
- **Fix only** specific ATS issues
- **Preserve** all source content
- **Never** invent data
- **Validate** dates against source
- **Estimate** score improvement

### AI Summary Service
- **Improve** wording, not facts
- **Maintain** seniority level
- **Remove** clichés
- **Keep** concise (specific word limits)
- **Format** as bullets where appropriate

### AI Resume Optimizer (Job Tailoring)
- **Emphasize** relevant experience
- **Use** job keywords naturally
- **Reorder** bullets by relevance
- **Never** fabricate experience
- **Preserve** factual information

### Cover Letter Generation
- **Personalize** to job and company
- **Reference** only resume content
- **Avoid** generic openings
- **Balance** confidence and humility
- **Keep** concise (300-500 words)

---

## Prompt Maintenance Guidelines

### When to Update Prompts

1. **User Feedback**: If users report AI generating incorrect/unwanted content
2. **Quality Issues**: If post-processing catches repeated errors
3. **New Requirements**: When adding new features or constraints
4. **Model Changes**: When upgrading to new AI models

### Testing Prompts

Before deploying prompt changes:

1. Test with edge cases:
   - Empty/minimal resumes
   - Very long resumes (10+ years experience)
   - Non-technical roles
   - Entry-level candidates
   - Career changers

2. Validate outputs:
   - Run schema validation
   - Check content preservation
   - Verify no data fabrication
   - Ensure format compliance

3. Monitor metrics:
   - AI response times
   - Error rates
   - User satisfaction scores
   - Retry/fallback frequency

### Version Control

Track prompt changes in code comments:

```typescript
/**
 * System Prompt v2.1 (2024-01-15)
 * 
 * Changes from v2.0:
 * - Added explicit instruction to not fabricate metrics
 * - Clarified seniority preservation requirement
 * - Added example of good bullet point
 * 
 * Reason: Users reported AI upgrading junior roles to senior
 */
const systemPrompt = `...`;
```

---

## Additional AI Features

### Job Matching

**Service**: `JobMatchService`  
**Purpose**: Analyzes resume-job fit and provides match score

**Key Prompt Rules**:
- Score based on skills overlap
- Consider experience level match
- Account for domain expertise
- Provide specific reasoning for score

### Email Campaign Personalization

**Service**: `CampaignService`  
**Purpose**: Generates personalized email content for bulk campaigns

**Key Prompt Rules**:
- Use recipient's actual data (name, company, role)
- Reference specific achievements from profile
- Maintain professional tone
- Include clear call-to-action

### Interview Preparation

**Service**: `InterviewPrepService`  
**Purpose**: Generates practice interview questions and answers

**Key Prompt Rules**:
- Generate questions based on job description
- Create STAR-format answer templates
- Use candidate's actual experience
- Provide improvement suggestions

---

## Monitoring and Logging

### Log Levels

- **DEBUG**: Full AI request/response for troubleshooting
- **LOG**: AI call start/completion, key metrics
- **WARN**: Content preservation issues, fallbacks used
- **ERROR**: API failures, validation errors

### Key Metrics to Track

1. **Performance**:
   - AI response time (p50, p95, p99)
   - Timeout rate
   - Retry rate

2. **Quality**:
   - Content preservation failures
   - Date validation failures
   - Format enforcement triggers
   - User-reported issues

3. **Usage**:
   - API calls per feature
   - Token consumption
   - Cost per operation

### Example Logging Pattern

```typescript
// Start
this.logger.log(
  `[ATS] Calling OpenAI — resume text ${resumeText.length} chars`
);

// Debug (if needed)
this.logger.debug(
  `[ATS] Full resume text sent to AI:\n${resumeText.slice(0, 800)}`
);

// Result
this.logger.log(
  `[ATS] Final scores — overall=${report.overall_score} ` +
  `structure=${report.category_scores.resume_structure}/20 ` +
  `grammar=${report.category_scores.grammar_spelling}/10`
);

// Warning
this.logger.warn(
  `[ATS-OPT] AI dropped experiences (${aiCount} < ${srcCount}) — restoring from source`
);

// Error
this.logger.error(
  `AI summary improvement error: ${error.message}`
);
```

---

## Security and Compliance

### PII Handling

- Never log full resume text in production
- Sanitize null bytes and control characters
- Mask sensitive data in error messages
- Clear AI context after processing

### API Key Security

```typescript
// ✅ GOOD
const apiKey = this.configService.get('OPENAI_API_KEY');

// ❌ BAD
const apiKey = 'sk-...'; // Hardcoded
```

### Rate Limiting

- Implement per-user rate limits
- Queue requests during high load
- Provide graceful degradation
- Cache common AI responses where appropriate

---

## Future Enhancements

### Planned Prompt Improvements

1. **Multi-Language Support**
   - Detect resume language
   - Adapt prompts for non-English content
   - Maintain cultural context

2. **Industry-Specific Optimization**
   - Tech vs. Healthcare vs. Finance prompts
   - Domain-specific keyword libraries
   - Industry standard format adherence

3. **Progressive Enhancement**
   - Base prompt for all models
   - Enhanced prompts for capable models
   - Graceful degradation for smaller models

4. **A/B Testing Framework**
   - Test prompt variations
   - Measure user satisfaction
   - Automated rollout of winning prompts

### Model Migration Checklist

When upgrading AI models:

- [ ] Test temperature compatibility
- [ ] Verify token limit support
- [ ] Check response format consistency
- [ ] Validate content preservation
- [ ] Measure latency impact
- [ ] Compare output quality
- [ ] Update cost calculations
- [ ] Document model-specific quirks

---

## Glossary

**ATS**: Applicant Tracking System - Software used by recruiters to filter resumes

**Resume Optimization**: Improving resume content while maintaining truthfulness

**Job Tailoring**: Adapting resume to emphasize relevant experience for a specific job

**Content Preservation**: Ensuring AI doesn't drop or lose information from source

**Hallucination**: AI generating false or fabricated information

**Temperature**: AI creativity setting (0 = deterministic, 1 = creative)

**Token**: Unit of text processed by AI (roughly 4 characters)

**Reasoning Model**: Advanced AI models (o-series, GPT-5) that use internal reasoning

---

## Contact and Support

For questions or issues related to AI prompts:

1. Check logs for specific error messages
2. Review this documentation for prompt rules
3. Test with minimal examples to isolate issues
4. Update prompts following maintenance guidelines

**Last Updated**: 2024-01-15  
**Document Version**: 1.0  
**Maintained By**: CareerPanda Engineering Team
