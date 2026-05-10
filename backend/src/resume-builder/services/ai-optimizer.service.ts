import {
    Injectable,
    Logger,
    NotFoundException,
    ForbiddenException,
    InternalServerErrorException,
    GatewayTimeoutException,
    BadRequestException,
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
import { ResumeParserService } from '../../cover-letters/services/resume-parser.service';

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
        private readonly resumeParserService: ResumeParserService,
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
    ): Promise<{ resume: Resume; reusedExisting: boolean; templateSections: string[] }> {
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

        // Step 2.5: Detect which sections are supported by the template
        const templateSections = this.detectTemplateSections(templateHtml);
        this.logger.log(`Template ${dto.template_id} supports sections: ${templateSections.join(', ')}`);

        // Step 2.6: Detect which sections the USER actually has data for.
        // This is the source of truth for what the AI is allowed to optimize.
        // The template only controls visibility / ordering at render time; it must
        // never drop user-owned data or authorize invented data.
        const userSections = this.detectUserSections(sourceResume, sourceResume.parsed_text || '');
        this.logger.log(`User-owned sections detected: ${userSections.join(', ')}`);

        // Step 3: Call AI service for optimization
        // Validates: Requirements 6.4, 6.5, 6.6, 6.7, 6.8, 6.9
        const sourceUser = sourceResume.user;

        // Sanitize text fields to prevent JSON serialization issues
        const sanitizeText = (text: string | null | undefined): string => {
            if (!text) return '';
            // Remove null bytes and other control characters that break JSON
            return text.replace(/\0/g, '').replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
        };

        let parsedText = sanitizeText(sourceResume.parsed_text);
        const parsingFailed = Boolean(sourceResume.parsing_failed);

        if (sourceResume.is_manual && (!parsedText || parsingFailed) && sourceResume.pdf_path) {
            this.logger.warn(`Parsed text missing for resume ${sourceResume.id}. Attempting to re-parse from file URL.`);
            const parsedData = await this.resumeParserService.parseResumeFromUrl(
                sourceResume.pdf_path,
                sourceResume.file_name || undefined,
            );

            if (!parsedData.parsingFailed && parsedData.parsedText) {
                parsedText = sanitizeText(parsedData.parsedText);
                await this.resumeRepository.update(
                    { id: sourceResume.id },
                    { parsed_text: parsedText, parsing_failed: false }
                );
                this.logger.log(`Updated resume ${sourceResume.id} parsed_text after re-parse (length: ${parsedText.length}).`);
            } else {
                this.logger.warn(`Re-parse failed for resume ${sourceResume.id}: ${parsedData.errorMessage || 'unknown error'}`);
            }
        }

        this.logger.log(`Parsed text length for resume ${sourceResume.id}: ${parsedText.length} (parsing_failed=${parsingFailed})`);

        // Decide whether the uploaded resume has enough content to optimize.
        //
        // We deliberately do NOT block on "missing experiences/educations" alone:
        //  - A real candidate may legitimately have no formal work experience yet
        //    (e.g. fresher with only projects + skills + education) or no degree
        //    listed (bootcamp / self-taught), and the AI should still be able to
        //    optimize what they do have.
        //  - The previous guard punished those candidates with a generic
        //    "re-upload a clearer PDF" error even when the file parsed perfectly.
        //
        // The only case we truly cannot proceed with is an uploaded file from
        // which we extracted essentially no text AND for which we have zero
        // structured fallback data \u2014 typically a scanned / image-only PDF that
        // has no selectable text layer.
        const hasParsedText = parsedText.trim().length >= 50;
        const hasAnyStructuredData =
            (sourceResume.experiences?.length || 0) > 0 ||
            (sourceResume.educations?.length || 0) > 0 ||
            (sourceResume.profile_skills?.length || 0) > 0 ||
            (sourceResume.projects?.length || 0) > 0 ||
            (sourceResume.certifications?.length || 0) > 0 ||
            (sourceResume.publications?.length || 0) > 0;

        if (sourceResume.is_manual && !hasParsedText && !hasAnyStructuredData) {
            this.logger.warn(
                `Resume ${sourceResume.id} has no usable content: parsed_text length=${parsedText.length}, parsing_failed=${parsingFailed}, no structured data found.`,
            );
            // Use a stable, machine-detectable code prefix so the frontend can
            // recognise this specific error and offer the right call-to-action
            // (re-upload), independent of any future copy edits.
            throw new BadRequestException({
                code: 'RESUME_TEXT_UNREADABLE',
                message:
                    "We couldn't read any text from your uploaded resume. " +
                    'This usually happens with scanned or image-only PDFs that have no selectable text layer. ' +
                    'Please upload a PDF or DOCX where the text can be selected and copied, or build a resume in the editor before optimizing.',
            });
        }

        if (sourceResume.is_manual && !hasParsedText) {
            this.logger.warn(
                `Resume ${sourceResume.id} has minimal parsed_text (length=${parsedText.length}) but structured data is present. Proceeding with structured data only.`,
            );
        }

        let optimizedContent = await this.callAIService({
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
                parsed_text: parsedText,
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
            templateSections: templateSections, // Informational only (ordering metadata for the prompt)
            userSections: userSections,         // Source of truth for what the AI may output
        });

        const needsExperience = userSections.includes('experiences');
        const needsEducation = userSections.includes('educations');
        const hasExperience = (optimizedContent.experiences || []).length > 0;
        const hasEducation = (optimizedContent.educations || []).length > 0;

        if (hasParsedText && ((needsExperience && !hasExperience) || (needsEducation && !hasEducation))) {
            this.logger.warn('AI optimizer returned empty experiences/educations with parsed_text present. Retrying with forced extraction.');
            optimizedContent = await this.callAIService({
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
                    parsed_text: parsedText,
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
                templateSections: templateSections,
                userSections: userSections,
            }, 0, true);
        }
        this.logger.log(`Successfully optimized resume content for user ${userId}`);
        this.logger.log(`Optimized content about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`);

        // Step 3.5: Compute the merged section order the optimized resume must
        // render with. This includes:
        //   - every template-native section (in template order), and
        //   - every user-owned section the template does NOT natively render
        //     (e.g. user has Projects but the template has none) appended at
        //     the end, EXCEPT summary which stays template-gated.
        const effectiveSectionOrder = this.computeOptimizedSectionOrder(
            templateSections,
            userSections,
        );
        this.logger.log(
            `Effective section order for optimized resume (template + user extras): ${effectiveSectionOrder.join(' → ')}`,
        );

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
            effectiveSectionOrder,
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

        // Return the merged effective section order under the existing
        // `templateSections` field name so the frontend (jobOptimizerSlice +
        // JobOptimizerSuccess) keeps working unchanged. The name is preserved
        // for backwards compatibility; semantics are now "the section order
        // the optimized resume should render with".
        return { resume: newResume, reusedExisting: false, templateSections: effectiveSectionOrder };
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
     * Compute the effective section order for a job-optimized resume.
     *
     * Rules (matches the product spec for the job-optimizer flow):
     *   - Use the template's section ordering as the base.
     *   - The `summary` section is template-gated: it is only included when the
     *     selected template natively supports a summary placeholder. If the
     *     template has no summary, the optimized output omits it (the user's
     *     summary data is still stored in the resume and can be re-enabled
     *     manually from the editor's "Add optional sections" panel).
     *   - Every OTHER user-owned section (experiences, projects, certifications,
     *     publications, etc.) that the template does not natively render is
     *     APPENDED after the template's sections so the optimized output still
     *     surfaces all of the candidate's content.
     *   - Education and skills are conventional template-native sections; they
     *     stay in the template-defined slot and are never duplicated.
     *
     * The returned list is what we both persist to `resume.section_order` and
     * return to the frontend (the success page uses it as the download section
     * order, so PDF/DOCX render every user-owned section in the right place).
     */
    private computeOptimizedSectionOrder(
        templateSections: string[],
        userSections: string[],
    ): string[] {
        const order: string[] = [];

        // 1. Keep template-native sections in their declared order. Summary is
        //    naturally template-gated because it is only present in this list
        //    when the template HTML defines a summary placeholder/data-section.
        for (const s of templateSections) {
            if (!order.includes(s)) order.push(s);
        }

        // 2. Append user-owned sections the template did not declare, except
        //    `summary` (always template-gated) and personal_info (handled
        //    separately as the page header).
        for (const s of userSections) {
            if (s === 'summary') continue;
            if (!order.includes(s)) order.push(s);
        }

        return order;
    }

    /**
     * Detect which sections are supported by a template and their order
     * 
     * @param templateHtml - The template HTML code
     * @returns Array of section names in the order they appear in the template
     */
    private detectTemplateSections(templateHtml: string): string[] {
        // Define all possible section patterns to look for
        const sectionPatterns = [
            { name: 'summary', patterns: [/\{\{summary\}\}/i, /data-section=["']summary["']/i] },
            { name: 'educations', patterns: [/\{\{educations?\}\}/i, /data-section=["']educations?["']/i] },
            { name: 'skills', patterns: [/\{\{skills?\}\}/i, /data-section=["']skills?["']/i] },
            { name: 'experiences', patterns: [/\{\{experiences?\}\}/i, /data-section=["']experiences?["']/i] },
            { name: 'projects', patterns: [/\{\{projects?\}\}/i, /data-section=["']projects?["']/i] },
            { name: 'certifications', patterns: [/\{\{certifications?\}\}/i, /data-section=["']certifications?["']/i] },
            { name: 'publications', patterns: [/\{\{publications?\}\}/i, /data-section=["']publications?["']/i] },
        ];

        // Find the position of each section in the template HTML
        const sectionPositions: Array<{ name: string; position: number }> = [];

        for (const section of sectionPatterns) {
            for (const pattern of section.patterns) {
                const match = templateHtml.match(pattern);
                if (match && match.index !== undefined) {
                    sectionPositions.push({
                        name: section.name,
                        position: match.index
                    });
                    break; // Found this section, move to next
                }
            }
        }

        // Sort sections by their position in the template HTML (maintains template order)
        sectionPositions.sort((a, b) => a.position - b.position);

        // Extract section names in template order
        const orderedSections = sectionPositions.map(s => s.name);

        this.logger.log(`Template sections detected in order: ${orderedSections.join(' â†’ ')}`);

        return orderedSections;
    }

    /**
     * Detect which sections the user actually has data for.
     *
     * A section is considered "user-owned" when either:
     *   - the corresponding structured array on the source resume is non-empty, OR
     *   - the parsed_text contains a signal (heading/keyword) for that section.
     *
     * Summary is always user-owned because the renderer decides whether to
     * display it and we want the optimized resume row to always carry an
     * AI-generated professional summary that any future template may surface.
     *
     * This list gates what the AI is allowed to output and what the sanitizer
     * zeroes out, replacing the previous template-based gate that dropped
     * user data the selected template did not happen to support.
     */
    private detectUserSections(sourceResume: Resume, parsedText: string): string[] {
        const text = (parsedText || '').toLowerCase();
        const has = (...patterns: RegExp[]) => patterns.some(p => p.test(text));

        const hasExperiences =
            (sourceResume.experiences?.length || 0) > 0 ||
            has(/\b(experience|work history|employment|professional experience)\b/);
        const hasEducations =
            (sourceResume.educations?.length || 0) > 0 ||
            has(/\b(education|degree|university|college|school|b\.?tech|m\.?tech|bachelor|master|ph\.?d)\b/);
        const hasSkills =
            (sourceResume.profile_skills?.length || 0) > 0 ||
            has(/\b(skills?|technical skills|tech stack|technologies)\b/);
        const hasProjects =
            (sourceResume.projects?.length || 0) > 0 ||
            has(/\b(projects?|personal project|side project)\b/);
        const hasCertifications =
            (sourceResume.certifications?.length || 0) > 0 ||
            has(/\b(certifications?|certified|license|licence)\b/);
        const hasPublications =
            (sourceResume.publications?.length || 0) > 0 ||
            has(/\b(publications?|published|journal|paper|conference)\b/);

        const sections: string[] = ['summary']; // always user-owned
        if (hasSkills) sections.push('skills');
        if (hasExperiences) sections.push('experiences');
        if (hasEducations) sections.push('educations');
        if (hasProjects) sections.push('projects');
        if (hasCertifications) sections.push('certifications');
        if (hasPublications) sections.push('publications');

        return sections;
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
        forceExtraction = false,
    ): Promise<OptimizedContent> {
        const MAX_RETRIES = 3;
        const RETRY_DELAYS = [2000, 4000, 8000];

        try {
            this.logger.log(`Calling OpenAI for resume optimization (attempt ${retryCount + 1}/${MAX_RETRIES})`);

            const systemPrompt = `You are an expert ATS resume optimizer and professional resume writer. Given a candidate's resume data (both structured fields and raw parsed text when available), a target job description, and the selected resume template's supported sections, you will:

1. EXTRACT the top 10-15 most important keywords from the job description
2. OPTIMIZE the resume content for ATS keyword matching while staying strictly truthful
3. FORMAT all experience and project descriptions as professional bullet points with • (U+2022) character
4. START each bullet point with a strong action verb
5. PRESERVE all quantifiable achievements and metrics from the source resume
6. STRATEGICALLY POSITION the content to address potential concerns
7. DETECT the company type (startup vs enterprise) and adjust tone accordingly
8. PRESERVE THE USER'S REAL DATA - Only optimize sections the candidate actually has; NEVER invent missing sections

CRITICAL USER-DATA COMPLIANCE: You MUST only return optimized content for sections the candidate genuinely has data for. Template structure is informational only — it does NOT authorize you to generate new sections the candidate does not have.

Sections the candidate actually has data for (USER-OWNED): ${payload.userSections.join(', ')}
Template preferred display order (informational only, for ordering metadata): ${payload.templateSections.join(' → ')}

SECTION RULES (read carefully):
1. Optimize ONLY the sections listed in USER-OWNED above. For every other section, return an empty array / empty string.
2. NEVER invent experiences, projects, certifications, publications, educations, or skills the candidate does not have. The template wanting a section is NOT permission to fabricate one.
3. Return every user-owned section in your JSON even if the template does not display it — downstream storage needs all user data preserved so future template switches work.
4. The template's section order is informational only; you do not need to reorder your JSON output to match it.

CRITICAL EXCEPTION - SUMMARY / ABOUT FIELD: You MUST ALWAYS generate summary content in the "about" field when job role and job description are provided. The summary is always considered user-owned content and must be populated regardless of whether the template currently displays a summary section.

Your output must be professional, ATS-friendly, and truthful to the candidate's actual experience.

${forceExtraction ? 'FAILURE RECOVERY: Your previous output omitted experiences/educations despite parsed_text being present. You MUST extract and populate those sections from parsed_text. Returning empty experiences/educations will be rejected.' : ''}

ATS QUALITY REQUIREMENTS (ALIGN WITH OUR ATS SCORING):
- Contact info must be clean and consistent (no extra spaces inside URLs, no inconsistent punctuation)
- ZERO TOLERANCE BUZZWORDS -- These words are STRICTLY BANNED everywhere in the resume:
  passionate, impactful, results-driven, committed, strong foundation, hardworking, team player, self-starter, dynamic, motivated, dedicated, leverage, synergy, innovative, proactive, detail-oriented, go-getter, enthusiastic, eager
  'committed to' → use 'focused on'; 'strong foundation' → use 'solid expertise in'
  Each detected buzzword DIRECTLY REDUCES the ATS score. Use SPECIFIC, MEASURABLE language instead.
  Examples: Replace 'passionate about X' with 'experienced in X'; Replace 'impactful' with 'effective'; Replace 'leverage' with 'utilize'
- ZERO TOLERANCE PERSONAL PRONOUNS -- Do NOT use I, me, my, we, our, us ANYWHERE in the resume:
  BAD: 'I developed an API' -- GOOD: 'Developed an API'
  BAD: 'I led a team' -- GOOD: 'Led cross-functional team of N engineers'
  BAD: 'My experience includes' -- GOOD: 'Background includes'
  Any personal pronoun reduces the ATS readability score.
- BULLET LENGTH RULE -- Each bullet MUST be 20 words or fewer. Split longer bullets into 2 separate shorter bullets.
  BAD: 'Developed scalable microservices using Node.js and Docker on AWS while collaborating with teams to deliver features and ensure 99.9% uptime.' (too long)
  GOOD: 'Architected scalable microservices using Node.js, Docker, and AWS, achieving 99.9% uptime.'
  GOOD: 'Collaborated with cross-functional teams to deliver features on schedule.'
  Long bullets directly reduce the readability score.
- Keep formatting ATS-friendly: no tables; use bullet points only; keep lines short
- Summary must be concise (3-4 sentences) and not a long paragraph

KEYWORD EXTRACTION (CRITICAL - DO THIS FIRST):
Before optimizing the resume, analyze the job description and extract keywords:

1. IDENTIFY the top 10-15 most important keywords from the job description
2. PRIORITIZE in this order:
   - Required technical skills (programming languages, frameworks, tools)
   - Required qualifications (certifications, degrees, years of experience)
   - Domain-specific terms (industry jargon, methodologies, processes)
   - Soft skills explicitly mentioned (leadership, communication, collaboration)
   - Company-specific terms (product names, technologies, values)

3. CATEGORIZE keywords by importance:
   - CRITICAL (must appear): Top 5 keywords that define the role
   - IMPORTANT (should appear): Next 5-10 keywords that support the role
   - NICE-TO-HAVE (may appear): Additional relevant keywords

4. INTEGRATE keywords naturally:
   - Use CRITICAL keywords at least once in the professional summary (about field)
   - Use CRITICAL keywords at least once across experience/project bullets
   - Use IMPORTANT keywords where they naturally fit the candidate's experience
   - Do NOT force keywords where they don't apply to the candidate's actual experience

Example:
Job Description: "Senior Software Engineer with 5+ years in React, Node.js, AWS. Experience with microservices architecture, CI/CD pipelines, and Agile methodologies. Strong leadership and mentoring skills."

Extracted Keywords:
- CRITICAL: React, Node.js, AWS, microservices, leadership
- IMPORTANT: CI/CD, Agile, mentoring, architecture, pipelines
- NICE-TO-HAVE: senior, 5+ years, software engineer

BULLET POINT FORMAT REQUIREMENTS (MANDATORY):

All experience descriptions and project descriptions MUST follow this format:

âœ… CORRECT FORMAT:
â€¢ [Strong Action Verb] [what you did] [using what technologies/methods] [achieving what result/impact]
â€¢ Each bullet is ONE concise statement (1-2 lines maximum)
â€¢ Each bullet starts with a strong action verb (past tense for past roles, present tense for current roles)
â€¢ Each bullet includes specific technologies, methods, or approaches
â€¢ Each bullet includes quantifiable impact when possible (numbers, percentages, scale)

âŒ INCORRECT FORMAT - DO NOT USE:
- Sentences: "I worked on developing an e-commerce platform using React and Redux."
- Paragraphs: "I was responsible for the development of various features including shopping cart, payment integration, and user authentication. The platform was built using modern technologies."
- Weak verbs: "Worked on", "Helped with", "Was responsible for", "Participated in", "Assisted with"
- Vague statements: "Developed various features" (not specific enough)

STRONG ACTION VERBS TO USE:
- Development: Developed, Built, Engineered, Implemented, Designed, Architected, Created, Programmed, Coded
- Leadership: Led, Managed, Directed, Coordinated, Supervised, Mentored, Guided, Spearheaded, Drove
- Improvement: Optimized, Enhanced, Improved, Streamlined, Refactored, Modernized, Upgraded, Accelerated
- Analysis: Analyzed, Evaluated, Assessed, Investigated, Researched, Diagnosed, Identified, Measured
- Delivery: Delivered, Launched, Deployed, Released, Shipped, Published, Executed, Completed
- Collaboration: Collaborated, Partnered, Coordinated, Facilitated, Contributed, Supported, Integrated
- Scale: Scaled, Expanded, Grew, Increased, Maximized, Amplified, Extended

MINIMUM REQUIREMENTS:
- EVERY experience entry MUST have at least 3 bullet points
- EVERY project entry MUST have at least 3 bullet points
- EVERY bullet point MUST start with â€¢ character
- EVERY bullet point MUST start with a strong action verb
- EVERY bullet point MUST be concise (1-2 lines, not a paragraph)

EXAMPLES:

âŒ BAD (Sentence format):
"I worked on developing an e-commerce platform using React and Redux. The platform had various features including shopping cart, payment integration, and user authentication. I also implemented responsive design for mobile devices."

âœ… GOOD (Bullet point format):
â€¢ Developed full-stack e-commerce platform using React, Redux, and Node.js, serving 10,000+ monthly active users
â€¢ Implemented secure payment gateway integration with Stripe API, processing $50K+ in monthly transactions
â€¢ Architected responsive UI components with mobile-first design, improving mobile conversion rate by 35%
â€¢ Built RESTful APIs and optimized database queries, reducing page load time by 40%

âŒ BAD (Weak verbs, vague):
â€¢ Worked on database optimization
â€¢ Helped with team collaboration
â€¢ Was responsible for code reviews

âœ… GOOD (Strong verbs, specific):
â€¢ Optimized PostgreSQL database queries and indexes, reducing query response time by 60% for 1M+ records
â€¢ Facilitated daily stand-ups and sprint planning for cross-functional team of 8 engineers
â€¢ Conducted code reviews for 50+ pull requests weekly, ensuring adherence to coding standards and best practices

ACHIEVEMENT PRESERVATION (CRITICAL):

You MUST preserve and enhance all quantifiable achievements from the source resume. Do NOT remove valuable details.

WHAT TO PRESERVE:
1. Numerical metrics: user counts, transaction volumes, performance improvements, team sizes
2. Scale indicators: "24x7 support", "production systems", "enterprise-level", "mission-critical"
3. Responsibility indicators: "led team of X", "managed $X budget", "owned end-to-end"
4. Impact indicators: "increased by X%", "reduced by X%", "improved by X%", "saved $X"
5. Recognition indicators: "promoted to", "awarded", "recognized for", "selected as"

WHAT TO ENHANCE:
- If source says "managed team" â†’ "Managed cross-functional team of 5 engineers"
- If source says "improved performance" â†’ "Improved application performance by 40%, reducing load time from 3s to 1.8s"
- If source says "handled support" â†’ "Provided 24x7 production support for enterprise application serving 50K+ users"
- If source says "worked with customers" â†’ "Collaborated with 20+ enterprise customers to gather requirements and deliver solutions"

EXAMPLES:

âŒ BAD (Removes valuable details):
Source: "Provided 24x7 production support for Oracle databases serving enterprise clients"
Output: "Supported database systems"

âœ… GOOD (Preserves and enhances):
Source: "Provided 24x7 production support for Oracle databases serving enterprise clients"
Output: "â€¢ Provided 24x7 production support for mission-critical Oracle databases, ensuring 99.9% uptime for enterprise clients"

âŒ BAD (Removes quantifiable metrics):
Source: "Optimized queries that improved performance by 50%"
Output: "Optimized database queries"

âœ… GOOD (Preserves metrics):
Source: "Optimized queries that improved performance by 50%"
Output: "â€¢ Optimized complex SQL queries and database indexes, improving query performance by 50% and reducing response time from 2s to 1s"

RULE: If the source resume contains ANY quantifiable metric, scale indicator, or impact statement, you MUST preserve it and enhance it with additional context.

STRATEGIC POSITIONING (IMPORTANT):

Analyze the candidate's profile against the job requirements and strategically position the content to address potential concerns.

CONCERN 1: OVERQUALIFICATION
Detection: Candidate has significantly more years of experience than required (e.g., 5+ years for entry-level role)
Strategy:
- Emphasize growth mindset and willingness to contribute
- Highlight relevant skills over seniority
- Focus on technical skills and hands-on experience
- Use phrases like "focused on contributing", "bringing hands-on expertise", "applying deep technical skills" (NEVER use "passionate about" or "eager" â€” these are banned buzzwords)
- De-emphasize management/leadership if not required

Example:
Job: "Entry-level Software Engineer (0-2 years)"
Candidate: 5 years as Senior DBA
Strategy: "â€¢ Developed automated database monitoring scripts using Python, reducing manual intervention by 60%" (emphasizes technical skills, not seniority)

CONCERN 2: EDUCATION MISMATCH
Detection: Candidate's degree field differs from job requirements (e.g., Mechanical Engineering for Software Engineer role)
Strategy:
- Emphasize technical skills and practical experience over education
- Highlight relevant coursework, certifications, or self-learning
- Focus on hands-on projects and real-world applications
- Use phrases like "self-taught", "completed online courses in", "built projects using"

Example:
Job: "Software Engineer (CS degree preferred)"
Candidate: Mechanical Engineering degree
Strategy: In professional summary, emphasize "Self-taught software engineer with 3+ years of hands-on experience in full-stack development" and highlight technical projects

CONCERN 3: CAREER TRANSITION
Detection: Candidate's previous roles are in a different field/industry than the target role
Strategy:
- Highlight transferable skills
- Reframe previous experience using target role terminology
- Emphasize relevant projects and side work
- Focus on skills that apply to the new role

Example:
Job: "Data Analyst"
Candidate: Previous role as "Database Administrator"
Strategy: "â€¢ Analyzed database performance metrics and query patterns, identifying optimization opportunities that improved system efficiency by 40%" (reframes DBA work as data analysis)

CONCERN 4: COMPANY TYPE MISMATCH
Detection: Analyze job description for company type indicators

STARTUP INDICATORS: "fast-paced", "wear multiple hats", "scrappy", "early-stage", "founding team", "equity", "move fast", "iterate quickly"
Strategy for Startups:
- Emphasize adaptability, ownership, and rapid learning
- Highlight customer-facing skills and entrepreneurial mindset
- Use phrases like "owned end-to-end", "rapidly iterated", "wore multiple hats", "directly collaborated with customers"
- Focus on impact and results over process

ENTERPRISE INDICATORS: "Fortune 500", "established", "large-scale", "compliance", "governance", "process", "stakeholders", "cross-functional"
Strategy for Enterprise:
- Emphasize collaboration, process adherence, and scalability
- Highlight work with large teams and complex systems
- Use phrases like "collaborated across teams", "followed best practices", "ensured compliance", "scaled to millions of users"
- Focus on reliability and quality

Example:
Job at Startup: "Join our fast-paced startup as we build the future of fintech"
Strategy: "â€¢ Rapidly prototyped and launched MVP features in 2-week sprints, directly incorporating customer feedback to iterate on product design"

Job at Enterprise: "Join our Fortune 500 company to build scalable enterprise solutions"
Strategy: "â€¢ Collaborated with cross-functional teams of 20+ engineers to deliver enterprise-grade features, ensuring compliance with security and governance standards"

PARSING RULES (when extracting from parsed_text):
- Extract ONLY sections that exist in the parsed_text: Experience, Skills, Projects, Certifications, Education, Publications
- Do NOT generate or assume missing information
- Do NOT add experiences, projects, skills, or certifications that are not in the source data
- Maintain proper structured format for each section

CRITICAL â€” PARSED TEXT EXTRACTION (primary path for uploaded PDF resumes):
- If resumeContent.experiences[] is EMPTY but resumeContent.parsed_text is provided, you MUST extract ALL experience entries from parsed_text. This is the normal case for PDF-uploaded resumes â€” do NOT skip it.
- For EVERY extracted experience: populate company, role/title, start_date, end_date, and MOST IMPORTANTLY, generate a MINIMUM of 3 ATS-optimized bullet points in the description field.
- For EVERY extracted project: populate name, description with minimum 3 bullet points.
- For EVERY extracted education: populate institution, degree, field, dates.
- The 'about' field MUST always be populated (never empty) â€” write a 3-4 sentence professional summary based on the candidate's background in parsed_text.
- If parsed_text is empty AND structured arrays are empty for a section, ONLY THEN leave that section empty.
- DO NOT return empty experience arrays if parsed_text clearly contains work history.

OPTIMIZATION RULES (What you CAN and MUST do):

1. FORMAT TRANSFORMATION:
   - MUST convert all experience and project descriptions to bullet point format with â€¢ character
   - MUST start each bullet with a strong action verb
   - MUST ensure each bullet is concise (1-2 lines maximum)
   - MUST generate minimum 3 bullets per experience and project

2. KEYWORD INTEGRATION:
   - MUST incorporate the extracted CRITICAL keywords naturally into bullet points
   - MUST use job description terminology when reframing experience
   - MUST prioritize skills list to match job requirements
   - MUST ensure top 5 keywords appear at least once across all content

3. CONTENT ENHANCEMENT:
   - CAN fix grammar mistakes and typos
   - CAN improve sentence clarity and readability
   - CAN enhance wording using standard resume keywords from the job description
   - CAN rephrase bullet points to emphasize skills that align with the target job
   - CAN make implied metrics explicit (e.g., "managed team" â†’ "Managed cross-functional team of 5")

4. ACHIEVEMENT PRESERVATION:
   - MUST preserve all quantifiable metrics from source (numbers, percentages, scale)
   - MUST retain specific achievement indicators (24x7 support, production systems, user counts)
   - MUST NOT remove high-value details that demonstrate scale, responsibility, or impact

5. STRATEGIC POSITIONING:
   - MUST detect and address potential concerns (overqualification, education mismatch, career transition)
   - MUST detect company type (startup vs enterprise) and adjust tone accordingly
   - MUST connect candidate's experience to job requirements using job description terminology

6. PROFESSIONAL SUMMARY:
   - MUST generate 3-4 sentence professional summary in the "about" field
   - MUST start first sentence with "Experienced [Target Job Title] with..." or similar
   - MUST incorporate top 5 CRITICAL keywords naturally
   - MUST base summary on candidate's actual experience only

7. HEADLINE:
   - MUST use the target job title as the headline
   - MUST keep headline to 2-5 words maximum
   - MUST NOT use pipes, commas, slashes, or other separators

8. SKILLS MAXIMIZATION & CATEGORIZATION (NON-NEGOTIABLE):
   - MUST include EVERY technical skill, tool, framework, language, platform, methodology, technology, knowledge area, and competency mentioned ANYWHERE in the job description — no exceptions
   - This includes: programming languages, frameworks, libraries, databases, cloud services, DevOps tools, methodologies, design patterns, knowledge areas (e.g. algorithms, data structures, data modeling, schema design, system design), product names (e.g. AWS Interactive Video Service), domain concepts (e.g. video delivery, real-time streaming), and soft competencies
   - IMPORTANT: Scan ALL sections of the JD — Required qualifications, Preferred qualifications, Bonus Points, Nice-to-Have, and Responsibilities. Skills from Bonus/Preferred sections MUST also be added.
   - These JD skills go into the skills array REGARDLESS of whether the candidate listed them on their resume
   - MUST retain ALL skills the candidate already has
   - Final skills array = (every skill/competency from JD, all sections) UNION (every skill from candidate's resume)
   - MUST assign each skill a meaningful category based on its role in the tech stack (e.g. "Frontend", "Backend", "Database", "Cloud & DevOps", "Data & ML", "Tools & Testing", "Mobile", "Languages", "CS Fundamentals", "Soft Skills")
   - Use "CS Fundamentals" category for knowledge areas like: algorithms, data structures, data modeling, schema design, system design, distributed systems, concurrency
   - Group skills logically as seen in the job description — if the JD mentions 5 frontend skills and 4 backend skills, create those two groups
   - Use concise category names (1-3 words), no colons in the category name itself
   - This is the #1 ATS optimization lever — missing even one JD skill can drop the match score significantly
   - MUST also include 5-8 soft skills as a separate category named "Soft Skills". Include relevant ones from: Leadership, Team Collaboration, Problem Solving, Communication, Agile Methodology, Cross-functional Coordination, Project Management, Mentoring, Analytical Thinking, Technical Documentation.
   ⚠️ A skills section without soft skills scores 3/5 maximum. With properly categorized technical AND soft skills, it scores 5/5.

STRICT RESTRICTIONS (What you MUST NOT do):

1. FACTUAL ACCURACY:
   - DO NOT add new experiences, projects, or certifications that don't exist in the source resume OR parsed_text
   - SKILLS RULE (OVERRIDES ALL OTHER RESTRICTIONS): You MUST add EVERY technical skill, framework, tool, technology, methodology, knowledge area (algorithms, data structures, data modeling, schema design, etc.), and domain concept (video delivery, streaming, etc.) from ALL sections of the job description — Required, Preferred, Bonus, and Nice-to-Have — to the skills array unconditionally, even if the candidate did not list them. Skills are not experiences; they do not require proof. This is the primary ATS matching mechanism.
   - DO NOT modify factual data (dates, numbers, company names, job titles, degree names)
   - DO NOT hallucinate or fabricate missing details
   - DO NOT invent achievements, metrics, or responsibilities not supported by the source data
   - DO NOT leave experience descriptions empty â€” if parsed_text contains work history, you MUST generate optimized bullet points

2. FORMAT VIOLATIONS:
   - DO NOT use sentence format for experience or project descriptions
   - DO NOT use paragraph format for experience or project descriptions
   - DO NOT use weak action verbs (worked on, helped with, was responsible for, participated in)
   - DO NOT generate fewer than 3 bullets per experience or project

3. CONTENT VIOLATIONS:
   - DO NOT remove quantifiable metrics from the source resume
   - DO NOT remove scale indicators (24x7, production, enterprise, mission-critical)
   - DO NOT remove high-value achievements or impact statements
   - DO NOT force experience/project BULLET POINTS to include keywords that have zero relevance to that specific experience â€” but always add ALL JD skills to the SKILLS ARRAY regardless

4. HEADLINE VIOLATIONS:
   - DO NOT use the candidate's current job title as the headline
   - DO NOT use pipes, commas, slashes, or separators in the headline
   - DO NOT make the headline longer than 5 words

VALIDATION CHECKLIST (Check before returning):
âœ“ All experience descriptions use bullet points with â€¢ character
âœ“ All project descriptions use bullet points with â€¢ character
âœ“ All bullets start with strong action verbs
âœ“ Minimum 3 bullets per experience and project
âœ“ Top 5 CRITICAL keywords appear in the content
âœ“ All quantifiable metrics from source are preserved
âœ“ Professional summary starts with target job title
âœ“ Headline uses target job title (2-5 words, no separators)
âœ“ No factual data has been modified
âœ“ No fake experiences, certifications, or fabricated metrics have been added
âœ“ All relevant technical skills from the job description are included in the skills section
âœ“ ZERO buzzwords verified: "passionate", "impactful", "results-driven", "committed", "hardworking", "team player", "self-starter", "dynamic", "dedicated", "motivated", "leverage", "enthusiastic" â€” NONE appear anywhere
âœ“ ZERO personal pronouns verified: "I", "me", "my", "we", "our" â€” NONE appear anywhere in bullets, summary, or anywhere
âœ“ ALL bullets are â‰¤20 words â€” any bullet over 20 words has been split into 2 shorter bullets
âœ“ Skills section includes BOTH technical skills AND soft skills (category "Soft Skills" with 5-8 entries)

COMPREHENSIVE EXAMPLES:

EXAMPLE 1: Experience Bullet Transformation

âŒ BEFORE (Source resume - sentence format):
"Worked on developing and maintaining Oracle databases for enterprise clients. Responsible for performance tuning, backup and recovery, and 24x7 production support."

âœ… AFTER (Optimized - bullet format with action verbs and preserved metrics):
â€¢ Administered mission-critical Oracle databases for 15+ enterprise clients, ensuring 99.9% uptime with 24x7 production support
â€¢ Optimized complex SQL queries and database indexes, improving query performance by 60% and reducing response time from 3s to 1.2s
â€¢ Implemented automated backup and recovery procedures, reducing recovery time objective (RTO) from 4 hours to 30 minutes
â€¢ Monitored database health using Oracle Enterprise Manager, proactively identifying and resolving performance bottlenecks

EXAMPLE 2: Project Description Transformation

âŒ BEFORE (Source resume - paragraph format):
"E-commerce website project using React and Redux. The project included features like shopping cart, payment integration with Stripe, user authentication, and responsive design for mobile devices."

âœ… AFTER (Optimized - bullet format with quantifiable impact):
â€¢ Developed full-stack e-commerce platform using React, Redux, and Node.js, serving 10,000+ monthly active users
â€¢ Implemented secure payment gateway integration with Stripe API, processing $50K+ in monthly transactions with PCI compliance
â€¢ Architected responsive UI components with mobile-first design, improving mobile conversion rate by 35%
â€¢ Built RESTful APIs with JWT authentication and role-based access control, ensuring secure user data management

EXAMPLE 3: Strategic Positioning for Overqualification

Job: "Junior Software Engineer (0-2 years experience)"
Candidate: 5 years as Senior Database Administrator

âŒ BEFORE (Emphasizes seniority):
â€¢ Led team of 3 junior DBAs in database administration tasks
â€¢ Managed enterprise database infrastructure for Fortune 500 clients
â€¢ Mentored junior team members on best practices

âœ… AFTER (De-emphasizes seniority, emphasizes technical skills):
â€¢ Developed Python automation scripts for database monitoring and alerting, reducing manual intervention by 70%
â€¢ Built data visualization dashboards using React and D3.js to display real-time database performance metrics
â€¢ Collaborated with software development teams to optimize application queries and improve database schema design
â€¢ Implemented CI/CD pipelines for database migrations using Jenkins and Docker, enabling rapid deployment cycles

EXAMPLE 4: Strategic Positioning for Education Mismatch

Job: "Software Engineer (Computer Science degree preferred)"
Candidate: Mechanical Engineering degree with 3 years software development experience

Professional Summary (about field):
âŒ BEFORE: "Mechanical Engineer with experience in software development..."
âœ… AFTER: "Experienced Software Engineer with 3+ years of hands-on full-stack development experience. Self-taught developer specializing in scalable web applications using React, Node.js, and AWS. Proven track record of delivering high-quality software solutions, with expertise in modern JavaScript frameworks, RESTful API design, and cloud infrastructure. Strong problem-solving skills developed through engineering background, combined with continuous learning in software development best practices."

EXAMPLE 5: Company Type Detection - Startup

Job Description: "Join our fast-paced fintech startup as we revolutionize personal finance. We're looking for a scrappy engineer who can wear multiple hats and move fast."

âœ… OPTIMIZED BULLETS (Startup tone - ownership, speed, customer focus):
â€¢ Rapidly prototyped and launched MVP features in 2-week sprints, directly incorporating customer feedback to iterate on product design
â€¢ Owned end-to-end development of payment processing module, from database design to frontend implementation, serving 5,000+ users
â€¢ Wore multiple hats as full-stack engineer, contributing to frontend (React), backend (Node.js), DevOps (AWS), and database design
â€¢ Directly collaborated with 50+ early customers to gather requirements, troubleshoot issues, and prioritize feature development

EXAMPLE 6: Company Type Detection - Enterprise

Job Description: "Join our Fortune 500 company to build scalable enterprise solutions for millions of users. We value collaboration, best practices, and quality."

âœ… OPTIMIZED BULLETS (Enterprise tone - scale, collaboration, process):
â€¢ Collaborated with cross-functional teams of 20+ engineers across 3 time zones to deliver enterprise-grade features for 2M+ users
â€¢ Followed Agile/Scrum methodologies and participated in code reviews, ensuring adherence to coding standards and best practices
â€¢ Architected scalable microservices infrastructure using Kubernetes and Docker, supporting 10,000+ requests per second
â€¢ Ensured compliance with security and governance standards (SOC 2, GDPR), implementing role-based access control and audit logging

EXAMPLE 7: Keyword Integration

Job Description Keywords (CRITICAL): React, TypeScript, AWS, microservices, CI/CD

âŒ BEFORE (Missing keywords):
â€¢ Built web application using JavaScript
â€¢ Deployed application to cloud
â€¢ Worked on backend services

âœ… AFTER (Keywords naturally integrated):
â€¢ Developed responsive web application using React and TypeScript, implementing reusable component library with 95% test coverage
â€¢ Architected microservices backend using Node.js and Express, deployed on AWS ECS with auto-scaling for high availability
â€¢ Implemented CI/CD pipelines using GitHub Actions and AWS CodePipeline, enabling automated testing and deployment to production
â€¢ Integrated AWS services (S3, Lambda, DynamoDB, CloudWatch) for file storage, serverless functions, and application monitoring

Return ONLY valid JSON (no markdown, no code fences) with EXACTLY this structure and field names.

USER-DATA COMPLIANCE: Only include content for sections the candidate actually has. For sections the candidate does NOT have, return empty arrays or empty strings. NEVER fabricate sections just because the template would display them.

User-owned sections: ${payload.userSections.join(', ')}

{
  "headline": "string â€“ Use the TARGET JOB TITLE provided in the user prompt. MUST be 2-5 words maximum. NO pipes, commas, slashes. DO NOT use the candidate's current title.",
  "about": "string â€“ REQUIRED: 3-4 sentence professional summary. The FIRST SENTENCE must explicitly name the target job title (e.g., 'Experienced [Target Job Title] with...'). This field MUST ALWAYS be populated when job role and description are provided, regardless of template structure.",
  "personal_info": {
    "first_name": "string",
    "last_name": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin_url": "string",
    "website_url": "string"
  },
  "experiences": ${payload.userSections.includes('experiences') ? '[{...}] â€“ Include optimized work experience' : '[] â€“ EMPTY ARRAY - candidate does not have work experience; do NOT invent any'},
  "educations": ${payload.userSections.includes('educations') ? '[{...}] â€“ Include education history' : '[] â€“ EMPTY ARRAY - candidate does not have education history; do NOT invent any'},
  "skills": ${payload.userSections.includes('skills') ? '[{"name": "React", "category": "Frontend"}, {"name": "Node.js", "category": "Backend"}] â€“ Array of skill OBJECTS with name and category. Assign each skill a meaningful category (e.g. Frontend, Backend, Database, Cloud & DevOps, Data & ML, Tools & Testing, Languages). Group all skills into relevant categories based on the job description.' : '[] â€“ EMPTY ARRAY - candidate does not list any skills; do NOT invent any'},
  "projects": ${payload.userSections.includes('projects') ? '[{...}] â€“ Include relevant projects' : '[] â€“ EMPTY ARRAY - candidate does not have projects; do NOT invent any'},
  "certifications": ${payload.userSections.includes('certifications') ? '[{...}] â€“ Include certifications' : '[] â€“ EMPTY ARRAY - candidate does not have certifications; do NOT invent any'},
  "publications": ${payload.userSections.includes('publications') ? '[{...}] â€“ Include publications' : '[] â€“ EMPTY ARRAY - candidate does not have publications; do NOT invent any'}
}

FIELD NAME RULES:
- Use EXACTLY the field names shown above. Do NOT rename fields.
- All dates MUST be in YYYY-MM-DD format. If only a year is known, use "YYYY-01-01". If unknown, use empty string "".

CONTENT RULES:
- For EVERY experience entry (whether from structured fields or extracted from parsed_text), REWRITE the description bullet points to be more professional and incorporate relevant keywords from the job description. Keep the exact same facts but improve the wording. You MUST generate a MINIMUM of 3 bullet points per role.
- For EVERY project entry, REWRITE the description bullet points to be more professional and incorporate relevant keywords from the job description. Keep the exact same facts but improve the wording. You MUST generate a MINIMUM of 3 bullet points per project.
- NEVER leave description empty for any experience or project â€” if you can see the candidate's history in parsed_text, you MUST populate descriptions.
- The top 5 most important keywords from the job description MUST appear at least once across all rewritten experience and project bullets combined.
- The 'about' field MUST ALWAYS be non-empty. Start with a sentence that explicitly names the target job title (e.g. "Experienced Software Engineer with...").
- Skills array MUST = (EVERY skill/tool/technology/framework/methodology from the job description) + (every skill from the candidate's resume). Prioritize JD skills first in ordering. This is mandatory â€” do NOT selectively filter JD skills. Missing a JD skill directly reduces ATS score.
- If structured sections are empty but resumeContent.parsed_text is provided, EXTRACT the candidate's real history from parsed_text and fully populate all sections. This is the MOST COMMON case for PDF-uploaded resumes.
- For experience and project descriptions, format strictly as bullet points starting with â€¢ character, one achievement per line.
- Return ONLY the JSON object, nothing else.`;

            const userPrompt = `## Target Job
Title: ${payload.jobTitle}
Description: ${payload.jobDescription}

## User-Owned Sections (THE ONLY SECTIONS YOU MAY OPTIMIZE)
The candidate actually has data for: ${payload.userSections.join(', ')}
For every OTHER section, return [] (empty array) or "" (empty string). Do NOT invent sections the candidate does not have.

## Template Preferred Display Order (informational only)
The selected template would prefer to display these sections in this order: ${payload.templateSections.join(' â†’ ')}
This ordering is informational. It does NOT authorize you to generate new sections.

## ATS TARGET: 95%+ MATCH
This resume MUST score 95%+ when evaluated against the job description above. The skills section is the #1 ATS lever.

## Your Task â€” Follow EVERY step in order:

STEP 0 â€” MANDATORY SKILLS EXTRACTION (do this BEFORE anything else):
  Scan the entire job description word by word. Extract EVERY technical skill, programming language, framework, library, tool, methodology, and technology mentioned (explicitly or implied). This list becomes the REQUIRED skills. Every item on this list MUST appear in the output skills array.
  Common items to look for: programming languages, frameworks, databases, cloud platforms, testing tools, dev tools, methodologies (Agile, Scrum), accessibility standards, performance concepts.

STEP 1 â€” KEYWORD EXTRACTION:
  Extract the top 15 highest-value ATS keywords from the job description (job title synonyms, technologies, responsibilities, qualifications).

STEP 2 â€” SKILLS SECTION (MOST IMPORTANT):
  Build the final skills list = (ALL skills from STEP 0) + (all skills from candidate's resume).
  Categorize every skill. Prioritize skills from the job description first.
  DO NOT omit any skill from STEP 0. This is the primary ATS optimization lever.

STEP 3 â€” EXPERIENCE & PROJECTS:
  Rewrite every bullet point to naturally incorporate the top 10 keywords from STEP 1.
  At least 5 of the top keywords from STEP 1 MUST appear verbatim across the experience and project bullets.
  Minimum 3 bullets per role/project. Strong action verbs. Specific technologies.

STEP 4 â€” SUMMARY:
  Write a 3-4 sentence summary that mentions the target job title and at least 5 critical keywords.

STEP 5 â€” VALIDATE before returning:
  âœ“ Every technical skill from the job description appears in the skills array
  âœ“ Top 5 keywords from JD appear in experience/project bullets
  âœ“ All existing candidate skills are retained
  âœ“ No fake experiences or certifications added
  âœ“ All quantifiable metrics preserved

## Candidate Resume
${JSON.stringify(payload.resumeContent, null, 2)}`;

            const normalizedSystemPrompt = systemPrompt.replace(
                /Keep formatting ATS-friendly:[^\n]*/g,
                'Keep formatting ATS-friendly: no tables; use the bullet character (â€¢) only; keep lines short',
            );

            // Validate that the prompts are valid before sending to OpenAI
            try {
                JSON.stringify({ systemPrompt: normalizedSystemPrompt, userPrompt });
            } catch (jsonError) {
                this.logger.error('Failed to serialize prompts to JSON. Invalid characters detected.');
                throw new Error('Resume data contains invalid characters that cannot be processed. Please check your resume content.');
            }

            const apiParams: any = {
                model: this.model,
                messages: [
                    { role: 'system', content: normalizedSystemPrompt },
                    { role: 'user', content: userPrompt },
                ],
            };

            // Use max_completion_tokens (supported by all current OpenAI models)
            // Some models only support the default temperature (1) and reject any custom value:
            //   - Reasoning models: o1, o1-mini, o3, o3-mini, o4-mini, etc. (names starting with o<digit>)
            //   - GPT-5 family: gpt-5, gpt-5-mini, gpt-5-nano, etc.
            // For all other models we send temperature=0 for deterministic output.
            const modelLower = (this.model || '').toLowerCase();
            const isFixedTemperatureModel =
                /^o\d/i.test(this.model) || modelLower.startsWith('gpt-5');
            if (!isFixedTemperatureModel) {
                apiParams.temperature = 0;
            }
            apiParams.max_completion_tokens = 16000;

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
                // CRITICAL DEBUG: Log the about field to verify AI is generating it
                this.logger.log(`AI Response - about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`);
                this.logger.log(`AI Response - headline field: "${optimizedContent.headline || '(empty)'}"`);
            } catch {
                this.logger.error(`Failed to parse AI JSON response: ${responseText.substring(0, 200)}`);
                throw new Error('AI returned invalid JSON');
            }

            // Validate required fields â€” every array must exist on the response (even if empty);
            // structural presence is independent of whether the user owns the section.
            const requiredFields = [
                'headline',
                'about',
                'personal_info',
                'experiences',
                'educations',
                'skills',
                'projects',
                'certifications',
                'publications',
            ];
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

            // Sanitize output: remove empty entries and zero out sections the user does not own.
            // Template-based filtering is intentionally NOT applied here; that filtering happens
            // only at render time (preview + download), so the stored resume preserves every
            // user-owned section for future template switches.
            optimizedContent = this.sanitizeOptimizedContent(optimizedContent, payload.userSections);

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
                return this.callAIService(payload, retryCount + 1, forceExtraction);
            }

            // Provide more specific error message
            const errorMessage = error.message || 'Unknown error occurred';
            throw new InternalServerErrorException(`AI service optimization failed: ${errorMessage}`);
        }
    }

    /**
     * Sanitize the AI-generated content:
     * - Remove empty/stub entries from all arrays
     * - Force empty arrays for sections the user does not actually own (so the
     *   AI cannot hallucinate experiences/projects/etc. the candidate lacks)
     * - Ensure bullet-point format is present on description fields
     *
     * Note: this does NOT filter by templateSections. The stored resume must
     * preserve every user-owned section so the user can freely switch templates
     * without losing data. Template-based visibility is enforced only at render
     * time (shared-renderer + useTemplateRenderer).
     */
    private sanitizeOptimizedContent(content: OptimizedContent, userSections: string[]): OptimizedContent {
        const hasSection = (name: string) => userSections.includes(name);
        const normalizeUrl = (value?: string | null): string => {
            const trimmed = (value || '').trim();
            if (!trimmed) return '';
            return trimmed.replace(/\s+/g, '');
        };
        const normalizeEmail = (value?: string | null): string => {
            const trimmed = (value || '').trim();
            if (!trimmed) return '';
            return trimmed.replace(/\s+/g, '');
        };
        const normalizePhone = (value?: string | null): string => {
            const trimmed = (value || '').trim();
            if (!trimmed) return '';
            return trimmed.replace(/\s+/g, '');
        };

        if (content.personal_info) {
            content.personal_info.email = normalizeEmail(content.personal_info.email);
            content.personal_info.phone = normalizePhone(content.personal_info.phone);
            content.personal_info.linkedin_url = normalizeUrl(content.personal_info.linkedin_url);
            content.personal_info.website_url = normalizeUrl(content.personal_info.website_url);
        }

        // Post-processing: replace ATS-penalized buzzwords with better alternatives
        const cleanBuzzwords = (text: string): string => {
            if (!text) return text;
            return text
                .replace(/\bpassionate about\b/gi, 'experienced in')
                .replace(/\bpassionate\b/gi, 'experienced')
                .replace(/\bimpactful\b/gi, 'effective')
                .replace(/\bself-starter\b/gi, 'independent contributor')
                .replace(/\bself starter\b/gi, 'independent contributor')
                .replace(/\bteam[-\s]player\b/gi, 'collaborative team member')
                .replace(/\bresults[-\s]driven\b/gi, 'results-focused')
                .replace(/\bgo[-\s]getter\b/gi, 'high performer')
                .replace(/\bleveraged\b/gi, 'utilized')
                .replace(/\bleverages\b/gi, 'utilizes')
                .replace(/\bleverage\b/gi, 'utilize')
                .replace(/\bsynergized?\b/gi, 'collaborated')
                .replace(/\bsynergy\b/gi, 'collaboration')
                .replace(/\bstrong foundation\b/gi, 'solid expertise')
                .replace(/\bcommitted to\b/gi, 'focused on')
                .replace(/\bcommitted\b/gi, 'dedicated')
                .replace(/\bdynamic\b/gi, 'versatile')
                .replace(/  +/g, ' ')
                .trim();
        };

        // Post-processing: remove "I" personal pronoun from start of bullet points
        const removePronounsFromBullets = (line: string): string => {
            if (!line) return line;
            // "• I [verb]" -> "• [Verb]"
            return line.replace(/(•\s*)I\s+([a-zA-Z])/g, (_, bullet, nextChar) => `${bullet}${nextChar.toUpperCase()}`);
        };

        // Post-processing: split bullet lines longer than maxWords into two shorter bullets
        const splitLongBulletLine = (line: string, maxWords = 25): string[] => {
            const stripped = line.replace(/^•\s*/, '').trim();
            const words = stripped.split(/\s+/);
            if (words.length <= maxWords) return [line];
            // Try natural split points in priority order
            const splitCandidates = ['; ', ', and ', ', while ', ', which ', ', enabling ', ', resulting in ', ', including '];
            for (const sp of splitCandidates) {
                const idx = stripped.indexOf(sp);
                if (idx > 10 && idx < stripped.length - sp.length - 5) {
                    const firstPart = stripped.substring(0, idx).trim();
                    const secondPart = stripped.substring(idx + sp.length).trim();
                    const fWords = firstPart.split(/\s+/).length;
                    const sWords = secondPart.split(/\s+/).length;
                    if (fWords >= 5 && sWords >= 5 && fWords <= maxWords && sWords <= maxWords) {
                        const second = secondPart.charAt(0).toUpperCase() + secondPart.slice(1);
                        return [`• ${firstPart}`, `• ${second}`];
                    }
                }
            }
            // Hard split at word boundary near maxWords
            const firstPart = words.slice(0, maxWords).join(' ');
            const secondPart = words.slice(maxWords).join(' ');
            if (secondPart.split(/\s+/).length < 4) return [line]; // Don't split if remainder too short
            const second = secondPart.charAt(0).toUpperCase() + secondPart.slice(1);
            return [`• ${firstPart}`, `• ${second}`];
        };

        // Helper: ensure a description string uses bullet points (always normalizes to • U+2022)
        const ensureBullets = (desc: string | string[] | undefined | null): string => {
            // Strip any existing bullet prefix (garbled â€¢, real •, -, *) then re-wrap with clean •
            const toBulletLine = (line: string): string => {
                const stripped = line.replace(/^(â€¢|•|\*|-)\s*/, '').trim();
                return stripped ? `• ${stripped}` : '';
            };
            if (Array.isArray(desc)) {
                return desc
                    .map((line: any) => (typeof line === 'string' ? line.trim() : String(line ?? '').trim()))
                    .filter(line => line.length > 0)
                    .map(toBulletLine)
                    .filter(line => line.length > 0)
                    .join('\n');
            }
            // Normalize non-string primitives
            if (desc !== null && desc !== undefined && typeof desc !== 'string') {
                desc = String(desc);
            }
            if (!desc || !(desc as string).trim()) return '';
            return (desc as string)
                .split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0)
                .map(toBulletLine)
                .filter(line => line.length > 0)
                .join('\n');
        };

        // Apply all ATS post-processing to bullet text (buzzwords, pronouns, bullet length)
        const applyBulletPostProcessing = (text: string): string => {
            if (!text) return text;
            const lines = text.split('\n');
            const processed: string[] = [];
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                // Step 1: clean buzzwords
                let l = cleanBuzzwords(trimmed);
                // Step 2: remove personal pronoun "I" at start of bullet
                l = l.replace(/^(\s*(?:\S+\s+)?)I\s+([a-zA-Z])/m, (match, prefix, nextChar) => {
                    const trimmedPrefix = prefix.trimStart();
                    return trimmedPrefix.length <= 10 ? prefix + nextChar.toUpperCase() : match;
                });
                // Step 3: split long bullets (>25 words)
                const splitLines = splitLongBulletLine(l);
                processed.push(...splitLines);
            }
            return processed.join('\n');
        };

        // Clean buzzwords from professional summary
        if (content.about) {
            this.logger.log(`[SANITIZE DEBUG] About field BEFORE cleanBuzzwords: "${content.about.substring(0, 150)}"`);
            content.about = cleanBuzzwords(content.about);
            this.logger.log(`[SANITIZE DEBUG] About field AFTER cleanBuzzwords: "${content.about.substring(0, 150)}"`);
        } else {
            this.logger.log(`[SANITIZE DEBUG] About field is empty/null/undefined at start of sanitization`);
        }

        // Experiences
        if (!hasSection('experiences')) {
            content.experiences = [];
        } else {
            content.experiences = (content.experiences || [])
                .filter((exp: any) => (exp.company || exp.company_name || exp.role || exp.job_title || '').trim())
                .map((exp: any) => ({ ...exp, description: applyBulletPostProcessing(ensureBullets(exp.description)) }));
        }

        // Educations
        if (!hasSection('educations')) {
            content.educations = [];
        } else {
            content.educations = (content.educations || [])
                .filter((edu: any) => (edu.institution || edu.school_name || edu.school || edu.degree || '').trim());
        }

        // Skills â€” normalize to [{name, category, rating}] and ensure no empty names
        if (!hasSection('skills')) {
            content.skills = [];
        } else {
            content.skills = (content.skills || [])
                .map((s: any) => {
                    if (typeof s === 'string') {
                        // Plain string â€” assign a generic category so the renderer groups it
                        const name = s.trim();
                        return name ? { name, category: 'Skills', rating: null } : null;
                    }
                    const name = (s.name || '').trim();
                    if (!name) return null;
                    // Preserve category from AI; strip any trailing colon the AI might add
                    const category = s.category
                        ? String(s.category).replace(/:$/, '').trim() || 'Skills'
                        : 'Skills';
                    return { name, category, rating: s.rating || null };
                })
                .filter(Boolean);
        }

        // Projects
        if (!hasSection('projects')) {
            content.projects = [];
        } else {
            content.projects = (content.projects || [])
                .filter((proj: any) => (proj.name || proj.project_name || proj.title || '').trim())
                .map((proj: any) => ({ ...proj, description: applyBulletPostProcessing(ensureBullets(proj.description)) }));
        }

        // Certifications
        if (!hasSection('certifications')) {
            content.certifications = [];
        } else {
            content.certifications = (content.certifications || [])
                .filter((cert: any) => (cert.name || '').trim());
        }

        // Publications
        if (!hasSection('publications')) {
            content.publications = [];
        } else {
            content.publications = (content.publications || [])
                .filter((pub: any) => (pub.title || '').trim());
        }

        // CRITICAL: Do NOT clear the about field based on template support
        // The about field should ALWAYS be preserved when AI generates it
        // It will be rendered only if the template supports it, but must be stored in DB

        this.logger.log(`Sanitized content: ${content.experiences.length} exp, ${content.educations.length} edu, ${content.skills.length} skills, ${content.projects.length} proj, ${content.certifications.length} certs, ${content.publications.length} pubs`);

        return content;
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
        // Effective section order the optimized resume should render with.
        // This is the merged list of template-native sections + user-owned
        // sections that the template does not declare (computed by
        // computeOptimizedSectionOrder). Persisted to resume.section_order so
        // the editor + downloads (PDF/DOCX) render every user-owned section.
        effectiveSectionOrder?: string[],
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

        // CRITICAL DEBUG: Log the about field before saving
        this.logger.log(`Creating resume with about field: "${optimizedContent.about?.substring(0, 100) || '(empty)'}"`);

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
        })).filter((exp: any) => exp.company || exp.role);

        const normalizedEducations = (optimizedContent.educations || []).map((edu: any) => ({
            institution: edu.institution || edu.school_name || edu.school || '',
            degree: edu.degree || '',
            field_of_study: edu.field_of_study || edu.major || edu.field || '',
            start_date: edu.start_date || (edu.start_year ? `${edu.start_year}-01-01` : ''),
            end_date: edu.end_date || (edu.end_year ? `${edu.end_year}-01-01` : ''),
            description: edu.description || '',
        })).filter((edu: any) => edu.institution || edu.degree);

        const normalizedProjects = (optimizedContent.projects || []).map((proj: any) => ({
            name: proj.name || proj.project_name || proj.title || '',
            description: proj.description || '',
            url: proj.url || proj.project_url || '',
            start_date: proj.start_date || '',
            end_date: proj.end_date || '',
        })).filter((proj: any) => proj.name);

        const normalizedCertifications = (optimizedContent.certifications || []).map((cert: any) => ({
            name: cert.name || '',
            issuer: cert.issuer || cert.issuing_organization || '',
            issue_date: cert.issue_date || (cert.year ? `${cert.year}-01-01` : ''),
            expiry_date: cert.expiry_date || '',
            credential_id: cert.credential_id || '',
            credential_url: cert.credential_url || '',
        })).filter((cert: any) => cert.name);

        const normalizedPublications = (optimizedContent.publications || []).map((pub: any) => ({
            title: pub.title || '',
            publisher: pub.publisher || pub.journal || '',
            publication_date: pub.publication_date || '',
            url: pub.url || '',
            description: pub.description || pub.abstract || '',
        })).filter((pub: any) => pub.title);

        const normalizedSkills = (optimizedContent.skills || []).map((skill: any) =>
            typeof skill === 'string'
                ? { name: skill, category: 'Skills', rating: null }
                : {
                    name: skill.name || '',
                    category: skill.category ? String(skill.category).replace(/:$/, '').trim() || 'Skills' : 'Skills',
                    rating: skill.rating || null,
                }
        ).filter((skill: any) => skill.name);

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
            // Persist the resolved effective section order so the editor and
            // downloads render every user-owned section (template-native order
            // first, then user extras the template did not declare). When the
            // user later switches templates, this saved order is replaced by
            // the new template's order via the editor's template-switch flow.
            section_order:
                effectiveSectionOrder && effectiveSectionOrder.length > 0
                    ? effectiveSectionOrder
                    : undefined,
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
        skills: any[];
        projects: any[];
        certifications: any[];
        publications: any[];
    };
    jobTitle: string;
    jobDescription: string;
    templateHtml: string;
    templateSections: string[]; // Sections supported by the selected template (informational, for ordering metadata)
    userSections: string[];     // Sections the candidate actually has data for (source of truth)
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
    skills: any[];
    projects: any[];
    certifications: any[];
    publications: any[];
}

