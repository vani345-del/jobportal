import {
    Injectable,
    Logger,
    NotFoundException,
    ForbiddenException,
    InternalServerErrorException,
    GatewayTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ResumeBuilderService } from './resume-builder.service';
import { TemplateRendererService } from './template-renderer.service';
import { OptimizeResumeDto } from '../dto/optimize-resume.dto';
import { Resume } from '../../profile/entities/resume.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import OpenAI from 'openai';

/**
 * AIOptimizerService
 * 
 * Orchestrates the AI resume optimization process by:
 * 1. Fetching source resume content
 * 2. Fetching template HTML
 * 3. Calling AI service for optimization
 * 4. Creating new resume with optimized content
 * 
 * Validates: Requirements 6.1
 */
@Injectable()
export class AIOptimizerService {
    private readonly logger = new Logger(AIOptimizerService.name);
    private readonly openai: OpenAI;
    private readonly model: string;
    private readonly templateCache: Map<number, { html: string, cachedAt: number }> = new Map();
    private readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache TTL

    constructor(
        private readonly resumeBuilderService: ResumeBuilderService,
        private readonly templateRendererService: TemplateRendererService,
        private readonly configService: ConfigService,
        @InjectRepository(ResumeTemplate)
        private readonly templateRepository: Repository<ResumeTemplate>,
        @InjectRepository(Resume)
        private readonly resumeRepository: Repository<Resume>,
    ) {
        const apiKey = this.configService.get('OPENAI_API_KEY');
        const baseURL = this.configService.get('OPENAI_BASE_URL');
        this.model = this.configService.get('OPENAI_MODEL') || 'gpt-4';

        this.openai = new OpenAI({
            apiKey,
            baseURL: baseURL || undefined,
        });

        this.logger.log(`AI Optimizer Service configured with model: ${this.model}`);
    }

    async findExistingOptimizedResumeForJob(userId: number, jobId: number): Promise<Resume | null> {
        return this.resumeRepository.findOne({
            where: {
                user_id: userId,
                job_id: jobId,
                status: In(['saved', 'completed']),
                is_version: false,
                is_manual: false,
            },
            order: { updated_on: 'DESC' },
        });
    }

