# CareerPanda AI Integrations — V2 (Updated Prompts)

> This document supersedes `AI-INTEGRATIONS.md`. It captures all 5 AI features after the **V2 prompt improvements** applied in April 2026.
> All features use the OpenAI SDK. Model is configured via `OPENAI_MODEL` environment variable (default: `gpt-4`).

---

## Summary of V2 Changes

| Feature | Key Changes | Temperature |
|---|---|---|
| Resume Summary | No seniority inflation, no invented skills, 2-4 sentences / <100 words | 0.7 → 0.5 |
| Resume Experience | No fabricated metrics, seniority preservation, concrete bullet example | 0.7 → 0.4 |
| Resume Project | No invented technologies, explicit no-fabrication rule | 0.7 → 0.4 |
| Resume Education | Empty-description guard, no invented coursework/GPA | 0.7 → 0.4 |
| ATS Optimizer | Job title in first sentence of `about`, top-5 JD keywords enforced in bullets | 0.4 → 0.3 |
| ATS Scanner | `issues_count` formula defined, score cap ≤75 if missing section, honest summary | 0.2 (unchanged) |
| Job Match | Skills grounded to JD text only, low-content cap (≤45 if <200 words), specific advice | 0.3 (unchanged) |
| Cover Letter | Full anti-cliché system prompt, JD-specific per-paragraph requirements | 0.7 (unchanged) |

---

## Feature 1 — Resume AI Improver

**File:** `backend/src/resume-builder/services/ai-summary.service.ts`

### 1a. Professional Summary

**System prompt (V2):**
> You are a senior resume writer and career coach. Your job is to improve a candidate's existing professional summary — not rewrite it from scratch. You must stay strictly truthful to the content provided. Do not add skills, job titles, companies, industries, or claims that are not present in the original text. Do not upgrade the candidate's seniority level beyond what the original implies. Return ONLY the improved summary text, no labels, no explanations, nothing else.

**User prompt key rules (V2):**
- Stay strictly truthful — do NOT add skills, titles, companies, or experience not present in the original
- Do NOT upgrade seniority
- 2-4 sentences, ideally under 100 words (was: 3-5 sentences, 80-120 words)
- No clichés: "hardworking", "passionate", "team player"
- Do not start with "I" or the candidate's name

**Temperature:** `0.5` (was `0.7`)

---

### 1b. Work Experience

**System prompt (V2):**
> You are a top-tier professional resume writer specializing in work experience bullet points. Your job is to improve the wording of existing experience — never invent facts. Do NOT fabricate metrics, percentages, team sizes, or achievements that are not implied by the original text. If the original has no numbers, improve the language but leave out invented figures. Preserve the seniority level of the role. Return ONLY the improved bullet points, no introductions, no explanations.

**User prompt key rules (V2):**
- Do NOT invent metrics, percentages, or achievements not present or clearly implied
- If no numbers in original, improve language but do not fabricate figures
- Preserve seniority level — do not make an intern sound like a VP
- Example of a good bullet: `• Reduced API response time by 35% by implementing Redis caching` (only if original implies performance work)

**Temperature:** `0.4` (was `0.7`)

---

### 1c. Project Description

**System prompt (V2):**
> You are a top-tier professional resume writer specializing in project descriptions for resumes. Your job is to improve the wording of existing project content — never invent facts. Do NOT add technologies, libraries, tools, or frameworks that are not mentioned in the original description. Do not fabricate metrics or outcomes not implied by the original. Return ONLY the improved bullet points, no introductions, no explanations.

**User prompt key rules (V2):**
- Do NOT add technologies, libraries, or tools not in the original
- Do NOT fabricate outcomes, metrics, or user counts
- Highlight only actual technologies mentioned, candidate's role, and described impact

**Temperature:** `0.4` (was `0.7`)

---

### 1d. Education

**System prompt (V2):**
> You are a professional resume writer specializing in education section descriptions. Your job is to improve the wording of existing education content — never invent facts. Do NOT add GPA, honors, awards, or coursework that are not mentioned in the original text. If the input description is empty or minimal, output a single concise plain-text line summarizing the degree and institution — do not fabricate content. Return ONLY the improved text, no labels, no explanations.

**User prompt key rules (V2):**
- **Empty-description guard:** if description is < 15 characters, returns `"Degree — Institution"` format, no bullet points
- Do NOT add GPA, honors, awards, or coursework not mentioned in original
- Only highlight content actually mentioned

**Temperature:** `0.4` (was `0.7`)

---

## Feature 2 — ATS Resume Optimizer

**File:** `backend/src/resume-builder/services/ai-optimizer.service.ts`

### V2 Changes

**`about` field instruction (V2):**
> 3-4 sentence professional summary. The FIRST SENTENCE must explicitly name the target job title (e.g., 'Experienced [Target Job Title] with...'). Incorporate the top 5 most important keywords from the job description. Based on the candidate's actual experience only.

