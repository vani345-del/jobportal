import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class AiSummaryService {
    private readonly logger = new Logger(AiSummaryService.name);
    private openai: OpenAI;
    private readonly model: string;

    constructor(private configService: ConfigService) {
        const apiKey = this.configService.get('OPENAI_API_KEY');
        const baseURL = this.configService.get('OPENAI_BASE_URL');
        this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

        this.openai = new OpenAI({
            apiKey,
            baseURL: baseURL || undefined,
        });

        this.logger.log(`AI Summary Service configured with model: ${this.model}`);
    }

    /**
     * Returns true for models that only support temperature=1 (the default)
     * and reject any other value:
     *   - Reasoning models: o1, o1-mini, o3, o3-mini, o4-mini, etc.
     *   - GPT-5 family: gpt-5, gpt-5-mini, gpt-5-nano, etc.
     */
    private isReasoningModel(): boolean {
        const modelLower = (this.model || '').toLowerCase();
        return /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');
    }

    /**
     * Improve a resume summary using AI
     */
    async improveSummary(summary: string, userInstruction?: string): Promise<string> {
        try {
            this.logger.log('Improving resume summary with AI');

            const prompt = this.buildPrompt(summary, userInstruction);

            // Build API parameters based on model capabilities
            const apiParams: any = {
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a senior resume writer and career coach. Your job is to improve a candidate\'s existing professional summary — not rewrite it from scratch. You must stay strictly truthful to the content provided. Do not add skills, job titles, companies, industries, or claims that are not present in the original text. Do not upgrade the candidate\'s seniority level beyond what the original implies. Return ONLY the improved summary text, no labels, no explanations, nothing else.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Reasoning models (o1, o3, o4-mini, etc.) only support temperature=1 (default)
            if (!this.isReasoningModel()) {
                apiParams.temperature = 0.5;
            }
            apiParams.max_completion_tokens = 500;

            this.logger.log(`API params: model=${this.model}, token_limit=${apiParams.max_completion_tokens || apiParams.max_tokens}`);

            // Call OpenAI API with timeout
            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (60s)')), 60000)
                ),
            ]);

            const responseText = completion.choices[0]?.message?.content?.trim();

            if (!responseText || responseText.length === 0) {
                this.logger.error('Empty response from AI');
                throw new Error('AI returned empty response');
            }

            this.logger.log('Successfully improved summary');
            return responseText;
        } catch (error) {
            this.logger.error(`AI summary improvement error: ${error.message}`);
            throw new Error('Failed to improve summary with AI');
        }
    }

    private buildPrompt(summary: string, userInstruction?: string): string {
        const instructionBlock = userInstruction && userInstruction.trim().length > 0
            ? `\nAdditional user instruction (must follow this):\n${userInstruction.trim()}\n`
            : '';

        return `Improve this resume professional summary to make it more compelling, concise, and ATS-friendly.

Current summary:
${summary}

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
${instructionBlock}
Return ONLY the improved summary text, nothing else.`;
    }

    /**
     * Improve a resume experience description into bullet points using AI
     */
    async improveExperience(description: string, role?: string, company?: string, userInstruction?: string): Promise<string> {
        try {
            this.logger.log('Improving resume experience with AI');

            const prompt = this.buildExperiencePrompt(description, role, company, userInstruction);

            // Build API parameters based on model capabilities
            const apiParams: any = {
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a top-tier professional resume writer specializing in work experience bullet points. Your job is to improve the wording of existing experience — never invent facts. Do NOT fabricate metrics, percentages, team sizes, or achievements that are not implied by the original text. If the original has no numbers, improve the language but leave out invented figures. Preserve the seniority level of the role. Return ONLY the improved bullet points, no introductions, no explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // To avoid TS errors with older openai package, cast to any
            // Reasoning models (o1, o3, o4-mini, etc.) only support temperature=1 (default)
            if (!this.isReasoningModel()) {
                apiParams.temperature = 0.4;
            }
            (apiParams as any).max_completion_tokens = 600;

            this.logger.log(`API params: model=${this.model}, token_limit=${apiParams.max_completion_tokens || apiParams.max_tokens}`);

            // Call OpenAI API with timeout
            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (60s)')), 60000)
                ),
            ]);

            const responseText = completion.choices[0]?.message?.content?.trim();

            if (!responseText || responseText.length === 0) {
                this.logger.error('Empty response from AI for experience');
                throw new Error('AI returned empty response');
            }

            this.logger.log('Successfully improved experience description');
            return responseText;
        } catch (error) {
            this.logger.error(`AI experience improvement error: ${error.message}`);
            throw new Error('Failed to improve experience with AI');
        }
    }

    private buildExperiencePrompt(description: string, role?: string, company?: string, userInstruction?: string): string {
        const context: string[] = [];
        if (role) context.push(`Role: ${role}`);
        if (company) context.push(`Company: ${company}`);
        const contextString = context.length > 0 ? `\nContext:\n${context.join('\n')}\n` : '';
        const instructionBlock = userInstruction && userInstruction.trim().length > 0
            ? `\nAdditional user instruction (must follow this):\n${userInstruction.trim()}\n`
            : '';

        return `Improve this work experience description to make it more compelling, concise, and ATS-optimized.
${contextString}
Current description:
${description}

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
${instructionBlock}
Return ONLY the improved bullet points separated by newlines, nothing else.`;
    }

    /**
     * Improve a project description into bullet points using AI
     */
    async improveProject(description: string, projectName?: string, userInstruction?: string): Promise<string> {
        try {
            this.logger.log('Improving project description with AI');

            const prompt = this.buildProjectPrompt(description, projectName, userInstruction);

            const apiParams: any = {
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a top-tier professional resume writer specializing in project descriptions for resumes. Your job is to improve the wording of existing project content — never invent facts. Do NOT add technologies, libraries, tools, or frameworks that are not mentioned in the original description. Do not fabricate metrics or outcomes not implied by the original. Return ONLY the improved bullet points, no introductions, no explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Reasoning models (o1, o3, o4-mini, etc.) only support temperature=1 (default)
            if (!this.isReasoningModel()) {
                apiParams.temperature = 0.4;
            }
            (apiParams as any).max_completion_tokens = 600;

            this.logger.log(`API params: model=${this.model}, token_limit=${apiParams.max_completion_tokens || apiParams.max_tokens}`);

            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (60s)')), 60000)
                ),
            ]);

            const responseText = completion.choices[0]?.message?.content?.trim();

            if (!responseText || responseText.length === 0) {
                this.logger.error('Empty response from AI for project');
                throw new Error('AI returned empty response');
            }

            this.logger.log('Successfully improved project description');
            return responseText;
        } catch (error) {
            this.logger.error(`AI project improvement error: ${error.message}`);
            throw new Error('Failed to improve project description with AI');
        }
    }

    private buildProjectPrompt(description: string, projectName?: string, userInstruction?: string): string {
        const context = projectName ? `\nProject Name: ${projectName}\n` : '';
        const instructionBlock = userInstruction && userInstruction.trim().length > 0
            ? `\nAdditional user instruction (must follow this):\n${userInstruction.trim()}\n`
            : '';

        return `Improve this project description to make it more compelling, concise, and impactful for a resume.
${context}
Current description:
${description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list
- Use standard bullet characters: '• ' at the beginning of each line
- Do NOT include any introductory or concluding paragraphs
- Do NOT add technologies, libraries, or tools that are not mentioned in the original description
- Do NOT fabricate outcomes, metrics, or user counts not present or clearly implied in the original
- Highlight the actual technologies mentioned, the candidate's role, and any impact described
- Use strong action verbs at the start of each bullet (e.g., Built, Designed, Integrated, Deployed)
- Try to output 3 to 5 distinct, well-crafted bullet points
${instructionBlock}
Return ONLY the improved bullet points separated by newlines, nothing else.`;
    }

    /**
     * Improve an education description using AI
     */
    async improveEducation(description: string, degree?: string, institution?: string, userInstruction?: string): Promise<string> {
        try {
            this.logger.log('Improving education description with AI');

            const prompt = this.buildEducationPrompt(description, degree, institution, userInstruction);

            const apiParams: any = {
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a professional resume writer specializing in education section descriptions. Your job is to improve the wording of existing education content — never invent facts. Do NOT add GPA, honors, awards, or coursework that are not mentioned in the original text. If the input description is empty or minimal, output a single concise plain-text line summarizing the degree and institution — do not fabricate content. Return ONLY the improved text, no labels, no explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Reasoning models (o1, o3, o4-mini, etc.) only support temperature=1 (default)
            if (!this.isReasoningModel()) {
                apiParams.temperature = 0.4;
            }
            (apiParams as any).max_completion_tokens = 400;

            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (60s)')), 60000)
                ),
            ]);

            const responseText = completion.choices[0]?.message?.content?.trim();

            if (!responseText || responseText.length === 0) {
                throw new Error('AI returned empty response');
            }

            this.logger.log('Successfully improved education description');
            return responseText;
        } catch (error) {
            this.logger.error(`AI education improvement error: ${error.message}`);
            throw new Error('Failed to improve education description with AI');
        }
    }

    private buildEducationPrompt(description: string, degree?: string, institution?: string, userInstruction?: string): string {
        const context: string[] = [];
        if (degree) context.push(`Degree: ${degree}`);
        if (institution) context.push(`Institution: ${institution}`);
        const contextString = context.length > 0 ? `\nContext:\n${context.join('\n')}\n` : '';
        const instructionBlock = userInstruction && userInstruction.trim().length > 0
            ? `\nAdditional user instruction (must follow this):\n${userInstruction.trim()}\n`
            : '';

        const isEmpty = !description || description.trim().length < 15;

        if (isEmpty) {
            const degreeStr = degree ? degree : 'Degree';
            const schoolStr = institution ? institution : 'Institution';
            return `The education description is empty or too short to improve. Output a single concise plain-text line in this format: "${degreeStr} — ${schoolStr}" with no bullet points, no extra text.`;
        }

        return `Improve this education description to make it more compelling and impactful for a resume.
${contextString}
Current description:
${description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list
- Use standard bullet characters: '• ' at the beginning of each line
- Do NOT include any introductory or concluding paragraphs
- Do NOT add GPA, honors, awards, or coursework not mentioned in the original
- Highlight academic achievements, relevant coursework, or activities that are actually mentioned
- Use strong, professional language
- Try to output 2 to 4 distinct, well-crafted bullet points
${instructionBlock}
Return ONLY the improved bullet points separated by newlines, nothing else.`;
    }
}
