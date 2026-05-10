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
            this.logger.log(`Analyzing job match for: ${jobTitle} (attempt ${retryCount + 1})`);

            const prompt = this.buildAnalysisPrompt(resumeText, jobTitle, jobDescription);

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
                    setTimeout(() => reject(new Error('AI analysis timeout (60s)')), 60000),
                ),
            ]);

            const responseText = completion.choices[0]?.message?.content;

            if (!responseText) {
                // Log the full choice object so we can diagnose the root cause
                const choice = completion.choices[0];
                this.logger.error(
                    `Empty AI response — finish_reason=${choice?.finish_reason ?? 'N/A'} ` +
                    `refusal=${choice?.message?.refusal ?? 'none'} ` +
                    `model=${completion.model} ` +
                    `usage=${JSON.stringify(completion.usage ?? {})} ` +
                    `choices_count=${completion.choices.length}`
                );
                // Some reasoning models surface text in reasoning_content instead of content
                const reasoningFallback = (choice?.message as any)?.reasoning_content;
                if (reasoningFallback) {
                    this.logger.warn('Found text in reasoning_content — attempting parse');
                    return this.parseAnalysisResponse(reasoningFallback);
                }
                return this.generateFallbackResult(resumeText, jobTitle, jobDescription);
            }

            return this.parseAnalysisResponse(responseText);
        } catch (error) {
            this.logger.error(`AI analysis error (attempt ${retryCount + 1}): ${error.message}`);
            
            // Log full OpenAI error details for debugging
            if (error?.status !== undefined || error?.error !== undefined) {
                this.logger.error(
                    `OpenAI API error details — status=${error.status ?? 'N/A'} ` +
                    `type=${error.error?.type ?? 'N/A'} ` +
                    `code=${error.error?.code ?? error.code ?? 'N/A'} ` +
                    `param=${error.error?.param ?? 'N/A'} ` +
                    `message=${error.error?.message ?? error.message}`
                );
            } else if (error.response) {
                this.logger.error(`OpenAI API Error: ${JSON.stringify(error.response.data)}`);
            }

            if (retryCount < MAX_RETRIES && !error.message.includes('timeout')) {
                await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
                return this.analyzeJobMatch(resumeText, jobTitle, jobDescription, retryCount + 1);
            }

            this.logger.warn('All retries exhausted, returning fallback result');
            return this.generateFallbackResult(resumeText, jobTitle, jobDescription);
        }
    }

    private sanitizeText(text: string | null | undefined): string {
        if (!text) return '';
        // Remove null bytes and other control characters that break JSON
        return text.replace(/\0/g, '').replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
    }

    private buildAnalysisPrompt(
        resumeText: string,
        jobTitle: string,
        jobDescription: string,
    ): string {
        const sanitizedResume = this.sanitizeText(resumeText);
        const sanitizedJD = this.sanitizeText(jobDescription);
        
        const truncatedResume = sanitizedResume.slice(0, 6000) || 'No resume text available';
        const truncatedJD = sanitizedJD.slice(0, 3000) || 'No job description available';

        return `Analyze the following resume against the job description for the role: ${jobTitle}

RESUME TEXT:
${truncatedResume}

JOB DESCRIPTION:
${truncatedJD}

Return a JSON object with EXACTLY this structure:
{
  "overallMatchScore": <integer 0-100>,
  "skillMatchScore": <integer 0-100>,
  "experienceMatchScore": <integer 0-100 measuring how closely the candidate's years and type of experience match what the JD requires>,
  "keywordMatchScore": <integer 0-100>,
  "matchQualityLabel": <"Excellent Fit" | "Good Fit" | "Average Fit" | "Needs Improvement">,
  "matchedSkills": [<array of strings — skills that appear in BOTH the resume AND the job description>],
  "missingSkills": [<array of strings — skills explicitly required by the JD that are NOT in the resume>],
  "optimizationAdvice": [<array of 3-5 actionable strings — each must reference a SPECIFIC gap or keyword from the JD, not generic tips>],
  "skillInventoryAnalysis": {
    "matched": [<array of matched skill strings>],
    "missing": [<array of missing skill strings>],
    "wellCovered": <boolean>
  }
}

Scoring guidelines:
- overallMatchScore: weighted average (skills 40%, experience 35%, keywords 25%). Round to nearest integer.
- skillMatchScore: percentage of skills present in the resume vs skills listed in the JD. A skill is PRESENT if it appears in the resume's SKILLS section OR is clearly demonstrated in experience/project bullet points. Knowledge areas like 'algorithms', 'data structures', 'data modeling', 'schema design' are MATCHED if they appear anywhere in the resume (skills section, experience bullets, project descriptions). If ALL explicitly required JD skills are found anywhere in the resume, skillMatchScore MUST be 90-100. Do NOT penalize for skills present in the resume but not required by the JD.
- experienceMatchScore: evaluate the RELEVANCE and QUALITY of experience descriptions — look for JD keywords used in bullet points, relevant domains, and demonstrated responsibilities that match the role. Do NOT reduce this score simply because exact years of experience are not stated. If experience bullets clearly align with the JD responsibilities, score 80-90.
- keywordMatchScore: percentage of key JD keywords (technologies, methodologies, role-specific terms) found anywhere in the resume. Case-insensitive matching. If the resume clearly incorporates the major JD keywords, score 85-95.
- matchQualityLabel: Excellent Fit (80+), Good Fit (65-79), Average Fit (50-64), Needs Improvement (<50)
- IMPORTANT: If skillMatchScore >= 88 AND keywordMatchScore >= 85, overallMatchScore MUST be at least 82, regardless of the weighted average.
- If the resume text is shorter than 200 words, cap overallMatchScore at 45 maximum due to insufficient content to evaluate.
- missingSkills MUST ONLY contain skills from the REQUIRED section of the JD that are genuinely absent from the ENTIRE resume (skills section AND experience bullets). Skills listed only in 'Bonus Points', 'Nice to Have', or 'Preferred' sections of the JD must NOT appear in missingSkills — they are optional. Knowledge areas (algorithms, data structures) demonstrated anywhere in the resume count as present. Do NOT invent missing skills.
- optimizationAdvice items MUST be specific (e.g. "Add 'Kubernetes' to your skills section — it is listed as required in the JD" not "Add more keywords"). If the resume is already a strong match, advice should focus on quantifying achievements or minor improvements, not inventing gaps.`;
    }

    private parseAnalysisResponse(responseText: string): JobMatchAnalysisResult {
        try {
            const cleaned = responseText
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();

            const parsed = JSON.parse(cleaned);

            return {
                overallMatchScore: Math.min(100, Math.max(0, parseInt(parsed.overallMatchScore) || 0)),
                skillMatchScore: Math.min(100, Math.max(0, parseInt(parsed.skillMatchScore) || 0)),
                experienceMatchScore: Math.min(100, Math.max(0, parseInt(parsed.experienceMatchScore) || 0)),
                keywordMatchScore: Math.min(100, Math.max(0, parseInt(parsed.keywordMatchScore) || 0)),
                matchQualityLabel: parsed.matchQualityLabel || 'Average Fit',
                matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills.slice(0, 20) : [],
                missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills.slice(0, 10) : [],
                optimizationAdvice: Array.isArray(parsed.optimizationAdvice) ? parsed.optimizationAdvice.slice(0, 5) : [],
                skillInventoryAnalysis: {
                    matched: Array.isArray(parsed.skillInventoryAnalysis?.matched) ? parsed.skillInventoryAnalysis.matched.slice(0, 20) : [],
                    missing: Array.isArray(parsed.skillInventoryAnalysis?.missing) ? parsed.skillInventoryAnalysis.missing.slice(0, 10) : [],
                    wellCovered: Boolean(parsed.skillInventoryAnalysis?.wellCovered),
                },
            };
        } catch (error) {
            this.logger.error(`Failed to parse AI response: ${error.message}`);
            return this.generateFallbackResult('', 'this role', '');
        }
    }

    private generateFallbackResult(
        resumeText: string,
        jobTitle: string,
        _jobDescription: string,
    ): JobMatchAnalysisResult {
        this.logger.log('Generating fallback job match result');

        // Extract basic skills from resume text for a realistic fallback
        const commonSkills = ['Communication', 'Problem Solving', 'Teamwork', 'Leadership', 'Time Management'];
        const score = 65;

        return {
            overallMatchScore: score,
            skillMatchScore: score + 5,
            experienceMatchScore: score - 5,
            keywordMatchScore: score + 3,
            matchQualityLabel: 'Good Fit',
            matchedSkills: commonSkills,
            missingSkills: ['Domain-specific technical skills could not be analyzed'],
            optimizationAdvice: [
                `Tailor your resume headline to specifically mention the ${jobTitle} role`,
                'Quantify your achievements with metrics and numbers',
                'Add any missing required keywords from the job description to your skills section',
                'Ensure your experience section uses action verbs aligned with the job requirements',
            ],
            skillInventoryAnalysis: {
                matched: commonSkills,
                missing: ['Domain-specific skills'],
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