**Content rules additions (V2):**
- The top 5 most important keywords from the job description MUST appear at least once across all rewritten experience and project bullets combined.
- The `about` field MUST start with a sentence that explicitly names the target job title.

**Temperature:** `0.3` (was `0.4`)

### Unchanged Rules
- Strict truthfulness: do NOT add experiences, projects, or skills not in source resume
- Do NOT modify factual data (dates, numbers, company names, job titles)
- Minimum 3 bullet points per experience/project entry
- Returns valid JSON only, strict field names enforced

---

## Feature 3 — ATS Scanner

**File:** `backend/src/resume-builder/services/ats-scanner.service.ts`

### V2 Changes

**`issues_count` formula (V2, explicitly defined):**
> Count ONLY high and medium severity AtsIssue items across ALL grammar_readability arrays combined.

**`linkedin_present` rename:**
- Previously `linkedin_valid` (misleading — it only checks presence, not validity)
- Renamed to `linkedin_present` across backend type, `atsApi.ts`, and `AtsReportPage.tsx`
- Prompt instruction: set to true ONLY if a LinkedIn URL is visibly present in the resume text

**`summary` instruction (V2):**
> 2-3 sentence honest assessment of the resume's strengths and most critical weaknesses, referencing the actual content.

**Score cap rule (V2):**
> NEVER assign an overall_score above 75 if ANY must_have_sections field is false.

**Temperature:** `0.2` (unchanged)

### Score Weights (unchanged)
| Category | Weight |
|---|---|
| Resume Structure | 20% |
| Formatting & ATS Compatibility | 15% |
| Content Quality | 15% |
| Grammar & Spelling | 10% |
| Work Experience Quality | 15% |
| Achievements & Metrics | 10% |
| Skills Section | 5% |
| Readability | 5% |
| Action Verbs | 3% |
| Buzzword Detection | 2% |

---

## Feature 4 — Job Match AI

**File:** `backend/src/job-match/services/job-match-ai.service.ts`

### V2 Changes

**System prompt addition (V2):**
> IMPORTANT: matchedSkills and missingSkills MUST only contain skills explicitly mentioned in the job description text — do not add skills from general industry knowledge that are not in the provided JD.

**`experienceMatchScore` definition (V2):**
> integer 0-100 measuring how closely the candidate's years and type of experience match what the JD requires

**Low-content score cap (V2):**
> If the resume text is shorter than 200 words, cap overallMatchScore at 45 maximum due to insufficient content to evaluate.

**`optimizationAdvice` rule (V2):**
> Each item MUST reference a SPECIFIC gap or keyword from the JD, not generic tips. e.g., "Add 'Kubernetes' to your skills section — it is listed as required in the JD" not "Add more keywords".

**Temperature:** `0.3` (unchanged)

### Score Weights (unchanged)
- `overallMatchScore`: skills 40% + experience 35% + keywords 25%
- `matchQualityLabel`: Excellent Fit (80+), Good Fit (65-79), Average Fit (50-64), Needs Improvement (<50)

---

## Feature 5 — Cover Letter Generator

**File:** `backend/src/cover-letters/services/ai-orchestrator.service.ts`

### V2 Changes

**System prompt (V2 — expanded from 1 line to full ruleset):**
> You are an elite professional cover letter writer. Your goal is to write a compelling, specific, and authentic cover letter that directly references the job description and the candidate's actual experience. Rules:
> 1. Do NOT use cliché phrases like "I am a passionate team player", "I thrive in fast-paced environments", "I am excited to leverage my skills", "I would be a great fit" or any similar hollow filler.
> 2. No more than 2 sentences across the entire letter may start with "I".
> 3. Every paragraph must reference something specific from the job description or the candidate's actual resume — no generic content.
> 4. Do not fabricate experiences or achievements not in the resume.
> 5. Return ONLY a valid JSON object with no markdown formatting.

**User prompt per-paragraph instructions (V2):**

| Paragraph | V2 Instruction |
|---|---|
| `opening_paragraph` | State the specific role and company by name; mention 1-2 specific things about the company or role based on the JD |
| `body_paragraph_1` | Connect candidate's most relevant experience to specific JD requirements; use concrete role titles and company names from resume |
| `body_paragraph_2` | Highlight a specific achievement from resume; use metrics if available; if not, describe a specific outcome |
| `closing_paragraph` | Clear call to action; reference the company name |

**Banned words in prompt (V2):**
`"I am passionate"`, `"team player"`, `"fast-paced"`, `"leverage"`, `"synergy"`

**Temperature:** `0.7` (unchanged — creative output intentional)

---

## Architecture Notes (unchanged)

- All 5 services use `new OpenAI({ apiKey, baseURL })` from `openai` npm package
- Model: `this.configService.get('OPENAI_MODEL') || 'gpt-4'`
- o1/o3/gpt-5-nano models: use `max_completion_tokens` instead of `temperature` + `max_tokens`
- All services have 45-90s timeout via `Promise.race`
- All JSON responses strip markdown code fences before parsing
- Cover letter and optimizer have fallback content if AI fails or times out
