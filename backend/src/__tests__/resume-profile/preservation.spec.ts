/**
 * Preservation Property Tests — Resume/Profile Data Separation
 *
 * These tests capture BASELINE behavior on UNFIXED code that must remain
 * unchanged after the bugfix is applied. Every test here is expected to
 * PASS on the current (unfixed) code.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9
 */

// Mock the problematic modules BEFORE importing
jest.mock('../../resume-builder/services/template-renderer.service', () => ({
    TemplateRendererService: jest.fn().mockImplementation(() => ({
        renderTemplate: jest.fn(),
    })),
}));
jest.mock('../../resume-builder/services/download.service', () => ({
    DownloadService: jest.fn().mockImplementation(() => ({
        generatePDF: jest.fn(),
        generateDOCX: jest.fn(),
    })),
}));

import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ResumeBuilderService } from '../../resume-builder/services/resume-builder.service';
import { CompletenessService } from '../../resume-builder/services/completeness.service';
import { TemplateRendererService } from '../../resume-builder/services/template-renderer.service';
import { DownloadService } from '../../resume-builder/services/download.service';
import { Resume } from '../../profile/entities/resume.entity';
import { Experience } from '../../profile/entities/experience.entity';
import { Education } from '../../profile/entities/education.entity';
import { ProfileSkill } from '../../profile/entities/profile-skill.entity';
import { Project } from '../../profile/entities/project.entity';
import { Certification } from '../../profile/entities/certification.entity';
import { Publication } from '../../profile/entities/publication.entity';
import { Skill } from '../../profile/entities/skill.entity';
import { JobRole } from '../../profile/entities/job-role.entity';
import { FieldOfStudy } from '../../profile/entities/field-of-study.entity';
import { ResumeTemplate } from '../../resume-builder/entities/resume-template.entity';
import { User } from '../../users/entities/user.entity';
import { UsersService } from '../../users/users.service';
import { Role } from '../../users/entities/role.entity';
import { Subscription } from '../../users/entities/subscription.entity';
import { UserSubscription } from '../../users/entities/user-subscription.entity';
import { WorkAuthorizationType } from '../../profile/entities/work-authorization-type.entity';
import { UserWorkAuthorization } from '../../profile/entities/user-work-authorization.entity';
import { UserWorkAuthSummary } from '../../profile/entities/user-work-auth-summary.entity';
import { UserTargetRole } from '../../profile/entities/user-target-role.entity';
import { UserTargetCompany } from '../../profile/entities/user-target-company.entity';

// ---------------------------------------------------------------------------
// Shared mock factories
// ---------------------------------------------------------------------------

function createMockRepo() {
    return {
        create: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
        delete: jest.fn(),
        update: jest.fn(),
    };
}

/**
 * Helper: create a mock resume object with all required relations.
 */
function makeResume(overrides: Record<string, any> = {}): any {
    return {
        id: 10,
        user_id: 1,
        headline: 'Test Headline',
        about: '',
        version: 1,
        completeness_percent: 50,
        template_id: null,
        is_default: false,
        is_manual: true,
        is_version: false,
        experiences: [],
        educations: [],
        profile_skills: [],
        projects: [],
        certifications: [],
        publications: [],
        user: null,
        ...overrides,
    };
}

