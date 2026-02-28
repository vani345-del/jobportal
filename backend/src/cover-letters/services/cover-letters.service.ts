import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoverLetter } from '../entities/cover-letter.entity';
import { CoverLetterTemplate } from '../entities/cover-letter-template.entity';
import { Resume } from '../../profile/entities/resume.entity';
import { AiOrchestratorService } from './ai-orchestrator.service';
import { TemplateRendererService } from './template-renderer.service';
import { DownloadService } from './download.service';
import { GenerateCoverLetterDto } from '../dto/generate-cover-letter.dto';
import { UpdateCoverLetterDto } from '../dto/update-cover-letter.dto';

@Injectable()
export class CoverLettersService {
    private readonly logger = new Logger(CoverLettersService.name);

    constructor(
        @InjectRepository(CoverLetter)
        private coverLetterRepo: Repository<CoverLetter>,
        @InjectRepository(CoverLetterTemplate)
        private templateRepo: Repository<CoverLetterTemplate>,
        @InjectRepository(Resume)
        private resumeRepo: Repository<Resume>,
        private aiOrchestratorService: AiOrchestratorService,
        private templateRendererService: TemplateRendererService,
        private downloadService: DownloadService,
    ) { }

    async generateCoverLetter(
        userId: number,
        dto: GenerateCoverLetterDto,
    ): Promise<CoverLetter> {
        try {
            this.logger.log(`Generating cover letter for user ${userId}`);

            // 1. Validate template exists
            const template = await this.templateRepo.findOne({
                where: { id: dto.template_id },
            });

            if (!template) {
                throw new NotFoundException('Template not found');
            }

            // 2. Validate resume exists and belongs to user
            const resume = await this.resumeRepo.findOne({
                where: { id: dto.resume_id, user_id: userId },
                relations: ['user', 'experiences', 'projects', 'educations', 'profile_skills'],
            });

            if (!resume) {
                throw new NotFoundException('Resume not found');
            }

            // 3. Prepare resume data
            const resumeData = {
                headline: resume.headline,
                about: resume.about,
                experiences: resume.experiences,
                projects: resume.projects,
                educations: resume.educations,
                skills: resume.profile_skills,
                parsed_text: resume.parsed_text,
            };

            // 4. Generate AI content
            const generatedContent = await this.aiOrchestratorService.generateContent(
                resumeData,
                dto.job_title,
                dto.company_name,
                dto.job_description,
                template.placeholders || [],
            );

            // 5. Add personal information to generated content
            const user = resume.user;
            const fullContent = {
                ...generatedContent,
                full_name: user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '',
                first_name: user?.first_name || '',
                last_name: user?.last_name || '',
                job_title: dto.job_title,
                company_name: dto.company_name,
                hiring_manager: 'Hiring Manager',
                hiring_manager_first: '',
                hiring_manager_last: '',
                email: user?.email || '',
                phone: user?.contact_number || '',
                address: user?.location || '',
                linkedin: user?.linkedin_url || '',
                website: user?.website_url || '',
                company_address: '',
            };

            // 6. Create cover letter record
            const coverLetter = this.coverLetterRepo.create({
                userId,
                templateId: dto.template_id,
                resumeId: dto.resume_id,
                title: dto.job_title,
                companyName: dto.company_name,
                jobDescription: dto.job_description,
                bodyJson: fullContent,
                status: 'completed',
            });

            await this.coverLetterRepo.save(coverLetter);

            this.logger.log(`Successfully generated cover letter ${coverLetter.id}`);
            return coverLetter;
        } catch (error) {
            this.logger.error(`Error generating cover letter: ${error.message}`, error.stack);
            throw error;
        }
    }

    async getUserCoverLetters(userId: number): Promise<CoverLetter[]> {
        try {
            const coverLetters = await this.coverLetterRepo.find({
                where: { userId },
                relations: ['template'],
                order: { createdOn: 'DESC' },
            });

            return coverLetters;
        } catch (error) {
            this.logger.error(`Error fetching user cover letters: ${error.message}`);
            throw error;
        }
    }

    async getCoverLetterById(userId: number, id: number): Promise<CoverLetter> {
        try {
            const coverLetter = await this.coverLetterRepo.findOne({
                where: { id },
                relations: ['template', 'resume'],
            });

            if (!coverLetter) {
                throw new NotFoundException('Cover letter not found');
            }

            // Check ownership (use Number() to handle bigint string vs number mismatch)
            if (Number(coverLetter.userId) !== Number(userId)) {
                throw new ForbiddenException('You do not have access to this cover letter');
            }

            return coverLetter;
        } catch (error) {
            this.logger.error(`Error fetching cover letter: ${error.message}`);
            throw error;
        }
    }

