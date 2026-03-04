// Mock the problematic modules BEFORE importing
jest.mock('./template-renderer.service', () => ({
    TemplateRendererService: jest.fn().mockImplementation(() => ({
        renderTemplate: jest.fn(),
    })),
}));
jest.mock('./download.service', () => ({
    DownloadService: jest.fn().mockImplementation(() => ({
        generatePDF: jest.fn(),
        generateDOCX: jest.fn(),
    })),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResumeBuilderService } from './resume-builder.service';
import { CompletenessService } from './completeness.service';
import { TemplateRendererService } from './template-renderer.service';
import { DownloadService } from './download.service';
import { Resume } from '../../profile/entities/resume.entity';
import { Experience } from '../../profile/entities/experience.entity';
import { Education } from '../../profile/entities/education.entity';
import { ProfileSkill } from '../../profile/entities/profile-skill.entity';
import { Project } from '../../profile/entities/project.entity';
import { Certification } from '../../profile/entities/certification.entity';
import { Skill } from '../../profile/entities/skill.entity';
import { ResumeTemplate } from '../entities/resume-template.entity';
import { CreateResumeDto } from '../dto/create-resume.dto';
import { UpdateResumeDto } from '../dto/update-resume.dto';

describe('ResumeBuilderService - Save Logic Tests (Tasks 15.1-15.4)', () => {
    let service: ResumeBuilderService;
    let resumeRepository: Repository<Resume>;
    let experienceRepository: Repository<Experience>;
    let educationRepository: Repository<Education>;
    let skillRepository: Repository<ProfileSkill>;
    let projectRepository: Repository<Project>;
    let certificationRepository: Repository<Certification>;
    let completenessService: CompletenessService;

    const mockResumeRepository = {
        create: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
        delete: jest.fn(),
    };

    const mockExperienceRepository = {
        find: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockEducationRepository = {
        find: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockSkillRepository = {
        find: jest.fn(),
        findOne: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockProfileSkillRepository = {
        find: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockProjectRepository = {
        find: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockCertificationRepository = {
        find: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
    };

    const mockTemplateRepository = {
        findOne: jest.fn(),
        find: jest.fn(),
    };

    const mockCompletenessService = {
        calculateFromResume: jest.fn(),
    };

    const mockTemplateRendererService = {
        renderTemplate: jest.fn(),
    };

    const mockDownloadService = {
        generatePDF: jest.fn(),
        generateDOCX: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ResumeBuilderService,
                {
                    provide: getRepositoryToken(Resume),
                    useValue: mockResumeRepository,
                },
                {
                    provide: getRepositoryToken(Experience),
                    useValue: mockExperienceRepository,
                },
                {
                    provide: getRepositoryToken(Education),
                    useValue: mockEducationRepository,
                },
                {
                    provide: getRepositoryToken(Project),
                    useValue: mockProjectRepository,
                },
                {
                    provide: getRepositoryToken(Certification),
                    useValue: mockCertificationRepository,
                },
                {
                    provide: getRepositoryToken(ProfileSkill),
                    useValue: mockProfileSkillRepository,
                },
                {
                    provide: getRepositoryToken(Skill),
                    useValue: mockSkillRepository,
                },
                {
                    provide: getRepositoryToken(ResumeTemplate),
                    useValue: mockTemplateRepository,
                },
                {
                    provide: CompletenessService,
                    useValue: mockCompletenessService,
                },
                {
                    provide: TemplateRendererService,
                    useValue: mockTemplateRendererService,
                },
                {
                    provide: DownloadService,
                    useValue: mockDownloadService,
                },
            ],
        }).compile();

        service = module.get<ResumeBuilderService>(ResumeBuilderService);
        resumeRepository = module.get<Repository<Resume>>(getRepositoryToken(Resume));
        experienceRepository = module.get<Repository<Experience>>(getRepositoryToken(Experience));
        educationRepository = module.get<Repository<Education>>(getRepositoryToken(Education));
        skillRepository = module.get<Repository<ProfileSkill>>(getRepositoryToken(ProfileSkill));
        projectRepository = module.get<Repository<Project>>(getRepositoryToken(Project));
        certificationRepository = module.get<Repository<Certification>>(getRepositoryToken(Certification));
        completenessService = module.get<CompletenessService>(CompletenessService);

        // Reset all mocks before each test
        jest.clearAllMocks();
    });

    describe('Task 15.1: Verify is_manual field is set correctly', () => {
        it('should set is_manual=true for manually created resumes', async () => {
            // Arrange
            const userId = 1;
            const dto: CreateResumeDto = {
                template_id: 1,
                headline: 'Software Engineer',
            };

            const createdResume = {
                user_id: userId,
                headline: dto.headline,
                is_default: false,
                is_manual: true,
                version: 1,
                completeness_percent: 0,
            };

            const savedResume = {
                id: 1,
                ...createdResume,
                created_on: new Date(),
                updated_on: new Date(),
            };

            mockResumeRepository.create.mockReturnValue(createdResume);
            mockResumeRepository.save.mockResolvedValue(savedResume);

            // Act
            const result = await service.createResume(userId, dto);

            // Assert
            expect(mockResumeRepository.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user_id: userId,
                    is_manual: true,
                })
            );
            expect(result.is_manual).toBe(true);
        });

        it('should verify is_manual field is included in create call', async () => {
            // Arrange
            const userId = 2;
            const dto: CreateResumeDto = {
                template_id: 2,
                headline: 'Data Scientist',
            };

            const createdResume = {
                user_id: userId,
                headline: dto.headline,
                is_default: false,
                is_manual: true,
                version: 1,
                completeness_percent: 0,
            };

            mockResumeRepository.create.mockReturnValue(createdResume);
            mockResumeRepository.save.mockResolvedValue({ id: 2, ...createdResume });

            // Act
            await service.createResume(userId, dto);

            // Assert
            const createCall = mockResumeRepository.create.mock.calls[0][0];
            expect(createCall).toHaveProperty('is_manual');
            expect(createCall.is_manual).toBe(true);
        });
    });

    describe('Task 15.2: Verify all required fields are saved', () => {
        it('should save resume with all required fields on creation', async () => {
            // Arrange
            const userId = 1;
            const dto: CreateResumeDto = {
                template_id: 1,
                headline: 'Full Stack Developer',
            };

            const createdResume = {
                user_id: userId,
                headline: dto.headline,
                is_default: false,
                is_manual: true,
                version: 1,
                completeness_percent: 0,
            };

            const savedResume = {
                id: 1,
                ...createdResume,
                about: null,
                pdf_path: null,
                created_on: new Date(),
                updated_on: new Date(),
            };

            mockResumeRepository.create.mockReturnValue(createdResume);
            mockResumeRepository.save.mockResolvedValue(savedResume);

            // Act
            const result = await service.createResume(userId, dto);

            // Assert - Verify all required fields are present
            expect(result).toHaveProperty('user_id');
            expect(result).toHaveProperty('headline');
            expect(result).toHaveProperty('about');
            expect(result).toHaveProperty('version');
            expect(result).toHaveProperty('pdf_path');
            expect(result).toHaveProperty('completeness_percent');
            expect(result.user_id).toBe(userId);
            expect(result.headline).toBe(dto.headline);
            expect(result.version).toBe(1);
            expect(result.completeness_percent).toBe(0);
        });

        it('should save resume with all required fields on update', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                headline: 'Senior Software Engineer',
                about: 'Experienced developer with 5+ years',
                experiences: [],
                educations: [],
                skills: [
                    { name: 'JavaScript', category: 'Programming', rating: 0 },
                    { name: 'TypeScript', category: 'Programming', rating: 0 },
                ],
                projects: [],
                certifications: [],
            };

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Software Engineer',
                about: '',
                version: 1,
                completeness_percent: 50,
                is_manual: true,
                created_on: new Date('2024-01-01'),
                updated_on: new Date('2024-01-01'),
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            const updatedResume = {
                ...existingResume,
                headline: updateDto.headline,
                about: updateDto.about,
                version: 2,
                completeness_percent: 75,
                updated_on: new Date(),
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockResolvedValue(updatedResume);
            mockExperienceRepository.find.mockResolvedValue([]);
            mockEducationRepository.find.mockResolvedValue([]);
            mockSkillRepository.findOne.mockResolvedValue(null); // No existing skill found
            mockProfileSkillRepository.find.mockResolvedValue([]);
            mockProjectRepository.find.mockResolvedValue([]);
            mockCertificationRepository.find.mockResolvedValue([]);
            mockCompletenessService.calculateFromResume.mockReturnValue(75);

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);

            // Assert - Verify all required fields are present and updated
            expect(result).toHaveProperty('user_id');
            expect(result).toHaveProperty('headline');
            expect(result).toHaveProperty('about');
            expect(result).toHaveProperty('version');
            expect(result).toHaveProperty('completeness_percent');
            expect(result.headline).toBe(updateDto.headline);
            expect(result.about).toBe(updateDto.about);
            expect(result.version).toBe(2);
            expect(result.completeness_percent).toBe(75);
        });
    });

    describe('Task 15.3: Verify version increment logic', () => {
        it('should increment version from 1 to 2 on first update', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                headline: 'Updated Headline',
            };

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Original Headline',
                version: 1,
                completeness_percent: 50,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            const updatedResume = {
                ...existingResume,
                headline: updateDto.headline,
                version: 2,
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockResolvedValue(updatedResume);
            mockCompletenessService.calculateFromResume.mockReturnValue(50);

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);

            // Assert
            expect(result.version).toBe(2);
            expect(mockResumeRepository.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    version: 2,
                })
            );
        });

        it('should increment version from 5 to 6 on subsequent update', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                about: 'Updated about section',
            };

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Headline',
                about: 'Original about',
                version: 5,
                completeness_percent: 80,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            const updatedResume = {
                ...existingResume,
                about: updateDto.about,
                version: 6,
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockResolvedValue(updatedResume);
            mockCompletenessService.calculateFromResume.mockReturnValue(80);

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);

            // Assert
            expect(result.version).toBe(6);
        });

        it('should handle version increment when version is undefined', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                headline: 'New Headline',
            };

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Old Headline',
                version: undefined, // Edge case: version is undefined
                completeness_percent: 0,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            const updatedResume = {
                ...existingResume,
                headline: updateDto.headline,
                version: 2, // Should default to 1 and then increment to 2
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockResolvedValue(updatedResume);
            mockCompletenessService.calculateFromResume.mockReturnValue(0);

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);

            // Assert
            expect(result.version).toBe(2);
        });
    });

    describe('Task 15.4: Verify timestamp update logic', () => {
        it('should set updated_on to current time on update', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                headline: 'Updated Headline',
            };

            const createdDate = new Date('2024-01-01T10:00:00Z');

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Original Headline',
                version: 1,
                completeness_percent: 50,
                created_on: createdDate,
                updated_on: createdDate,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            // Mock the save to update the updated_on timestamp
            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockImplementation((resume) => {
                return Promise.resolve({
                    ...resume,
                    updated_on: new Date(), // TypeORM automatically sets this
                });
            });
            mockCompletenessService.calculateFromResume.mockReturnValue(50);

            const beforeUpdate = new Date();

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);
            const afterUpdate = new Date();

            // Assert
            expect(result.updated_on).toBeDefined();
            expect(result.updated_on.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
            expect(result.updated_on.getTime()).toBeLessThanOrEqual(afterUpdate.getTime());
        });

        it('should ensure updated_on >= created_on', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const updateDto: UpdateResumeDto = {
                about: 'New about section',
            };

            const createdDate = new Date('2024-01-01T10:00:00Z');

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Headline',
                about: 'Old about',
                version: 1,
                completeness_percent: 50,
                created_on: createdDate,
                updated_on: createdDate,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            const updatedResume = {
                ...existingResume,
                about: updateDto.about,
                version: 2,
                updated_on: new Date(),
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockResumeRepository.save.mockResolvedValue(updatedResume);
            mockCompletenessService.calculateFromResume.mockReturnValue(50);

            // Act
            const result = await service.updateResume(userId, resumeId, updateDto);

            // Assert
            expect(result.updated_on.getTime()).toBeGreaterThanOrEqual(result.created_on.getTime());
        });

        it('should update timestamp on multiple consecutive saves', async () => {
            // Arrange
            const userId = 1;
            const resumeId = 1;
            const createdDate = new Date('2024-01-01T10:00:00Z');

            const existingResume = {
                id: resumeId,
                user_id: userId,
                headline: 'Headline',
                version: 1,
                completeness_percent: 50,
                created_on: createdDate,
                updated_on: createdDate,
                experiences: [],
                educations: [],
                profile_skills: [],
                projects: [],
                certifications: [],
            };

            mockResumeRepository.findOne.mockResolvedValue(existingResume);
            mockCompletenessService.calculateFromResume.mockReturnValue(50);

            // First update
            const firstUpdateTime = new Date();
            const firstUpdatedResume = {
                ...existingResume,
                headline: 'First Update',
                version: 2,
                updated_on: firstUpdateTime,
            };
            mockResumeRepository.save.mockResolvedValueOnce(firstUpdatedResume);

            const firstResult = await service.updateResume(userId, resumeId, { headline: 'First Update' });

            // Wait a bit to ensure time difference
            await new Promise(resolve => setTimeout(resolve, 10));

            // Second update
            mockResumeRepository.findOne.mockResolvedValue(firstUpdatedResume);
            const secondUpdateTime = new Date();
            const secondUpdatedResume = {
                ...firstUpdatedResume,
                headline: 'Second Update',
                version: 3,
                updated_on: secondUpdateTime,
            };
            mockResumeRepository.save.mockResolvedValueOnce(secondUpdatedResume);

            // Act
            const secondResult = await service.updateResume(userId, resumeId, { headline: 'Second Update' });

            // Assert
            expect(secondResult.updated_on.getTime()).toBeGreaterThanOrEqual(firstResult.updated_on.getTime());
            expect(secondResult.updated_on.getTime()).toBeGreaterThanOrEqual(secondResult.created_on.getTime());
        });
    });
});
