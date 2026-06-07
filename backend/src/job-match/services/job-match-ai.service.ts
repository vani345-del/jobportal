import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

export interface JobMatchAnalysisResult {
  overallMatchScore: number;
  skillMatchScore: number;
  experienceMatchScore: number;
  keywordMatchScore: number;
  matchQualityLabel: string;
  matchedSkills: string[];
  missingSkills: string[];
  missingKeywords: string[];
  optimizationAdvice: string[];
  skillInventoryAnalysis: {
    matched: string[];
    missing: string[];
    wellCovered: boolean;
  };
}

@Injectable()
export class JobMatchAiService {
  private readonly logger = new Logger(JobMatchAiService.name);
  private openai: OpenAI;
  private readonly model: string;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    const baseURL = this.configService.get<string>('OPENAI_BASE_URL');
    this.model = this.configService.get<string>('OPENAI_MODEL') || 'gpt-4';

    this.openai = new OpenAI({
      apiKey,
      baseURL: baseURL || undefined,
    });

    this.logger.log(`JobMatchAiService configured with model: ${this.model}`);
  }

  async analyzeJobMatch(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
    retryCount = 0,
  ): Promise<JobMatchAnalysisResult> {
    const MAX_RETRIES = 2;

    try {
      this.logger.log(
        `Analyzing job match for: ${jobTitle} (attempt ${retryCount + 1})`,
      );
      this.logger.debug(
        `[JobMatch] Resume text: ${resumeText.length} chars | JD: ${jobDescription.length} chars`,
      );
      this.logger.debug(
        `[JobMatch] Resume snippet (first 300): ${resumeText.slice(0, 300).replace(/\n/g, ' ')}`,
      );
      this.logger.debug(
        `[JobMatch] JD snippet (first 300): ${jobDescription.slice(0, 300).replace(/\n/g, ' ')}`,
      );

      const prompt = this.buildAnalysisPrompt(
        resumeText,
        jobTitle,
        jobDescription,
      );

      // Reasoning models (o1, o3, o4-mini, gpt-5-nano, gpt-5-mini, etc.) consume
      // tokens for internal chain-of-thought (reasoning_tokens) BEFORE writing the
      // response. With only 2000 tokens they exhaust the budget on reasoning alone
      // and return an empty content field (finish_reason=length). We need a much
      // larger budget so there is room for the JSON response after reasoning.
      const modelLower = (this.model || '').toLowerCase();
      const isReasoningModel =
        /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');

      // Reasoning models need ~4-8k for internal thinking + ~1k for the JSON output.
      // Non-reasoning models only need the output tokens.
      const maxTokens = isReasoningModel ? 12000 : 2000;

      const apiParams: any = {
        model: this.model,
        messages: [
          {
            role: 'system',
            content:
              'You are an expert resume and job description analyzer. Analyze the resume against the job description and return ONLY a valid JSON object. No markdown formatting, no extra text. IMPORTANT: matchedSkills and missingSkills MUST only contain skills explicitly mentioned in the job description text — do not add skills from general industry knowledge that are not in the provided JD.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_completion_tokens: maxTokens,
      };

      if (!isReasoningModel) {
        apiParams.temperature = 0;
      }

      const completion = await Promise.race([
        this.openai.chat.completions.create(apiParams),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('AI analysis timeout (60s)')),
            60000,
          ),
        ),
      ]);

      const responseText = completion.choices[0]?.message?.content;

      this.logger.debug(
        `[JobMatch] Raw AI response (first 500): ${(responseText || '').slice(0, 500)}`,
      );

      if (!responseText) {
        // Log the full choice object so we can diagnose the root cause
        const choice = completion.choices[0];
        this.logger.error(
          `Empty AI response — finish_reason=${choice?.finish_reason ?? 'N/A'} ` +
            `refusal=${choice?.message?.refusal ?? 'none'} ` +
            `model=${completion.model} ` +
            `usage=${JSON.stringify(completion.usage ?? {})} ` +
            `choices_count=${completion.choices.length}`,
        );
        // Some reasoning models surface text in reasoning_content instead of content
        const reasoningFallback = (choice?.message as any)?.reasoning_content;
        if (reasoningFallback) {
          this.logger.warn(
            'Found text in reasoning_content — attempting parse',
          );
          return this.deterministicPostCorrection(
            this.parseAnalysisResponse(reasoningFallback),
            resumeText,
            jobDescription,
          );
        }
        return this.generateFallbackResult(
          resumeText,
          jobTitle,
          jobDescription,
        );
      }

      return this.deterministicPostCorrection(
        this.parseAnalysisResponse(responseText),
        resumeText,
        jobDescription,
      );
    } catch (error) {
      this.logger.error(
        `AI analysis error (attempt ${retryCount + 1}): ${error.message}`,
      );

      // Log full OpenAI error details for debugging
      if (error?.status !== undefined || error?.error !== undefined) {
        this.logger.error(
          `OpenAI API error details — status=${error.status ?? 'N/A'} ` +
            `type=${error.error?.type ?? 'N/A'} ` +
            `code=${error.error?.code ?? error.code ?? 'N/A'} ` +
            `param=${error.error?.param ?? 'N/A'} ` +
            `message=${error.error?.message ?? error.message}`,
        );
      } else if (error.response) {
        this.logger.error(
          `OpenAI API Error: ${JSON.stringify(error.response.data)}`,
        );
      }

      if (retryCount < MAX_RETRIES && !error.message.includes('timeout')) {
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (retryCount + 1)),
        );
        return this.analyzeJobMatch(
          resumeText,
          jobTitle,
          jobDescription,
          retryCount + 1,
        );
      }

      this.logger.warn('All retries exhausted, returning fallback result');
      return this.generateFallbackResult(resumeText, jobTitle, jobDescription);
    }
  }

  private sanitizeText(text: string | null | undefined): string {
    if (!text) return '';
    // Remove null bytes and other control characters that break JSON
    return text
      .replace(/\0/g, '')
      .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
  }

  private buildAnalysisPrompt(
    resumeText: string,
    jobTitle: string,
    jobDescription: string,
  ): string {
    const sanitizedResume = this.sanitizeText(resumeText);
    const sanitizedJD = this.sanitizeText(jobDescription);

    // Resume: 6000 chars is typically plenty for a 1-page resume.
    // JD: use up to 8000 chars — long JDs often put tech stacks (React, TypeScript, Postgres)
    // in "Nice to Have" sections near the END. Cutting at 3000 truncates those sections.
    const truncatedResume =
      sanitizedResume.slice(0, 6000) || 'No resume text available';
    const truncatedJD =
      sanitizedJD.slice(0, 8000) || 'No job description available';

    this.logger.debug(
      `[JobMatch] Prompt sizes — resume=${truncatedResume.length} chars, JD=${truncatedJD.length}/${sanitizedJD.length} chars total`,
    );

    return `You are a strict, honest resume screener. Your job is to give ACCURATE, REALISTIC match scores — not to encourage the candidate. A weak match must score low (30–55%). Do NOT inflate scores.

ROLE: ${jobTitle}

RESUME:
${truncatedResume}

JOB DESCRIPTION:
${truncatedJD}

=== SCORING INSTRUCTIONS ===

STEP 1 — Extract from the JD before scoring:
A) ALL HARD technologies, frameworks, programming languages, methodologies, and specific industry tools mentioned ANYWHERE in the JD. DO NOT extract soft skills, general responsibilities, or physical requirements (e.g., 'Moderate physical activity', 'Team player', 'Record retention'). This strict technical skill list is your basis for scoring and matchedSkills/missingSkills.
B) Which of list A are explicitly marked as REQUIRED vs which are "nice to have" / "preferred" — needed to prioritise missingSkills
C) 10–15 key terms central to this role (tools, frameworks, concepts, domain areas) — for keyword scoring
D) Required experience level (years and employment type: intern, junior FTE, senior, etc.)

STEP 2 — Compute each score using STRICT rules:

skillMatchScore (0–100):
- Extract list A: ALL technologies, frameworks, languages, and tools mentioned ANYWHERE in the JD (required + nice to have sections combined).
- A skill is MATCHED only if it appears EXPLICITLY in the resume (skills section, experience bullets, or project descriptions). Common abbreviation matches count: React ↔ React.js, JS ↔ JavaScript, Node ↔ Node.js, TS ↔ TypeScript, Postgres ↔ PostgreSQL.
- Do NOT infer implied knowledge — if a skill is not written in the resume, it is missing.
- Formula: round((matched JD tech skills / total JD tech skills) * 100)
- If the JD mentions NO specific technologies at all, score based on domain overlap (30–65 max).

experienceMatchScore (0–100) — BE STRICT about employment type and years:
- Internship / co-op / part-time when JD requires full-time professional experience → 15–30
- Less than 6 months of any experience when JD requires 1+ years FTE → 20–35
- 6 months – 1 year when JD requires 1–3 years FTE → 35–50
- ~1 year of relevant FTE experience when JD requires 1–3 years → 55–70
- Meets or exceeds required years with directly relevant work → 72–90
- If JD states NO experience requirement, score based purely on domain relevance (40–80).
- Do NOT score an intern as 75+ on experience when a role requires 1+ year of full-time engineering work.

keywordMatchScore (0–100):
- Use key terms from list D (10–15 terms).
- Count how many of those exact terms appear anywhere in the resume (case-insensitive).
- Formula: round((matched key terms / total key terms) * 100)
- Do NOT award credit for terms not actually present in the resume text.

overallMatchScore (0–100):
- STRICT weighted average: (skillMatchScore × 0.40) + (experienceMatchScore × 0.35) + (keywordMatchScore × 0.25)
- Round to nearest integer.
- NO artificial floors or boosts — the weighted average IS the score.
- If resume text is fewer than 200 words, cap at 45.

matchQualityLabel:
- 80–100 → "Excellent Fit"
- 65–79  → "Good Fit"
- 50–64  → "Average Fit"
- 0–49   → "Needs Improvement"

CRITICAL RULES FOR SKILLS ARRAYS:
matchedSkills: ALL hard technologies/frameworks/tools from ANYWHERE in the JD (list A combined — required AND nice-to-have) that explicitly appear in the resume. Must be non-empty whenever there is any overlap. Include abbreviation matches (React ↔ React.js, JS ↔ JavaScript, Node ↔ Node.js, TS ↔ TypeScript).
missingSkills: HARD technologies/frameworks/tools mentioned ANYWHERE in the JD that are NOT found in the resume. Extract EVERY SINGLE missing hard skill (no limit). NEVER include general responsibilities, physical requirements, or soft skills here.
missingKeywords: The specific key terms from List D (tools, frameworks, domain areas) that are NOT found anywhere in the resume. Extract EVERY SINGLE missing keyword.
optimizationAdvice: 3–5 actionable tips. AT LEAST ONE tip MUST explain exactly how to reframe existing experience to match the target domain (e.g., "Refocus your past roles to highlight network security, aligning with the Banking role"). Name EXACT gaps from the JD.

Return ONLY this JSON object — no markdown, no explanation:
{
  "overallMatchScore": <integer 0-100>,
  "skillMatchScore": <integer 0-100>,
  "experienceMatchScore": <integer 0-100>,
  "keywordMatchScore": <integer 0-100>,
  "matchQualityLabel": <"Excellent Fit" | "Good Fit" | "Average Fit" | "Needs Improvement">,
  "matchedSkills": [<ALL JD-mentioned tech skills (required + nice-to-have) that explicitly appear in the resume>],
  "missingSkills": [<EVERY SINGLE JD tech skill NOT found in the resume>],
  "missingKeywords": [<EVERY SINGLE key term from List D NOT found in the resume>],
  "optimizationAdvice": [<3-5 specific actionable tips referencing exact JD gaps and experience reframing>],
  "skillInventoryAnalysis": {
    "matched": [<same list as matchedSkills>],
    "missing": [<same list as missingSkills>],
    "wellCovered": <true if skillMatchScore >= 75, else false>
  }
}`;
  }

  private parseAnalysisResponse(responseText: string): JobMatchAnalysisResult {
    try {
      const cleaned = responseText
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      const result: JobMatchAnalysisResult = {
        overallMatchScore: Math.min(
          100,
          Math.max(0, parseInt(parsed.overallMatchScore) || 0),
        ),
        skillMatchScore: Math.min(
          100,
          Math.max(0, parseInt(parsed.skillMatchScore) || 0),
        ),
        experienceMatchScore: Math.min(
          100,
          Math.max(0, parseInt(parsed.experienceMatchScore) || 0),
        ),
        keywordMatchScore: Math.min(
          100,
          Math.max(0, parseInt(parsed.keywordMatchScore) || 0),
        ),
        matchQualityLabel: parsed.matchQualityLabel || 'Average Fit',
        matchedSkills: Array.isArray(parsed.matchedSkills)
          ? parsed.matchedSkills
          : [],
        missingSkills: Array.isArray(parsed.missingSkills)
          ? parsed.missingSkills
          : [],
        missingKeywords: Array.isArray(parsed.missingKeywords)
          ? parsed.missingKeywords
          : [],
        optimizationAdvice: Array.isArray(parsed.optimizationAdvice)
          ? parsed.optimizationAdvice.slice(0, 5)
          : [],
        skillInventoryAnalysis: {
          matched: Array.isArray(parsed.skillInventoryAnalysis?.matched)
            ? parsed.skillInventoryAnalysis.matched
            : Array.isArray(parsed.matchedSkills)
              ? parsed.matchedSkills
              : [],
          missing: Array.isArray(parsed.skillInventoryAnalysis?.missing)
            ? parsed.skillInventoryAnalysis.missing
            : Array.isArray(parsed.missingSkills)
              ? parsed.missingSkills
              : [],
          wellCovered: Boolean(parsed.skillInventoryAnalysis?.wellCovered),
        },
      };

      this.logger.log(
        `[JobMatch] Parsed scores — overall=${result.overallMatchScore}% ` +
          `skill=${result.skillMatchScore}% exp=${result.experienceMatchScore}% kw=${result.keywordMatchScore}% ` +
          `label="${result.matchQualityLabel}"`,
      );
      this.logger.log(
        `[JobMatch] Skills — matched(${result.matchedSkills.length}): [${result.matchedSkills.join(', ')}]`,
      );
      this.logger.log(
        `[JobMatch] Skills — missing(${result.missingSkills.length}): [${result.missingSkills.join(', ')}]`,
      );
      this.logger.log(
        `[JobMatch] Advice(${result.optimizationAdvice.length}): ${result.optimizationAdvice.map((a, i) => `${i + 1}. ${a}`).join(' | ')}`,
      );

      return result;
    } catch (error) {
      this.logger.error(`Failed to parse AI response: ${error.message}`);
      this.logger.error(
        `[JobMatch] Unparseable response: ${responseText?.slice(0, 300)}`,
      );
      return this.generateFallbackResult('', 'this role', '');
    }
  }

  /**
   * Deterministic post-correction for the AI-returned analysis.
   *
   * Why this exists:
   * The AI scorer is non-deterministic — it sometimes lists a skill in
   * `missingSkills` even when that skill is clearly present in the resume
   * text (especially multi-word skills hidden inside long comma-separated
   * lists, or skills that appear only in the Skills section without
   * surrounding context).
   *
   * Result: the user optimizes their resume, every JD skill gets added,
   * but the next job-match run still flags those skills as missing because
   * the LLM glanced past them. The score crawls up by 2-3 points instead
   * of jumping by 15-20.
   *
   * What we do:
   *   1. For every skill in `missingSkills`, run a regex word-boundary
   *      check against the actual resume text (case-insensitive).
   *   2. If the skill IS present, move it from missing → matched.
   *   3. Recompute `skillMatchScore` from the corrected matched/missing ratio
   *      using the JD's combined skill list (matched + missing) as denominator.
   *   4. Recompute `overallMatchScore` from the new skill score keeping the
   *      AI's experience/keyword scores.
   */
  private deterministicPostCorrection(
    result: JobMatchAnalysisResult,
    resumeText: string,
    _jobDescription: string,
  ): JobMatchAnalysisResult {
    if (!resumeText) return result;

    const resumeLower = resumeText.toLowerCase();

    /** Test if a skill name appears in the resume text using word-boundary
     * matching. Falls back to substring for very short tokens (1-3 chars)
     * to avoid false-positives like "Go" matching "Google". */
    const isInResume = (skill: string): boolean => {
      if (!skill) return false;
      const s = skill.trim().toLowerCase();
      if (!s) return false;
      // Build a safe regex (escape special chars except internal whitespace)
      const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        // Use word boundaries on both sides for typical skill names
        const re = new RegExp(
          `(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`,
          'i',
        );
        return re.test(resumeLower);
      } catch {
        return resumeLower.includes(s);
      }
    };

    const correctedMatched = [...result.matchedSkills];
    const correctedMissing: string[] = [];
    const movedToMatched: string[] = [];

    for (const skill of result.missingSkills) {
      if (isInResume(skill)) {
        if (!correctedMatched.some((m) => m.toLowerCase() === skill.toLowerCase())) {
          correctedMatched.push(skill);
        }
        movedToMatched.push(skill);
      } else {
        correctedMissing.push(skill);
      }
    }

    // Keyword post-correction
    const correctedMissingKeywords: string[] = [];
    for (const kw of result.missingKeywords || []) {
      if (!isInResume(kw)) {
        correctedMissingKeywords.push(kw);
      }
    }

    if (movedToMatched.length > 0) {
      this.logger.warn(
        `[JobMatch:PostCorrect] AI mis-flagged ${movedToMatched.length} skill(s) as missing — they are actually in the resume: [${movedToMatched.join(', ')}]`,
      );
    }

    // Recompute skillMatchScore mathematically
    let correctedSkillScore = result.skillMatchScore;
    const totalJdSkills = correctedMatched.length + correctedMissing.length;
    if (correctedMissing.length === 0 && correctedMatched.length > 0) {
      correctedSkillScore = 100; // Perfect match
    } else if (totalJdSkills > 0) {
      correctedSkillScore = Math.min(100, Math.round((correctedMatched.length / totalJdSkills) * 100));
    }

    // Recompute keywordMatchScore mathematically
    let correctedKeywordScore = result.keywordMatchScore;
    if (correctedMissingKeywords.length === 0 && (result.missingKeywords?.length || 0) > 0) {
      correctedKeywordScore = 100; // All keywords were actually found
    } else if (correctedMissingKeywords.length === 0) {
      // If the AI said there are 0 missing keywords, force 100% to override AI hallucinations
      correctedKeywordScore = 100;
    }

    // Recompute overallMatchScore using the AI's existing weights:
    // skill 40% + experience 35% + keyword 25%
    const correctedOverall = Math.round(
      correctedSkillScore * 0.4 +
        result.experienceMatchScore * 0.35 +
        correctedKeywordScore * 0.25,
    );

    // Update label to reflect the new overall score
    let correctedLabel = result.matchQualityLabel;
    if (correctedOverall >= 80) correctedLabel = 'Excellent Fit';
    else if (correctedOverall >= 65) correctedLabel = 'Good Fit';
    else if (correctedOverall >= 50) correctedLabel = 'Average Fit';
    else correctedLabel = 'Needs Improvement';

    this.logger.log(
      `[JobMatch:PostCorrect] scores recomputed — skill ${result.skillMatchScore}% → ${correctedSkillScore}%, ` +
        `keyword ${result.keywordMatchScore}% → ${correctedKeywordScore}%, ` +
        `overall ${result.overallMatchScore}% → ${correctedOverall}%, ` +
        `label "${result.matchQualityLabel}" → "${correctedLabel}"`,
    );

    return {
      ...result,
      overallMatchScore: correctedOverall,
      skillMatchScore: correctedSkillScore,
      keywordMatchScore: correctedKeywordScore,
      matchQualityLabel: correctedLabel,
      matchedSkills: correctedMatched,
      missingSkills: correctedMissing,
      missingKeywords: correctedMissingKeywords,
      skillInventoryAnalysis: {
        matched: correctedMatched,
        missing: correctedMissing,
        wellCovered: correctedSkillScore >= 75,
      },
    };
  }

  private generateFallbackResult(
    _resumeText: string,
    jobTitle: string,
    _jobDescription: string,
  ): JobMatchAnalysisResult {
    this.logger.log('Generating fallback job match result');

    return {
      overallMatchScore: 0,
      skillMatchScore: 0,
      experienceMatchScore: 0,
      keywordMatchScore: 0,
      matchQualityLabel: 'Needs Improvement',
      matchedSkills: [],
      missingSkills: [],
      missingKeywords: [],
      optimizationAdvice: [
        `Tailor your resume to specifically mention the ${jobTitle} role`,
        'Add the required skills and technologies listed in the job description to your resume',
        'Quantify your achievements with metrics and numbers where possible',
      ],
      skillInventoryAnalysis: {
        matched: [],
        missing: [],
        wellCovered: false,
      },
    };
  }

  getMatchQualityLabel(score: number): string {
    if (score >= 80) return 'Excellent Fit';
    if (score >= 65) return 'Good Fit';
    if (score >= 50) return 'Average Fit';
    return 'Needs Improvement';
  }
}
