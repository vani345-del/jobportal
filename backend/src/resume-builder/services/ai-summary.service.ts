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
                        content: 'You are a professional resume writer specializing in creating compelling professional summaries. Return ONLY the improved summary text, no additional formatting or explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Set token limits based on model
            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                apiParams.max_completion_tokens = 4000;
            } else {
                apiParams.temperature = 0.7;
                apiParams.max_tokens = 500;
            }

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

        return `Improve this resume professional summary to make it more compelling, concise, and impactful. 

Current summary:
${summary}

Requirements:
- Keep it professional and achievement-focused
- Use strong action verbs and quantifiable achievements where possible
- Make it concise (3-5 sentences, 80-120 words)
- Highlight key skills and value proposition
- Maintain the original tone and career level
- Remove any clichés or generic phrases
- Make it ATS-friendly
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
                        content: 'You are a top-tier professional resume writer specializing in creating compelling bullet points for work experience. Return ONLY the improved bullet points, no additional formatting or explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            // Set token limits based on model
            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                // To avoid TS errors with older openai package, cast to any
                (apiParams as any).max_completion_tokens = 4000;
            } else {
                apiParams.temperature = 0.7;
                apiParams.max_tokens = 600;
            }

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

        return `Improve this work experience description to make it more compelling, concise, and impactful for ATS software. 
${contextString}
Current description:
${description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list. 
- Use standard bullet characters: '• ' or '- ' at the beginning of each line.
- Do NOT include any introductory or concluding paragraphs. 
- Keep it professional and achievement-focused.
- Use strong action verbs (e.g., spearheaded, orchestrated) at the start of each bullet.
- Include quantifiable achievements and metrics where possible.
- Remove any clichés or generic phrases.
- Try to output 3 to 6 distinct, well-crafted bullet points.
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
                        content: 'You are a top-tier professional resume writer specializing in creating compelling bullet points for project descriptions. Return ONLY the improved bullet points, no additional formatting or explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                (apiParams as any).max_completion_tokens = 4000;
            } else {
                apiParams.temperature = 0.7;
                apiParams.max_tokens = 600;
            }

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
- MUST format the output EXCLUSIVELY as a bulleted list.
- Use standard bullet characters: '• ' or '- ' at the beginning of each line.
- Do NOT include any introductory or concluding paragraphs.
- Highlight the technologies used, your role, and the impact.
- Use strong action verbs at the start of each bullet.
- Include quantifiable results and metrics where possible.
- Try to output 3 to 5 distinct, well-crafted bullet points.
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
                        content: 'You are a professional resume writer specializing in creating compelling education section descriptions. Return ONLY the improved text, no additional formatting or explanations.',
                    },
                    {
                        role: 'user',
                        content: prompt,
                    },
                ],
            };

            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                (apiParams as any).max_completion_tokens = 4000;
            } else {
                apiParams.temperature = 0.7;
                apiParams.max_tokens = 400;
            }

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

        return `Improve this education description to make it more compelling and impactful for a resume.
${contextString}
Current description:
${description}

Requirements:
- MUST format the output EXCLUSIVELY as a bulleted list.
- Use standard bullet characters: '• ' or '- ' at the beginning of each line.
- Do NOT include any introductory or concluding paragraphs.
- Highlight academic achievements, honors, relevant coursework, or activities.
- Use strong, professional language.
- Try to output 2 to 4 distinct, well-crafted bullet points.
${instructionBlock}

Return ONLY the improved bullet points separated by newlines, nothing else.`;
    }
}