describe('Preservation — Resume/Profile Data Separation', () => {
    // ── ResumeBuilderService mocks ──
    let resumeBuilderService: ResumeBuilderService;
    let usersService: UsersService;
    const mockResumeRepo = createMockRepo();
    const mockExperienceRepo = createMockRepo();
    const mockEducationRepo = createMockRepo();
    const mockProjectRepo = createMockRepo();
    const mockCertificationRepo = createMockRepo();
    const mockPublicationRepo = createMockRepo();
    const mockProfileSkillRepo = createMockRepo();
    const mockSkillRepo = createMockRepo();
    const mockJobRoleRepo = createMockRepo();
    const mockFieldOfStudyRepo = createMockRepo();
    const mockTemplateRepo = createMockRepo();
    const mockUserRepo = createMockRepo();
    const mockCompletenessService = { calculateFromResume: jest.fn().mockReturnValue(50) };

    // ── UsersService mocks ──
    const mockUsersRepo = createMockRepo();
    const mockRoleRepo = createMockRepo();
    const mockSubscriptionRepo = createMockRepo();
    const mockUserSubscriptionRepo = createMockRepo();
    const mockResumeRepoForUsers = createMockRepo();
    const mockWorkAuthTypeRepo = createMockRepo();
    const mockUserWorkAuthRepo = createMockRepo();
    const mockUserWorkAuthSummaryRepo = createMockRepo();
    const mockUserTargetRoleRepo = createMockRepo();
    const mockUserTargetCompanyRepo = createMockRepo();

    beforeEach(async () => {
        jest.clearAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ResumeBuilderService,
                { provide: getRepositoryToken(Resume), useValue: mockResumeRepo },
                { provide: getRepositoryToken(Experience), useValue: mockExperienceRepo },
                { provide: getRepositoryToken(Education), useValue: mockEducationRepo },
                { provide: getRepositoryToken(Project), useValue: mockProjectRepo },
                { provide: getRepositoryToken(Certification), useValue: mockCertificationRepo },
                { provide: getRepositoryToken(Publication), useValue: mockPublicationRepo },
                { provide: getRepositoryToken(ProfileSkill), useValue: mockProfileSkillRepo },
                { provide: getRepositoryToken(Skill), useValue: mockSkillRepo },
                { provide: getRepositoryToken(JobRole), useValue: mockJobRoleRepo },
                { provide: getRepositoryToken(FieldOfStudy), useValue: mockFieldOfStudyRepo },
                { provide: getRepositoryToken(ResumeTemplate), useValue: mockTemplateRepo },
                { provide: getRepositoryToken(User), useValue: mockUserRepo },
                { provide: CompletenessService, useValue: mockCompletenessService },
                { provide: TemplateRendererService, useValue: { renderTemplate: jest.fn() } },
                { provide: DownloadService, useValue: { generatePDF: jest.fn(), generateDOCX: jest.fn() } },
            ],
        }).compile();

        resumeBuilderService = module.get<ResumeBuilderService>(ResumeBuilderService);

        const usersModule: TestingModule = await Test.createTestingModule({
            providers: [
                UsersService,
                { provide: getRepositoryToken(User), useValue: mockUsersRepo },
                { provide: getRepositoryToken(Role), useValue: mockRoleRepo },
                { provide: getRepositoryToken(Subscription), useValue: mockSubscriptionRepo },
                { provide: getRepositoryToken(UserSubscription), useValue: mockUserSubscriptionRepo },
                { provide: getRepositoryToken(Resume), useValue: mockResumeRepoForUsers },
                { provide: getRepositoryToken(WorkAuthorizationType), useValue: mockWorkAuthTypeRepo },
                { provide: getRepositoryToken(UserWorkAuthorization), useValue: mockUserWorkAuthRepo },
                { provide: getRepositoryToken(UserWorkAuthSummary), useValue: mockUserWorkAuthSummaryRepo },
                { provide: getRepositoryToken(UserTargetRole), useValue: mockUserTargetRoleRepo },
                { provide: getRepositoryToken(UserTargetCompany), useValue: mockUserTargetCompanyRepo },
            ],
        }).compile();

        usersService = usersModule.get<UsersService>(UsersService);
    });

    // ──────────────────────────────────────────────────────────────────────
    // Property 2: Preservation — updateResume() WITHOUT personal_info
    // saves basic fields and child entities correctly
    // **Validates: Requirements 3.2, 3.3, 3.7**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — updateResume() without personal_info', () => {
        it('should save about, headline, and template_id to the resume entity', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        about: fc.string({ minLength: 1, maxLength: 200 }),
                        headline: fc.string({ minLength: 1, maxLength: 100 }),
                        template_id: fc.integer({ min: 1, max: 100 }),
                    }),
                    async (dto) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({ user_id: userId, id: resumeId });

                        // getResumeById is called 3 times in updateResume
                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            about: dto.about,
                            headline: dto.headline,
                            template_id: dto.template_id,
                        });

                        // Verify resume fields were set
                        expect(resume.about).toBe(dto.about);
                        expect(resume.headline).toBe(dto.headline);
                        expect(resume.template_id).toBe(dto.template_id);

                        // resumeRepo.save should have been called
                        expect(mockResumeRepo.save).toHaveBeenCalled();

                        // userRepo should NOT have been called (no personal_info)
                        expect(mockUserRepo.save).not.toHaveBeenCalled();
                        expect(mockUserRepo.findOne).not.toHaveBeenCalled();
                    },
                ),
                { numRuns: 10 },
            );
        });

        it('should call experience repo when experiences are provided', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.array(
                        fc.record({
                            company: fc.string({ minLength: 1, maxLength: 50 }),
                            role: fc.string({ minLength: 1, maxLength: 50 }),
                            description: fc.string({ minLength: 0, maxLength: 200 }),
                            is_current: fc.boolean(),
                            start_date: fc.constant('2020-01-01'),
                            end_date: fc.constant('2021-01-01'),
                        }),
                        { minLength: 1, maxLength: 3 },
                    ),
                    async (experiences) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({ user_id: userId, id: resumeId });

                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        // updateExperiences calls experienceRepo.find() first
                        mockExperienceRepo.find.mockResolvedValue([]);
                        mockExperienceRepo.save.mockImplementation(async (data: any) => data);

                        // Job role lookup
                        mockJobRoleRepo.findOne.mockResolvedValue(null);
                        mockJobRoleRepo.create.mockImplementation((data: any) => data);
                        mockJobRoleRepo.save.mockImplementation(async (data: any) => ({
                            id: 1,
                            ...data,
                        }));

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            experiences,
                        });

                        // Experience repo find should have been called
                        expect(mockExperienceRepo.find).toHaveBeenCalledWith({
                            where: { resume_id: resumeId },
                        });
                        // Experience repo save should have been called for new experiences
                        expect(mockExperienceRepo.save).toHaveBeenCalled();
                    },
                ),
                { numRuns: 5 },
            );
        });

        it('should call education repo when educations are provided', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.array(
                        fc.record({
                            institution: fc.string({ minLength: 1, maxLength: 50 }),
                            degree: fc.string({ minLength: 1, maxLength: 50 }),
                            field_of_study: fc.string({ minLength: 1, maxLength: 50 }),
                            start_date: fc.constant('2018-01-01'),
                            end_date: fc.constant('2022-01-01'),
                        }),
                        { minLength: 1, maxLength: 3 },
                    ),
                    async (educations) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({ user_id: userId, id: resumeId });

                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        // updateEducations calls educationRepo.find() first
                        mockEducationRepo.find.mockResolvedValue([]);
                        mockEducationRepo.save.mockImplementation(async (data: any) => data);

                        // Field of study lookup
                        mockFieldOfStudyRepo.findOne.mockResolvedValue(null);
                        mockFieldOfStudyRepo.create.mockImplementation((data: any) => data);
                        mockFieldOfStudyRepo.save.mockImplementation(async (data: any) => ({
                            id: 1,
                            ...data,
                        }));

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            educations,
                        });

                        expect(mockEducationRepo.find).toHaveBeenCalledWith({
                            where: { resume_id: resumeId },
                        });
                        expect(mockEducationRepo.save).toHaveBeenCalled();
                    },
                ),
                { numRuns: 5 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Preservation — Resume version increment, completeness calculation,
    // and template_id handling work correctly
    // **Validates: Requirements 3.7**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — version increment and completeness', () => {
        it('should increment version on each updateResume call', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.integer({ min: 1, max: 100 }),
                    async (startVersion) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({
                            user_id: userId,
                            id: resumeId,
                            version: startVersion,
                        });

                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            headline: 'Updated',
                        });

                        // Version should be incremented by 1
                        expect(resume.version).toBe(startVersion + 1);
                    },
                ),
                { numRuns: 10 },
            );
        });

        it('should calculate and save completeness after update', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.integer({ min: 0, max: 100 }),
                    async (completenessValue) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({ user_id: userId, id: resumeId });

                        mockCompletenessService.calculateFromResume.mockReturnValue(completenessValue);
                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            headline: 'Updated',
                        });

                        // Completeness service should have been called
                        expect(mockCompletenessService.calculateFromResume).toHaveBeenCalled();
                        // Completeness should be set on the resume
                        expect(resume.completeness_percent).toBe(completenessValue);
                        // resumeRepo.save should have been called at least twice
                        // (once for the resume update, once for completeness)
                        expect(mockResumeRepo.save.mock.calls.length).toBeGreaterThanOrEqual(2);
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Property 4: Preservation — updateProfile() WITHOUT about saves
    // user fields to cp.users correctly
    // **Validates: Requirements 3.1**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — updateProfile() without about', () => {
        it('should save basic info fields to the user entity', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        first_name: fc.string({ minLength: 1, maxLength: 50 }),
                        last_name: fc.string({ minLength: 1, maxLength: 50 }),
                        contact_number: fc.string({ minLength: 1, maxLength: 20 }),
                        linkedin_url: fc.string({ minLength: 1, maxLength: 100 }),
                        github_url: fc.string({ minLength: 1, maxLength: 100 }),
                        website_url: fc.string({ minLength: 1, maxLength: 100 }),
                        location: fc.string({ minLength: 1, maxLength: 100 }),
                    }),
                    async (profileData) => {
                        jest.clearAllMocks();

                        const clerkId = 'clerk_test_123';
                        const existingUser: any = {
                            id: 1,
                            clerk_user_id: clerkId,
                            first_name: 'Old',
                            last_name: 'User',
                            email: 'test@example.com',
                            contact_number: '000',
                            linkedin_url: '',
                            github_url: '',
                            website_url: '',
                            location: '',
                        };

                        mockUsersRepo.findOne.mockResolvedValue(existingUser);
                        mockUsersRepo.save.mockImplementation(async (u: any) => u);

                        // No about field in the payload
                        await usersService.updateProfile(clerkId, profileData as any);

                        // User entity should have the updated fields
                        expect(existingUser.first_name).toBe(profileData.first_name);
                        expect(existingUser.last_name).toBe(profileData.last_name);
                        expect(existingUser.contact_number).toBe(profileData.contact_number);
                        expect(existingUser.linkedin_url).toBe(profileData.linkedin_url);
                        expect(existingUser.github_url).toBe(profileData.github_url);
                        expect(existingUser.website_url).toBe(profileData.website_url);
                        expect(existingUser.location).toBe(profileData.location);

                        // usersRepository.save should have been called
                        expect(mockUsersRepo.save).toHaveBeenCalledWith(existingUser);

                        // resumeRepository should NOT have been called (no about)
                        expect(mockResumeRepoForUsers.findOne).not.toHaveBeenCalled();
                        expect(mockResumeRepoForUsers.save).not.toHaveBeenCalled();
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Preservation — Resume about field in updateResume() saves to
    // cp.resumes.about (not to user entity)
    // **Validates: Requirements 3.3**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — resume about saves to cp.resumes.about', () => {
        it('should save dto.about to resume.about on the resume row', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.string({ minLength: 1, maxLength: 200 }),
                    async (aboutText) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;
                        const resume = makeResume({
                            user_id: userId,
                            id: resumeId,
                            about: 'Old about',
                        });

                        mockResumeRepo.findOne.mockResolvedValue(resume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            about: aboutText,
                        });

                        // resume.about should be updated
                        expect(resume.about).toBe(aboutText);
                        // resumeRepo.save should have been called with the resume
                        expect(mockResumeRepo.save).toHaveBeenCalled();
                        const savedResume = mockResumeRepo.save.mock.calls[0][0];
                        expect(savedResume.about).toBe(aboutText);
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Property 7: Preservation — Cover letter ResumeSelection page shows
    // ALL resumes (both uploaded and app-created) — no is_manual filtering
    // **Validates: Requirements 3.6**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — cover letter resume selection shows all resumes', () => {
        it('should return all resumes without filtering by is_manual', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.array(
                        fc.record({
                            id: fc.integer({ min: 1, max: 1000 }),
                            headline: fc.string({ minLength: 1, maxLength: 100 }),
                            completeness_percent: fc.integer({ min: 0, max: 100 }),
                            is_manual: fc.boolean(),
                            is_version: fc.constant(false),
                            template_id: fc.oneof(fc.constant(null), fc.integer({ min: 1, max: 10 })),
                            created_on: fc.constant(new Date()),
                            updated_on: fc.constant(new Date()),
                        }),
                        { minLength: 1, maxLength: 10 },
                    ),
                    async (resumes) => {
                        jest.clearAllMocks();

                        const userId = 1;

                        // getUserResumesForSelection queries all non-version resumes
                        mockResumeRepo.find.mockResolvedValue(resumes);
                        mockTemplateRepo.findOne.mockResolvedValue(null);

                        const result = await resumeBuilderService.getUserResumesForSelection(userId);

                        // The result should contain ALL resumes (no is_manual filtering)
                        expect(result.length).toBe(resumes.length);

                        // Verify each resume is represented in the result
                        for (const resume of resumes) {
                            const found = result.find((r: any) => r.id === resume.id);
                            expect(found).toBeDefined();
                        }
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Preservation — buildRenderData() produces valid render data with
    // all fields populated from resume.user (current unfixed behavior)
    // **Validates: Requirements 3.9**
    // ──────────────────────────────────────────────────────────────────────
    describe('Preservation — buildRenderData() produces valid render data', () => {
        it('should produce render data with personal info from resume.user', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        first_name: fc.string({ minLength: 1, maxLength: 50 }),
                        last_name: fc.string({ minLength: 1, maxLength: 50 }),
                        email: fc.string({ minLength: 1, maxLength: 100 }),
                        contact_number: fc.string({ minLength: 1, maxLength: 20 }),
                        linkedin_url: fc.string({ minLength: 1, maxLength: 100 }),
                        github_url: fc.string({ minLength: 1, maxLength: 100 }),
                        website_url: fc.string({ minLength: 1, maxLength: 100 }),
                        location: fc.string({ minLength: 1, maxLength: 100 }),
                    }),
                    fc.record({
                        headline: fc.string({ minLength: 1, maxLength: 100 }),
                        about: fc.string({ minLength: 1, maxLength: 200 }),
                    }),
                    async (userData, resumeData) => {
                        const resumeWithUser = makeResume({
                            headline: resumeData.headline,
                            about: resumeData.about,
                            user: {
                                id: 1,
                                first_name: userData.first_name,
                                last_name: userData.last_name,
                                email: userData.email,
                                contact_number: userData.contact_number,
                                linkedin_url: userData.linkedin_url,
                                github_url: userData.github_url,
                                website_url: userData.website_url,
                                location: userData.location,
                            },
                        });

                        // Access the private method via bracket notation
                        const renderData = (resumeBuilderService as any).buildRenderData(resumeWithUser);

                        // Verify all personal info fields are populated from user
                        expect(renderData.first_name).toBe(userData.first_name);
                        expect(renderData.last_name).toBe(userData.last_name);
                        // full_name is trimmed in the implementation
                        expect(renderData.full_name).toBe(
                            `${userData.first_name} ${userData.last_name}`.trim(),
                        );
                        expect(renderData.email).toBe(userData.email);
                        expect(renderData.phone).toBe(userData.contact_number);
                        expect(renderData.linkedin).toBe(userData.linkedin_url);
                        expect(renderData.github).toBe(userData.github_url);
                        expect(renderData.website).toBe(userData.website_url);
                        expect(renderData.address).toBe(userData.location);

                        // Verify resume-level fields
                        expect(renderData.headline).toBe(resumeData.headline);
                        expect(renderData.summary).toBe(resumeData.about);

                        // Verify all expected keys exist
                        expect(renderData).toHaveProperty('experiences');
                        expect(renderData).toHaveProperty('educations');
                        expect(renderData).toHaveProperty('skills');
                        expect(renderData).toHaveProperty('projects');
                        expect(renderData).toHaveProperty('certifications');
                        expect(renderData).toHaveProperty('publications');
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

}); // end describe