    /**
     * Optimize a resume for a specific job using AI
     * 
     * @param userId - The authenticated user's ID
     * @param dto - Optimization request containing resume_id, template_id, job_title, job_description
     * @returns Promise<Resume> - The newly created optimized resume
     * 
     * Validates: Requirements 6.1
     */
    async optimizeResume(
        userId: number,
        dto: OptimizeResumeDto,
        actedByAgentId?: number | null,
    ): Promise<{ resume: Resume; reusedExisting: boolean }> {
        this.logger.log(`Starting resume optimization for user ${userId}`);
        this.logger.log(`Resume ID: ${dto.resume_id}, Template ID: ${dto.template_id}`);

        // Step 1: Fetch source resume content
        // Validates: Requirements 6.2, 3.4
        const sourceResume = await this.fetchSourceResume(userId, dto.resume_id);
        this.logger.log(`Source resume ${sourceResume.id}: headline="${sourceResume.headline}", file_name="${sourceResume.file_name}", is_manual=${sourceResume.is_manual}`);

        // Step 2: Fetch template HTML
        // Validates: Requirements 6.3
        const templateHtml = await this.fetchTemplateHtml(dto.template_id);
        this.logger.log(`Successfully fetched template HTML for template ${dto.template_id}`);

        // Step 3: Call AI service for optimization
        // Validates: Requirements 6.4, 6.5, 6.6, 6.7, 6.8, 6.9
        const sourceUser = sourceResume.user;

        // Sanitize text fields to prevent JSON serialization issues
        const sanitizeText = (text: string | null | undefined): string => {
            if (!text) return '';
            // Remove null bytes and other control characters that break JSON
            return text.replace(/\0/g, '').replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
        };

        const optimizedContent = await this.callAIService({
            resumeContent: {
                personal_info: {
                    first_name: sanitizeText(sourceResume.first_name || sourceUser?.first_name),
                    last_name: sanitizeText(sourceResume.last_name || sourceUser?.last_name),
                    email: sanitizeText(sourceResume.email || sourceUser?.email),
                    phone: sanitizeText(sourceResume.mobile_no || sourceUser?.contact_number),
                    location: sanitizeText(sourceResume.city || [sourceUser?.city, sourceUser?.state, sourceUser?.country].filter(Boolean).join(', ')),
                    linkedin_url: sanitizeText(sourceResume.linkedin_url || sourceUser?.linkedin_url),
                    website_url: sanitizeText(sourceResume.website_url || sourceUser?.website_url),
                },
                headline: sanitizeText(sourceResume.headline),
                about: sanitizeText(sourceResume.about),
                // When the resume was uploaded as a file, parsed_text contains the
                // full extracted resume text. Pass it to the AI so it can
                // reconstruct structured sections (experience, education, etc.).
                parsed_text: sanitizeText(sourceResume.parsed_text),
                experiences: (sourceResume.experiences || []).map(exp => ({
                    ...exp,
                    company_name: sanitizeText(exp.company_name),
                    description: sanitizeText(exp.description),
                })),
                educations: (sourceResume.educations || []).map(edu => ({
                    ...edu,
                    school_name: sanitizeText(edu.school_name),
                    degree: sanitizeText(edu.degree),
                    description: sanitizeText(edu.description),
                })),
                skills: (sourceResume.profile_skills?.map(s => sanitizeText(s.skill?.name || '')) || []).filter(Boolean),
                projects: (sourceResume.projects || []).map(proj => ({
                    ...proj,
                    title: sanitizeText(proj.title),
                    description: sanitizeText(proj.description),
                    project_url: sanitizeText(proj.project_url),
                })),
                certifications: (sourceResume.certifications || []).map(cert => ({
                    ...cert,
                    name: sanitizeText(cert.name),
                    issuer: sanitizeText(cert.issuer),
                    credential_id: sanitizeText(cert.credential_id),
                    credential_url: sanitizeText(cert.credential_url),
                })),
                publications: (sourceResume.publications || []).map(pub => ({
                    ...pub,
                    title: sanitizeText(pub.title),
                    journal: sanitizeText(pub.journal),
                    url: sanitizeText(pub.url),
                    abstract: sanitizeText(pub.abstract),
                })),
            },
            jobTitle: sanitizeText(dto.job_title),
            jobDescription: sanitizeText(dto.job_description),
            templateHtml: sanitizeText(templateHtml),
        });
        this.logger.log(`Successfully optimized resume content for user ${userId}`);

        // Step 4: Create new resume with optimized content
        // Validates: Requirements 9.2, 9.4
        const newResume = await this.createOptimizedResume(
            userId,
            dto.template_id,
            dto.job_id,
            optimizedContent,
            sourceResume,
            dto.job_title,
            actedByAgentId,
        );

        this.logger.log(`Successfully created optimized resume ${newResume.id} for user ${userId}`);

        // If the source was the default resume, make the new one default too
        if (sourceResume.is_manual && sourceResume.id !== newResume.id && sourceResume.is_default) {
            try {
                newResume.is_default = true;
                await this.resumeRepository.save(newResume);
            } catch (err) {
                this.logger.warn(`Failed to set default on optimized resume: ${err.message}`);
            }
        }

        return { resume: newResume, reusedExisting: false };
    }

    /**
     * Fetch source resume content and validate ownership
     * 
     * @param userId - The authenticated user's ID
     * @param resumeId - The resume ID to fetch
     * @returns Promise<Resume> - The source resume with all relations
     * @throws NotFoundException - If resume doesn't exist
     * @throws ForbiddenException - If resume doesn't belong to user
     * 
     * Validates: Requirements 6.2, 3.4
     */
    private async fetchSourceResume(userId: number, resumeId: number): Promise<Resume> {
        this.logger.log(`Fetching source resume ${resumeId} for user ${userId}`);

        // Use ResumeBuilderService.getResumeById which includes authorization check
        // This method validates that the resume belongs to the user
        const sourceResume = await this.resumeBuilderService.getResumeById(userId, resumeId);

        // Validate that resume has content to optimize
        if (!sourceResume) {
            this.logger.error(`Resume ${resumeId} not found`);
            throw new NotFoundException('Resume not found');
        }

        this.logger.log(`Successfully fetched resume ${resumeId} with ${sourceResume.experiences?.length || 0} experiences, ${sourceResume.educations?.length || 0} educations`);

        return sourceResume;
    }