    async updateCoverLetter(
        userId: number,
        id: number,
        dto: UpdateCoverLetterDto,
    ): Promise<CoverLetter> {
        try {
            const coverLetter = await this.getCoverLetterById(userId, id);

            // Update content
            coverLetter.bodyJson = dto.body_json;
            coverLetter.updatedOn = new Date();

            await this.coverLetterRepo.save(coverLetter);

            this.logger.log(`Updated cover letter ${id}`);
            return coverLetter;
        } catch (error) {
            this.logger.error(`Error updating cover letter: ${error.message}`);
            throw error;
        }
    }

    async switchTemplate(
        userId: number,
        id: number,
        templateId: number,
    ): Promise<CoverLetter> {
        try {
            console.log(`🔄 switchTemplate called: userId=${userId}, coverletterId=${id}, newTemplateId=${templateId}`);

            const coverLetter = await this.getCoverLetterById(userId, id);
            console.log(`📋 Current cover letter:`, { id: coverLetter.id, currentTemplateId: coverLetter.templateId });

            // Validate new template
            const template = await this.templateRepo.findOne({
                where: { id: templateId },
            });

            if (!template) {
                throw new NotFoundException('Template not found');
            }

            console.log(`✅ New template found:`, { id: template.id, name: template.templateName });

            // Update template relation and foreign key
            coverLetter.template = template;
            coverLetter.templateId = templateId;
            coverLetter.updatedOn = new Date();

            console.log(`💾 Saving cover letter with new templateId:`, { id: coverLetter.id, newTemplateId: coverLetter.templateId });

            const saved = await this.coverLetterRepo.save(coverLetter);
            console.log(`✅ Saved successfully:`, { id: saved.id, templateId: saved.templateId });

            // Reload with new template - use fresh query to ensure we get updated data
            const reloaded = await this.coverLetterRepo.findOne({
                where: { id },
                relations: ['template', 'resume'],
            });

            if (!reloaded) {
                throw new NotFoundException('Cover letter not found after update');
            }

            console.log(`🔄 Reloaded cover letter:`, { id: reloaded.id, templateId: reloaded.templateId, templateName: reloaded.template?.templateName });

            // Verify ownership
            if (Number(reloaded.userId) !== Number(userId)) {
                throw new ForbiddenException('You do not have access to this cover letter');
            }

            return reloaded;
        } catch (error) {
            this.logger.error(`Error switching template: ${error.message}`);
            console.error(`❌ Error in switchTemplate:`, error);
            throw error;
        }
    }

    async deleteCoverLetter(userId: number, id: number): Promise<void> {
        try {
            const coverLetter = await this.getCoverLetterById(userId, id);

            await this.coverLetterRepo.remove(coverLetter);

            this.logger.log(`Deleted cover letter ${id}`);
        } catch (error) {
            this.logger.error(`Error deleting cover letter: ${error.message}`);
            throw error;
        }
    }

    async renderCoverLetter(userId: number, id: number): Promise<string> {
        try {
            const coverLetter = await this.getCoverLetterById(userId, id);

            if (!coverLetter.template) {
                throw new NotFoundException('Template not found for this cover letter');
            }

            const renderedHTML = this.templateRendererService.renderTemplate(
                coverLetter.template.htmlCode,
                coverLetter.bodyJson,
            );

            return renderedHTML;
        } catch (error) {
            this.logger.error(`Error rendering cover letter: ${error.message}`);
            throw error;
        }
    }

    async downloadPDF(userId: number, id: number): Promise<Buffer> {
        try {
            const html = await this.renderCoverLetter(userId, id);
            const coverLetter = await this.getCoverLetterById(userId, id);

            const filename = `${coverLetter.companyName || 'Cover_Letter'}_${id}.pdf`;
            const pdf = await this.downloadService.generatePDF(html, filename);

            return pdf;
        } catch (error) {
            this.logger.error(`Error downloading PDF: ${error.message}`);
            throw error;
        }
    }

    async downloadDOCX(userId: number, id: number): Promise<Buffer> {
        try {
            const html = await this.renderCoverLetter(userId, id);
            const coverLetter = await this.getCoverLetterById(userId, id);

            const filename = `${coverLetter.companyName || 'Cover_Letter'}_${id}.docx`;
            const docx = await this.downloadService.generateDOCX(html, filename);

            return docx;
        } catch (error) {
            this.logger.error(`Error downloading DOCX: ${error.message}`);
            throw error;
        }
    }
}
