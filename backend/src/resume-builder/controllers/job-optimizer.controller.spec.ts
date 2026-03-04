import { Test, TestingModule } from '@nestjs/testing';
import { JobOptimizerController } from './job-optimizer.controller';
import { AIOptimizerService } from '../services/ai-optimizer.service';
import { ResumeBuilderService } from '../services/resume-builder.service';
import { UsersService } from '../../users/users.service';
import {
    UnauthorizedException,
    NotFoundException,
    ForbiddenException,
    InternalServerErrorException,
    GatewayTimeoutException,
} from '@nestjs/common';

describe('JobOptimizerController', () => {
    let controller: JobOptimizerController;
    let aiOptimizerService: AIOptimizerService;
    let resumeBuilderService: ResumeBuilderService;
    let usersService: UsersService;

    const mockAIOptimizerService = {
        optimizeResume: jest.fn(),
    };

    const mockResumeBuilderService = {
        getUserResumesForSelection: jest.fn(),
    };

    const mockUsersService = {
        findByClerkId: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [JobOptimizerController],
            providers: [
                {
                    provide: AIOptimizerService,
                    useValue: mockAIOptimizerService,
                },
                {
                    provide: ResumeBuilderService,
                    useValue: mockResumeBuilderService,
                },
                {
                    provide: UsersService,
                    useValue: mockUsersService,
                },
            ],
        }).compile();

        controller = module.get<JobOptimizerController>(JobOptimizerController);
        aiOptimizerService = module.get<AIOptimizerService>(AIOptimizerService);
        resumeBuilderService = module.get<ResumeBuilderService>(ResumeBuilderService);
        usersService = module.get<UsersService>(UsersService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('optimizeResume', () => {
        const mockOptimizeDto = {
            resume_id: 1,
            template_id: 2,
            job_title: 'Senior Software Engineer',
            job_description: 'We are looking for an experienced software engineer...',
        };

        const mockRequest = {
            user: { sub: 'clerk_123' },
        };

        const mockUser = { id: 1, clerk_id: 'clerk_123' };

        const mockOptimizedResume = {
            id: 3,
            headline: 'Senior Software Engineer',
            about: 'Experienced software engineer...',
            is_manual: false,
            completeness_percent: 90,
            version: 1,
            created_on: new Date('2024-01-01'),
            updated_on: new Date('2024-01-01'),
        };

        it('should successfully optimize resume', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockResolvedValue(mockOptimizedResume);

            // Act
            const result = await controller.optimizeResume(mockOptimizeDto, mockRequest);

            // Assert
            expect(result.success).toBe(true);
            expect(result.message).toBe('Resume optimized successfully');
            expect(result.data.id).toBe(3);
            expect(result.data.is_manual).toBe(false);
            expect(usersService.findByClerkId).toHaveBeenCalledWith('clerk_123');
            expect(aiOptimizerService.optimizeResume).toHaveBeenCalledWith(1, mockOptimizeDto);
        });

        it('should throw UnauthorizedException when user is not authenticated', async () => {
            // Arrange
            const unauthenticatedRequest = { user: null };

            // Act & Assert
            await expect(
                controller.optimizeResume(mockOptimizeDto, unauthenticatedRequest),
            ).rejects.toThrow(UnauthorizedException);
        });

        it('should throw NotFoundException when user is not found', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(null);

            // Act & Assert
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(NotFoundException);
        });

        it('should throw NotFoundException when resume is not found (404)', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new NotFoundException('Resume not found'),
            );

            // Act & Assert
            // Validates: Requirement 12.4
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(NotFoundException);
        });

        it('should throw NotFoundException when template is not found (404)', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new NotFoundException('Template not found'),
            );

            // Act & Assert
            // Validates: Requirement 12.3
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(NotFoundException);
        });

        it('should throw ForbiddenException when user tries to access another users resume (403)', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new ForbiddenException('Access denied'),
            );

            // Act & Assert
            // Validates: Requirements 11.2, 11.4
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(ForbiddenException);
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow('Access denied to this resume');
        });

        it('should throw InternalServerErrorException when AI service fails (500)', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new InternalServerErrorException('AI service optimization failed'),
            );

            // Act & Assert
            // Validates: Requirement 12.2
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(InternalServerErrorException);
        });

        it('should throw GatewayTimeoutException when AI service times out (504)', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new GatewayTimeoutException('AI service timeout'),
            );

            // Act & Assert
            // Validates: Requirement 12.6
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(GatewayTimeoutException);
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow('AI service timeout - please try again');
        });

        it('should throw InternalServerErrorException for unexpected errors', async () => {
            // Arrange
            mockUsersService.findByClerkId.mockResolvedValue(mockUser);
            mockAIOptimizerService.optimizeResume.mockRejectedValue(
                new Error('Unexpected error'),
            );

            // Act & Assert
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow(InternalServerErrorException);
            await expect(
                controller.optimizeResume(mockOptimizeDto, mockRequest),
            ).rejects.toThrow('Failed to optimize resume');
        });
    });
});