    /**
     * Fetch template HTML with caching for performance
     * 
     * @param templateId - The template ID to fetch
     * @returns Promise<string> - The template HTML code
     * @throws NotFoundException - If template doesn't exist
     * 
     * Validates: Requirements 6.3
     */
    private async fetchTemplateHtml(templateId: number): Promise<string> {
        this.logger.log(`Fetching template HTML for template ${templateId}`);

        // Check cache first
        const cached = this.templateCache.get(templateId);
        const now = Date.now();

        if (cached && (now - cached.cachedAt) < this.CACHE_TTL_MS) {
            this.logger.log(`Using cached template HTML for template ${templateId}`);
            return cached.html;
        }

        // Fetch from database
        const template = await this.templateRepository.findOne({
            where: { id: templateId, templateTypeId: 1 }, // 1 = Resume templates
            select: ['id', 'htmlCode'],
        });

        if (!template) {
            this.logger.error(`Template ${templateId} not found`);
            throw new NotFoundException('Template not found');
        }

        // Cache the template HTML
        this.templateCache.set(templateId, {
            html: template.htmlCode,
            cachedAt: now,
        });

        this.logger.log(`Successfully fetched and cached template HTML for template ${templateId}`);

        return template.htmlCode;
    }

    /**
     * Call AI service to optimize resume content
     * 
     * Implements retry logic with exponential backoff:
     * - 3 retries maximum
     * - Exponential backoff: 2s, 4s, 8s
     * - 60s timeout per request
     * 
     * @param payload - AI optimization request payload
     * @returns Promise<OptimizedContent> - Optimized resume content
     * @throws GatewayTimeoutException - If AI service times out (Requirement 12.6)
     * @throws InternalServerErrorException - If AI service fails after all retries (Requirement 12.2)
     * 
     * Validates: Requirements 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 12.2, 12.6
     */
    private async callAIService(
        payload: AIOptimizationPayload,
        retryCount = 0,
    ): Promise<OptimizedContent> {
        const MAX_RETRIES = 3;
        const RETRY_DELAYS = [2000, 4000, 8000];

        try {
            this.logger.log(`Calling OpenAI for resume optimization (attempt ${retryCount + 1}/${MAX_RETRIES})`);

            const systemPrompt = `You are an expert ATS resume optimizer. Given a candidate's resume data (both structured fields and raw parsed text when available) and a target job description, optimize the resume content for ATS keyword matching while staying strictly truthful to the candidate's actual experience.

PARSING RULES (when extracting from parsed_text):
- Extract ONLY sections that exist in the parsed_text: Experience, Skills, Projects, Certifications, Education, Publications
- Do NOT generate or assume missing information
- Do NOT add experiences, projects, skills, or certifications that are not in the source data
- Maintain proper structured format for each section

OPTIMIZATION RULES (what you CAN do):
- Fix grammar mistakes and typos
- Improve sentence clarity and readability
- Convert informal text into professional resume bullet points
- Enhance wording using standard resume keywords from the job description
- Rephrase bullet points to emphasize skills that align with the target job
- Add quantified metrics where the original text implies them (e.g. "managed team" → "Managed a cross-functional team")

STRICT RESTRICTIONS (what you MUST NOT do):
- Do NOT add new experiences, projects, or skills that don't exist in the source resume
- Do NOT modify factual data (dates, numbers, company names, job titles, degree names)
- Do NOT hallucinate or fabricate missing details
- Do NOT invent achievements, metrics, or responsibilities not supported by the source data

Example improvement:
Before: "worked on ecommerce website using react and redux"
After: "Developed an e-commerce web application using React and Redux, improving application performance and state management"

Return ONLY valid JSON (no markdown, no code fences) with EXACTLY this structure and field names:
{
  "headline": "string – Use the TARGET JOB TITLE provided in the user prompt. MUST be 2-5 words maximum. NO pipes, commas, slashes. DO NOT use the candidate's current title.",
  "about": "string – 3-4 sentence professional summary. The FIRST SENTENCE must explicitly name the target job title (e.g., 'Experienced [Target Job Title] with...'). Incorporate the top 5 most important keywords from the job description. Based on the candidate's actual experience only.",
  "personal_info": {
    "first_name": "string",
    "last_name": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin_url": "string",
    "website_url": "string"
  },
  "experiences": [
    {
      "company": "string – exact company name from source",
      "role": "string – exact job title from source",
      "start_date": "YYYY-MM-DD",
      "end_date": "YYYY-MM-DD or empty string if current",
      "is_current": false,
      "description": "string – improved bullet points using • character, MINIMUM of 3 bullet points, one per line"
    }
  ],
  "educations": [
    {
      "institution": "string – exact school name from source",
      "degree": "string – exact degree from source",
      "field_of_study": "string – exact field from source",
      "start_date": "YYYY-MM-DD",
      "end_date": "YYYY-MM-DD",
      "description": "string – relevant coursework or achievements from source"
    }
  ],
  "skills": ["skill1", "skill2", "skill3"],
  "projects": [
    {
      "name": "string – exact project name from source",
      "description": "string – improved project description using • character, MINIMUM of 3 bullet points, one per line",
      "url": "string – project URL or empty string",
      "start_date": "YYYY-MM-DD or empty string",
      "end_date": "YYYY-MM-DD or empty string"
    }
  ],
  "certifications": [
    {
      "name": "string – exact certification name from source",
      "issuer": "string – exact issuing organization from source",
      "issue_date": "YYYY-MM-DD or empty string",
      "expiry_date": "YYYY-MM-DD or empty string",
      "credential_id": "string or empty string",
      "credential_url": "string – URL or empty string"
    }
  ],
  "publications": [
    {
      "title": "string – exact publication title from source",
      "publisher": "string – exact publisher from source",
      "publication_date": "YYYY-MM-DD or empty string",
      "url": "string – URL or empty string",
      "description": "string – brief summary"
    }
  ]
}

FIELD NAME RULES:
- Use EXACTLY the field names shown above. Do NOT rename fields.
- All dates MUST be in YYYY-MM-DD format. If only a year is known, use "YYYY-01-01". If unknown, use empty string "".

CONTENT RULES:
- For EVERY experience entry, REWRITE the description bullet points to be more professional and incorporate relevant keywords from the job description. Keep the exact same facts but improve the wording. You MUST generate a MINIMUM of 3 bullet points per role.
- For EVERY project entry, REWRITE the description bullet points to be more professional and incorporate relevant keywords from the job description. Keep the exact same facts but improve the wording. You MUST generate a MINIMUM of 3 bullet points per project.
- The top 5 most important keywords from the job description MUST appear at least once across all rewritten experience and project bullets combined.
- The 'about' field MUST start with a sentence that explicitly names the target job title (e.g. "Experienced Software Engineer with...").
- Reorder skills to prioritize those mentioned in the job description. Only include skills the candidate actually has.
- If structured sections are empty but resumeContent.parsed_text is provided, EXTRACT the candidate's real history from parsed_text. Do NOT invent anything not in the parsed_text.
- For experience and project descriptions, format strictly as bullet points starting with • character, one achievement per line.
- Return ONLY the JSON object, nothing else.`;

            const userPrompt = `## Target Job
Title: ${payload.jobTitle}
Description: ${payload.jobDescription}

## Candidate Resume
${JSON.stringify(payload.resumeContent, null, 2)}`;

            // Validate that the prompts are valid before sending to OpenAI
            try {
                JSON.stringify({ systemPrompt, userPrompt });
            } catch (jsonError) {
                this.logger.error('Failed to serialize prompts to JSON. Invalid characters detected.');
                throw new Error('Resume data contains invalid characters that cannot be processed. Please check your resume content.');
            }

            const apiParams: any = {
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
            };

            // Set token limits based on model
            if (this.model.includes('gpt-5-nano') || this.model.includes('o1') || this.model.includes('o3')) {
                apiParams.max_completion_tokens = 16000;
            } else {
                apiParams.temperature = 0.3;
                apiParams.max_tokens = 8000;
            }

            // Call OpenAI with a 90-second timeout
            const completion = await Promise.race([
                this.openai.chat.completions.create(apiParams),
                new Promise<never>((_, reject) =>
                    setTimeout(() => reject(new Error('AI generation timeout (90s)')), 90000),
                ),
            ]);

            let responseText = completion.choices[0]?.message?.content?.trim();
            if (!responseText) {
                throw new Error('AI returned empty response');
            }

            // Strip markdown code fences if present
            responseText = responseText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

            let optimizedContent: OptimizedContent;
            try {
                optimizedContent = JSON.parse(responseText);
            } catch {
                this.logger.error(`Failed to parse AI JSON response: ${responseText.substring(0, 200)}`);
                throw new Error('AI returned invalid JSON');
            }

            // Validate required fields
            const requiredFields = ['headline', 'about', 'personal_info', 'experiences', 'educations', 'skills', 'projects', 'certifications', 'publications'];
            for (const field of requiredFields) {
                if ((optimizedContent as any)[field] === undefined) {
                    throw new Error(`AI response missing required field: ${field}`);
                }
            }

            // Sanitize headline: take only the first segment before |, /, comma, or newline
            // and truncate to 60 characters to ensure it stays a short job title.
            // If AI didn't use the job title, use the provided job title as fallback
            if (optimizedContent.headline) {
                optimizedContent.headline = optimizedContent.headline
                    .split(/[|,\/\n]/)[0]
                    .trim()
                    .substring(0, 60);
            }

            // Fallback: If headline is empty or doesn't match job title, use the job title
            if (!optimizedContent.headline || optimizedContent.headline.length < 3) {
                optimizedContent.headline = payload.jobTitle.substring(0, 60);
                this.logger.warn(`AI returned invalid headline, using job title: ${payload.jobTitle}`);
            }

            return optimizedContent;
        } catch (error) {
            // Log detailed error information for debugging
            this.logger.error(`AI optimization failed (attempt ${retryCount + 1}/${MAX_RETRIES})`);
            this.logger.error(`Error message: ${error.message}`);
            this.logger.error(`Error status: ${error.status || 'N/A'}`);
            this.logger.error(`Error type: ${error.constructor.name}`);

            // Log the full error object for OpenAI API errors
            if (error.response) {
                this.logger.error(`OpenAI API error response: ${JSON.stringify(error.response)}`);
            }

            // Log the error stack for debugging
            if (error.stack) {
                this.logger.error(`Error stack: ${error.stack}`);
            }

            // Check if it's a JSON parsing error from OpenAI
            if (error.message?.includes('JSON body') || error.message?.includes('parse')) {
                this.logger.error('JSON serialization issue detected. Check for invalid characters in resume data.');
                throw new InternalServerErrorException('Resume data contains invalid characters. Please check your resume content and try again.');
            }

            // Check for OpenAI API key issues
            if (error.message?.includes('API key') || error.message?.includes('authentication') || error.status === 401) {
                this.logger.error('OpenAI API authentication failed. Check API key configuration.');
                throw new InternalServerErrorException('AI service configuration error. Please contact support.');
            }

            // Check for rate limiting
            if (error.message?.includes('rate') || error.status === 429) {
                this.logger.error('OpenAI API rate limit exceeded.');
                throw new InternalServerErrorException('AI service rate limit exceeded. Please try again in a few minutes.');
            }

            const isTimeout = error.message?.includes('timeout');
            const isRetryable = isTimeout || error.message?.includes('rate') || error.status >= 500;

            if (isTimeout && retryCount >= MAX_RETRIES - 1) {
                throw new GatewayTimeoutException('AI service timeout - please try again later');
            }

            if (isRetryable && retryCount < MAX_RETRIES - 1) {
                const delay = RETRY_DELAYS[retryCount];
                this.logger.log(`Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
                return this.callAIService(payload, retryCount + 1);
            }

            // Provide more specific error message
            const errorMessage = error.message || 'Unknown error occurred';
            throw new InternalServerErrorException(`AI service optimization failed: ${errorMessage}`);
        }
    }

    /**
     * Create a new resume record with optimized content
     * 
     * Creates a new resume with is_manual=false to mark it as AI-generated.
     * Uses the ResumeBuilderService to create the resume and then updates it
     * with all the optimized content (experiences, educations, skills, etc.)
     * 
     * @param userId - The authenticated user's ID
     * @param templateId - The selected template ID
     * @param optimizedContent - The AI-optimized resume content
     * @returns Promise<Resume> - The newly created resume with all content
     * 
     * Validates: Requirements 9.2, 9.4
     */
    private async createOptimizedResume(
        userId: number,
        templateId: number,
        jobId: number | undefined,
        optimizedContent: OptimizedContent,
        sourceResume?: Resume,
        jobTitle?: string,
        actedByAgentId?: number | null,
    ): Promise<Resume> {
        this.logger.log(`Creating new optimized resume for user ${userId} with template ${templateId}`);

        // Build a descriptive file name: firstname_jobtitle_Resume_company
        const firstName = (
            optimizedContent.personal_info?.first_name ||
            sourceResume?.first_name ||
            (sourceResume as any)?.user?.first_name ||
            'user'
        ).trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

        const jobTitleSegment = (jobTitle || optimizedContent.headline || 'position')
            .trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

        const companySegment = (
            (sourceResume?.experiences?.[0]?.company_name) ||
            'company'
        ).trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

        const generatedFileName = `${firstName || 'user'}_${jobTitleSegment || 'position'}_Resume_${companySegment}`;

        // Step 1: Create the base resume record with is_manual=false
        // We use the repository directly to set is_manual=false
        // since the ResumeBuilderService.createResume sets is_manual=true by default
        const resume = this.resumeRepository.create({
            user_id: userId,
            headline: optimizedContent.headline || '',
            about: optimizedContent.about || '',
            template_id: templateId, // Store template_id (Requirement 9.3)
            job_id: jobId || null,
            is_default: false,
            is_manual: false, // Mark as AI-generated (Requirement 9.4)
            version: 1,
            completeness_percent: 0,
            status: 'completed',
            acted_by_agent_id: actedByAgentId ?? null,
            file_name: generatedFileName,
            pdf_path: null, // AI-generated resumes don't have a pre-existing PDF
            parsed_text: null, // AI-generated resumes don't need source parsed text
                resume_origin: 'ai_generated',
            } as any);

        const savedResume = await this.resumeRepository.save(resume);
        const savedResumeEntity = Array.isArray(savedResume) ? savedResume[0] : savedResume;
        this.logger.log(`Created base resume ${savedResumeEntity.id} with is_manual=false`);

        // Step 2: Normalize AI response fields to match backend DTO format
        // The AI may occasionally use variant field names; this remapping ensures correctness.
        const normalizedExperiences = (optimizedContent.experiences || []).map((exp: any) => ({
            company: exp.company || exp.company_name || '',
            role: exp.role || exp.job_title || exp.title || '',
            start_date: exp.start_date || '',
            end_date: exp.end_date || '',
            is_current: exp.is_current || false,
            description: exp.description || '',
        }));

        const normalizedEducations = (optimizedContent.educations || []).map((edu: any) => ({
            institution: edu.institution || edu.school_name || edu.school || '',
            degree: edu.degree || '',
            field_of_study: edu.field_of_study || edu.major || edu.field || '',
            start_date: edu.start_date || (edu.start_year ? `${edu.start_year}-01-01` : ''),
            end_date: edu.end_date || (edu.end_year ? `${edu.end_year}-01-01` : ''),
            description: edu.description || '',
        }));

        const normalizedProjects = (optimizedContent.projects || []).map((proj: any) => ({
            name: proj.name || proj.project_name || proj.title || '',
            description: proj.description || '',
            url: proj.url || proj.project_url || '',
            start_date: proj.start_date || '',
            end_date: proj.end_date || '',
        }));

        const normalizedCertifications = (optimizedContent.certifications || []).map((cert: any) => ({
            name: cert.name || '',
            issuer: cert.issuer || cert.issuing_organization || '',
            issue_date: cert.issue_date || (cert.year ? `${cert.year}-01-01` : ''),
            expiry_date: cert.expiry_date || '',
            credential_id: cert.credential_id || '',
            credential_url: cert.credential_url || '',
        }));

        const normalizedPublications = (optimizedContent.publications || []).map((pub: any) => ({
            title: pub.title || '',
            publisher: pub.publisher || pub.journal || '',
            publication_date: pub.publication_date || '',
            url: pub.url || '',
            description: pub.description || pub.abstract || '',
        }));

        const normalizedSkills = (optimizedContent.skills || []).map((skill: any) =>
            typeof skill === 'string' ? { name: skill, category: null, rating: null } : { name: skill.name || '', category: skill.category || null, rating: skill.rating || null }
        );

        // Use the updateResume method to add experiences, educations, skills, projects, certifications
        const updateDto = {
            headline: optimizedContent.headline,
            about: optimizedContent.about,
            personal_info: optimizedContent.personal_info ? {
                first_name: optimizedContent.personal_info.first_name,
                last_name: optimizedContent.personal_info.last_name,
                email: optimizedContent.personal_info.email,
                phone: optimizedContent.personal_info.phone,
                linkedin: optimizedContent.personal_info.linkedin_url,
                github: undefined,
                website: optimizedContent.personal_info.website_url,
                address: optimizedContent.personal_info.location,
            } : undefined,
            experiences: normalizedExperiences,
            educations: normalizedEducations,
            skills: normalizedSkills,
            projects: normalizedProjects,
            certifications: normalizedCertifications,
            publications: normalizedPublications,
            template_id: templateId,
        };

        // Update the resume with all content
        const updatedResume = await this.resumeBuilderService.updateResume(
            userId,
            savedResumeEntity.id,
            updateDto,
        );

        // Ensure AI-generated resumes don't carry over source pdf_path or parsed_text
        if (updatedResume.pdf_path || updatedResume.parsed_text) {
            await this.resumeRepository
                .createQueryBuilder()
                .update()
                .set({ pdf_path: () => 'NULL', parsed_text: () => 'NULL' })
                .where('id = :id', { id: updatedResume.id })
                .execute();
        }

        this.logger.log(`Updated resume ${updatedResume.id} with optimized content. Completeness: ${updatedResume.completeness_percent}%`);

        return updatedResume;
    }
}

/**
 * AI Optimization Payload Interface
 * 
 * Validates: Requirements 6.4
 */
interface AIOptimizationPayload {
    resumeContent: {
        personal_info: {
            first_name: string;
            last_name: string;
            email: string;
            phone: string;
            location?: string;
            linkedin_url?: string;
            website_url?: string;
        };
        headline: string;
        about: string;
        // Raw text extracted from an uploaded resume file (if available).
        // Used by the AI to reconstruct structured sections when the
        // experiences/educations arrays are empty.
        parsed_text: string;
        experiences: any[];
        educations: any[];
        skills: string[];
        projects: any[];
        certifications: any[];
        publications: any[];
    };
    jobTitle: string;
    jobDescription: string;
    templateHtml: string;
}

/**
 * Optimized Content Interface
 * 
 * Validates: Requirements 6.10
 */
interface OptimizedContent {
    headline: string;
    about: string;
    personal_info: {
        first_name: string;
        last_name: string;
        email: string;
        phone: string;
        location?: string;
        linkedin_url?: string;
        website_url?: string;
    };
    experiences: any[];
    educations: any[];
    skills: string[];
    projects: any[];
    certifications: any[];
    publications: any[];
}

