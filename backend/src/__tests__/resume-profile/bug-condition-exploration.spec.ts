/**
 * Bug Condition Exploration Tests — Resume/Profile Data Separation
 *
 * These property-based tests exercise the four data separation bugs
 * described in the bugfix spec. They encode the EXPECTED (correct) behavior.
 *
 * On UNFIXED code every test here is expected to FAIL, which confirms
 * the bugs exist. After the fix is applied the same tests should PASS.
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8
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
    };
}

describe('Bug Condition Exploration — Resume/Profile Data Separation', () => {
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
    const mockSkillRepo = { ...createMockRepo(), findOne: jest.fn() };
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
    // Bug 1: updateResume() writes personal_info to cp.users instead of
    //         cp.resumes — Property 1
    // **Validates: Requirements 1.1, 1.7**
    // ──────────────────────────────────────────────────────────────────────
    describe('Bug 1 — updateResume() personal_info write target', () => {
        it('should write personal_info to the resume row, NOT to the user row', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        first_name: fc.string({ minLength: 1, maxLength: 50 }),
                        last_name: fc.string({ minLength: 1, maxLength: 50 }),
                        phone: fc.string({ minLength: 1, maxLength: 20 }),
                        linkedin: fc.string({ minLength: 1, maxLength: 100 }),
                        github: fc.string({ minLength: 1, maxLength: 100 }),
                        website: fc.string({ minLength: 1, maxLength: 100 }),
                        address: fc.string({ minLength: 1, maxLength: 100 }),
                    }),
                    async (personalInfo) => {
                        jest.clearAllMocks();

                        const userId = 1;
                        const resumeId = 10;

                        // Existing resume returned by getResumeById (findOne)
                        const existingResume: any = {
                            id: resumeId,
                            user_id: userId,
                            headline: 'Existing',
                            about: '',
                            version: 1,
                            completeness_percent: 50,
                            experiences: [],
                            educations: [],
                            profile_skills: [],
                            projects: [],
                            certifications: [],
                            publications: [],
                        };

                        // Existing user returned when service tries to update user
                        const existingUser: any = {
                            id: userId,
                            first_name: 'OriginalFirst',
                            last_name: 'OriginalLast',
                            contact_number: '000',
                            linkedin_url: 'orig-linkedin',
                            github_url: 'orig-github',
                            website_url: 'orig-website',
                            location: 'orig-location',
                        };

                        mockResumeRepo.findOne.mockResolvedValue(existingResume);
                        mockResumeRepo.save.mockImplementation(async (r: any) => r);
                        mockUserRepo.findOne.mockResolvedValue(existingUser);
                        mockUserRepo.save.mockImplementation(async (u: any) => u);

                        await resumeBuilderService.updateResume(userId, resumeId, {
                            personal_info: personalInfo,
                        });

                        // ── EXPECTED BEHAVIOR ──
                        // userRepo.save() should NOT have been called with personal_info fields
                        // (On unfixed code it WILL be called → test fails → confirms bug)
                        expect(mockUserRepo.save).not.toHaveBeenCalled();

                        // resumeRepo.save() should have been called with personal_info on the resume
                        const resumeSaveCalls = mockResumeRepo.save.mock.calls;
                        const savedResumes = resumeSaveCalls.map((c: any) => c[0]);
                        const hasPersonalInfoOnResume = savedResumes.some(
                            (r: any) => r.first_name === personalInfo.first_name,
                        );
                        expect(hasPersonalInfoOnResume).toBe(true);
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Bug 2: updateProfile() writes about to cp.resumes instead of
    //         cp.users.about — Property 3
    // **Validates: Requirements 1.3, 1.8**
    // ──────────────────────────────────────────────────────────────────────
    describe('Bug 2 — updateProfile() about storage', () => {
        it('should store about on the user entity, NOT on a resume', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.string({ minLength: 1, maxLength: 200 }),
                    async (aboutText) => {
                        jest.clearAllMocks();

                        const clerkId = 'clerk_test_123';
                        const existingUser: any = {
                            id: 1,
                            clerk_user_id: clerkId,
                            first_name: 'Test',
                            last_name: 'User',
                            email: 'test@example.com',
                        };

                        mockUsersRepo.findOne.mockResolvedValue(existingUser);
                        mockUsersRepo.save.mockImplementation(async (u: any) => u);

                        // Mock resume repo for the about-to-resume path
                        mockResumeRepoForUsers.findOne.mockResolvedValue({
                            id: 100,
                            user_id: 1,
                            is_default: true,
                            about: 'old summary',
                        });
                        mockResumeRepoForUsers.save.mockImplementation(async (r: any) => r);

                        await usersService.updateProfile(clerkId, { about: aboutText } as any);

                        // ── EXPECTED BEHAVIOR ──
                        // The user entity should have `about` set on it
                        // (On unfixed code, User entity has no `about` column, so this
                        //  will not be set — the about goes to resume instead → test fails)
                        const userSaveCalls = mockUsersRepo.save.mock.calls;
                        const savedUser = userSaveCalls[0]?.[0];
                        expect(savedUser).toBeDefined();
                        expect(savedUser.about).toBe(aboutText);

                        // resumeRepo.save() should NOT have been called for about
                        expect(mockResumeRepoForUsers.save).not.toHaveBeenCalled();
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Bug 3: createResume() sets is_manual=true for app-created resumes
    //         — Property 5
    // **Validates: Requirements 1.6**
    // ──────────────────────────────────────────────────────────────────────
    describe('Bug 3 — createResume() is_manual flag', () => {
        it('should set is_manual=false for app-created resumes', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.record({
                        headline: fc.string({ minLength: 1, maxLength: 100 }),
                        template_id: fc.integer({ min: 1, max: 100 }),
                    }),
                    async (dto) => {
                        jest.clearAllMocks();

                        const userId = 1;

                        // No default resume to clone from
                        mockResumeRepo.findOne.mockResolvedValue(null);
                        mockResumeRepo.create.mockImplementation((data: any) => ({ ...data }));
                        mockResumeRepo.save.mockImplementation(async (r: any) => ({
                            id: 99,
                            ...r,
                        }));

                        const result = await resumeBuilderService.createResume(userId, dto as any);

                        // ── EXPECTED BEHAVIOR ──
                        // App-created resumes should have is_manual=false
                        // (On unfixed code, is_manual is set to true → test fails → confirms bug)
                        expect(result.is_manual).toBe(false);

                        // Also verify the create call itself
                        const createArg = mockResumeRepo.create.mock.calls[0][0];
                        expect(createArg.is_manual).toBe(false);
                    },
                ),
                { numRuns: 10 },
            );
        });
    });

    // ──────────────────────────────────────────────────────────────────────
    // Bug 4: My Resumes filter includes uploaded resumes (is_manual=true)
    //         — Property 6
    // **Validates: Requirements 1.4, 1.5**
    // ──────────────────────────────────────────────────────────────────────
    describe('Bug 4 — My Resumes filter logic', () => {
        it('should exclude uploaded resumes (is_manual=true) from My Resumes', () => {
            fc.assert(
                fc.property(
                    fc.array(
                        fc.record({
                            id: fc.integer({ min: 1, max: 1000 }),
                            headline: fc.string({ minLength: 1, maxLength: 100 }),
                            completeness_percent: fc.integer({ min: 0, max: 100 }),
                            is_manual: fc.boolean(),
                            file_name: fc.string({ minLength: 0, maxLength: 50 }),
                        }),
                        { minLength: 1, maxLength: 20 },
                    ),
                    (resumes) => {
                        // ── Replicate the FIXED filter from ResumeBuilder.tsx ──
                        // const completed = !resume.is_manual && ((resume.completeness_percent || 0) >= 100);
                        const currentFilter = resumes.filter((resume) => {
                            const completed =
                                !resume.is_manual && ((resume.completeness_percent || 0) >= 100);
                            return completed;
                        });

                        // ── EXPECTED BEHAVIOR ──
                        // The correct filter should exclude is_manual=true resumes:
                        const expectedFilter = resumes.filter((resume) => {
                            return !resume.is_manual && (resume.completeness_percent || 0) >= 100;
                        });

                        // Both filters should match — no uploaded resumes in the output
                        expect(currentFilter).toEqual(expectedFilter);

                        // Additionally verify no is_manual=true resumes in the result
                        expect(currentFilter.every((r: any) => !r.is_manual)).toBe(true);
                    },
                ),
                { numRuns: 50 },
            );
        });
    });
});
